import { db } from "../utils/banco.js";
import {
    buscarConfiguracaoMercadoLivre,
    buscarPedidosMercadoLivre,
    obterTokenAcessoMercadoLivre,
} from "../utils/mercadoLivre.js";
import { PedidoMercadoLivre } from "../models/mercadoLivre.js";
import { importarAnuncioVendidoML } from "./anuncios.js";
import { FiltroVendas, ResultadoSincronizacaoVendas, Venda, VendaDetalhe, VendaItemDetalhe } from "../models/vendas.js";
import { ErroController } from "../models/utils.js";

// Estado (UF) vem como sigla de 2 letras em receiver_address.state.id (ex.: "BR-SP"); guarda só o
// sufixo, que é o que cabe na coluna (varchar(2), igual ao resto do sistema já usa para UF).
const extrairUF = (siglaEstado: string | undefined): string | null => {
    if (!siglaEstado) return null;
    const partes = siglaEstado.split("-");
    return (partes[partes.length - 1] || "").slice(0, 2).toUpperCase() || null;
};

// Só "paid" é venda paga. O orders_v2 notifica o pedido desde a criação, ainda em etapas do
// checkout ("confirmed", "payment_required", "payment_in_process", "partially_paid") — tratá-las
// como pagas baixava estoque e contava faturamento de pedido que podia nunca ser pago (#55).
// "partially_refunded" continua pago: houve venda, só parte do valor voltou. "invalid" é pedido
// anulado pelo ML, equivalente a cancelado. O resto ("pending_cancel" e as etapas acima) devolve
// null: ainda não há o que registrar.
const STATUS_PEDIDO_PAGO = new Set(["paid", "partially_refunded"]);
const STATUS_PEDIDO_CANCELADO = new Set(["cancelled", "invalid"]);

const statusVendaDoPedido = (pedido: PedidoMercadoLivre): "pago" | "cancelado" | null => {
    if (STATUS_PEDIDO_PAGO.has(pedido.status)) return "pago";
    if (STATUS_PEDIDO_CANCELADO.has(pedido.status)) return "cancelado";
    return null;
};

// nickname é público e quase sempre presente; first_name/last_name dependem do cadastro do
// comprador e podem faltar — nome completo então volta null em vez de string vazia.
const nomeCompradorDoPedido = (pedido: PedidoMercadoLivre): string | null => {
    const nome = [pedido.buyer?.first_name, pedido.buyer?.last_name].filter(Boolean).join(" ").trim();
    return nome || null;
};

// Upsert de uma venda; devolve o id local (existente ou recém-criado), porque INSERT ... ON
// DUPLICATE KEY UPDATE não garante o insertId do MariaDB quando a linha já existia.
const upsertVenda = async (
    pedido: PedidoMercadoLivre,
    status: "pago" | "cancelado",
): Promise<{ idVenda: number; inserida: boolean }> => {
    const existente = (await db.query(
        "select id_venda from venda where cod_venda = ?",
        [String(pedido.id)],
    )) as { id_venda: number }[];

    const estado = extrairUF(pedido.shipping?.receiver_address?.state?.id);
    const cidade = pedido.shipping?.receiver_address?.city?.name ?? null;
    const nomeComprador = nomeCompradorDoPedido(pedido);
    const apelidoComprador = pedido.buyer?.nickname ?? null;

    if (existente[0]) {
        await db.query(
            `update venda set
                estado_venda = ?,
                cidade_venda = ?,
                data_venda = ?,
                valor_total_venda = ?,
                status_venda = ?,
                nome_comprador_venda = ?,
                apelido_comprador_venda = ?
             where id_venda = ?`,
            [estado, cidade, new Date(pedido.date_created), pedido.total_amount, status, nomeComprador, apelidoComprador, existente[0].id_venda],
        );
        return { idVenda: existente[0].id_venda, inserida: false };
    }

    const resultado = await db.query(
        `insert into venda (
            cod_venda, estado_venda, cidade_venda, data_venda, valor_total_venda, status_venda,
            nome_comprador_venda, apelido_comprador_venda
         ) values (?, ?, ?, ?, ?, ?, ?, ?)`,
        [String(pedido.id), estado, cidade, new Date(pedido.date_created), pedido.total_amount, status, nomeComprador, apelidoComprador],
    );
    return { idVenda: Number(resultado.insertId), inserida: true };
};

type ItemDaBaixa = { quantidade_venda_item: number; id_produto: number | null; id_anuncio_item: number };

// Troca o guard baixa_estoque_aplicada_venda e ajusta produto/anuncio_item numa única transação.
// Sem ela o guard era gravado antes do loop e cada UPDATE ia numa conexão avulsa do pool: uma falha
// no meio deixava a venda marcada como processada com só parte dos itens ajustados, e nenhuma nova
// tentativa completava o resto (#55). "sinal" é -1 na baixa e +1 na reversão.
const ajustarEstoqueDaVenda = async (idVenda: number, sinal: 1 | -1): Promise<boolean> => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const resultado = await conn.query(
            "update venda set baixa_estoque_aplicada_venda = ? where id_venda = ? and baixa_estoque_aplicada_venda = ?",
            [sinal === -1, idVenda, sinal === 1],
        );
        if (Number(resultado.affectedRows) === 0) {
            await conn.rollback();
            return false;
        }

        const itens = (await conn.query(
            `select vi.quantidade_venda_item, ai.id_produto, ai.id_anuncio_item
             from venda_item vi
             join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
             where vi.id_venda = ?`,
            [idVenda],
        )) as ItemDaBaixa[];

        for (const item of itens) {
            const delta = sinal * item.quantidade_venda_item;
            if (item.id_produto) {
                await conn.query(
                    "update produto set quantidade_produto = greatest(0, quantidade_produto + ?) where id_produto = ?",
                    [delta, item.id_produto],
                );
            }
            // Mantém a quantidade exibida no anúncio coerente até a próxima sincronização de
            // anúncios trazer o available_quantity real do ML.
            await conn.query(
                "update anuncio_item set quantidade_anuncio_item = greatest(0, quantidade_anuncio_item + ?) where id_anuncio_item = ?",
                [delta, item.id_anuncio_item],
            );
        }

        await conn.commit();
        return true;
    } catch (erro) {
        await conn.rollback();
        throw erro;
    } finally {
        conn.release();
    }
};

// Aplica a baixa de estoque de uma venda "pago" ainda não processada (#38). Idempotente: o guard
// "baixa_estoque_aplicada_venda = false" no UPDATE garante que rodar o sync de novo sobre o mesmo
// pedido não decrementa o estoque uma segunda vez, mesmo que duas sincronizações rodem em paralelo.
const aplicarBaixaEstoque = (idVenda: number): Promise<boolean> => ajustarEstoqueDaVenda(idVenda, -1);

// Devolve ao estoque o que uma venda já baixou (#44, #55). Espelho exato de aplicarBaixaEstoque: o
// guard "baixa_estoque_aplicada_venda = true" torna a reversão idempotente — o mesmo cancelamento
// chegando por orders_v2 e por payments, ou notificado duas vezes (o ML reenvia notificações e não
// garante entrega única), reabastece uma vez só.
export const reverterBaixaEstoque = (idVenda: number): Promise<boolean> => ajustarEstoqueDaVenda(idVenda, 1);

// Busca uma venda local pelo código do pedido no Mercado Livre. Devolve null quando o pedido nunca
// foi sincronizado — caso legítimo, tratado como notificação ignorada pelo webhook.
export const buscarVendaPorCodigo = async (
    codVenda: string,
): Promise<{ id_venda: number; status_venda: string; baixa_estoque_aplicada_venda: number | boolean } | null> => {
    const linhas = (await db.query(
        "select id_venda, status_venda, baixa_estoque_aplicada_venda from venda where cod_venda = ?",
        [codVenda],
    )) as { id_venda: number; status_venda: string; baixa_estoque_aplicada_venda: number | boolean }[];

    return linhas[0] ?? null;
};

// Marca a venda como cancelada. O evento de pagamento chega antes de orders_v2 refletir o
// cancelamento, então o status é corrigido aqui em vez de esperar a próxima notificação de pedido.
export const marcarVendaCancelada = async (idVenda: number): Promise<void> => {
    await db.query("update venda set status_venda = 'cancelado' where id_venda = ?", [idVenda]);
};

// Grava um único pedido (upsert de venda + venda_item) e aplica a baixa de estoque se pago.
// Extraído do loop de sincronizarVendasML para ser reaproveitado pelo webhook de notificações
// (#43): o processamento de "um pedido" é o mesmo, só muda de onde o pedido veio (busca em lote no
// sync manual vs. GET individual disparado por uma notificação orders_v2).
type AnuncioItemDaVenda = { id_anuncio_item: number; id_produto: number | null; custo_produto: number | null };

// O mesmo MLB é gravado em codigo_anuncio_item sob três formatos, conforme o agrupamento que a
// sincronização de anúncios escolheu (ver persistirAnuncio* em services/anuncios.ts): membro de
// família guarda o MLB puro, anúncio avulso guarda "-UNICO" e variação nativa do ML guarda
// "-VAR-{id}". O pedido só traz o MLB (e o variation_id, quando há variação nativa), então a busca
// precisa tentar os três — procurar só pelo MLB puro errava todo anúncio avulso.
const codigosPossiveisDoItem = (itemPedido: { item: { id: string; variation_id?: number | string | null } }) => {
    const codigos = [itemPedido.item.id, `${itemPedido.item.id}-UNICO`];
    if (itemPedido.item.variation_id) codigos.unshift(`${itemPedido.item.id}-VAR-${itemPedido.item.variation_id}`);
    return codigos;
};

const buscarAnuncioItemDaVenda = async (codigos: string[]): Promise<AnuncioItemDaVenda | null> => {
    const placeholders = codigos.map(() => "?").join(", ");
    const linhas = (await db.query(
        `select ai.id_anuncio_item, ai.id_produto, p.custo_produto
         from anuncio_item ai
         left join produto p on p.id_produto = ai.id_produto
         where ai.codigo_anuncio_item in (${placeholders})
         limit 1`,
        codigos,
    )) as AnuncioItemDaVenda[];

    return linhas[0] ?? null;
};

export type ResultadoPedidoVenda = {
    idVenda: number;
    inserida: boolean;
    baixaEstoqueAplicada: boolean;
    estoqueDevolvido: boolean;
    avisos: string[];
};

// Devolve null quando o pedido ainda não está pago nem cancelado (ver statusVendaDoPedido): nada é
// gravado — nem a venda — para não aparecer no financeiro algo que pode nunca virar venda. Quando
// ele for pago, a notificação seguinte do orders_v2 traz o pedido de novo e aí ele entra.
export const processarPedidoVenda = async (pedido: PedidoMercadoLivre): Promise<ResultadoPedidoVenda | null> => {
    const status = statusVendaDoPedido(pedido);
    if (!status) return null;

    const avisos: string[] = [];
    const { idVenda, inserida } = await upsertVenda(pedido, status);

    for (const itemPedido of pedido.order_items ?? []) {
        const codigos = codigosPossiveisDoItem(itemPedido);
        let anuncioItem = await buscarAnuncioItemDaVenda(codigos);

        // Anúncio ainda não conhecido: quase sempre um encerrado, que o /items/search não lista.
        // Importa o anúncio a partir do próprio MLB para a venda ter onde se apoiar, em vez de
        // descartar o item e deixar a venda invisível no financeiro.
        if (!anuncioItem) {
            try {
                if (await importarAnuncioVendidoML(itemPedido.item.id)) {
                    anuncioItem = await buscarAnuncioItemDaVenda(codigos);
                }
            } catch (erro) {
                console.error(`Falha ao importar o anúncio ${itemPedido.item.id} do pedido ${pedido.id}`, erro);
            }
        }

        if (!anuncioItem) {
            avisos.push(
                `Pedido ${pedido.id}: item ${itemPedido.item.id} não está vinculado a nenhum anúncio cadastrado localmente.`,
            );
            continue;
        }

        const custo =
            anuncioItem.custo_produto !== null
                ? Number((anuncioItem.custo_produto * itemPedido.quantity).toFixed(2))
                : null;

        await db.query(
            `insert into venda_item (id_venda, id_anuncio_item, quantidade_venda_item, valor_venda_item, custo_venda_item)
             values (?, ?, ?, ?, ?)
             on duplicate key update
                quantidade_venda_item = values(quantidade_venda_item),
                valor_venda_item = values(valor_venda_item),
                custo_venda_item = values(custo_venda_item)`,
            [idVenda, anuncioItem.id_anuncio_item, itemPedido.quantity, itemPedido.unit_price, custo],
        );
    }

    // Cancelamento devolve o que a venda tinha baixado: o tópico payments só cobre estorno de
    // pagamento, e um pedido cancelado sem estorno (ex.: cancelado pelo vendedor) só chega por aqui.
    const baixaEstoqueAplicada = status === "pago" ? await aplicarBaixaEstoque(idVenda) : false;
    const estoqueDevolvido = status === "cancelado" ? await reverterBaixaEstoque(idVenda) : false;

    return { idVenda, inserida, baixaEstoqueAplicada, estoqueDevolvido, avisos };
};

// Busca pedidos pago/cancelado no ML, grava em venda/venda_item e baixa o estoque das vendas pagas
// ainda não processadas. Cobre as issues #23 (sincronização/visualização) e #38 (baixa de estoque).
export const sincronizarVendasML = async (): Promise<ResultadoSincronizacaoVendas> => {
    const accessToken = await obterTokenAcessoMercadoLivre();
    const configuracao = await buscarConfiguracaoMercadoLivre();
    const idUsuario = configuracao?.id_usuario_token_mercado_livre;

    if (!idUsuario) {
        throw { status: 400, message: "Conecte o Mercado Livre pelo OAuth em Configurações" } as ErroController;
    }

    const [pagos, cancelados] = await Promise.all([
        buscarPedidosMercadoLivre(accessToken, idUsuario, "paid"),
        buscarPedidosMercadoLivre(accessToken, idUsuario, "cancelled"),
    ]);
    const pedidos = [...pagos, ...cancelados];

    const resultado: ResultadoSincronizacaoVendas = {
        pedidos_encontrados: pedidos.length,
        vendas_inseridas: 0,
        vendas_atualizadas: 0,
        baixas_estoque_aplicadas: 0,
        avisos: [],
    };

    for (const pedido of pedidos) {
        const processado = await processarPedidoVenda(pedido);
        if (!processado) continue;
        const { inserida, baixaEstoqueAplicada, avisos } = processado;
        if (inserida) resultado.vendas_inseridas++;
        else resultado.vendas_atualizadas++;
        if (baixaEstoqueAplicada) resultado.baixas_estoque_aplicadas++;
        resultado.avisos.push(...avisos);
    }

    return resultado;
};

// Colunas usadas tanto em listarVendas quanto em buscarVendaDetalhe — mantidas num único lugar
// para as duas nunca divergirem no formato de linha que devolvem.
const SELECT_VENDA_ITENS = `
    select
        v.id_venda, v.cod_venda, v.estado_venda, v.cidade_venda, v.data_venda,
        v.valor_total_venda, v.status_venda, v.baixa_estoque_aplicada_venda,
        v.nome_comprador_venda, v.apelido_comprador_venda,
        vi.id_venda_item, vi.id_anuncio_item, vi.quantidade_venda_item, vi.valor_venda_item, vi.custo_venda_item,
        ai.codigo_anuncio_item, ai.id_produto,
        a.id_anuncio, a.codigo_anuncio, a.titulo_anuncio,
        p.nome_produto, p.sku_produto
    from venda v
    join venda_item vi on vi.id_venda = v.id_venda
    join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
    join anuncio a on a.id_anuncio = ai.id_anuncio
    left join produto p on p.id_produto = ai.id_produto
`;

type LinhaVenda = Venda & VendaItemDetalhe & { id_anuncio: number };

const agruparLinhasEmVendas = (linhas: LinhaVenda[]): VendaDetalhe[] => {
    const vendas = new Map<number, VendaDetalhe>();

    for (const linha of linhas) {
        if (!vendas.has(linha.id_venda)) {
            vendas.set(linha.id_venda, {
                id_venda: linha.id_venda,
                cod_venda: linha.cod_venda,
                estado_venda: linha.estado_venda,
                cidade_venda: linha.cidade_venda,
                data_venda: linha.data_venda,
                valor_total_venda: linha.valor_total_venda,
                status_venda: linha.status_venda,
                baixa_estoque_aplicada_venda: linha.baixa_estoque_aplicada_venda,
                nome_comprador_venda: linha.nome_comprador_venda,
                apelido_comprador_venda: linha.apelido_comprador_venda,
                itens: [],
            });
        }

        vendas.get(linha.id_venda)!.itens.push({
            id_venda_item: linha.id_venda_item,
            id_anuncio_item: linha.id_anuncio_item,
            codigo_anuncio_item: linha.codigo_anuncio_item,
            id_anuncio: linha.id_anuncio,
            codigo_anuncio: linha.codigo_anuncio,
            titulo_anuncio: linha.titulo_anuncio,
            id_produto: linha.id_produto,
            nome_produto: linha.nome_produto,
            sku_produto: linha.sku_produto,
            quantidade_venda_item: linha.quantidade_venda_item,
            valor_venda_item: linha.valor_venda_item,
            custo_venda_item: linha.custo_venda_item,
        });
    }

    return [...vendas.values()];
};

const CONDICOES_FILTRO = (filtros: FiltroVendas) => {
    const condicoes: string[] = [];
    const parametros: (string | number)[] = [];

    if (filtros.data_de) {
        condicoes.push("v.data_venda >= ?");
        parametros.push(filtros.data_de);
    }
    if (filtros.data_ate) {
        // Dia seguinte em vez de "<=": data_venda é datetime, e comparar com a data pura deixaria
        // de fora tudo que foi vendido depois da meia-noite do último dia do período — inclusive a
        // lista de pedidos de um único dia, que voltaria vazia. Mesma regra do financeiro.
        condicoes.push("v.data_venda < date_add(?, interval 1 day)");
        parametros.push(filtros.data_ate);
    }
    if (filtros.status) {
        condicoes.push("v.status_venda = ?");
        parametros.push(filtros.status);
    }
    if (filtros.id_anuncio) {
        condicoes.push("a.id_anuncio = ?");
        parametros.push(filtros.id_anuncio);
    }
    if (filtros.id_produto) {
        condicoes.push("ai.id_produto = ?");
        parametros.push(filtros.id_produto);
    }
    if (filtros.id_familia) {
        condicoes.push("p.id_familia = ?");
        parametros.push(filtros.id_familia);
    }
    if (filtros.busca?.trim()) {
        const termo = `%${filtros.busca.trim()}%`;
        condicoes.push("(v.cod_venda like ? or p.nome_produto like ? or p.sku_produto like ? or ai.codigo_anuncio_item like ? or a.titulo_anuncio like ?)");
        parametros.push(termo, termo, termo, termo, termo);
    }

    return { where: condicoes.length ? `where ${condicoes.join(" and ")}` : "", parametros };
};

// Lista vendas para consulta (tela /vendas e a lista de "vendas usadas no cálculo" do /financeiro).
// Uma linha por venda_item, já com o vínculo até anúncio e produto — é o formato que as duas telas
// consomem, e agrupar por venda de novo no front seria refazer o join que o banco já fez.
export const listarVendas = async (filtros: FiltroVendas): Promise<VendaDetalhe[]> => {
    const { where, parametros } = CONDICOES_FILTRO(filtros);

    const linhas = (await db.query(
        `${SELECT_VENDA_ITENS} ${where} order by v.data_venda desc, v.id_venda desc`,
        parametros,
    )) as LinhaVenda[];

    return agruparLinhasEmVendas(linhas);
};

export const buscarVendaDetalhe = async (id: number | string): Promise<VendaDetalhe> => {
    const linhas = (await db.query(
        `${SELECT_VENDA_ITENS} where v.id_venda = ?`,
        [id],
    )) as LinhaVenda[];

    if (!linhas[0]) {
        throw { status: 404, message: "Venda não encontrada" } as ErroController;
    }

    return agruparLinhasEmVendas(linhas)[0];
};
