import { db } from "../utils/banco.js";
import { GradeMercadoLivre, LinhaGradeMercadoLivre } from "../models/mercadoLivre.js";
import {
    atualizarAnuncioMercadoLivre,
    buscarAnuncioMercadoLivre,
    renomearFamiliaUserProductsML,
    atualizarDescricaoMercadoLivre,
    buscarAnunciosEmLoteMercadoLivre,
    buscarPrecoPadraoMercadoLivre,
    buscarAtributosCategoriaMercadoLivre,
    buscarDominioCategoriaMercadoLivre,
    buscarFichaGradeMercadoLivre,
    buscarGradeMercadoLivrePorId,
    acrescentarLinhaGradeMercadoLivre,
    buscarGradesMercadoLivre,
    criarGradeMercadoLivre,
    excluirGradeMercadoLivre,
    excluirAnuncioMercadoLivre,
    buscarDescricaoMercadoLivre,
    buscarConfiguracaoMercadoLivre,
    buscarFreteVendedorMercadoLivre,
    buscarTarifaMercadoLivre,
    criarAnuncioMercadoLivre,
    validarAnuncioMercadoLivre,
    listarAnunciosMercadoLivre,
    obterTokenAcessoMercadoLivre,
    buscarUsuarioMercadoLivre,
    extrairAvisosMercadoLivre,
    isAvisoDePrecoNaoAplicado,
    AnuncioML,
    AvisoMercadoLivre,
} from "../utils/mercadoLivre.js";
import { Anuncio, AnuncioComItens, AnuncioItem, AnuncioListagem, CriacaoAnuncioFamilia, CriacaoAnuncioProduto, EdicaoAnuncio, EdicaoAnuncioItem, EdicaoImagem, ImagemAnuncio, ResultadoEdicaoAnuncio, ResultadoSincronizacao, StatusAnuncioItemLocal, StatusAnuncioLocal } from "../models/anuncios.js";
import { ErroController } from "../models/utils.js";
import { atualizarDadosParaAnuncio, buscarAtributosProdutoML, buscarProdutoParaAnuncio } from "./produtos.js";
import { exigirDadosFiscais } from "./fiscal.js";
import { obterModoHomologacaoML } from "./configuracao.js";
import { CAMPANHAS_ATIVAS } from "../models/promocoes.js";

// Em modo homologação a criação não produz anúncio nenhum — nem no ML nem no banco —, então não
// há AnuncioComItens para devolver. A união obriga quem chama a decidir o que fazer nos dois casos,
// em vez de devolver um anúncio falso que o resto do sistema trataria como real.
// Fora da homologação a criação devolve o anúncio criado mais os avisos que o POST /items/validate
// levantou: causas de "type": "warning" não impedem a publicação, mas dizem o que o ML mudou por
// conta própria (frete grátis obrigatório, atributo ignorado) — coisas que o usuário precisa ver.
export type ResultadoCriacaoAnuncio =
    | (AnuncioComItens & { avisos?: string[] })
    | { homologacao: true; mensagem: string }
    | { validacao: true; avisos: string[] };

// Passada de validação sob demanda: a tela de configuração do anúncio pede a mesma checagem que a
// publicação faz (obrigatórios da categoria, SKU, estoque e o POST /items/validate do ML) antes de
// deixar avançar para a revisão. É a MESMA função da criação, com uma saída antecipada — duplicar o
// caminho faria a tela aprovar um payload que a publicação depois recusaria.
export type OpcoesCriacaoAnuncio = { somenteValidar?: boolean };

const LOTE_ML = 20;

// Prefixo do codigo_anuncio de um anúncio-pai que agrupa variações publicadas como MLBs separados,
// ligados pelo family_id do ML. Ex.: "FAM-524338486650312". Diferencia do anúncio único, cujo
// codigo_anuncio é o próprio MLB. Membros desse grupo têm codigo_anuncio_item = MLB real.
const PREFIXO_FAMILIA = "FAM-";

// Anúncio local que agrupa MLBs separados pelo family_id (variações de tamanho/cor publicadas como
// anúncios distintos no ML). Detectado pelo prefixo no codigo_anuncio.
export const isAnuncioFamilia = (codigoAnuncio: string): boolean => codigoAnuncio.startsWith(PREFIXO_FAMILIA);

// O codigo_anuncio_item de um membro de família é o próprio MLB (ex.: "MLB4514374795").
// Exportado para o controller reaproveitar na busca de detalhe (multiget único).
export const isCodigoMLB = (codigoItem: string): boolean => /^MLB\d+$/i.test(codigoItem);

// IDs de atributos do ML usados para nomear cada variação (tamanho/cor).
const obterValorAtributo = (anuncio: AnuncioML, id: string): string | null =>
    anuncio.attributes?.find((a) => a.id === id)?.value_name ?? null;

// Nome da variação = o title do membro no ML ("Calças Jeans Azul 44"), que é o que o comprador vê:
// o ML o recompõe sozinho a partir do family_name + atributos de variação. Antes era montado como
// "Cor: Azul / Tamanho: 44", que nunca acompanhava a renomeação do anúncio. Cor e tamanho continuam
// separados em atributos_anuncio_item (montarAtributosVariacao), que é de onde a tela tira os selos.
const montarNomeVariacaoFamilia = (anuncio: AnuncioML): string => anuncio.title;

// Guia de tamanhos publicado, lido do próprio anúncio no ML (SIZE_GRID_ID no item e
// SIZE_GRID_ROW_ID na variação). É o único caminho para anúncio importado: ele não tem produto
// cadastrado, então não há categoria, gênero nem preferência local de onde deduzir a tabela.
const gradePublicadaML = (anuncio: AnuncioML) => ({
    codigo_grade_ml: obterValorAtributo(anuncio, "SIZE_GRID_ID"),
    codigo_linha_grade_ml: obterValorAtributo(anuncio, "SIZE_GRID_ROW_ID"),
});

// Subconjunto de atributos de variação guardado em anuncio_item.atributos_anuncio_item (JSON).
const montarAtributosVariacao = (anuncio: AnuncioML): Record<string, string> | null => {
    const atributos: Record<string, string> = {};
    for (const id of ["SIZE", "COLOR", "MAIN_COLOR", "GENDER"]) {
        const valor = obterValorAtributo(anuncio, id);
        if (valor) atributos[id] = valor;
    }
    return Object.keys(atributos).length > 0 ? atributos : null;
};

// JSON de variação (SIZE, COLOR, MAIN_COLOR, GENDER) quando o ML não devolve a ficha no PUT:
// sai dos valores que foram enviados.
const montarAtributosVariacaoDeValores = (valores: { codigo_atributo_ml: string; valor: string }[]): Record<string, string> | null => {
    const atributos: Record<string, string> = {};
    for (const id of ["SIZE", "COLOR", "MAIN_COLOR", "GENDER"]) {
        const valor = valores.find((v) => v.codigo_atributo_ml === id)?.valor;
        if (valor) atributos[id] = valor;
    }
    return Object.keys(atributos).length > 0 ? atributos : null;
};

// Atributo como vai no payload do ML: pelo nome do valor ou pelo id do valor da lista fechada.
type AtributoPayloadML = { id: string; value_name: string } | { id: string; value_id: string };

// Junta atributos num array só, sem repetir id: os fixos que mudaram e os de variação são de
// naturezas diferentes, mas o ML quer um array só no PUT.
const juntarAtributos = (...listas: AtributoPayloadML[][]): AtributoPayloadML[] => {
    const mapa = new Map<string, AtributoPayloadML>();
    for (const lista of listas) {
        for (const atributo of lista) mapa.set(atributo.id, atributo);
    }
    return [...mapa.values()];
};

// Status do anúncio-pai derivado dos membros: ativo se algum ativo, senão pausado se algum pausado.
const statusAgregadoFamilia = (membros: AnuncioML[]): StatusAnuncioLocal => {
    const statuses = membros.map((m) => normalizarStatusML(m.status));
    if (statuses.includes("ativo")) return "ativo";
    if (statuses.includes("pausado")) return "pausado";
    if (statuses.includes("em_analise")) return "em_analise";
    return "encerrado";
};

// Agrupa uma lista por uma chave derivada de cada item.
const agruparPor = (lista: AnuncioML[], chave: (a: AnuncioML) => string): Map<string, AnuncioML[]> => {
    const mapa = new Map<string, AnuncioML[]>();
    for (const item of lista) {
        const k = chave(item);
        const grupo = mapa.get(k);
        if (grupo) grupo.push(item);
        else mapa.set(k, [item]);
    }
    return mapa;
};

// Quantidade de valores distintos (não nulos) de um atributo entre os membros.
const distintos = (membros: AnuncioML[], id: string): number => {
    const valores = new Set<string>();
    for (const m of membros) {
        const v = obterValorAtributo(m, id);
        if (v) valores.add(v);
    }
    return valores.size;
};

// (A) Família é variação REAL só se os membros diferem em SIZE e/ou COLOR (2+ valores distintos).
// Caso contrário é duplicação/republicação do mesmo produto (mesmo SKU/catálogo), não variação.
const isFamiliaVariacao = (membros: AnuncioML[]): boolean =>
    distintos(membros, "SIZE") >= 2 ||
    distintos(membros, "COLOR") >= 2 ||
    distintos(membros, "MAIN_COLOR") >= 2;

// (B) Chave de deduplicação de anúncios repetidos: produto de catálogo, senão GTIN, senão o MLB.
const chaveDedup = (anuncio: AnuncioML): string =>
    anuncio.catalog_product_id || obterValorAtributo(anuncio, "GTIN") || anuncio.id;

// Combinação cor/tamanho — deduplica membros repetidos da MESMA variação dentro de uma família real.
const chaveVariacao = (anuncio: AnuncioML): string =>
    `${obterValorAtributo(anuncio, "COLOR") ?? obterValorAtributo(anuncio, "MAIN_COLOR") ?? ""}|${obterValorAtributo(anuncio, "SIZE") ?? ""}`;

// Escolhe o anúncio canônico entre duplicados: prioriza status ativo, depois o MLB mais novo (id maior).
const escolherCanonico = (membros: AnuncioML[]): AnuncioML => {
    const peso = (s: string) => (s === "active" ? 2 : s === "paused" ? 1 : 0);
    return [...membros].sort((a, b) => {
        const d = peso(b.status) - peso(a.status);
        if (d !== 0) return d;
        return Number(b.id.replace(/\D/g, "")) - Number(a.id.replace(/\D/g, ""));
    })[0];
};

// O ML tem mais status do que a tela mostra: "under_review" é o anúncio recém-publicado que a
// plataforma ainda não liberou (conta nova, conta de teste, item com pendência). Tratar isso como
// "encerrado" — o que acontecia antes — sumia o anúncio da listagem logo depois de publicado, e o
// vendedor acreditava que a publicação tinha falhado. Agora vira "em_analise": continua visível na
// listagem e pode ser encerrado.
// Os demais (inactive, payment_required) realmente não são anúncios em venda: encerrado.
const normalizarStatusML = (status: string): StatusAnuncioLocal => {
    if (status === "active") return "ativo";
    if (status === "paused") return "pausado";
    if (status === "under_review") return "em_analise";
    return "encerrado";
};

// Versão para o item (variação/membro): o item nunca é "rascunho" — só nasce publicado.
const normalizarStatusItemML = (status: string): StatusAnuncioItemLocal => {
    const normalizado = normalizarStatusML(status);
    return normalizado === "rascunho" ? "ativo" : normalizado;
};

// Mapeia status local para o valor aceito pela API do ML (lowercase, case sensitive).
const STATUS_LOCAL_PARA_ML: Record<"ativo" | "pausado" | "encerrado", "active" | "paused" | "closed"> = {
    ativo: "active",
    pausado: "paused",
    encerrado: "closed",
};

// O id de variação do ML fica embutido em codigo_anuncio_item como "{MLB}-VAR-{id}".
// Itens sem variação usam o sufixo "-UNICO" e não têm id de variação.
const extrairIdVariacaoML = (codigoItem: string): number | null => {
    const match = codigoItem.match(/-VAR-(\d+)$/);
    return match ? Number(match[1]) : null;
};

// No MLB, gold_special é o Clássico e gold_pro o Premium (GET /sites/MLB/listing_types, conferido
// em 06/10/2026). Antes gold_special caía em "premium": o anúncio publicado como Clássico estava
// certo no ML, mas a sincronização de volta (webhook items) o regravava como Premium na tela.
const normalizarTipoAnuncio = (listingType: string): "classico" | "premium" => {
    return listingType === "gold_pro" || listingType === "gold_premium" ? "premium" : "classico";
};

// Converte thumbnail do ML para URL HTTPS em tamanho maior (substitui -I por -O).
const normalizarThumbnailML = (thumbnail: string): string => {
    return thumbnail.replace(/-I\.jpg$/, "-O.jpg").replace(/^http:/, "https:");
};

// Extrai a galeria completa de um anúncio do ML (não só a capa), em HTTPS e tamanho cheio (-O).
// Sem pictures, cai na thumbnail. Mantém a ordem do ML (índice 0 = capa).
const extrairFotosML = (anuncio: AnuncioML): string[] => {
    const urls = (anuncio.pictures ?? [])
        .map((p) => p.secure_url || p.url || "")
        .filter((u) => u.length > 0)
        .map((u) => u.replace(/^http:/, "https:"));
    if (urls.length > 0) return urls;
    return anuncio.thumbnail ? [normalizarThumbnailML(anuncio.thumbnail)] : [];
};

// Regrava a galeria do item com TODAS as fotos do ML, na ordem (0 = capa). Substitui o conteúdo
// anterior para refletir adições/remoções/reordenação feitas no ML.
const sincronizarImagensItem = async (idAnuncioItem: number, urls: string[]) => {
    if (urls.length === 0) return;
    await db.query(`delete from imagem where id_anuncio_item = ?`, [idAnuncioItem]);
    for (let i = 0; i < urls.length; i++) {
        await db.query(
            `insert into imagem (id_anuncio_item, url_imagem, ordem_exibicao_imagem) values (?, ?, ?)`,
            [idAnuncioItem, urls[i], i],
        );
    }
};

export const listarAnunciosLocais = async (): Promise<AnuncioListagem[]> => {
    const linhas = (await db.query(
        `select
            a.id_anuncio,
            a.codigo_anuncio,
            a.titulo_anuncio,
            a.tipo_anuncio,
            a.status_anuncio,
            a.permalink_anuncio,
            a.tipo_origem_anuncio,
            a.id_familia,
            f.nome_familia,
            a.id_produto,
            p.nome_produto,
            min(ai.valor_venda_anuncio_item) as preco_minimo,
            max(ai.valor_venda_anuncio_item) as preco_maximo,
            -- Preço que o comprador paga hoje: o promocional quando o item está numa promoção em
            -- vigor (#51). A margem da tela é calculada sobre ele, não sobre o preço cheio.
            min(coalesce(promo.preco_promocional, ai.valor_venda_anuncio_item)) as preco_vigente_minimo,
            max(coalesce(promo.preco_promocional, ai.valor_venda_anuncio_item)) as preco_vigente_maximo,
            count(promo.preco_promocional) as itens_em_promocao,
            coalesce(sum(ai.quantidade_anuncio_item), 0) as quantidade_total,
            count(ai.id_anuncio_item) as total_itens,
            -- Conta variações: itens "-VAR-" (variação nativa do ML) e membros de família (MLBs
            -- separados, codigo = próprio MLB); exclui apenas o item "-UNICO" do anúncio simples.
            coalesce(sum(case when ai.codigo_anuncio_item like '%-UNICO' then 0 else 1 end), 0) as total_variacoes,
            -- Custo dos produtos vinculados ao anúncio. custo_produto é not null com default 0,
            -- e 0 aqui significa "nunca informado", não "de graça" — por isso o nullif: um custo
            -- zerado não pode virar lucro de 100% na listagem.
            min(nullif(pr.custo_produto, 0)) as custo_minimo,
            max(nullif(pr.custo_produto, 0)) as custo_maximo,
            count(nullif(pr.custo_produto, 0)) as itens_com_custo,
            -- Itens que apontam para um produto do sistema: separa "anúncio sem vínculo nenhum"
            -- (não há custo a cobrar) de "vinculado, mas com custo em branco" (a tela avisa).
            count(ai.id_produto) as itens_com_produto,
            -- Itens com produto do sistema sem NCM ou origem: o Faturador não emitiria a nota da
            -- primeira venda. A tela avisa e abre o formulário fiscal (#61).
            coalesce(sum(case when ai.id_produto is not null
                and (pr.ncm_produto is null or pr.ncm_produto = '' or pr.origem_produto is null)
                then 1 else 0 end), 0) as itens_fiscal_pendente,
            -- Categoria de um dos produtos vinculados: a tarifa do ML varia por categoria, e sem
            -- ela a margem exibida seria a de uma categoria genérica.
            min(pr.id_categoria) as id_categoria,
            -- Custo estimado: média ponderada do custo que a tela do Financeiro atribuiu às vendas
            -- deste anúncio quando ele não tem produto vinculado (regra de custo zero ou de lucro
            -- alvo). Não é custo de cadastro — a listagem mostra marcado como estimativa, porque
            -- confundir os dois faria passar por medido um número que foi arbitrado.
            (
                select sum(vi.custo_venda_item) / nullif(sum(vi.quantidade_venda_item), 0)
                from venda_item vi
                join anuncio_item ai3 on ai3.id_anuncio_item = vi.id_anuncio_item
                where ai3.id_anuncio = a.id_anuncio
                  and ai3.id_produto is null
                  and vi.custo_venda_item is not null
            ) as custo_estimado,
            -- Pedidos distintos com venda ligada ao anúncio. Modo o modal de Excluir: com venda,
            -- o anúncio sai só do ML e o registro local fica como histórico (FK restrict).
            (
                select count(distinct vi.id_venda)
                from venda_item vi
                join anuncio_item ai4 on ai4.id_anuncio_item = vi.id_anuncio_item
                where ai4.id_anuncio = a.id_anuncio
            ) as vendas_anuncio,
            (
                select img.url_imagem
                from anuncio_item ai2
                join imagem img on img.id_anuncio_item = ai2.id_anuncio_item
                where ai2.id_anuncio = a.id_anuncio
                order by ai2.id_anuncio_item asc, img.ordem_exibicao_imagem asc
                limit 1
            ) as thumbnail
        from anuncio a
        left join familia f on f.id_familia = a.id_familia
        left join produto p on p.id_produto = a.id_produto
        left join anuncio_item ai on ai.id_anuncio = a.id_anuncio
        left join produto pr on pr.id_produto = ai.id_produto
        -- Promoção é do MLB, e o MLB do item é o prefixo do código ("MLB...-UNICO", "-VAR-"). Se o
        -- item estiver em duas ao mesmo tempo, vale o menor preço — é o que o ML cobra.
        left join (
            select codigo_item_ml, min(preco_promocao_anuncio) as preco_promocional
            from promocao_anuncio
            where status_promocao_anuncio = 'ativo' and preco_promocao_anuncio is not null and ${CAMPANHAS_ATIVAS}
            group by codigo_item_ml
        ) promo on promo.codigo_item_ml = regexp_substr(ai.codigo_anuncio_item, '^MLB[0-9]+')
        -- Arquivados (excluídos do ML com venda registrada) são histórico: aparecem no financeiro
        -- pelas vendas, não na listagem de anúncios.
        where a.arquivado_anuncio = false
        group by a.id_anuncio
        order by a.id_anuncio desc`,
    )) as AnuncioListagem[];

    return linhas;
};

export const buscarVinculosDisponiveis = async () => {
    const familias = (await db.query(
        `select id_familia, nome_familia from familia order by nome_familia`,
    )) as { id_familia: number; nome_familia: string }[];

    const produtos = (await db.query(
        `select id_produto, nome_produto, sku_produto from produto where id_familia is null order by nome_produto`,
    )) as { id_produto: number; nome_produto: string; sku_produto: string }[];

    return { familias, produtos };
};

export const vincularAnuncio = async (
    idAnuncio: number,
    tipo: "familia" | "produto" | "desvincular",
    idVinculo: number | null,
) => {
    let resultado: { affectedRows: number | bigint };
    if (tipo === "familia") {
        resultado = (await db.query(
            `update anuncio set id_familia = ?, id_produto = null where id_anuncio = ?`,
            [idVinculo, idAnuncio],
        )) as { affectedRows: number | bigint };
    } else if (tipo === "produto") {
        resultado = (await db.query(
            `update anuncio set id_produto = ?, id_familia = null where id_anuncio = ?`,
            [idVinculo, idAnuncio],
        )) as { affectedRows: number | bigint };
    } else {
        resultado = (await db.query(
            `update anuncio set id_familia = null, id_produto = null where id_anuncio = ?`,
            [idAnuncio],
        )) as { affectedRows: number | bigint };
    }
    if (Number(resultado.affectedRows) === 0) {
        throw { status: 404, message: "Anúncio não encontrado" };
    }

    // Custo da venda e baixa de estoque chegam ao produto por anuncio_item.id_produto, não pela
    // raiz do anúncio. Anúncio importado de item único acompanha o vínculo; com mais de um item não
    // há como saber qual produto é de qual variação, e o vínculo segue só na raiz.
    const itens = (await db.query(
        `select ai.id_anuncio_item from anuncio_item ai
         join anuncio a on a.id_anuncio = ai.id_anuncio
         where a.id_anuncio = ? and a.tipo_origem_anuncio = 'importado'`,
        [idAnuncio],
    )) as { id_anuncio_item: number }[];
    if (itens.length !== 1) return;

    const idProduto = tipo === "produto" ? idVinculo : null;
    await db.query(`update anuncio_item set id_produto = ? where id_anuncio_item = ?`, [idProduto, itens[0].id_anuncio_item]);
    if (idProduto) {
        // Vendas antigas sem custo passam a ter o do produto (0 = nunca informado, não preenche).
        await db.query(
            `update venda_item vi join produto p on p.id_produto = ?
             set vi.custo_venda_item = round(p.custo_produto * vi.quantidade_venda_item, 2)
             where vi.id_anuncio_item = ? and vi.custo_venda_item is null and p.custo_produto > 0`,
            [idProduto, itens[0].id_anuncio_item],
        );
    }
};

// Upsert de um anuncio_item; retorna o id (novo ou existente) para sincronizar a imagem.
const upsertAnuncioItem = async (
    idAnuncio: number,
    codigoItem: string,
    nomeItem: string | null,
    valor: number,
    quantidade: number,
    status: StatusAnuncioItemLocal,
    atributos: Record<string, string> | null,
    permalink: string | null,
    // Guia de tamanhos que o anúncio usa no ML. Anúncio importado não tem produto nem família aqui,
    // então não há preferência a consultar: o que vale é o que o próprio ML devolve. Sem isto a
    // tela mostraria "sem tabela" para uma calça que tem tabela no ML.
    grade: { codigo_grade_ml: string | null; codigo_linha_grade_ml: string | null } = {
        codigo_grade_ml: null,
        codigo_linha_grade_ml: null,
    },
): Promise<number | undefined> => {
    const resultadoItem = (await db.query(
        `insert into anuncio_item (
            id_anuncio, id_produto, codigo_anuncio_item, nome_anuncio_item,
            valor_venda_anuncio_item, quantidade_anuncio_item, status_anuncio_item, atributos_anuncio_item,
            permalink_anuncio_item, codigo_grade_ml, codigo_linha_grade_ml
        ) values (?, null, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        on duplicate key update
            nome_anuncio_item = values(nome_anuncio_item),
            valor_venda_anuncio_item = values(valor_venda_anuncio_item),
            quantidade_anuncio_item = values(quantidade_anuncio_item),
            status_anuncio_item = values(status_anuncio_item),
            atributos_anuncio_item = values(atributos_anuncio_item),
            permalink_anuncio_item = values(permalink_anuncio_item),
            codigo_grade_ml = values(codigo_grade_ml),
            codigo_linha_grade_ml = values(codigo_linha_grade_ml)`,
        [idAnuncio, codigoItem, nomeItem, valor, quantidade, status, atributos ? JSON.stringify(atributos) : null, permalink,
         grade.codigo_grade_ml, grade.codigo_linha_grade_ml],
    )) as { insertId: number };

    return resultadoItem.insertId || (await db.query(
        `select id_anuncio_item from anuncio_item where id_anuncio = ? and codigo_anuncio_item = ?`,
        [idAnuncio, codigoItem],
    ) as { id_anuncio_item: number }[])[0]?.id_anuncio_item;
};

// Remove itens que existiam antes mas não vieram no payload atual do ML (ex.: anúncio que mudou de
// "-UNICO" para variações, ou membro de família que saiu do grupo).
const removerItensOrfaos = async (idAnuncio: number, codigosAtuais: string[]) => {
    if (codigosAtuais.length === 0) return;
    const placeholders = codigosAtuais.map(() => "?").join(", ");
    // Item com venda fica (venda_item aponta para ele com on delete restrict — o delete abortava a
    // sincronização inteira) e passa a encerrado.
    await db.query(
        `delete from anuncio_item where id_anuncio = ? and codigo_anuncio_item not in (${placeholders})
           and not exists (select 1 from venda_item vi where vi.id_anuncio_item = anuncio_item.id_anuncio_item)`,
        [idAnuncio, ...codigosAtuais],
    );
    await db.query(
        `update anuncio_item set status_anuncio_item = 'encerrado', quantidade_anuncio_item = 0
         where id_anuncio = ? and codigo_anuncio_item not in (${placeholders})`,
        [idAnuncio, ...codigosAtuais],
    );
};

// Upsert do anúncio (pai ou único); preserva vínculos manuais (id_familia/id_produto) ao atualizar.
// Retorna o id e se foi inserido (para contabilizar inseridos/atualizados).
const upsertAnuncio = async (
    codigoAnuncio: string,
    titulo: string,
    tipo: "classico" | "premium",
    status: StatusAnuncioLocal,
    permalink: string | null,
    descricao: string | null,
): Promise<{ idAnuncio: number; inserido: boolean }> => {
    const existentes = (await db.query(
        `select id_anuncio from anuncio where codigo_anuncio = ?`,
        [codigoAnuncio],
    )) as { id_anuncio: number }[];

    if (existentes.length > 0) {
        const idAnuncio = existentes[0].id_anuncio;
        await db.query(
            `update anuncio set titulo_anuncio = ?, tipo_anuncio = ?, status_anuncio = ?, permalink_anuncio = ?, descricao_anuncio = ?
             where id_anuncio = ?`,
            [titulo, tipo, status, permalink, descricao, idAnuncio],
        );
        return { idAnuncio, inserido: false };
    }

    const resultado = (await db.query(
        `insert into anuncio (
            tipo_origem_anuncio, id_familia, id_produto, codigo_anuncio,
            titulo_anuncio, tipo_anuncio, status_anuncio, permalink_anuncio, descricao_anuncio
        ) values ('importado', null, null, ?, ?, ?, ?, ?, ?)`,
        [codigoAnuncio, titulo, tipo, status, permalink, descricao],
    )) as { insertId: number };
    return { idAnuncio: resultado.insertId, inserido: true };
};

// Persiste um anúncio do ML com variações NATIVAS: um anuncio_item "-VAR-{id}" por variação,
// todos compartilhando a galeria do anúncio (o ML não guarda fotos por variação nesse formato).
const persistirAnuncioComVariacoes = async (accessToken: string, anuncio: AnuncioML) => {
    const status = normalizarStatusML(anuncio.status);
    const fotos = extrairFotosML(anuncio);
    const descricao = await buscarDescricaoMercadoLivre(accessToken, anuncio.id);
    const { idAnuncio, inserido } = await upsertAnuncio(
        anuncio.id, anuncio.title, normalizarTipoAnuncio(anuncio.listing_type_id), status, anuncio.permalink, descricao || null,
    );

    const precoPadrao = await buscarPrecoPadraoMercadoLivre(accessToken, anuncio);
    const codigos: string[] = [];
    for (const variacao of anuncio.variations) {
        const codigoItem = `${anuncio.id}-VAR-${variacao.id}`;
        codigos.push(codigoItem);
        const nomeItem = variacao.attribute_combinations.map((a) => `${a.name}: ${a.value_name}`).join(" / ");
        // Formato com "variations": a grade é do anúncio, e a linha de cada variação não vem nesta
        // resposta — fica só o código da tabela, que já é o que a tela precisa mostrar.
        const idItem = await upsertAnuncioItem(
            idAnuncio, codigoItem, nomeItem, variacao.price ?? precoPadrao, variacao.available_quantity, normalizarStatusItemML(anuncio.status), null, anuncio.permalink,
            { codigo_grade_ml: gradePublicadaML(anuncio).codigo_grade_ml, codigo_linha_grade_ml: null },
        );
        if (idItem) await sincronizarImagensItem(idItem, fotos);
    }
    await removerItensOrfaos(idAnuncio, codigos);

    return { idAnuncio, inserido };
};

// Persiste um anúncio-pai de família (2+ MLBs ligados pelo family_id): um anuncio_item por MLB
// membro, cada um com sua própria galeria.
const persistirAnuncioFamilia = async (accessToken: string, familyId: string, membros: AnuncioML[]) => {
    const status = statusAgregadoFamilia(membros);
    const principal = escolherCanonico(membros);
    // O título local é o family_name da família do código do pai (FAM-{family_id}). Se algum membro
    // ficou numa família User Product diferente do ML (atributos fixos divergentes — seção 6 da
    // referência), o family_name dele não é o nome do grupo e não deve batizar o registro local.
    const titular = membros.find((m) => String(m.family_id) === familyId) ?? principal;
    const titulo = titular.family_name || titular.title;
    const descricao = await buscarDescricaoMercadoLivre(accessToken, principal.id);
    const { idAnuncio, inserido } = await upsertAnuncio(
        `${PREFIXO_FAMILIA}${familyId}`, titulo, normalizarTipoAnuncio(principal.listing_type_id), status, principal.permalink, descricao || null,
    );

    const codigos: string[] = [];
    for (const membro of membros) {
        codigos.push(membro.id);
        const idItem = await upsertAnuncioItem(
            idAnuncio, membro.id, montarNomeVariacaoFamilia(membro),
            await buscarPrecoPadraoMercadoLivre(accessToken, membro), membro.available_quantity, normalizarStatusItemML(membro.status),
            montarAtributosVariacao(membro), membro.permalink, gradePublicadaML(membro),
        );
        if (idItem) await sincronizarImagensItem(idItem, extrairFotosML(membro));
    }
    await removerItensOrfaos(idAnuncio, codigos);

    return { idAnuncio, inserido };
};

// Persiste um anúncio sem variação: um único anuncio_item "-UNICO".
const persistirAnuncioAvulso = async (accessToken: string, anuncio: AnuncioML) => {
    const status = normalizarStatusML(anuncio.status);
    const descricao = await buscarDescricaoMercadoLivre(accessToken, anuncio.id);
    const { idAnuncio, inserido } = await upsertAnuncio(
        anuncio.id, anuncio.title, normalizarTipoAnuncio(anuncio.listing_type_id), status, anuncio.permalink, descricao || null,
    );

    const codigoItem = `${anuncio.id}-UNICO`;
    const idItem = await upsertAnuncioItem(
        idAnuncio, codigoItem, null, await buscarPrecoPadraoMercadoLivre(accessToken, anuncio), anuncio.available_quantity,
        normalizarStatusItemML(anuncio.status), null, anuncio.permalink,
        gradePublicadaML(anuncio),
    );
    if (idItem) await sincronizarImagensItem(idItem, extrairFotosML(anuncio));
    await removerItensOrfaos(idAnuncio, [codigoItem]);

    return { idAnuncio, inserido };
};

export const sincronizarAnunciosML = async (
    onProgresso?: (feito: number, total: number) => void | Promise<void>,
): Promise<ResultadoSincronizacao> => {
    const accessToken = await obterTokenAcessoMercadoLivre();
    const usuario = await buscarUsuarioMercadoLivre(accessToken);
    const resultadoIds = await listarAnunciosMercadoLivre(accessToken, usuario.id);

    const ids: string[] = resultadoIds?.results ?? [];

    if (ids.length === 0) {
        return { inseridos: 0, atualizados: 0, total: 0 };
    }

    // Busca todos os anúncios (em lotes de 20) ANTES de agrupar: membros de uma mesma família podem
    // cair em lotes diferentes, então o agrupamento por family_id precisa da lista completa.
    const anuncios: AnuncioML[] = [];
    for (let i = 0; i < ids.length; i += LOTE_ML) {
        anuncios.push(...await buscarAnunciosEmLoteMercadoLivre(accessToken, ids.slice(i, i + LOTE_ML)));
    }

    // Separa quem tem variação NATIVA do ML (tratado individualmente, item "-VAR-id") de quem é
    // candidato a agrupamento por family_id (variações publicadas como MLBs separados).
    // Anúncio criado aqui mantém o agrupamento local. A busca não devolve encerrados, então uma
    // família que ficou com um membro só no ar seria reclassificada como avulso e nasceria um
    // segundo registro (importado, sem produto) para o mesmo MLB. Família local é ressincronizada
    // pelos próprios itens, e avulso local nunca entra em família.
    const locais = (await db.query(
        `select a.id_anuncio, a.codigo_anuncio, ai.codigo_anuncio_item
         from anuncio a left join anuncio_item ai on ai.id_anuncio = a.id_anuncio
         where a.tipo_origem_anuncio <> 'importado' and a.arquivado_anuncio = false`,
    )) as { id_anuncio: number; codigo_anuncio: string; codigo_anuncio_item: string | null }[];
    const familiasLocais = new Set<number>();
    const mlbsDeFamiliaLocal = new Set<string>();
    const avulsosLocais = new Set<string>();
    for (const l of locais) {
        if (!isAnuncioFamilia(l.codigo_anuncio)) avulsosLocais.add(l.codigo_anuncio);
        else if (l.codigo_anuncio_item && isCodigoMLB(l.codigo_anuncio_item)) {
            familiasLocais.add(l.id_anuncio);
            mlbsDeFamiliaLocal.add(l.codigo_anuncio_item);
        }
    }

    const comVariacaoNativa = anuncios.filter((a) => a.variations && a.variations.length > 0);
    const semVariacaoNativa = anuncios.filter((a) => (!a.variations || a.variations.length === 0) && !mlbsDeFamiliaLocal.has(a.id));

    // Agrupa por family_id. Nem toda família é variação: o ML usa o mesmo family_id para
    // republicações/duplicatas do mesmo produto (mesmo SKU/catálogo, sem SIZE/COLOR distinto).
    const porFamilyId = new Map<string, AnuncioML[]>();
    const avulsos: AnuncioML[] = [];
    for (const anuncio of semVariacaoNativa) {
        const familyId = anuncio.family_id != null && !avulsosLocais.has(anuncio.id) ? String(anuncio.family_id) : null;
        if (familyId) {
            const grupo = porFamilyId.get(familyId);
            if (grupo) grupo.push(anuncio);
            else porFamilyId.set(familyId, [anuncio]);
        } else {
            avulsos.push(anuncio);
        }
    }

    // Classifica cada family_id:
    //  (A) variação real (membros diferem em SIZE/COLOR) → vira anúncio-pai. Dentro dela, dedup por
    //      combinação cor/tamanho (mantém 1 MLB por variação).
    //  (B) não-variação → desmembra em avulsos, deduplicando republicações do mesmo produto
    //      (mesmo catálogo/GTIN) e mantendo só o canônico (ativo / MLB mais novo).
    const familias = new Map<string, AnuncioML[]>();
    for (const [familyId, membros] of porFamilyId) {
        if (membros.length >= 2 && isFamiliaVariacao(membros)) {
            const unicos = [...agruparPor(membros, chaveVariacao).values()].map(escolherCanonico);
            if (unicos.length >= 2) {
                familias.set(familyId, unicos);
                continue;
            }
            // Após dedup sobrou só 1 variação distinta → trata como individual.
            avulsos.push(...unicos);
            continue;
        }
        // (B) duplicatas/individuais: um canônico por produto (catálogo/GTIN).
        for (const dups of agruparPor(membros, chaveDedup).values()) {
            avulsos.push(escolherCanonico(dups));
        }
    }

    let inseridos = 0;
    let atualizados = 0;
    const contabilizar = (inserido: boolean) => { if (inserido) inseridos++; else atualizados++; };

    // Progresso: cada unidade processada (anúncio nativo, família ou avulso) avança a barra.
    // É a etapa mais lenta (1 requisição de descrição por unidade), então reflete bem o andamento.
    const totalUnidades = comVariacaoNativa.length + familias.size + avulsos.length;
    let feito = 0;
    const avancar = async () => { feito++; await onProgresso?.(feito, totalUnidades); };
    await onProgresso?.(0, totalUnidades);

    // 1) Anúncios com variação nativa do ML: um item "-VAR-id" por variação.
    for (const anuncio of comVariacaoNativa) {
        const { inserido } = await persistirAnuncioComVariacoes(accessToken, anuncio);
        contabilizar(inserido);
        await avancar();
    }

    // 2) Famílias (2+ MLBs): um anúncio-pai e um item por MLB (cada um é uma variação tamanho/cor).
    for (const [familyId, membros] of familias) {
        const { inserido } = await persistirAnuncioFamilia(accessToken, familyId, membros);
        contabilizar(inserido);
        await avancar();
    }

    // 3) Avulsos (sem variação nativa e sem família com 2+ membros): item único "-UNICO".
    for (const anuncio of avulsos) {
        const { inserido } = await persistirAnuncioAvulso(accessToken, anuncio);
        contabilizar(inserido);
        await avancar();
    }

    // 4) Famílias criadas aqui: pelos MLBs que o registro local já tem (inclusive os encerrados).
    for (const idAnuncio of familiasLocais) {
        try {
            await sincronizarAnuncioIndividual(idAnuncio);
            atualizados++;
        } catch (erro) {
            console.error(`Falha ao ressincronizar a família local #${idAnuncio}:`, erro);
        }
    }

    // Remove anúncios importados obsoletos: encerrados no ML ou que mudaram de forma de agrupamento
    // (ex.: MLB que era avulso e agora virou item de um pai "FAM-..."). Vínculos manuais em anúncios
    // não-importados não são afetados. anuncio_item cai em cascata.
    const codigosValidos = [
        ...comVariacaoNativa.map((a) => a.id),
        ...[...familias.keys()].map((f) => `${PREFIXO_FAMILIA}${f}`),
        ...avulsos.map((a) => a.id),
    ];
    if (codigosValidos.length > 0) {
        const placeholders = codigosValidos.map(() => "?").join(", ");
        // Anúncios com venda registrada ficam de fora da limpeza: eles são justamente os
        // encerrados que o /items/search não devolve mais e que só existem aqui porque uma venda os
        // trouxe (ver importarAnuncioVendidoML). Apagá-los tiraria a venda do financeiro — e nem
        // chegaria a acontecer, porque o cascade em anuncio_item esbarra no FK de venda_item.
        await db.query(
            `delete from anuncio
             where tipo_origem_anuncio = 'importado'
               and codigo_anuncio not in (${placeholders})
               and not exists (
                   select 1 from venda_item vi
                   join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
                   where ai.id_anuncio = anuncio.id_anuncio
               )`,
            codigosValidos,
        );

        // Os que a limpeza poupou (importados com venda que a busca não devolveu, em geral encerrados)
        // nunca eram relidos: ficavam com o status de quando foram gravados — "ativo" com estoque 0
        // depois que as vendas baixavam a quantidade. O multiget do ressincronizar traz encerrados.
        const congelados = (await db.query(
            `select id_anuncio from anuncio
             where tipo_origem_anuncio = 'importado' and codigo_anuncio not in (${placeholders})`,
            codigosValidos,
        )) as { id_anuncio: number }[];
        const totalComCongelados = totalUnidades + congelados.length;
        for (const { id_anuncio } of congelados) {
            try {
                await sincronizarAnuncioIndividual(id_anuncio);
                atualizados++;
            } catch (erro) {
                console.error(`Falha ao reler no ML o anúncio importado #${id_anuncio}:`, erro);
            }
            feito++;
            await onProgresso?.(feito, totalComCongelados);
        }
    }

    return { inseridos, atualizados, total: inseridos + atualizados };
};

// Importa um único anúncio do ML sob demanda, disparado por uma venda dele. Existe porque o
// GET /users/{id}/items/search não devolve anúncios encerrados (nesta conta, status=closed volta
// zero resultados), então a maior parte dos pedidos históricos aponta para MLBs que a sincronização
// de anúncios nunca traz. Sem isso a venda chegaria sem nada a que se ligar e seria descartada —
// era o motivo de o financeiro enxergar só uma pequena parte das vendas.
export const importarAnuncioVendidoML = async (codigoMLB: string): Promise<boolean> => {
    const accessToken = await obterTokenAcessoMercadoLivre();
    const [anuncio] = await buscarAnunciosEmLoteMercadoLivre(accessToken, [codigoMLB]);
    if (!anuncio) return false;

    // Sem agrupamento por família aqui: o pai só faria sentido com todos os membros em mãos, e o
    // que interessa é existir o item que a venda referencia. Se a sincronização completa rodar
    // depois e reagrupar esse MLB, o upsert por código cuida da migração.
    if (anuncio.variations && anuncio.variations.length > 0) {
        await persistirAnuncioComVariacoes(accessToken, anuncio);
    } else {
        await persistirAnuncioAvulso(accessToken, anuncio);
    }

    return true;
};

// ======================= DETALHE / EDIÇÃO =======================

// Retorna um anúncio local com seus itens (variações) para preencher a tela de edição.
export const buscarAnuncioDetalhe = async (idAnuncio: number): Promise<AnuncioComItens> => {
    const anuncios = (await db.query(
        `select
            id_anuncio, tipo_origem_anuncio, id_familia, id_produto, codigo_anuncio,
            titulo_anuncio, tipo_anuncio, descricao_anuncio, status_anuncio, permalink_anuncio
        from anuncio where id_anuncio = ?`,
        [idAnuncio],
    )) as Anuncio[];

    const anuncio = anuncios[0];
    if (!anuncio) {
        throw { status: 404, message: "Anúncio não encontrado" };
    }

    const itensBrutos = (await db.query(
        `select
            ai.id_anuncio_item, ai.id_anuncio, ai.id_produto, ai.codigo_anuncio_item,
            ai.nome_anuncio_item, ai.valor_venda_anuncio_item, ai.quantidade_anuncio_item,
            ai.status_anuncio_item, ai.atributos_anuncio_item, ai.permalink_anuncio_item,
            ai.codigo_grade_ml, ai.codigo_linha_grade_ml
        from anuncio_item ai
        where ai.id_anuncio = ?
        order by ai.id_anuncio_item asc`,
        [idAnuncio],
    )) as AnuncioItem[];

    // Galeria: cada item tem a sua própria (é assim que o ML modela — o anúncio-pai não tem
    // imagens, quem tem são os MLBs/variações). Nada de deduplicar entre itens: duas variações
    // podem legitimamente usar a mesma foto, e fundir tudo numa lista só foi o bug relatado —
    // a tela mostrava a foto de uma variação como se fosse de todas.
    const imagensBrutas = itensBrutos.length > 0
        ? ((await db.query(
            `select img.id_imagem, img.url_imagem, img.ordem_exibicao_imagem, img.id_anuncio_item
             from imagem img
             join anuncio_item ai on ai.id_anuncio_item = img.id_anuncio_item
             where ai.id_anuncio = ?
             order by img.id_anuncio_item asc, img.ordem_exibicao_imagem asc, img.id_imagem asc`,
            [idAnuncio],
        )) as (ImagemAnuncio & { id_anuncio_item: number })[])
        : [];

    const imagensPorItem = new Map<number, ImagemAnuncio[]>();
    for (const img of imagensBrutas) {
        const lista = imagensPorItem.get(img.id_anuncio_item) ?? [];
        lista.push({ id_imagem: img.id_imagem, url_imagem: img.url_imagem, ordem_exibicao_imagem: lista.length });
        imagensPorItem.set(img.id_anuncio_item, lista);
    }

    const itens: AnuncioItem[] = itensBrutos.map((item) => ({
        ...item,
        imagens: imagensPorItem.get(item.id_anuncio_item) ?? [],
    }));

    return { ...anuncio, itens };
};

// Verifica no ML se o anúncio (ou, em anúncio de família, algum de seus MLBs membros/variações)
// já teve alguma venda. O que decide é ter MLB no ML, não a origem do registro: anúncios criados
// aqui (tipo_origem 'produto'/'familia') também são publicados no ML e guardam o MLB em
// codigo_anuncio — filtrar por "importado" devolvia falso para eles, e o código FAM- sem MLB
// válido não tem o que buscar. Não bloqueia mais o nome: no modelo User Products o que se edita é
// o family_name, e a renomeação pela página da família foi aceita pelo ML até com venda
// (21/10/2026, MLB5343179005, testado na conta real do projeto). O dado continua sendo exposto na
// tela (possui_venda_anuncio) porque muda o que ainda dá para mexer no anúncio.
// anunciosML: multiget já feito pelo chamador (p. ex. detalharAnuncio, que reaproveita a mesma
// busca para contar as famílias User Product do grupo); ausente, a busca é feita aqui.
export const anuncioPossuiVenda = async (detalhe: AnuncioComItens, anunciosML?: AnuncioML[]): Promise<boolean> => {
    const codigos = isAnuncioFamilia(detalhe.codigo_anuncio)
        ? detalhe.itens.filter((i) => isCodigoMLB(i.codigo_anuncio_item)).map((i) => i.codigo_anuncio_item)
        : isCodigoMLB(detalhe.codigo_anuncio)
            ? [detalhe.codigo_anuncio]
            : [];

    if (codigos.length === 0) return false;

    const anuncios = anunciosML ?? await buscarAnunciosEmLoteMercadoLivre(await obterTokenAcessoMercadoLivre(), codigos);

    return anuncios.some(
        (a) => (a.sold_quantity ?? 0) > 0 || (a.variations ?? []).some((v) => (v.sold_quantity ?? 0) > 0),
    );
};

// Quantas famílias User Product distintas os anúncios do grupo ocupam no ML. O ML não agrupa
// itens com atributos fixos diferentes (seção 6 da referência), então um mesmo grupo local pode
// acabar em duas famílias — e cada uma é uma página de variação separada no site do ML.
export const contarFamiliasUserProduct = (anunciosML: AnuncioML[]): number =>
    new Set(
        anunciosML
            .map((a) => (a.family_id == null ? null : String(a.family_id)))
            .filter((f) => f !== null),
    ).size;

// ======================= CRIAÇÃO =======================

// Mapeia o tipo de anúncio local para o listing_type_id aceito pelo ML na criação. Conferido em
// 06/10/2026 contra GET /sites/MLB/listing_types e contra anúncios publicados na conta de teste.
const TIPO_ANUNCIO_PARA_LISTING_TYPE: Record<"classico" | "premium", string> = {
    classico: "gold_special",
    premium: "gold_pro",
};

// Busca a categoria local (com codigo_categoria_ml) e seus atributos (obrigatorio/variante),
// mesma informação exposta por GET /api/categorias/:id (controllers/categorias.ts).
const buscarCategoriaParaAnuncio = async (idCategoria: number) => {
    const categorias = (await db.query(
        `select id_categoria, codigo_categoria_ml, nome_categoria from categoria where id_categoria = ?`,
        [idCategoria],
    )) as { id_categoria: number; codigo_categoria_ml: string | null; nome_categoria: string }[];

    const categoria = categorias[0];
    if (!categoria) throw { status: 400, message: "Categoria do produto não encontrada" };
    if (!categoria.codigo_categoria_ml) {
        throw { status: 400, message: `Categoria "${categoria.nome_categoria}" não tem código do Mercado Livre configurado` };
    }

    const atributos = (await db.query(
        `select a.id_atributo, a.nome_atributo, a.codigo_atributo_ml,
                ca.obrigatorio_categoria_atributo, ca.permite_variacao_categoria_atributo,
                ca.variante_categoria_atributo
         from categoria_atributo ca
         join atributo a on a.id_atributo = ca.id_atributo
         where ca.id_categoria = ?
         order by ca.ordem_categoria_atributo asc`,
        [idCategoria],
    )) as {
        id_atributo: number;
        nome_atributo: string;
        codigo_atributo_ml: string | null;
        obrigatorio_categoria_atributo: number | boolean;
        permite_variacao_categoria_atributo: number | boolean;
        variante_categoria_atributo: number | boolean;
    }[];

    return { categoria, atributos };
};

// Tarifa que o ML cobrará por uma venda deste preço/tipo, consultada na hora. Substitui o
// percentual chumbado que a tela usava: ele não acompanhava mudança de tarifa nem variação por
// categoria, e ignorava a parcela fixa por unidade — o que inflava a margem exibida nos itens
// baratos, justamente onde ela é mais apertada.
export const consultarTarifaAnuncio = async (
    preco: number,
    tipoAnuncio: "classico" | "premium",
    idCategoria?: number | null,
) => {
    if (!Number.isFinite(preco) || preco <= 0) {
        throw { status: 400, message: "Informe um preço maior que zero" };
    }

    let codigoCategoriaML: string | null = null;
    if (idCategoria) {
        const linhas = (await db.query(
            `select codigo_categoria_ml from categoria where id_categoria = ?`,
            [idCategoria],
        )) as { codigo_categoria_ml: string | null }[];
        codigoCategoriaML = linhas[0]?.codigo_categoria_ml ?? null;
    }

    const accessToken = await obterTokenAcessoMercadoLivre();
    const { tarifa, detalhes } = (await buscarTarifaMercadoLivre(
        accessToken,
        preco,
        TIPO_ANUNCIO_PARA_LISTING_TYPE[tipoAnuncio],
        codigoCategoriaML,
    )) as { tarifa: number; detalhes: unknown };

    return { preco, tipo_anuncio: tipoAnuncio, tarifa, detalhes };
};

// Frete que o vendedor paga por unidade, para o lucro estimado na criação do anúncio. null quando
// não dá para cotar: produto sem as quatro medidas da embalagem, ou ML sem resposta para elas.
export const consultarFreteAnuncio = async (
    preco: number,
    tipoAnuncio: "classico" | "premium",
    idProduto: number,
): Promise<{ frete: number | null; motivo: string | null }> => {
    if (!Number.isFinite(preco) || preco <= 0) throw { status: 400, message: "Informe um preço maior que zero" };
    if (!Number.isInteger(idProduto) || idProduto <= 0) throw { status: 400, message: "Produto inválido" };

    const [produto] = (await db.query(
        `select altura_embalagem_produto, largura_embalagem_produto, comprimento_embalagem_produto, peso_embalagem_produto
         from produto where id_produto = ?`,
        [idProduto],
    )) as MedidasEmbalagem[];
    if (!produto) throw { status: 404, message: "Produto não encontrado" };

    const altura = Number(produto.altura_embalagem_produto);
    const largura = Number(produto.largura_embalagem_produto);
    const comprimento = Number(produto.comprimento_embalagem_produto);
    const peso = Number(produto.peso_embalagem_produto);
    if (!(altura > 0 && largura > 0 && comprimento > 0 && peso > 0)) {
        return { frete: null, motivo: "informe a embalagem" };
    }

    const accessToken = await obterTokenAcessoMercadoLivre();
    const idUsuario = (await buscarConfiguracaoMercadoLivre())?.id_usuario_token_mercado_livre;
    if (!idUsuario) throw { status: 400, message: "Conecte o Mercado Livre pelo OAuth em Configurações" };

    const frete = await buscarFreteVendedorMercadoLivre(accessToken, idUsuario, {
        preco,
        listingTypeId: TIPO_ANUNCIO_PARA_LISTING_TYPE[tipoAnuncio],
        altura,
        largura,
        comprimento,
        peso,
    });
    return { frete, motivo: frete == null ? "indisponível" : null };
};

// A listagem de anúncios precisa da tarifa de uma página inteira de uma vez para mostrar a margem
// ao lado do preço. Consultar uma a uma pelo /tarifa seria uma requisição ao ML por linha a cada
// abertura da tela, então aqui as combinações repetidas colapsam (preço/tipo/categoria iguais = uma
// consulta só) e o resultado fica em memória por um tempo: tarifa do ML muda de mês em mês, não de
// minuto em minuto.
const CACHE_TARIFA_MS = 60 * 60 * 1000;
const MAX_COMBOS_TARIFA = 60;
const cacheTarifas = new Map<string, { tarifa: number; expiraEm: number }>();

export type ComboTarifa = {
    preco: number;
    tipo_anuncio: "classico" | "premium";
    id_categoria: number | null;
};

export const consultarTarifasEmLote = async (
    combos: ComboTarifa[],
): Promise<{ chave: string; tarifa: number }[]> => {
    const unicos = new Map<string, ComboTarifa>();
    for (const combo of combos) {
        if (!Number.isFinite(combo.preco) || combo.preco <= 0) continue;
        if (combo.tipo_anuncio !== "classico" && combo.tipo_anuncio !== "premium") continue;
        unicos.set(`${combo.preco}|${combo.tipo_anuncio}|${combo.id_categoria ?? ""}`, combo);
    }

    if (unicos.size === 0) return [];
    if (unicos.size > MAX_COMBOS_TARIFA) {
        throw { status: 400, message: `Consulte no máximo ${MAX_COMBOS_TARIFA} tarifas por vez` };
    }

    const agora = Date.now();
    const resultado: { chave: string; tarifa: number }[] = [];
    const pendentes: [string, ComboTarifa][] = [];

    for (const [chave, combo] of unicos) {
        const emCache = cacheTarifas.get(chave);
        if (emCache && emCache.expiraEm > agora) resultado.push({ chave, tarifa: emCache.tarifa });
        else pendentes.push([chave, combo]);
    }

    if (pendentes.length === 0) return resultado;

    const accessToken = await obterTokenAcessoMercadoLivre();

    const categoriasML = new Map<number, string | null>();
    const idsCategoria = [...new Set(pendentes.map(([, c]) => c.id_categoria).filter((id): id is number => id != null))];
    if (idsCategoria.length > 0) {
        const linhas = (await db.query(
            `select id_categoria, codigo_categoria_ml from categoria where id_categoria in (?)`,
            [idsCategoria],
        )) as { id_categoria: number; codigo_categoria_ml: string | null }[];
        for (const linha of linhas) categoriasML.set(linha.id_categoria, linha.codigo_categoria_ml);
    }

    const consultadas = await Promise.all(
        pendentes.map(async ([chave, combo]) => {
            const { tarifa } = (await buscarTarifaMercadoLivre(
                accessToken,
                combo.preco,
                TIPO_ANUNCIO_PARA_LISTING_TYPE[combo.tipo_anuncio],
                combo.id_categoria != null ? categoriasML.get(combo.id_categoria) ?? null : null,
            )) as { tarifa: number };
            cacheTarifas.set(chave, { tarifa, expiraEm: Date.now() + CACHE_TARIFA_MS });
            return { chave, tarifa };
        }),
    );

    return [...resultado, ...consultadas];
};

// Garante que o produto tem valor preenchido para todo atributo obrigatório da categoria e que
// esse atributo tem código do ML configurado (sem isso não há como publicar). Lança 400 com os
// nomes faltantes, listados de uma vez (evita o usuário descobrir um por um).
const validarAtributosObrigatorios = (
    atributosCategoria: Awaited<ReturnType<typeof buscarCategoriaParaAnuncio>>["atributos"],
    atributosProduto: { id_atributo: number; valor: string }[],
    rotuloProduto: string,
) => {
    const valoresPorAtributo = new Map(atributosProduto.map((a) => [a.id_atributo, a.valor]));
    const faltando: string[] = [];

    for (const attr of atributosCategoria) {
        if (!attr.obrigatorio_categoria_atributo) continue;
        const valor = valoresPorAtributo.get(attr.id_atributo);
        if (!valor || !attr.codigo_atributo_ml) faltando.push(attr.nome_atributo);
    }

    if (faltando.length > 0) {
        throw {
            status: 400,
            message: `${rotuloProduto}: preencha os atributos obrigatórios da categoria antes de anunciar: ${faltando.join(", ")}`,
        };
    }
};

// Regras do ML para um grupo de variações que ele NÃO recusa na publicação. No modelo User
// Products cada variação é um POST /items independente: o ML responde 200 para cada um e só depois
// tenta agrupá-los pelo family_name. Quando o agrupamento não é possível, nada falha — os itens
// simplesmente ficam no ar soltos, como anúncios sem relação, concorrendo entre si. Como o erro não
// volta pela API, a checagem tem de ser feita aqui, antes de publicar:
//
// - Família com mais de um membro precisa de ao menos um atributo de variação, senão não há o que
//   diferencie um irmão do outro.
// - O atributo de variação tem de ser um que o ML aceite variando nessa categoria
//   (permite_variacao_categoria_atributo, vindo da tag allow_variations na importação) e ter código
//   do ML. Marcar "Cor" numa categoria que só varia por "Tamanho" é exatamente o caso que sobe solto.
// - Todos os membros precisam preencher os MESMOS atributos de variação: variação sem o valor não
//   entra no grupo.
// - Cada combinação de valores precisa ser única. Duas variações "Azul / 40" viram dois anúncios
//   idênticos disputando a mesma busca.
// Medidas da embalagem: no Mercado Livre elas são atributo de nível de User Product (do anúncio
// inteiro), não do item. Duas variações com medidas diferentes caem em User Products diferentes — o
// anúncio continua na mesma família, mas cada página mostra só a sua cor e o comprador não tem o
// seletor de variação (verificado em 21/10/2026 na conta de teste).
type MedidasEmbalagem = {
    altura_embalagem_produto: number | null;
    largura_embalagem_produto: number | null;
    comprimento_embalagem_produto: number | null;
    peso_embalagem_produto: number | null;
};

// O ML só junta itens na mesma família (o seletor de variação da página) quando eles têm os mesmos
// valores em todo atributo que NÃO é de variação na categoria. Visto em 06/10/2026: duas calças com
// o mesmo family_name, uma com Modelo "Basica"/Tipo "Flare" e outra "Teste"/"Jeans", subiram com
// family_id diferentes — sem erro nenhum, cada página mostrando só a própria variação. Barrar aqui
// troca o silêncio do ML por uma mensagem que diz o que igualar. Vale só para atributo do ML
// (codigo_atributo_ml) que a categoria não deixa variar (allow_variations); valor vazio conta como
// diferente, porque um item sem Modelo também não casa com um que tem.
const validarAtributosComunsFamilia = (
    atributosCategoria: Awaited<ReturnType<typeof buscarCategoriaParaAnuncio>>["atributos"],
    grupo: { nome: string; atributos: { id_atributo: number; valor: string }[]; embalagem?: MedidasEmbalagem | null }[],
) => {
    if (grupo.length < 2) return;
    const fixos = atributosCategoria.filter((a) => a.codigo_atributo_ml && !a.permite_variacao_categoria_atributo);
    const diferencas: string[] = [];

    for (const attr of fixos) {
        const porValor = new Map<string, string[]>();
        for (const membro of grupo) {
            const bruto = membro.atributos.find((a) => a.id_atributo === attr.id_atributo)?.valor?.trim() ?? "";
            const chave = bruto.toLowerCase();
            porValor.set(chave, [...(porValor.get(chave) ?? []), `${bruto || "(vazio)"} em ${membro.nome}`]);
        }
        if (porValor.size > 1) {
            diferencas.push(`${attr.nome_atributo}: ${[...porValor.values()].map((v) => v[0]).join(" × ")}`);
        }
    }

    // Medidas da embalagem: são atributo de nível de User Product no ML, então divergência aqui
    // separa o grupo em User Products diferentes — o anúncio fica sem o seletor de variação, com
    // cada página mostrando só a sua cor.
    const colunasEmbalagem: { campo: keyof MedidasEmbalagem; rotulo: string; unidade: string }[] = [
        { campo: "altura_embalagem_produto", rotulo: "Altura da embalagem", unidade: "cm" },
        { campo: "largura_embalagem_produto", rotulo: "Largura da embalagem", unidade: "cm" },
        { campo: "comprimento_embalagem_produto", rotulo: "Comprimento da embalagem", unidade: "cm" },
        { campo: "peso_embalagem_produto", rotulo: "Peso da embalagem", unidade: "g" },
    ];
    for (const coluna of colunasEmbalagem) {
        const porValor = new Map<string, string[]>();
        for (const m of grupo) {
            const valor = m.embalagem?.[coluna.campo];
            if (valor == null) continue;
            porValor.set(String(valor), [...(porValor.get(String(valor)) ?? []), m.nome]);
        }
        if (porValor.size > 1) {
            const valores = [...porValor.keys()].map((v) => `${v} ${coluna.unidade}`).join(" × ");
            throw {
                status: 400,
                message: `As variações não ficarão agrupadas no Mercado Livre. Iguale nos produtos: ${coluna.rotulo}: ${valores}.`,
            };
        }
    }

    if (diferencas.length > 0) {
        throw {
            status: 400,
            message: `As variações não ficarão agrupadas no Mercado Livre. Iguale nos produtos: ${diferencas.join("; ")}.`,
        };
    }
};

const validarVariacoesFamilia = (
    atributosCategoria: Awaited<ReturnType<typeof buscarCategoriaParaAnuncio>>["atributos"],
    membros: { produto: { nome_produto: string }; atributos: { id_atributo: number; valor: string }[] }[],
) => {
    const variantes = atributosCategoria.filter((a) => a.variante_categoria_atributo);

    if (membros.length > 1 && variantes.length === 0) {
        throw {
            status: 400,
            message:
                "Nenhum atributo da categoria está marcado como variação. Sem ele o Mercado Livre publica cada produto " +
                "como um anúncio solto, em vez de agrupá-los. Marque o atributo que diferencia os produtos (Cor, Tamanho...) " +
                "na categoria.",
        };
    }

    const naoVariaveis = variantes.filter(
        (a) => !a.codigo_atributo_ml || !a.permite_variacao_categoria_atributo,
    );
    if (naoVariaveis.length > 0) {
        throw {
            status: 400,
            message:
                `O Mercado Livre não aceita variação por ${naoVariaveis.map((a) => a.nome_atributo).join(", ")} nesta categoria. ` +
                "Publicar assim não dá erro: os produtos sobem como anúncios separados, sem virar uma família. " +
                "Reimporte os atributos da categoria e marque como variação um atributo que o Mercado Livre aceite.",
        };
    }

    const combinacoes = new Map<string, string[]>();

    for (const m of membros) {
        const valores = new Map(m.atributos.map((a) => [a.id_atributo, a.valor]));

        const faltando = variantes
            .filter((v) => !(valores.get(v.id_atributo) ?? "").trim())
            .map((v) => v.nome_atributo);
        if (faltando.length > 0) {
            throw {
                status: 400,
                message: `${m.produto.nome_produto}: preencha os atributos de variação antes de anunciar a família: ${faltando.join(", ")}. Todas as variações precisam usar os mesmos atributos.`,
            };
        }
    }

    validarCombinacoesUnicas(
        variantes,
        membros.map((m) => ({ nome: m.produto.nome_produto, atributos: m.atributos })),
    );
};

// Duas variações com a mesma combinação de atributos viram o mesmo anúncio, e o ML não aceita
// isso. A regra vale na criação e na edição: na edição os valores podem vir da tela, e não do
// cadastro do produto, então a checagem fica isolada aqui.
const validarCombinacoesUnicas = (
    variantes: { id_atributo: number; nome_atributo: string }[],
    membros: { nome: string; atributos: { id_atributo: number; valor: string }[] }[],
) => {
    const combinacoes = new Map<string, string[]>();

    for (const m of membros) {
        const valores = new Map(m.atributos.map((a) => [a.id_atributo, a.valor]));
        // Só os atributos com valor entram na chave: um atributo de variação que o produto não
        // tem (Desenho do tecido, por exemplo) não pode fazer duas variações parecerem iguais.
        const chave = variantes
            .filter((v) => (valores.get(v.id_atributo) ?? "").trim())
            .map((v) => `${v.nome_atributo}: ${(valores.get(v.id_atributo) as string).trim().toLowerCase()}`)
            .join(" / ");
        if (!chave) continue;
        combinacoes.set(chave, [...(combinacoes.get(chave) ?? []), m.nome]);
    }

    const repetidas = [...combinacoes.entries()].filter(([, produtos]) => produtos.length > 1);
    if (repetidas.length > 0) {
        const detalhe = repetidas.map(([chave, produtos]) => `${produtos.join(" e ")} (${chave})`).join("; ");
        throw {
            status: 400,
            message: `Duas variações não podem ter a mesma combinação de atributos: ${detalhe}. Ajuste os atributos dos produtos ou anuncie-os separadamente.`,
        };
    }
};

// Estoque ainda não comprometido com outro anúncio local ativo/pausado deste produto. Só considera
// anúncios criados por este fluxo (id_produto é sempre null em anúncios importados via sync).
const estoqueDisponivelProduto = async (idProduto: number, quantidadeTotal: number): Promise<number> => {
    const reservado = (await db.query(
        `select coalesce(sum(ai.quantidade_anuncio_item), 0) as reservado
         from anuncio_item ai
         join anuncio a on a.id_anuncio = ai.id_anuncio
         where ai.id_produto = ? and a.status_anuncio in ('ativo', 'pausado', 'em_analise')
           and ai.status_anuncio_item <> 'encerrado'`,
        [idProduto],
    )) as { reservado: number }[];

    return quantidadeTotal - Number(reservado[0]?.reservado ?? 0);
};

// Baixa de estoque feita fora do ML (venda manual): o que está anunciado não pode passar do que o
// produto tem, senão o ML continua vendendo a peça que já saiu no balcão. Falha aqui não desfaz a
// venda — fica no log.
// shortcut: variação nativa ("-VAR-") fica de fora, porque o PUT dela exige o array inteiro de
// variações; anúncio criado aqui nunca é desse formato. Tratar se um importado assim for vinculado.
export const limitarEstoqueAnunciadoAoProduto = async (idsProdutos: number[]): Promise<void> => {
    if (idsProdutos.length === 0) return;
    try {
        const itens = (await db.query(
            `select ai.id_anuncio_item, ai.codigo_anuncio_item, p.quantidade_produto
             from anuncio_item ai
             join anuncio a on a.id_anuncio = ai.id_anuncio
             join produto p on p.id_produto = ai.id_produto
             where ai.id_produto in (?) and a.status_anuncio in ('ativo', 'pausado', 'em_analise')
               and ai.status_anuncio_item <> 'encerrado'
               and ai.quantidade_anuncio_item > p.quantidade_produto
               and ai.codigo_anuncio_item not like '%-VAR-%'`,
            [idsProdutos],
        )) as { id_anuncio_item: number; codigo_anuncio_item: string; quantidade_produto: number }[];
        if (itens.length === 0) return;

        const accessToken = await obterTokenAcessoMercadoLivre();
        for (const item of itens) {
            const mlb = item.codigo_anuncio_item.match(/^MLB\d+/i)?.[0];
            if (!mlb) continue;
            try {
                await atualizarAnuncioMercadoLivre(accessToken, mlb, { available_quantity: item.quantidade_produto });
                await db.query(`update anuncio_item set quantidade_anuncio_item = ? where id_anuncio_item = ?`, [
                    item.quantidade_produto,
                    item.id_anuncio_item,
                ]);
            } catch (erro) {
                console.error(`Estoque de ${mlb} não foi reduzido no Mercado Livre:`, erro);
            }
        }
    } catch (erro) {
        console.error("Falha ao limitar o estoque anunciado ao estoque do produto:", erro);
    }
};

// Onde um produto já está anunciado (anúncio ativo ou pausado), considerando os três vínculos:
// item do anúncio (criados aqui e variações), produto na raiz e família inteira na raiz — os dois
// últimos são o vínculo que "Vincular" grava em anúncios importados, sem item com id_produto.
// Variação encerrada dentro de família ativa não conta. ignorarAnuncio: ao adicionar variação, o
// próprio anúncio de destino não é conflito.
const SQL_ANUNCIO_DO_PRODUTO = `
    select a.id_anuncio, a.codigo_anuncio, a.titulo_anuncio
    from anuncio a
    where a.status_anuncio in ('ativo', 'pausado', 'em_analise')
      and a.id_anuncio <> ?
      and (
          a.id_produto = ?
          or a.id_familia = (select p.id_familia from produto p where p.id_produto = ?)
          or exists (
              select 1 from anuncio_item ai
              where ai.id_anuncio = a.id_anuncio and ai.id_produto = ? and ai.status_anuncio_item <> 'encerrado'
          )
      )
    limit 1`;

// SKU rastreável: um produto só pode estar em um anúncio ativo/pausado por vez — novo anúncio para o
// mesmo produto exige encerrar ou desvincular o existente, ou adicioná-lo como variação dele.
const verificarSkuDisponivel = async (idProduto: number, rotuloProduto: string, ignorarAnuncio = 0) => {
    const existentes = (await db.query(SQL_ANUNCIO_DO_PRODUTO, [ignorarAnuncio, idProduto, idProduto, idProduto])) as {
        codigo_anuncio: string;
        titulo_anuncio: string;
    }[];

    if (existentes.length > 0) {
        const a = existentes[0];
        throw {
            status: 400,
            message:
                `${rotuloProduto}: já está no anúncio "${a.titulo_anuncio}" (${a.codigo_anuncio}), ativo ou pausado. ` +
                "Para anunciar de novo, encerre ou desvincule esse anúncio — ou, se for da mesma família, adicione o produto como variação dele.",
        };
    }
};

// Produtos e famílias já anunciados, para a tela de criação marcar e desabilitar.
export const listarItensEmUso = async () => {
    const produtos = (await db.query(
        `select x.id_produto, a.id_anuncio, a.codigo_anuncio, a.titulo_anuncio
         from (
             select ai.id_produto, ai.id_anuncio from anuncio_item ai
             where ai.id_produto is not null and ai.status_anuncio_item <> 'encerrado'
             union
             select a2.id_produto, a2.id_anuncio from anuncio a2 where a2.id_produto is not null
             union
             select p.id_produto, a3.id_anuncio from anuncio a3 join produto p on p.id_familia = a3.id_familia
         ) x
         join anuncio a on a.id_anuncio = x.id_anuncio
         where a.status_anuncio in ('ativo', 'pausado', 'em_analise')`,
    )) as { id_produto: number; id_anuncio: number; codigo_anuncio: string; titulo_anuncio: string }[];

    const porProduto: Record<number, { id_anuncio: number; codigo_anuncio: string; titulo_anuncio: string }> = {};
    for (const p of produtos) porProduto[p.id_produto] ??= { id_anuncio: p.id_anuncio, codigo_anuncio: p.codigo_anuncio, titulo_anuncio: p.titulo_anuncio };

    // Família em uso: anunciada na raiz, ou com algum membro já anunciado (inclusive avulso).
    const familias = (await db.query(
        `select id_produto, id_familia from produto where id_familia is not null`,
    )) as { id_produto: number; id_familia: number }[];
    const porFamilia: Record<number, { id_anuncio: number; codigo_anuncio: string; titulo_anuncio: string }> = {};
    for (const f of familias) {
        const uso = porProduto[f.id_produto];
        if (uso) porFamilia[f.id_familia] ??= uso;
    }

    return { produtos: porProduto, familias: porFamilia };
};

// Atributos do tipo number_unit (ex.: UNIT_VOLUME) exigem o valor com a unidade junto no
// value_name, ex. "100 mL" — só o número é rejeitado/mal interpretado pelo ML. A unidade vem do
// atributo.id_unidade, preenchido na importação a partir do default_unit do ML (ver
// controllers/categorias.ts). Não duplica a unidade se o valor já foi digitado com ela.
const formatarValorAtributoML = (valor: string, nomeUnidade: string | null): string => {
    const valorLimpo = valor.trim();
    if (!nomeUnidade || valorLimpo.toLowerCase().endsWith(nomeUnidade.toLowerCase())) return valorLimpo;
    return `${valorLimpo} ${nomeUnidade}`;
};

// Todo anúncio é de item novo. O atributo substitui o campo "condition" do /items, que o ML vai
// descontinuar; o id do valor é o mesmo em todas as categorias. O filtro evita mandá-lo duas vezes.
const ITEM_NOVO_ML = { id: "ITEM_CONDITION", value_id: "2230284" };

// Monta o array "attributes" do payload do ML a partir dos atributos preenchidos no produto,
// incluindo SELLER_SKU para manter o SKU local rastreável dentro do próprio anúncio no ML.
// Converte os atributos preenchidos do produto (que têm código do ML) para o formato aceito pelo
// ML em "attributes"/"attribute_combinations". Sem SKU — quem precisa de SELLER_SKU o inclui à parte
// (nível do item para produto único, por variação para família — SKUs diferentes por variação).
const mapearAtributosML = (
    atributosProduto: { codigo_atributo_ml: string | null; valor: string; nome_unidade: string | null }[],
): { id: string; value_name: string }[] =>
    atributosProduto
        .filter((a) => a.codigo_atributo_ml && a.codigo_atributo_ml !== ITEM_NOVO_ML.id)
        .map((a) => ({ id: a.codigo_atributo_ml as string, value_name: formatarValorAtributoML(a.valor, a.nome_unidade) }));

// Medidas da embalagem no formato que o ML espera: SELLER_PACKAGE_* são atributos number_unit, com
// value_name "30 cm" / "500 g". Ficam em colunas de `produto` porque são do produto físico, não da
// categoria — o ML as devolve entre os atributos da categoria, mas a medida do pacote não muda de
// produto para produto por causa da categoria.
//
// Não são cobradas aqui: o ML só as exige em parte das categorias (o fluxo Mercado Envios que pede
// dimensão), e inventar uma obrigação local bloquearia a publicação onde ele não pediria nada. Quem
// diz se faltam é o POST /items/validate, que agora roda antes de toda publicação.
const atributosEmbalagemML = (produto: {
    altura_embalagem_produto: number | null;
    largura_embalagem_produto: number | null;
    comprimento_embalagem_produto: number | null;
    peso_embalagem_produto: number | null;
}): { id: string; value_name: string }[] => {
    const medidas: [string, number | null, string][] = [
        ["SELLER_PACKAGE_HEIGHT", produto.altura_embalagem_produto, "cm"],
        ["SELLER_PACKAGE_WIDTH", produto.largura_embalagem_produto, "cm"],
        ["SELLER_PACKAGE_LENGTH", produto.comprimento_embalagem_produto, "cm"],
        ["SELLER_PACKAGE_WEIGHT", produto.peso_embalagem_produto, "g"],
    ];

    return medidas
        .filter(([, valor]) => valor != null && Number(valor) > 0)
        .map(([id, valor, unidade]) => ({ id, value_name: `${Number(valor)} ${unidade}` }));
};

// GTIN (EAN) — em parte das categorias (Perfumes, MLB6284, por exemplo) o ML recusa a publicação
// sem ele, mas a ficha marca o atributo como conditional_required, não required: a exigência é "o
// código OU o motivo de não ter" (EMPTY_GTIN_REASON, oculto na ficha). Por isso ele nunca entra
// como atributo de categoria — é do produto (gtin_produto) — e vai no payload como as medidas da
// embalagem. Devolve null onde a categoria não cobra, e aí nada é enviado: atributo fora da ficha
// também reprova.
type RegraGtinML = { motivoSemGtin: { id: string; value_id: string } | null };

const buscarRegraGtinML = async (accessToken: string, codigoCategoriaML: string): Promise<RegraGtinML | null> => {
    const atributosML = await buscarAtributosCategoriaMercadoLivre(accessToken, codigoCategoriaML);
    const gtin = atributosML.find((a) => a.id === "GTIN");
    if (!gtin || !(gtin.tags?.required || gtin.tags?.conditional_required)) return null;

    // "O produto não tem código cadastrado" — lido da ficha em vez de chumbar o id do valor.
    const motivo = atributosML
        .find((a) => a.id === "EMPTY_GTIN_REASON")
        ?.values?.find((v) => /não tem código/i.test(v.name));
    return { motivoSemGtin: motivo ? { id: "EMPTY_GTIN_REASON", value_id: motivo.id } : null };
};

// Dígito verificador do GTIN-8/12/13/14 (módulo 10). O ML valida o código (tag "validate"), e um
// "SEM GTIN" ou código truncado vindo da NF-e reprovaria o anúncio — nesse caso vai o motivo.
const gtinValido = (codigo: string): boolean => {
    if (![8, 12, 13, 14].includes(codigo.length)) return false;
    const digitos = [...codigo].map(Number);
    const verificador = digitos.pop()!;
    const soma = digitos.reverse().reduce((total, d, i) => total + d * (i % 2 === 0 ? 3 : 1), 0);
    return (10 - (soma % 10)) % 10 === verificador;
};

const atributosGtinML = (
    regra: RegraGtinML | null,
    produto: { gtin_produto: string | null },
): ({ id: string; value_name: string } | { id: string; value_id: string })[] => {
    if (!regra) return [];
    const codigo = (produto.gtin_produto ?? "").replace(/\D/g, "");
    if (gtinValido(codigo)) return [{ id: "GTIN", value_name: codigo }];
    return regra.motivoSemGtin ? [regra.motivoSemGtin] : [];
};

// Avisos que o ML devolve na validação não reprovam o anúncio (ver validarAnuncioMercadoLivre),
// mas dizem o que ele vai mudar por conta própria — frete grátis obrigatório, atributo ignorado.
// Sem repetição, porque na família o mesmo aviso vem uma vez por membro.
const sufixoAvisosValidacao = (avisos: AvisoMercadoLivre[]): string => {
    const mensagens = [...new Set(avisos.map((a) => a.mensagem))];
    return mensagens.length > 0 ? ` Avisos do Mercado Livre: ${mensagens.join(" | ")}` : "";
};

// Os mesmos avisos, agora para quem publicou de verdade: o anúncio subiu, mas o ML mexeu em algo.
const avisosParaTela = (avisos: AvisoMercadoLivre[]): string[] =>
    [...new Set(avisos.map((a) => `Mercado Livre: ${a.mensagem}`))];


// Status do anúncio logo depois de criado: o ML responde "active" no POST /items e pode passar o
// item para "under_review" na sequência (anúncio novo, marca de catálogo, conta de teste). A
// busca do ML não devolve item em análise, então a sincronização não alcança esse estado depois —
// é a própria publicação que precisa guardar o que o ML disse. Sem isso, o anúncio ficaria
// "ativo" no sistema enquanto o ML o segura para revisão.
const statusCriadoNoML = async (
    accessToken: string,
    codigo: string,
    statusDaResposta?: string,
): Promise<StatusAnuncioLocal> => {
    if (statusDaResposta) {
        const normalizado = normalizarStatusML(statusDaResposta);
        if (normalizado !== "ativo") return normalizado;
    }

    // O ML responde "active" no POST e passa o item para "under_review" na sequência (medido em
    // 11/11/2026: o item já estava em análise segundos depois da resposta). Uma releitura
    // imediata ainda pega "active", então a publicação espera um pouco e pergunta de novo — few
    // segundos de espera é o preço de o vendedor ver o estado certo na tela.
    for (let tentativa = 0; tentativa < 3; tentativa++) {
        if (tentativa > 0) await new Promise((r) => setTimeout(r, 3000));
        try {
            const item = await buscarAnuncioMercadoLivre(accessToken, codigo);
            if (!item?.status) continue;
            const normalizado = normalizarStatusML(item.status);
            if (normalizado !== "ativo") return normalizado;
        } catch {
            // Sem releitura não há como saber: tenta de novo ou segue com o que o POST disse.
        }
    }
    return normalizarStatusML(statusDaResposta ?? "active");
};

// ==================== TABELA DE MEDIDAS (GUIA DE TAMANHOS) ====================
//
// Categoria de moda não publica sem apontar para uma tabela de medidas da conta: SIZE_GRID_ID no
// item e SIZE_GRID_ROW_ID na linha do tamanho daquela variação. Os dois atributos não vêm com tag
// "required" em GET /categories/{id}/attributes (SIZE_GRID_ID vem sem tag nenhuma e
// SIZE_GRID_ROW_ID vem "hidden"), então não são importados para a categoria local nem aparecem no
// cadastro — quem cobra é o ML na publicação, com "Attribute [SIZE_GRID_ID] is missing". Por isso
// a grade é resolvida aqui, na hora de publicar, e não como atributo de categoria.
//
// Confirmado contra a conta em 09/09/2026 (POST /items/validate): sem os dois o ML reprova; com os
// dois o erro some. Ver seção 12 de documentação/referencias-api-mercado-livre/regras-e-uso-da-api.md.

const ATRIBUTO_GRADE_ML = "SIZE_GRID_ID";
const ATRIBUTO_LINHA_GRADE_ML = "SIZE_GRID_ROW_ID";
const ATRIBUTO_TAMANHO_ML = "SIZE";

export type LinhaGradeAnuncio = {
    codigo_linha_grade_ml: string;
    tamanho: string | null;
    // Medidas da linha ("Contorno do quadril 88 cm - 91 cm"), só para o usuário reconhecer a linha
    // certa quando duas grades têm os mesmos tamanhos.
    descricao: string | null;
};

export type GradeAnuncio = {
    codigo_grade_ml: string;
    nome_grade: string;
    linhas: LinhaGradeAnuncio[];
};

export type SituacaoGradeAnuncio = {
    exige_grade: boolean;
    dominio_ml: string | null;
    // Atributos que o ML usa para filtrar as grades da conta (tag grid_filter — em Calças, Marca e
    // Gênero), já com o valor lido do produto. Quem não estiver preenchido aparece em
    // filtros_faltando: sem ele o POST /catalog/charts/search responde 400.
    filtros: { codigo_atributo_ml: string; nome_atributo: string; valor: string }[];
    filtros_faltando: string[];
    grades: GradeAnuncio[];
    // Tabela sugerida para estes produtos: a usada da última vez nesta modelagem. Null quando não
    // há histórico, ou quando a tabela preferida não está mais na conta (excluída no ML).
    grade_preferida: { codigo_grade_ml: string; origem: "familia" | "produto" } | null;
};

// ---- Tabela preferida da modelagem (grade_preferida_ml) ----
//
// A escolha certa não é do produto nem do gênero: é da modelagem. Skinny e wide leg no mesmo
// tamanho 40 têm larguras diferentes, então cada modelagem quer a sua tabela. No sistema a
// modelagem é a família; para o produto avulso, que não tem família, é o próprio produto. Uma linha
// só, com id_familia OU id_produto, em vez de uma coluna em cada tabela — assim a regra de
// resolução mora num lugar só e não diverge entre os dois caminhos.

const buscarGradePreferida = async (
    idsProdutos: number[],
    dominio: string,
): Promise<{ codigo_grade_ml: string; origem: "familia" | "produto" } | null> => {
    if (idsProdutos.length === 0) return null;

    const marcadores = idsProdutos.map(() => "?").join(", ");
    // A família ganha do produto: quando o produto pertence a uma, é a família que descreve a
    // modelagem. A preferência do produto é o caso do avulso — e serve de exceção para o membro que
    // realmente usa outra tabela.
    const linhas = (await db.query(
        `select gp.codigo_grade_ml,
                case when gp.id_produto is null then 'familia' else 'produto' end as origem
           from grade_preferida_ml gp
          where gp.dominio_ml = ?
            and (gp.id_produto in (${marcadores})
                 or gp.id_familia in (select p.id_familia from produto p
                                       where p.id_produto in (${marcadores}) and p.id_familia is not null))
          order by origem desc`,
        [dominio, ...idsProdutos, ...idsProdutos],
    )) as { codigo_grade_ml: string; origem: "familia" | "produto" }[];

    // order by origem desc: "produto" antes de "familia" no alfabeto invertido.
    return linhas[0] ?? null;
};

// Registra a escolha depois de a publicação dar certo. Silencia qualquer falha de propósito: o
// anúncio já está no ar, e uma sugestão que não foi salva custa um clique da próxima vez — muito
// menos do que um erro depois de publicado, que o usuário não teria como interpretar.
const registrarGradePreferida = async (
    accessToken: string,
    codigoCategoriaML: string,
    origem: { tipo: "familia"; id: number } | { tipo: "produto"; id: number },
    codigoGrade: string | null | undefined,
): Promise<void> => {
    if (!codigoGrade) return;
    try {
        const dominio = await buscarDominioCategoriaMercadoLivre(accessToken, codigoCategoriaML);
        if (dominio) await salvarGradePreferida(origem, dominio, codigoGrade);
    } catch {
        // Sugestão não é dado crítico.
    }
};

// Grava depois de publicar, nunca antes: o que interessa é o que o ML aceitou. Sem transação
// própria porque a sugestão não é dado crítico — falhar aqui não pode derrubar um anúncio que já
// está publicado, e é por isso que quem chama engole o erro.
export const salvarGradePreferida = async (
    origem: { tipo: "familia"; id: number } | { tipo: "produto"; id: number },
    dominio: string,
    codigoGrade: string,
): Promise<void> => {
    const coluna = origem.tipo === "familia" ? "id_familia" : "id_produto";
    await db.query(
        `insert into grade_preferida_ml (${coluna}, dominio_ml, codigo_grade_ml)
         values (?, ?, ?)
         on duplicate key update codigo_grade_ml = values(codigo_grade_ml)`,
        [origem.id, dominio, codigoGrade],
    );
};

// Lê da ficha da categoria no ML se ela usa guia de tamanhos e quais atributos filtram as grades.
const analisarGradeCategoriaML = async (accessToken: string, codigoCategoriaML: string) => {
    const atributosML = await buscarAtributosCategoriaMercadoLivre(accessToken, codigoCategoriaML);

    // O atributo com grid_template_required (em roupa, o Gênero) é o que define a variante da
    // tabela: cada valor dele é uma tabela diferente na conta. Os valores vêm daqui porque a ficha
    // do domínio só responde quando já se manda um valor escolhido.
    const template = atributosML.find((a) => a.tags?.grid_template_required);

    return {
        exigeGrade: atributosML.some((a) => a.id === ATRIBUTO_GRADE_ML),
        filtros: atributosML
            .filter((a) => a.tags?.grid_filter && !a.tags?.hidden && !a.tags?.read_only)
            .map((a) => ({ codigo_atributo_ml: a.id, nome_atributo: a.name })),
        template: template
            ? {
                  codigo_atributo_ml: template.id,
                  nome_atributo: template.name,
                  valores: (template.values ?? []).map((v) => v.name).filter(Boolean),
              }
            : null,
    };
};

const valorAtributoProduto = (
    atributos: { codigo_atributo_ml: string | null; valor: string }[],
    codigoML: string,
): string => (atributos.find((a) => a.codigo_atributo_ml === codigoML)?.valor ?? "").trim();

// O nome da linha para a tela: o tamanho da etiqueta (SIZE) mais as medidas que a grade guarda.
const descreverLinhaGrade = (linha: LinhaGradeMercadoLivre): LinhaGradeAnuncio => {
    const valorDe = (id: string) =>
        (linha.attributes?.find((a) => a.id === id)?.values?.[0]?.name ?? "").trim() || null;

    const medidas = (linha.attributes ?? [])
        .filter((a) => a.id !== ATRIBUTO_TAMANHO_ML && a.id !== "FILTRABLE_SIZE")
        .map((a) => `${a.name ?? a.id}: ${(a.values ?? []).map((v) => v.name).filter(Boolean).join(", ")}`)
        .filter((t) => !t.endsWith(": "));

    return {
        codigo_linha_grade_ml: String(linha.id),
        tamanho: valorDe(ATRIBUTO_TAMANHO_ML),
        descricao: medidas.length > 0 ? medidas.join(" · ") : null,
    };
};

const normalizarGrade = (grade: GradeMercadoLivre): GradeAnuncio => ({
    codigo_grade_ml: String(grade.id),
    nome_grade: grade.names?.MLB ?? Object.values(grade.names ?? {})[0] ?? `Tabela ${grade.id}`,
    linhas: (grade.rows ?? []).map(descreverLinhaGrade),
});

// Situação da tabela de medidas para um produto (ou para os membros de uma família, que precisam
// compartilhar a mesma grade): se a categoria exige, quais filtros o ML vai pedir, o que falta
// preencher no produto e quais grades a conta já tem. É o que a tela de criação consulta antes de
// publicar — e o mesmo caminho que a publicação repete para validar.
// Contexto que todas as operações de tabela de medidas precisam: a categoria dos produtos, o
// domínio de catálogo (a tabela é do domínio, não da categoria — "MLB-PANTS" serve todas as
// categorias de calça) e os filtros que o ML vai exigir, já com o valor lido do produto.
const contextoGradeProduto = async (idsProdutos: number[]) => {
    if (idsProdutos.length === 0) throw { status: 400, message: "Informe ao menos um produto" };

    const produtos = await Promise.all(
        idsProdutos.map(async (id) => {
            const produto = await buscarProdutoParaAnuncio(id);
            if (!produto) throw { status: 404, message: `Produto ${id} não encontrado` };
            return { produto, atributos: await buscarAtributosProdutoML(id) };
        }),
    );

    const idCategoria = produtos[0].produto.id_categoria;
    if (produtos.some((p) => p.produto.id_categoria !== idCategoria)) {
        throw { status: 400, message: "Todos os produtos precisam estar na mesma categoria" };
    }

    const { categoria } = await buscarCategoriaParaAnuncio(idCategoria);
    const accessToken = await obterTokenAcessoMercadoLivre();
    const { exigeGrade, filtros, template } = await analisarGradeCategoriaML(accessToken, categoria.codigo_categoria_ml as string);

    const dominio = exigeGrade
        ? await buscarDominioCategoriaMercadoLivre(accessToken, categoria.codigo_categoria_ml as string)
        : null;

    if (exigeGrade && !dominio) {
        throw {
            status: 502,
            message: `O Mercado Livre não informou o domínio de catálogo da categoria "${categoria.nome_categoria}", necessário para buscar as tabelas de medidas.`,
        };
    }

    // Os filtros valem para o grupo inteiro: numa família, dois membros com marcas diferentes
    // pediriam grades diferentes, e o ML publica uma grade por User Product.
    const filtrosComValor = filtros.map((f) => {
        const valores = new Set(produtos.map((p) => valorAtributoProduto(p.atributos, f.codigo_atributo_ml)));
        if (valores.size > 1) {
            throw {
                status: 400,
                message: `Os produtos têm valores diferentes em "${f.nome_atributo}". A tabela de medidas do Mercado Livre é uma só para o anúncio inteiro, então esse atributo precisa ser igual em todas as variações.`,
            };
        }
        return { ...f, valor: [...valores][0] ?? "" };
    });

    return {
        accessToken,
        categoria,
        exigeGrade,
        template,
        dominio: (dominio ?? "") as string,
        siteId: (dominio ?? "MLB-").split("-")[0] || "MLB",
        filtros: filtrosComValor,
    };
};

export const buscarSituacaoGradeAnuncio = async (idsProdutos: number[]): Promise<SituacaoGradeAnuncio> => {
    const { accessToken, exigeGrade, dominio, filtros } = await contextoGradeProduto(idsProdutos);

    if (!exigeGrade) {
        return { exige_grade: false, dominio_ml: null, filtros: [], filtros_faltando: [], grades: [], grade_preferida: null };
    }

    const faltando = filtros.filter((f) => !f.valor).map((f) => f.nome_atributo);
    if (faltando.length > 0) {
        return { exige_grade: true, dominio_ml: dominio, filtros, filtros_faltando: faltando, grades: [], grade_preferida: null };
    }

    const usuario = (await buscarUsuarioMercadoLivre(accessToken)) as { id: number };
    const grades = await buscarGradesMercadoLivre(accessToken, {
        dominio,
        sellerId: usuario.id,
        filtros: filtros.map((f) => ({ id: f.codigo_atributo_ml, valor: f.valor })),
    });

    const disponiveis = grades.map(normalizarGrade);

    // A preferência só vale se a tabela ainda existir na conta: excluída no ML, a sugestão viraria
    // uma escolha inválida que só apareceria como erro na publicação.
    const preferida = await buscarGradePreferida(idsProdutos, dominio);
    const grade_preferida = preferida && disponiveis.some((g) => g.codigo_grade_ml === preferida.codigo_grade_ml)
        ? preferida
        : null;

    return { exige_grade: true, dominio_ml: dominio, filtros, filtros_faltando: [], grades: disponiveis, grade_preferida };
};

// ---- Criação de tabela de medidas na conta (o ML não tem edição de linha nem exclusão) ----

export type ColunaGrade = {
    codigo_atributo_ml: string;
    nome_atributo: string;
    // "Contorno do quadril" para o par FROM/TO, que a ficha traz como dois atributos irmãos.
    rotulo: string;
    obrigatorio: boolean;
    // BODY_MEASURE (medida do corpo) ou CLOTHING_MEASURE (medida da peça); ausente no tamanho.
    tipo_medida: string | null;
    unidade: string | null;
    // Lista fechada, quando o ML só aceita valores dele (é o caso das "Equivalências" de tamanho).
    valores: string[];
    // Id de cada valor da lista (mesmo nome, mesmo id). O ML recusa a equivalência de tamanho
    // mandada só pelo nome ("invalid_row_attribute_value") — a linha da tabela precisa do value_id.
    ids_valores?: Record<string, string | null>;
};

export type ModeloGrade = {
    dominio_ml: string;
    // Atributo que define a variante da tabela (em roupa, GENDER) com os valores aceitos: é o que
    // separa uma tabela feminina de uma masculina, e o motivo de não dar para "reaproveitar" uma
    // tabela em outro gênero — cada gênero é uma tabela.
    atributo_template: { codigo_atributo_ml: string; nome_atributo: string; valores: string[] } | null;
    // Coluna do tamanho da etiqueta (main_attribute da grade).
    coluna_tamanho: ColunaGrade | null;
    colunas_medida: ColunaGrade[];
    // Colunas de lista obrigatórias na linha, como FILTRABLE_SIZE ("Equivalências"): a ficha as
    // marca read_only, mas a criação da tabela é recusada sem elas —
    // "Required attribute FILTRABLE_SIZE was not found in row SIZE 38". Verificado em 09/09/2026.
    colunas_lista: ColunaGrade[];
};

type AtributoFicha = {
    id: string;
    name: string;
    value_type?: string;
    tags?: string[];
    values?: { id?: string; name?: string }[];
    default_unit?: string;
};

// A ficha vem como árvore de grupos/componentes; o que interessa são os atributos das folhas, com
// o rótulo do componente que os agrupa (é ele que junta "…_FROM" e "…_TO" num campo só na tela).
const percorrerFicha = (no: unknown, rotulo = "", saida: { rotulo: string; attr: AtributoFicha }[] = []) => {
    if (Array.isArray(no)) {
        for (const item of no) percorrerFicha(item, rotulo, saida);
        return saida;
    }
    if (!no || typeof no !== "object") return saida;

    const obj = no as Record<string, unknown>;
    const rotuloAtual = typeof obj.label === "string" && obj.component ? obj.label : rotulo;

    if (Array.isArray(obj.attributes)) {
        for (const attr of obj.attributes as AtributoFicha[]) saida.push({ rotulo: rotuloAtual, attr });
    }
    for (const valor of Object.values(obj)) percorrerFicha(valor, rotuloAtual, saida);

    return saida;
};

const MEDIDAS = ["BODY_MEASURE", "CLOTHING_MEASURE"];

// Modelo do formulário de nova tabela: quais colunas existem no domínio da categoria do produto,
// quais são obrigatórias e que valores o atributo de template (gênero) aceita. Tudo lido da ficha
// do ML, nada chumbado — outro domínio (camisas, calçados) devolve outras colunas.
export const buscarModeloGrade = async (idsProdutos: number[], valorTemplate?: string): Promise<ModeloGrade> => {
    const { dominio, accessToken, template: atributoTemplate } = await contextoGradeProduto(idsProdutos);

    // A ficha do domínio só responde com o valor do template junto: mandar o corpo vazio devolve
    // 200 com {} — por isso os valores possíveis vêm dos atributos da categoria, e a ficha (com as
    // colunas de medida) é buscada já para um gênero. A de "Meninas" pode diferir da de "Homem".
    const valorEscolhido = valorTemplate || atributoTemplate?.valores[0];
    const ficha = atributoTemplate && valorEscolhido
        ? await buscarFichaGradeMercadoLivre(accessToken, dominio, [{ id: atributoTemplate.codigo_atributo_ml, value_name: valorEscolhido }])
        : {};

    const atributos = percorrerFicha(ficha);

    const tamanho = atributos.find(({ attr }) => attr.tags?.includes("main_attribute_candidate"));
    const colunaDe = ({ rotulo, attr }: { rotulo: string; attr: AtributoFicha }): ColunaGrade => ({
        codigo_atributo_ml: attr.id,
        nome_atributo: attr.name,
        rotulo: rotulo || attr.name,
        obrigatorio: !!attr.tags?.includes("required"),
        tipo_medida: attr.tags?.find((t) => MEDIDAS.includes(t)) ?? null,
        // Medida de roupa não declara default_unit na ficha, mas o ML grava e devolve tudo em cm
        // (verificado nas tabelas já existentes da conta).
        unidade: attr.default_unit ?? (attr.tags?.some((t) => MEDIDAS.includes(t)) ? "cm" : null),
        valores: (attr.values ?? []).map((v) => v.name ?? "").filter(Boolean),
        ids_valores: Object.fromEntries(
            (attr.values ?? []).filter((v) => v.name).map((v) => [v.name as string, v.id ?? null]),
        ),
    });

    return {
        dominio_ml: dominio,
        atributo_template: atributoTemplate,
        coluna_tamanho: tamanho ? colunaDe(tamanho) : null,
        // Só as medidas: o resto da ficha é filtro (marca, gênero) ou coluna que o ML preenche
        // sozinho (FILTRABLE_SIZE é read_only e derivado do tamanho).
        colunas_medida: atributos
            .filter(({ attr }) => attr.tags?.some((t) => MEDIDAS.includes(t)) && !attr.tags?.includes("read_only"))
            .map(colunaDe),
        colunas_lista: atributos
            .filter(
                ({ attr }) =>
                    attr.value_type === "list" &&
                    attr.tags?.includes("required") &&
                    !attr.tags?.includes("grid_filter") &&
                    attr.id !== tamanho?.attr.id,
            )
            .map(colunaDe),
    };
};

// Todas as tabelas que a conta tem no domínio, varridas por valor do template (gênero). O ML não
// tem "listar as tabelas do vendedor": POST /catalog/charts/search exige os filtros preenchidos, e
// filtro que falta é 400. Então a lista completa é uma busca por gênero.
export const listarGradesDaConta = async (idsProdutos: number[]): Promise<{
    dominio_ml: string;
    grades: (GradeAnuncio & { valor_template: string })[];
}> => {
    const { dominio, accessToken, filtros, template } = await contextoGradeProduto(idsProdutos);
    if (!template) return { dominio_ml: dominio, grades: [] };

    const usuario = (await buscarUsuarioMercadoLivre(accessToken)) as { id: number };
    const encontradas: (GradeAnuncio & { valor_template: string })[] = [];
    const vistas = new Set<string>();

    for (const valor of template.valores) {
        // Os outros filtros (marca) vão com o valor do produto; sem eles a busca é 400. Marca não
        // restringe o resultado na prática — a tabela não guarda marca —, mas é obrigatória.
        const filtrosDaBusca = filtros
            .filter((f) => f.codigo_atributo_ml !== template.codigo_atributo_ml)
            .map((f) => ({ id: f.codigo_atributo_ml, valor: f.valor || "Genérica" }));

        const grades = await buscarGradesMercadoLivre(accessToken, {
            dominio,
            sellerId: usuario.id,
            filtros: [...filtrosDaBusca, { id: template.codigo_atributo_ml, valor }],
        });

        for (const grade of grades) {
            const codigo = String(grade.id);
            if (vistas.has(codigo)) continue;
            vistas.add(codigo);
            encontradas.push({ ...normalizarGrade(grade), valor_template: valor });
        }
    }

    return { dominio_ml: dominio, grades: encontradas };
};

export type CriacaoGrade = {
    ids_produtos: number[];
    nome_grade: string;
    // Valor do atributo de template — o gênero da tabela.
    valor_template: string;
    linhas: { tamanho: string; medidas: Record<string, string> }[];
};

// Cria a tabela na conta do Mercado Livre. Uma tabela por gênero: a mesma grade não atende dois
// gêneros, e é por isso que a tela oferece copiar as linhas de uma existente em vez de "reusar".
// Monta uma linha da tabela no formato do ML: tamanho, colunas de lista obrigatórias (FILTRABLE_SIZE)
// e medidas com unidade. Usada ao criar a tabela e ao acrescentar um tamanho a uma existente.
const montarLinhaGradeML = (
    modelo: Awaited<ReturnType<typeof buscarModeloGrade>>,
    linha: { tamanho: string; medidas: Record<string, string> },
) => {
    const obrigatorias = modelo.colunas_medida.filter((c) => c.obrigatorio);
    const tamanho = linha.tamanho.trim();
    if (!tamanho) throw { status: 400, message: "Toda linha precisa do tamanho da etiqueta" };

    const faltando = obrigatorias.filter((c) => !(linha.medidas[c.codigo_atributo_ml] ?? "").trim());
    if (faltando.length > 0) {
        throw {
            status: 400,
            message: `Tamanho ${tamanho}: preencha ${faltando.map((c) => c.nome_atributo).join(", ")} — o Mercado Livre exige essa(s) medida(s) em toda linha.`,
        };
    }

    // Equivalência de tamanho: quando o valor digitado está na lista do ML, casa sozinho; se
    // não estiver, é preciso escolher — daí a mensagem com os valores aceitos.
    const listas = modelo.colunas_lista.map((coluna) => {
        const escolhido = (linha.medidas[coluna.codigo_atributo_ml] ?? "").trim();
        const valor = escolhido || coluna.valores.find((v) => v.toLowerCase() === tamanho.toLowerCase()) || "";
        if (!valor) {
            throw {
                status: 400,
                message:
                    `Tamanho ${tamanho}: escolha ${coluna.nome_atributo} — o Mercado Livre exige esse campo em toda linha e ` +
                    `"${tamanho}" não está na lista dele. Valores aceitos: ${coluna.valores.join(", ")}.`,
            };
        }
        if (!coluna.valores.some((v) => v.toLowerCase() === valor.toLowerCase())) {
            throw {
                status: 400,
                message: `Tamanho ${tamanho}: "${valor}" não é um valor aceito em ${coluna.nome_atributo}. Aceitos: ${coluna.valores.join(", ")}.`,
            };
        }
        // Com o id do valor: o ML recusa a lista fechada mandada só pelo nome
        // ("invalid_row_attribute_value") — a equivalência de tamanho precisa do value_id.
        const idValor = coluna.ids_valores?.[valor] ?? null;
        return { id: coluna.codigo_atributo_ml, values: [{ id: idValor, name: valor }] };
    });

    return {
        attributes: [
            { id: modelo.coluna_tamanho!.codigo_atributo_ml, values: [{ name: tamanho }] },
            ...listas,
            // As medidas são number_unit: o ML espera "88 cm", não "88". A tela manda só o
            // número; a unidade vem da ficha (cm quando o ML não a declara, que é o caso das
            // medidas de roupa).
            ...modelo.colunas_medida
                .filter((c) => (linha.medidas[c.codigo_atributo_ml] ?? "").trim())
                .map((c) => ({
                    id: c.codigo_atributo_ml,
                    values: [{ name: formatarValorAtributoML(linha.medidas[c.codigo_atributo_ml] as string, c.unidade ?? "cm") }],
                })),
        ],
    };
};

export const criarGradeDaConta = async (dados: CriacaoGrade): Promise<GradeAnuncio> => {
    if (!dados.nome_grade?.trim()) throw { status: 400, message: "Dê um nome à tabela de medidas" };
    if (dados.linhas.length === 0) throw { status: 400, message: "A tabela precisa de ao menos um tamanho" };

    const { dominio, accessToken, siteId } = await contextoGradeProduto(dados.ids_produtos);
    const modelo = await buscarModeloGrade(dados.ids_produtos, dados.valor_template);

    if (!modelo.coluna_tamanho) {
        throw { status: 502, message: "O Mercado Livre não informou qual é a coluna de tamanho desta tabela de medidas." };
    }

    const tamanhosRepetidos = dados.linhas
        .map((l) => l.tamanho.trim().toLowerCase())
        .filter((t, i, todos) => todos.indexOf(t) !== i);
    if (tamanhosRepetidos.length > 0) {
        throw { status: 400, message: `Cada tamanho só pode aparecer uma vez na tabela: ${[...new Set(tamanhosRepetidos)].join(", ")}` };
    }

    const rows = dados.linhas.map((linha) => montarLinhaGradeML(modelo, linha));

    // MIXED_MEASURE porque a tela deixa preencher medidas do corpo e da peça na mesma tabela — é o
    // que as tabelas já existentes na conta usam.
    const payload: Record<string, unknown> = {
        names: { [siteId]: dados.nome_grade.trim() },
        domain_id: dominio.replace(new RegExp(`^${siteId}-`), ""),
        site_id: siteId,
        type: "SPECIFIC",
        measure_type: "MIXED_MEASURE",
        // Objeto, não array: mandar `[{...}]` (como aparece em exemplo da doc) responde 400
        // "Cannot deserialize value of type ChartMainAttribute from Array value".
        main_attribute: { site_id: siteId, id: modelo.coluna_tamanho.codigo_atributo_ml },
        attributes: modelo.atributo_template
            ? [{ id: modelo.atributo_template.codigo_atributo_ml, values: [{ name: dados.valor_template }] }]
            : [],
        rows,
    };

    return normalizarGrade(await criarGradeMercadoLivre(accessToken, payload));
};

// Formulário para acrescentar um tamanho a uma tabela que já existe: as colunas vêm da ficha do
// domínio no gênero DA TABELA (imutável no ML), não no do produto — a de "Meninas" pode medir outras
// coisas que a de "Mulher".
export const buscarModeloLinhaGrade = async (codigoGrade: string, idsProdutos: number[]) => {
    const { accessToken, template } = await contextoGradeProduto(idsProdutos);
    const grade = await buscarGradeMercadoLivrePorId(accessToken, codigoGrade);
    const valorTemplate = template
        ? (grade.attributes ?? []).find((a) => a.id === template.codigo_atributo_ml)?.values?.[0]?.name ?? undefined
        : undefined;
    const modelo = await buscarModeloGrade(idsProdutos, valorTemplate);
    return { modelo, valor_template: valorTemplate ?? null, grade: normalizarGrade(grade) };
};

// Acrescenta UM tamanho a uma tabela da conta (POST /catalog/charts/{id}/rows). Não tem volta: a
// API não apaga linha nem muda o tamanho dela depois (ver seção 13 da referência do ML).
export const acrescentarLinhaGrade = async (
    codigoGrade: string,
    dados: { ids_produtos: number[]; tamanho: string; medidas: Record<string, string> },
): Promise<GradeAnuncio> => {
    const { modelo, grade } = await buscarModeloLinhaGrade(codigoGrade, dados.ids_produtos);
    if (!modelo.coluna_tamanho) {
        throw { status: 502, message: "O Mercado Livre não informou qual é a coluna de tamanho desta tabela de medidas." };
    }
    const tamanho = (dados.tamanho ?? "").trim();
    if (grade.linhas.some((l) => (l.tamanho ?? "").trim().toLowerCase() === tamanho.toLowerCase())) {
        throw { status: 400, message: `A tabela já tem o tamanho "${tamanho}".` };
    }

    const linha = montarLinhaGradeML(modelo, { tamanho, medidas: dados.medidas ?? {} });
    const accessToken = await obterTokenAcessoMercadoLivre();
    await acrescentarLinhaGradeMercadoLivre(accessToken, codigoGrade, linha);
    return normalizarGrade(await buscarGradeMercadoLivrePorId(accessToken, codigoGrade));
};

// Exclui a tabela na conta do ML. A tabela usada por algum anúncio não some: o ML confere o
// vínculo por conta própria e devolve esse aviso, que é repassado inteiro para a tela.
export const excluirGradeDaConta = async (codigoGrade: string): Promise<string | null> => {
    if (!codigoGrade.trim()) throw { status: 400, message: "Informe a tabela a excluir" };

    const accessToken = await obterTokenAcessoMercadoLivre();
    const resposta = await excluirGradeMercadoLivre(accessToken, codigoGrade.trim());

    return resposta?.message ?? null;
};

// Resolve, para cada item que vai ao ar, a linha da grade que o payload precisa carregar. Devolve
// um mapa vazio quando a categoria não usa guia de tamanhos — aí nada é acrescentado ao payload.
//
// A linha pode vir escolhida da tela; quando não vem, é deduzida pelo tamanho (SIZE) do produto,
// que é o mesmo dado que o ML usa para montar a linha. Sem correspondência o erro sai aqui, com os
// tamanhos que a grade tem — melhor do que o "missing.fashion_grid.grid_row_id.values" do ML.
const resolverLinhasGradeAnuncio = async (
    accessToken: string,
    codigoCategoriaML: string,
    codigoGrade: string | null | undefined,
    itens: { id_produto: number; rotulo: string; atributos: { codigo_atributo_ml: string | null; valor: string }[]; codigo_linha_grade_ml?: string | null }[],
): Promise<Map<number, { codigo_grade_ml: string; codigo_linha_grade_ml: string }>> => {
    const { exigeGrade } = await analisarGradeCategoriaML(accessToken, codigoCategoriaML);
    if (!exigeGrade) return new Map();

    if (!codigoGrade) {
        throw {
            status: 400,
            message:
                "Esta categoria é de moda e o Mercado Livre só publica com uma tabela de medidas (guia de tamanhos). " +
                "Escolha a tabela na etapa de configuração do anúncio. Se a conta ainda não tiver nenhuma para este " +
                "tipo de peça, crie-a no Mercado Livre e tente de novo.",
        };
    }

    const grade = await buscarGradeMercadoLivrePorId(accessToken, codigoGrade);
    const linhas = (grade.rows ?? []).map(descreverLinhaGrade);
    if (linhas.length === 0) {
        throw { status: 400, message: `A tabela de medidas ${codigoGrade} não tem nenhuma linha de tamanho no Mercado Livre.` };
    }

    const tamanhosDisponiveis = linhas.map((l) => l.tamanho).filter(Boolean).join(", ");
    const resolvidas = new Map<number, { codigo_grade_ml: string; codigo_linha_grade_ml: string }>();

    // A grade carrega os valores dos filtros com que foi criada (Marca, Gênero). O ML recusa o item
    // cujo atributo diverge do da grade — 400 invalid.fashion_grid.attributes.values, "Attribute
    // [GENDER] is not valid", que não diz o que está errado. Verificado na conta em 09/09/2026.
    const filtrosDaGrade = (grade.attributes ?? [])
        .map((a) => ({ id: a.id, nome: a.name ?? a.id, valor: (a.values?.[0]?.name ?? "").trim() }))
        .filter((f) => f.valor);

    for (const item of itens) {
        for (const filtro of filtrosDaGrade) {
            const valorProduto = valorAtributoProduto(item.atributos, filtro.id);
            if (valorProduto && valorProduto.toLowerCase() !== filtro.valor.toLowerCase()) {
                throw {
                    status: 400,
                    message:
                        `${item.rotulo}: a tabela de medidas escolhida é de ${filtro.nome} "${filtro.valor}", mas o produto está como ` +
                        `"${valorProduto}". Escolha uma tabela do mesmo ${filtro.nome} ou corrija o produto — o Mercado Livre recusa a ` +
                        "publicação quando os dois não batem.",
                };
            }
        }
    }

    for (const item of itens) {
        const escolhida = (item.codigo_linha_grade_ml ?? "").trim();
        if (escolhida) {
            if (!linhas.some((l) => l.codigo_linha_grade_ml === escolhida)) {
                throw { status: 400, message: `${item.rotulo}: a linha ${escolhida} não pertence à tabela de medidas ${codigoGrade}.` };
            }
            resolvidas.set(item.id_produto, { codigo_grade_ml: String(grade.id), codigo_linha_grade_ml: escolhida });
            continue;
        }

        const tamanho = valorAtributoProduto(item.atributos, ATRIBUTO_TAMANHO_ML);
        const porTamanho = tamanho
            ? linhas.find((l) => (l.tamanho ?? "").toLowerCase() === tamanho.toLowerCase())
            : undefined;

        if (!porTamanho) {
            throw {
                status: 400,
                message: tamanho
                    ? `${item.rotulo}: a tabela de medidas escolhida não tem o tamanho "${tamanho}". Tamanhos da tabela: ${tamanhosDisponiveis}.`
                    : `${item.rotulo}: preencha o atributo Tamanho para o Mercado Livre saber qual linha da tabela de medidas usar.`,
            };
        }

        resolvidas.set(item.id_produto, { codigo_grade_ml: String(grade.id), codigo_linha_grade_ml: porTamanho.codigo_linha_grade_ml });
    }

    return resolvidas;
};

// Os dois atributos que o payload carrega quando a categoria usa guia de tamanhos.
const atributosGradeML = (
    grade: { codigo_grade_ml: string; codigo_linha_grade_ml: string } | undefined,
): { id: string; value_name: string }[] =>
    grade
        ? [
              { id: ATRIBUTO_GRADE_ML, value_name: grade.codigo_grade_ml },
              { id: ATRIBUTO_LINHA_GRADE_ML, value_name: grade.codigo_linha_grade_ml },
          ]
        : [];

// Campo apagado na tela chega null, e Number(null) publicaria preço ou estoque zero no ML.
export const exigirPrecoEEstoque = (itens: { valor_venda_anuncio_item: unknown; quantidade_anuncio_item: unknown }[]) => {
    for (const { valor_venda_anuncio_item: preco, quantidade_anuncio_item: quantidade } of itens) {
        if (preco == null || !Number.isFinite(Number(preco)) || Number(preco) < 0) {
            throw { status: 400, message: "Informe um preço válido." };
        }
        if (quantidade == null || !Number.isInteger(Number(quantidade)) || Number(quantidade) < 0) {
            throw { status: 400, message: "A quantidade deve ser um número inteiro." };
        }
    }
};

// Cria um anúncio a partir de um produto individual: valida estoque/SKU/atributos, publica no ML
// (item único) e persiste localmente.
export const criarAnuncioProduto = async (dados: CriacaoAnuncioProduto, opcoes?: OpcoesCriacaoAnuncio): Promise<ResultadoCriacaoAnuncio> => {
    exigirPrecoEEstoque([dados]);
    const produto = await buscarProdutoParaAnuncio(dados.id_produto);
    if (!produto) throw { status: 404, message: "Produto não encontrado" };

    const disponivel = await estoqueDisponivelProduto(produto.id_produto, produto.quantidade_produto);
    if (dados.quantidade_anuncio_item > disponivel) {
        throw { status: 400, message: `Quantidade anunciada (${dados.quantidade_anuncio_item}) maior que o estoque disponível (${disponivel})` };
    }

    await verificarSkuDisponivel(produto.id_produto, produto.nome_produto);
    await exigirDadosFiscais([produto.id_produto]);

    const { categoria, atributos: atributosCategoria } = await buscarCategoriaParaAnuncio(produto.id_categoria);
    const atributosProduto = await buscarAtributosProdutoML(produto.id_produto);
    validarAtributosObrigatorios(atributosCategoria, atributosProduto, produto.nome_produto);

    const accessToken = await obterTokenAcessoMercadoLivre();

    // Guia de tamanhos: em categoria de moda o ML exige SIZE_GRID_ID/SIZE_GRID_ROW_ID no payload.
    // Fora dela o mapa volta vazio e nada muda.
    const gradesPorProduto = await resolverLinhasGradeAnuncio(
        accessToken,
        categoria.codigo_categoria_ml as string,
        dados.codigo_grade_ml,
        [{
            id_produto: produto.id_produto,
            rotulo: produto.nome_produto,
            atributos: atributosProduto,
            codigo_linha_grade_ml: dados.codigo_linha_grade_ml,
        }],
    );
    const gradeDoProduto = gradesPorProduto.get(produto.id_produto);
    const regraGtin = await buscarRegraGtinML(accessToken, categoria.codigo_categoria_ml as string);

    const payload: Record<string, unknown> = {
        // Modelo User Products (ver documentação/referencias-api-mercado-livre): quem escreve o
        // título é o ML, compondo family_name + os atributos de variação do item — verificado na
        // conta em 28/08/2026, onde family_name "Calça Jeans Skinny Ri19..." vira o título
        // "Calça Jeans Skinny Ri19... Azul Jeans 40". Por isso NÃO se manda "title": mandar o
        // título já completo faria o ML repetir cor e tamanho no fim ("... Azul 40 Azul Jeans 40").
        // O campo da tela pede justamente o nome genérico, sem variação.
        family_name: dados.titulo_anuncio,
        category_id: categoria.codigo_categoria_ml,
        price: dados.valor_venda_anuncio_item,
        currency_id: "BRL",
        available_quantity: dados.quantidade_anuncio_item,
        buying_mode: "buy_it_now",
        listing_type_id: TIPO_ANUNCIO_PARA_LISTING_TYPE[dados.tipo_anuncio],
        attributes: [
            ITEM_NOVO_ML,
            ...mapearAtributosML(atributosProduto),
            ...atributosEmbalagemML(produto),
            ...atributosGtinML(regraGtin, produto),
            ...atributosGradeML(gradeDoProduto),
            { id: "SELLER_SKU", value_name: produto.sku_produto },
        ],
    };

    let fotosDoPayload: { source: string }[] = [];
    if (dados.imagens.length > 0) {
        fotosDoPayload = [...dados.imagens]
            .sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem)
            .map((img) => ({ source: img.url_imagem }));
        payload.pictures = fotosDoPayload;
    }

    // Validação antes de publicar, sempre — não só em homologação. O POST /items/validate cobra as
    // mesmas exigências do POST /items (atributo fora da lista, grade de tamanhos ausente, medidas da
    // embalagem faltando) sem criar nada, então é ele que transforma um anúncio recusado pela metade
    // num erro de tela antes de qualquer coisa subir ao ar.
    const avisos = await validarAnuncioMercadoLivre(accessToken, payload);

    if (opcoes?.somenteValidar) return { validacao: true, avisos: avisosParaTela(avisos) };

    if (await obterModoHomologacaoML()) {
        return {
            homologacao: true,
            mensagem: `"${dados.titulo_anuncio}" passaria na validação do Mercado Livre. Nada foi publicado.${sufixoAvisosValidacao(avisos)}`,
        };
    }

    const criado = (await criarAnuncioMercadoLivre(accessToken, payload)) as { id: string; permalink: string; title?: string; status?: string };

    // Reenvia as fotos logo na sequência: no User Products o ML pode reencaixar o item num User
    // Product antigo (mesma chave de atributos, mesmo de anúncio excluído) e ignorar as fotos do
    // POST — a galeria é do User Product, e só o PUT /items com pictures repassa para ele. Ver o
    // comentário longo em criarAnuncioFamilia.
    if (fotosDoPayload.length > 0) {
        try {
            await atualizarAnuncioMercadoLivre(accessToken, criado.id, { pictures: fotosDoPayload });
        } catch (erroAviso) {
            avisos.push({
                codigo: null,
                mensagem: `As fotos de ${criado.id} podem demorar a aparecer no ML: ${(erroAviso as ErroController)?.message ?? "erro desconhecido"}`,
            });
        }
    }

    // O título exibido é o que o ML compôs, não o que foi digitado — guardar o digitado deixaria a
    // tela mostrando um título que não é o do anúncio, e a primeira sincronização o sobrescreveria.
    const tituloPublicado = criado.title || dados.titulo_anuncio;

    // O status vem do ML: item novo pode nascer em "under_review" (aguardando aprovação).
    const statusCriado = await statusCriadoNoML(accessToken, criado.id, criado.status);

    if (dados.descricao_anuncio) {
        await atualizarDescricaoMercadoLivre(accessToken, criado.id, dados.descricao_anuncio);
    }

    const resultado = (await db.query(
        `insert into anuncio (
            tipo_origem_anuncio, id_familia, id_produto, codigo_anuncio,
            titulo_anuncio, tipo_anuncio, status_anuncio, permalink_anuncio, descricao_anuncio
        ) values ('produto', null, ?, ?, ?, ?, ?, ?, ?)`,
        [produto.id_produto, criado.id, tituloPublicado, dados.tipo_anuncio, statusCriado, criado.permalink, dados.descricao_anuncio ?? null],
    )) as { insertId: number };
    const idAnuncio = resultado.insertId;

    const resultadoItem = (await db.query(
        `insert into anuncio_item (
            id_anuncio, id_produto, codigo_anuncio_item, nome_anuncio_item,
            valor_venda_anuncio_item, quantidade_anuncio_item, status_anuncio_item, atributos_anuncio_item,
            permalink_anuncio_item, codigo_grade_ml, codigo_linha_grade_ml
        ) values (?, ?, ?, null, ?, ?, ?, null, ?, ?, ?)`,
        [idAnuncio, produto.id_produto, `${criado.id}-UNICO`, dados.valor_venda_anuncio_item, dados.quantidade_anuncio_item, statusCriado, criado.permalink,
         gradeDoProduto?.codigo_grade_ml ?? null, gradeDoProduto?.codigo_linha_grade_ml ?? null],
    )) as { insertId: number };

    for (let i = 0; i < dados.imagens.length; i++) {
        await db.query(
            `insert into imagem (id_anuncio_item, url_imagem, ordem_exibicao_imagem) values (?, ?, ?)`,
            [resultadoItem.insertId, dados.imagens[i].url_imagem, i],
        );
    }

    // A modelagem de um produto avulso é ele mesmo; se ele pertence a uma família, a família é que
    // descreve a modelagem e é nela que a escolha fica registrada.
    await registrarGradePreferida(
        accessToken,
        categoria.codigo_categoria_ml as string,
        produto.id_familia ? { tipo: "familia", id: produto.id_familia } : { tipo: "produto", id: produto.id_produto },
        gradeDoProduto?.codigo_grade_ml,
    );

    return { ...await buscarAnuncioDetalhe(idAnuncio), avisos: avisosParaTela(avisos) };
};

// Encerra no ML anúncios recém-criados. Usado quando a publicação de uma família falha no meio:
// os membros já publicados ficariam à venda sem nenhum registro local que os controle.
const encerrarAnunciosPublicados = async (accessToken: string, codigos: string[]): Promise<string[]> => {
    const naoEncerrados: string[] = [];
    for (const codigo of codigos) {
        try {
            await atualizarAnuncioMercadoLivre(accessToken, codigo, { status: "closed" });
        } catch {
            naoEncerrados.push(codigo);
        }
    }
    return naoEncerrados;
};

// Cria um anúncio a partir de uma família. No modelo User Products cada variação é um anúncio
// próprio no ML (um MLB por membro), ligado aos irmãos pelo family_id que o ML atribui a partir do
// family_name — o array "variations" do formato antigo não é aceito nessas contas. Então aqui se
// publica um POST /items por membro, com o mesmo family_name, e localmente o grupo é guardado no
// mesmo formato que a sincronização já usa: anúncio-pai "FAM-{family_id}" com um anuncio_item por
// MLB. Assim criação e importação convergem, e editar/pausar/sincronizar família (que já iteram os
// MLBs dos itens) funcionam igual para anúncio criado aqui e para anúncio importado.
export const criarAnuncioFamilia = async (dados: CriacaoAnuncioFamilia, opcoes?: OpcoesCriacaoAnuncio): Promise<ResultadoCriacaoAnuncio> => {
    if (dados.itens.length === 0) throw { status: 400, message: "Informe ao menos um produto da família" };
    exigirPrecoEEstoque(dados.itens);

    const membros = await Promise.all(
        dados.itens.map(async (item) => {
            const produto = await buscarProdutoParaAnuncio(item.id_produto);
            if (!produto) throw { status: 404, message: `Produto ${item.id_produto} não encontrado` };
            const atributos = await buscarAtributosProdutoML(produto.id_produto);
            return { item, produto, atributos };
        }),
    );

    const idCategoria = membros[0].produto.id_categoria;
    if (membros.some((m) => m.produto.id_categoria !== idCategoria)) {
        throw { status: 400, message: "Todos os produtos da família devem ter a mesma categoria para anunciar juntos" };
    }

    const { categoria, atributos: atributosCategoria } = await buscarCategoriaParaAnuncio(idCategoria);

    validarVariacoesFamilia(atributosCategoria, membros);
    if (!dados.permitir_variacoes_separadas) {
        validarAtributosComunsFamilia(
            atributosCategoria,
            membros.map((m) => ({ nome: m.produto.nome_produto, atributos: m.atributos, embalagem: m.produto })),
        );
    }

    for (const m of membros) {
        validarAtributosObrigatorios(atributosCategoria, m.atributos, m.produto.nome_produto);
        const disponivel = await estoqueDisponivelProduto(m.produto.id_produto, m.produto.quantidade_produto);
        if (m.item.quantidade_anuncio_item > disponivel) {
            throw { status: 400, message: `${m.produto.nome_produto}: quantidade anunciada (${m.item.quantidade_anuncio_item}) maior que o estoque disponível (${disponivel})` };
        }
        await verificarSkuDisponivel(m.produto.id_produto, m.produto.nome_produto);
    }
    await exigirDadosFiscais(membros.map((m) => m.produto.id_produto));

    // Atributos de variação continuam importando localmente: são eles que nomeiam a variação na
    // tela (atributos_anuncio_item). No payload do ML vão junto dos demais, no "attributes" do
    // próprio membro — é o que diferencia um irmão do outro dentro da família.
    const idsAtributosVariante = new Set(
        atributosCategoria.filter((a) => a.variante_categoria_atributo).map((a) => a.id_atributo),
    );

    const familias = (await db.query(
        `select nome_familia from familia where id_familia = ?`,
        [dados.id_familia],
    )) as { nome_familia: string }[];
    // O nome da família é exatamente o nome genérico que o ML espera em family_name — ver
    // criarAnuncioProduto para por que o título completo não serve.
    const nomeFamilia = familias[0]?.nome_familia ?? dados.titulo_anuncio;

    const accessToken = await obterTokenAcessoMercadoLivre();

    // Uma grade só para a família inteira (é o User Product que aponta para a tabela), com uma
    // linha por membro: cada variação tem o seu tamanho.
    const gradesPorProduto = await resolverLinhasGradeAnuncio(
        accessToken,
        categoria.codigo_categoria_ml as string,
        dados.codigo_grade_ml,
        membros.map((m) => ({
            id_produto: m.produto.id_produto,
            rotulo: m.produto.nome_produto,
            atributos: m.atributos,
            codigo_linha_grade_ml: m.item.codigo_linha_grade_ml,
        })),
    );

    const regraGtin = await buscarRegraGtinML(accessToken, categoria.codigo_categoria_ml as string);

    const ordenar = (imagens: { url_imagem: string; ordem_exibicao_imagem: number }[]) =>
        [...imagens].sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem);

    const imagensComuns = ordenar(dados.imagens);

    // Cada variação é um anúncio próprio no ML e tem a própria galeria: mandar as mesmas fotos para
    // todos os irmãos fazia o comprador escolher "Azul" e ver a foto da vermelha. Quem não enviou
    // foto específica continua herdando as comuns — é o caso de variação por tamanho, em que a peça
    // é a mesma.
    const imagensDoMembro = (m: typeof membros[number]) =>
        m.item.imagens && m.item.imagens.length > 0 ? ordenar(m.item.imagens) : imagensComuns;

    const montarPayloadMembro = (m: typeof membros[number]): Record<string, unknown> => {
        const payload: Record<string, unknown> = {
            family_name: nomeFamilia,
            category_id: categoria.codigo_categoria_ml,
            price: m.item.valor_venda_anuncio_item,
            currency_id: "BRL",
            available_quantity: m.item.quantidade_anuncio_item,
            buying_mode: "buy_it_now",
            listing_type_id: TIPO_ANUNCIO_PARA_LISTING_TYPE[dados.tipo_anuncio],
            attributes: [
                ITEM_NOVO_ML,
                ...mapearAtributosML(m.atributos),
                ...atributosEmbalagemML(m.produto),
                ...atributosGtinML(regraGtin, m.produto),
                ...atributosGradeML(gradesPorProduto.get(m.produto.id_produto)),
                { id: "SELLER_SKU", value_name: m.produto.sku_produto },
            ],
        };
        const imagens = imagensDoMembro(m);
        if (imagens.length > 0) {
            payload.pictures = imagens.map((img) => ({ source: img.url_imagem }));
        }
        return payload;
    };

    // Valida TODOS os membros antes de publicar qualquer um. A família é publicada membro a membro:
    // sem isso, o quinto recusado pelo ML deixa quatro anúncios no ar para serem encerrados na volta
    // (encerrarAnunciosPublicados), com a janela em que ficaram à venda e o risco de algum não
    // encerrar. Validando antes, o erro aparece com nada publicado.
    const avisos: AvisoMercadoLivre[] = [];
    for (const m of membros) {
        avisos.push(...await validarAnuncioMercadoLivre(accessToken, montarPayloadMembro(m)));
    }

    if (opcoes?.somenteValidar) return { validacao: true, avisos: avisosParaTela(avisos) };

    if (await obterModoHomologacaoML()) {
        return {
            homologacao: true,
            mensagem: `"${nomeFamilia}" passaria na validação do Mercado Livre, com ${dados.itens.length} anúncios (um por variação). Nada foi publicado.${sufixoAvisosValidacao(avisos)}`,
        };
    }

    type MembroPublicado = { membro: typeof membros[number]; id: string; permalink: string; familyId: string | null; status: StatusAnuncioLocal };
    const publicados: MembroPublicado[] = [];

    try {
        for (const m of membros) {
            const criado = (await criarAnuncioMercadoLivre(accessToken, montarPayloadMembro(m))) as {
                id: string;
                permalink: string;
                family_id?: number | string | null;
                status?: string;
            };
            publicados.push({
                membro: m,
                id: criado.id,
                permalink: criado.permalink,
                familyId: criado.family_id != null ? String(criado.family_id) : null,
                status: await statusCriadoNoML(accessToken, criado.id, criado.status),
            });

            if (dados.descricao_anuncio) {
                await atualizarDescricaoMercadoLivre(accessToken, criado.id, dados.descricao_anuncio);
            }

            // No User Products o ML reencaixa o item publicado num User Product JÁ EXISTENTE quando a
            // família e a chave de atributos batem com um produto antigo (mesmo de anúncio excluído) —
            // e nesse reaproveitamento as fotos do POST são ignoradas: a galeria fica a do produto
            // antigo, que é o que fez o recadastro nascer com a imagem do anúncio apagado. A doc do
            // ML garante que `PUT /items` com `pictures` repassa ao User Product (a galeria é dele),
            // então reenvia logo depois da publicação. Em UP recém-criado o PUT é idempotente
            // (mesmas fotos). Falha aqui não derruba a criação — vira aviso, e a ressincronização
            // depois conta o estado real do ML.
            const imagensPublicadas = imagensDoMembro(m);
            if (imagensPublicadas.length > 0) {
                try {
                    await atualizarAnuncioMercadoLivre(accessToken, criado.id, {
                        pictures: imagensPublicadas.map((img) => ({ source: img.url_imagem })),
                    });
                } catch (erroAviso) {
                    avisos.push({
                        codigo: null,
                        mensagem: `As fotos de ${criado.id} podem demorar a aparecer no ML: ${(erroAviso as ErroController)?.message ?? "erro desconhecido"}`,
                    });
                }
            }
        }
    } catch (erro) {
        // Publicação parcial: o que já subiu fica à venda sem controle nenhum aqui. Encerra antes de
        // propagar o erro, e se algum não puder ser encerrado diz qual, para o usuário resolver no ML.
        const original = (erro as ErroController)?.message ?? "Falha ao publicar a família no Mercado Livre";
        const naoEncerrados = await encerrarAnunciosPublicados(accessToken, publicados.map((p) => p.id));
        const sufixo = naoEncerrados.length > 0
            ? ` Atenção: não foi possível encerrar ${naoEncerrados.join(", ")} — encerre manualmente no Mercado Livre.`
            : publicados.length > 0
                ? ` Os ${publicados.length} anúncios já publicados foram encerrados; nada ficou no ar.`
                : "";
        throw { status: (erro as ErroController)?.status ?? 502, message: `${original}${sufixo}` };
    }

    // family_id é atribuído pelo ML e é o que agrupa os irmãos. Se o POST não o devolveu, relê os
    // itens criados para pegá-lo — sem ele o grupo local não casaria com o que a sincronização monta.
    let familyId = publicados.find((p) => p.familyId)?.familyId ?? null;
    if (!familyId) {
        const relidos = await buscarAnunciosEmLoteMercadoLivre(accessToken, publicados.map((p) => p.id));
        familyId = relidos.find((a) => a.family_id != null)?.family_id?.toString() ?? null;
    }

    const codigoAnuncio = `${PREFIXO_FAMILIA}${familyId ?? publicados[0].id}`;

    // O family_id pertence ao grupo do ML, e a conta RETEM o grupo e os User Products (com as
    // galerias deles) mesmo depois de os itens serem excluídos: republicar produtos com os mesmos
    // atributos reencaixa os novos MLBs nos User Products antigos, herança é do lado do ML. Local,
    // porém, novo anúncio é pai NOVO: quem estiver arquivado não é revivido — ganha o sufixo de
    // histórico na exclusão e, se ainda segurar o código, solta aqui embaixo. Pai vivo com o mesmo
    // código é o mesmo grupo do ML em andamento, então os membros novos entram nele.
    const existentes = (await db.query(
        `select id_anuncio, arquivado_anuncio from anuncio where codigo_anuncio = ?`,
        [codigoAnuncio],
    )) as { id_anuncio: number; arquivado_anuncio: boolean }[];

    if (existentes[0]?.arquivado_anuncio) {
        await db.query(
            `update anuncio set codigo_anuncio = concat(codigo_anuncio, '-HIST-', id_anuncio) where id_anuncio = ?`,
            [existentes[0].id_anuncio],
        );
    }

    const paiVivo = existentes[0] && !existentes[0].arquivado_anuncio ? existentes[0] : null;

    // Status do pai: o que o ML disse dos membros. Se algum membro estiver ativo, o anúncio está
    // em venda; se todos estiverem em análise (item novo aguardando aprovação), o pai também está.
    const statusDoPai: StatusAnuncioLocal = publicados.some((p) => p.status === "ativo")
        ? "ativo"
        : publicados.some((p) => p.status === "pausado")
            ? "pausado"
            : publicados.some((p) => p.status === "em_analise")
                ? "em_analise"
                : "encerrado";

    let idAnuncio: number;
    if (paiVivo) {
        idAnuncio = paiVivo.id_anuncio;
        await db.query(
            `update anuncio set
                tipo_origem_anuncio = 'familia', id_familia = ?, titulo_anuncio = ?, tipo_anuncio = ?,
                status_anuncio = ?, permalink_anuncio = ?, descricao_anuncio = ?
             where id_anuncio = ?`,
            [
                dados.id_familia, nomeFamilia, dados.tipo_anuncio, statusDoPai,
                publicados[0].permalink, dados.descricao_anuncio ?? null, idAnuncio,
            ],
        );
    } else {
        const resultado = (await db.query(
            `insert into anuncio (
                tipo_origem_anuncio, id_familia, id_produto, codigo_anuncio,
                titulo_anuncio, tipo_anuncio, status_anuncio, permalink_anuncio, descricao_anuncio
            ) values ('familia', ?, null, ?, ?, ?, ?, ?, ?)`,
            [dados.id_familia, codigoAnuncio, nomeFamilia, dados.tipo_anuncio, statusDoPai, publicados[0].permalink, dados.descricao_anuncio ?? null],
        )) as { insertId: number };
        idAnuncio = resultado.insertId;
    }

    for (const p of publicados) {
        const atributosVariante: Record<string, string> = {};
        for (const a of p.membro.atributos) {
            if (idsAtributosVariante.has(a.id_atributo)) atributosVariante[a.nome_atributo] = a.valor;
        }

        const gradeDoMembro = gradesPorProduto.get(p.membro.produto.id_produto);

        const resultadoItem = (await db.query(
            `insert into anuncio_item (
                id_anuncio, id_produto, codigo_anuncio_item, nome_anuncio_item,
                valor_venda_anuncio_item, quantidade_anuncio_item, status_anuncio_item, atributos_anuncio_item,
                permalink_anuncio_item, codigo_grade_ml, codigo_linha_grade_ml
            ) values (?, ?, ?, ?, ?, ?, 'ativo', ?, ?, ?, ?)`,
            [
                idAnuncio,
                p.membro.produto.id_produto,
                p.id,
                p.membro.produto.nome_produto,
                p.membro.item.valor_venda_anuncio_item,
                p.membro.item.quantidade_anuncio_item,
                Object.keys(atributosVariante).length > 0 ? JSON.stringify(atributosVariante) : null,
                p.permalink,
                gradeDoMembro?.codigo_grade_ml ?? null,
                gradeDoMembro?.codigo_linha_grade_ml ?? null,
            ],
        )) as { insertId: number };

        const imagensMembro = imagensDoMembro(p.membro);
        for (let j = 0; j < imagensMembro.length; j++) {
            await db.query(
                `insert into imagem (id_anuncio_item, url_imagem, ordem_exibicao_imagem) values (?, ?, ?)`,
                [resultadoItem.insertId, imagensMembro[j].url_imagem, j],
            );
        }
    }

    // A tabela é uma só para o anúncio inteiro (o que muda entre os membros é a linha), então basta
    // a do primeiro membro para registrar a escolha da família.
    await registrarGradePreferida(
        accessToken,
        categoria.codigo_categoria_ml as string,
        { tipo: "familia", id: dados.id_familia },
        gradesPorProduto.get(membros[0].produto.id_produto)?.codigo_grade_ml,
    );

    return { ...await buscarAnuncioDetalhe(idAnuncio), avisos: avisosParaTela(avisos) };
};

// Produtos que ainda podem virar variação de um anúncio de família: mesma família local, sem
// anúncio ativo/pausado. A família local vem do anúncio ou, nos importados, dos produtos já ligados.
export const listarProdutosDisponiveisParaVariacao = async (idAnuncio: number) => {
    const detalhe = await buscarAnuncioDetalhe(idAnuncio);
    if (!isAnuncioFamilia(detalhe.codigo_anuncio)) return { id_familia: null, produtos: [] };

    const idsItens = detalhe.itens.map((i) => i.id_produto).filter((id): id is number => id != null);
    let idFamilia = detalhe.id_familia ?? null;
    if (idFamilia == null && idsItens.length > 0) {
        const linhas = (await db.query(
            `select id_familia from produto where id_produto in (${idsItens.map(() => "?").join(",")}) and id_familia is not null limit 1`,
            idsItens,
        )) as { id_familia: number }[];
        idFamilia = linhas[0]?.id_familia ?? null;
    }
    if (idFamilia == null) return { id_familia: null, produtos: [] };

    const produtos = (await db.query(
        `select p.id_produto, p.nome_produto, p.sku_produto, p.quantidade_produto
         from produto p
         where p.id_familia = ?
           and not exists (
               select 1 from anuncio_item ai join anuncio a on a.id_anuncio = ai.id_anuncio
               where ai.id_produto = p.id_produto and a.status_anuncio in ('ativo', 'pausado', 'em_analise')
                 and ai.status_anuncio_item <> 'encerrado'
           )
         order by p.nome_produto`,
        [idFamilia],
    )) as { id_produto: number; nome_produto: string; sku_produto: string; quantidade_produto: number }[];

    const resultado = [];
    for (const p of produtos) {
        // Mesma regra da publicação: anunciado em outro lugar (inclusive por vínculo) fica de fora.
        const emOutroAnuncio = (await db.query(SQL_ANUNCIO_DO_PRODUTO, [idAnuncio, p.id_produto, p.id_produto, p.id_produto])) as unknown[];
        if (emOutroAnuncio.length > 0) continue;
        const atributos = await buscarAtributosProdutoML(p.id_produto);
        const disponivel = await estoqueDisponivelProduto(p.id_produto, p.quantidade_produto);
        resultado.push({
            ...p,
            estoque_disponivel: disponivel,
            atributos: atributos
                .filter((a) => a.valor)
                .map((a) => ({ nome_atributo: a.nome_atributo, codigo_atributo_ml: a.codigo_atributo_ml, valor: a.valor })),
        });
    }
    return { id_familia: idFamilia, produtos: resultado };
};

// Publica novas variações (um MLB por produto, mesmo family_name) num anúncio de família que já
// existe e as grava como novos anuncio_item. Mesma validação da criação, só dos membros novos;
// a tabela de medidas é a que os irmãos já usam.
export const adicionarVariacoesAnuncio = async (
    idAnuncio: number,
    // codigo_grade_ml só vale quando nenhuma variação existente tem tabela (anúncio antigo ou
    // importado sem ela); havendo, a família continua com a mesma tabela dos irmãos.
    dados: { itens: CriacaoAnuncioFamilia["itens"]; codigo_grade_ml?: string | null },
): Promise<AnuncioComItens & { avisos: string[] }> => {
    if (!dados.itens?.length) throw { status: 400, message: "Informe ao menos um produto para adicionar" };
    exigirPrecoEEstoque(dados.itens);

    const detalhe = await buscarAnuncioDetalhe(idAnuncio);
    if (!isAnuncioFamilia(detalhe.codigo_anuncio)) {
        throw { status: 400, message: "Só anúncios de família aceitam novas variações." };
    }
    if (detalhe.status_anuncio === "encerrado") {
        throw { status: 400, message: "Anúncio encerrado não aceita novas variações." };
    }

    const { produtos: elegiveis } = await listarProdutosDisponiveisParaVariacao(idAnuncio);
    const idsElegiveis = new Set(elegiveis.map((p) => p.id_produto));

    const membros = await Promise.all(
        dados.itens.map(async (item) => {
            if (!idsElegiveis.has(item.id_produto)) {
                throw { status: 400, message: `Produto ${item.id_produto} não pode ser adicionado: não é da família ou já tem anúncio ativo.` };
            }
            const produto = await buscarProdutoParaAnuncio(item.id_produto);
            if (!produto) throw { status: 404, message: `Produto ${item.id_produto} não encontrado` };
            return { item, produto, atributos: await buscarAtributosProdutoML(produto.id_produto) };
        }),
    );

    const idCategoria = membros[0].produto.id_categoria;
    if (membros.some((m) => m.produto.id_categoria !== idCategoria)) {
        throw { status: 400, message: "Todos os produtos devem ter a mesma categoria" };
    }
    const itensVivos = detalhe.itens.filter((i) => i.status_anuncio_item !== "encerrado");
    const idsProdutosExistentes = itensVivos.map((i) => i.id_produto).filter((id): id is number => id != null);
    if (idsProdutosExistentes.length > 0) {
        const categoriasExistentes = (await db.query(
            `select distinct id_categoria from produto where id_produto in (${idsProdutosExistentes.map(() => "?").join(",")})`,
            idsProdutosExistentes,
        )) as { id_categoria: number }[];
        if (categoriasExistentes.some((c) => c.id_categoria !== idCategoria)) {
            throw {
                status: 400,
                message: "O produto está em outra categoria que as variações já anunciadas. No Mercado Livre ele subiria fora da família — ajuste a categoria do produto.",
            };
        }
    }

    const { categoria, atributos: atributosCategoria } = await buscarCategoriaParaAnuncio(idCategoria);
    validarVariacoesFamilia(atributosCategoria, membros);

    // Os novos são comparados também com as variações já publicadas: é com elas que o ML decide se
    // o item entra na família. Item importado sem produto ligado fica fora (não há ficha local).
    const irmaosPublicados = await Promise.all(
        [...new Set(idsProdutosExistentes)].map(async (id) => {
            const produto = await buscarProdutoParaAnuncio(id);
            return {
                nome: produto?.nome_produto ?? `Produto ${id}`,
                atributos: await buscarAtributosProdutoML(id),
                embalagem: produto,
            };
        }),
    );
    validarAtributosComunsFamilia(atributosCategoria, [
        ...irmaosPublicados,
        ...membros.map((m) => ({ nome: m.produto.nome_produto, atributos: m.atributos, embalagem: m.produto })),
    ]);

    const idsAtributosVariante = new Set(
        atributosCategoria.filter((a) => a.variante_categoria_atributo).map((a) => a.id_atributo),
    );
    const variantesDe = (atributos: typeof membros[number]["atributos"]): Record<string, string> => {
        const r: Record<string, string> = {};
        for (const a of atributos) if (idsAtributosVariante.has(a.id_atributo)) r[a.nome_atributo] = a.valor;
        return r;
    };

    // Mesma combinação dos atributos marcados como variante na categoria (cor, tamanho, fragrância...)
    // de uma variação que já existe vira anúncio duplicado no ML. Item com produto ligado é comparado
    // pelos atributos do produto; sem produto (importado), pelo JSON do item, que guarda as chaves
    // pelo código do ML (COLOR/MAIN_COLOR/SIZE) — por isso o casamento é pelo código, não pelo nome.
    const variantes = atributosCategoria.filter((a) => a.variante_categoria_atributo);
    const normalizar = (v: string) => v.trim().toLowerCase();
    const valorNoJson = (json: Record<string, string>, v: typeof variantes[number]): string | undefined => {
        const codigo = v.codigo_atributo_ml ?? "";
        const candidatos = [v.nome_atributo, codigo, ...(/^(MAIN_)?COLOR$/.test(codigo) ? ["COLOR", "MAIN_COLOR"] : [])];
        return candidatos.map((k) => json[k]).find((x) => x != null && String(x).trim() !== "");
    };
    const assinaturaProduto = (atributos: typeof membros[number]["atributos"]): string | null => {
        const valores = variantes.map((v) => atributos.find((a) => a.id_atributo === v.id_atributo)?.valor);
        return valores.every((x) => x != null && x.trim() !== "") ? valores.map((x) => normalizar(x!)).join("|") : null;
    };
    const existentes = new Set<string>();
    for (const item of itensVivos) {
        let chave: string | null = null;
        if (item.id_produto != null) {
            chave = assinaturaProduto(await buscarAtributosProdutoML(item.id_produto));
        } else if (item.atributos_anuncio_item) {
            const json = (typeof item.atributos_anuncio_item === "string"
                ? JSON.parse(item.atributos_anuncio_item)
                : item.atributos_anuncio_item) as Record<string, string>;
            const valores = variantes.map((v) => valorNoJson(json, v));
            chave = valores.every((x) => x != null) ? valores.map((x) => normalizar(String(x))).join("|") : null;
        }
        // Sem todos os valores não dá para afirmar que é igual — não bloqueia.
        if (chave) existentes.add(chave);
    }
    for (const m of membros) {
        const chave = assinaturaProduto(m.atributos);
        if (chave && existentes.has(chave)) {
            throw { status: 400, message: `${m.produto.nome_produto}: já existe uma variação com a mesma combinação de atributos neste anúncio.` };
        }
        validarAtributosObrigatorios(atributosCategoria, m.atributos, m.produto.nome_produto);
        const disponivel = await estoqueDisponivelProduto(m.produto.id_produto, m.produto.quantidade_produto);
        if (m.item.quantidade_anuncio_item > disponivel) {
            throw { status: 400, message: `${m.produto.nome_produto}: quantidade anunciada (${m.item.quantidade_anuncio_item}) maior que o estoque disponível (${disponivel})` };
        }
        if (m.item.quantidade_anuncio_item <= 0) throw { status: 400, message: `${m.produto.nome_produto}: informe a quantidade em estoque.` };
        if (!m.item.imagens?.length) throw { status: 400, message: `${m.produto.nome_produto}: a variação precisa de ao menos uma imagem.` };
        await verificarSkuDisponivel(m.produto.id_produto, m.produto.nome_produto, idAnuncio);
    }
    await exigirDadosFiscais(membros.map((m) => m.produto.id_produto));

    const accessToken = await obterTokenAcessoMercadoLivre();
    const codigoGrade = detalhe.itens.find((i) => i.codigo_grade_ml)?.codigo_grade_ml ?? dados.codigo_grade_ml ?? null;
    const gradesPorProduto = await resolverLinhasGradeAnuncio(
        accessToken,
        categoria.codigo_categoria_ml as string,
        codigoGrade,
        membros.map((m) => ({
            id_produto: m.produto.id_produto,
            rotulo: m.produto.nome_produto,
            atributos: m.atributos,
            codigo_linha_grade_ml: m.item.codigo_linha_grade_ml,
        })),
    );

    // O family_name que agrupa no ML é o que os irmãos têm lá, não o título local: num importado sem
    // family_name a sincronização grava o title completo, e publicar com ele criaria outra família.
    const mlbIrmao = itensVivos.find((i) => isCodigoMLB(i.codigo_anuncio_item))?.codigo_anuncio_item;
    const [irmaoML] = mlbIrmao ? await buscarAnunciosEmLoteMercadoLivre(accessToken, [mlbIrmao]) : [];
    const nomeFamiliaML = irmaoML?.family_name?.trim() || detalhe.titulo_anuncio;
    const regraGtin = await buscarRegraGtinML(accessToken, categoria.codigo_categoria_ml as string);

    const montarPayload = (m: typeof membros[number]): Record<string, unknown> => ({
        family_name: nomeFamiliaML,
        category_id: categoria.codigo_categoria_ml,
        price: m.item.valor_venda_anuncio_item,
        currency_id: "BRL",
        available_quantity: m.item.quantidade_anuncio_item,
        buying_mode: "buy_it_now",
        listing_type_id: TIPO_ANUNCIO_PARA_LISTING_TYPE[detalhe.tipo_anuncio],
        attributes: [
            ITEM_NOVO_ML,
            ...mapearAtributosML(m.atributos),
            ...atributosEmbalagemML(m.produto),
            ...atributosGtinML(regraGtin, m.produto),
            ...atributosGradeML(gradesPorProduto.get(m.produto.id_produto)),
            { id: "SELLER_SKU", value_name: m.produto.sku_produto },
        ],
        pictures: [...m.item.imagens!]
            .sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem)
            .map((img) => ({ source: img.url_imagem })),
    });

    const avisos: AvisoMercadoLivre[] = [];
    for (const m of membros) avisos.push(...await validarAnuncioMercadoLivre(accessToken, montarPayload(m)));

    if (await obterModoHomologacaoML()) {
        throw { status: 200, message: `Modo homologação: ${membros.length} variação(ões) passariam na validação do Mercado Livre. Nada foi publicado.` };
    }

    const publicados: { m: typeof membros[number]; id: string; permalink: string; status: StatusAnuncioItemLocal }[] = [];
    try {
        for (const m of membros) {
            const criado = (await criarAnuncioMercadoLivre(accessToken, montarPayload(m))) as { id: string; permalink: string; status?: string };
            const statusItem = await statusCriadoNoML(accessToken, criado.id, criado.status);
            publicados.push({
                m, id: criado.id, permalink: criado.permalink,
                status: statusItem === "rascunho" ? "ativo" : statusItem,
            });
            if (detalhe.descricao_anuncio) await atualizarDescricaoMercadoLivre(accessToken, criado.id, detalhe.descricao_anuncio);
        }
    } catch (erro) {
        const original = (erro as ErroController)?.message ?? "Falha ao publicar a variação no Mercado Livre";
        const naoEncerrados = await encerrarAnunciosPublicados(accessToken, publicados.map((p) => p.id));
        const sufixo = naoEncerrados.length > 0
            ? ` Atenção: não foi possível encerrar ${naoEncerrados.join(", ")} — encerre manualmente no Mercado Livre.`
            : publicados.length > 0 ? " As variações já publicadas nesta tentativa foram encerradas." : "";
        throw { status: (erro as ErroController)?.status ?? 502, message: `${original}${sufixo}` };
    }

    for (const p of publicados) {
        const variante = variantesDe(p.m.atributos);
        const grade = gradesPorProduto.get(p.m.produto.id_produto);
        const resultadoItem = (await db.query(
            `insert into anuncio_item (
                id_anuncio, id_produto, codigo_anuncio_item, nome_anuncio_item,
                valor_venda_anuncio_item, quantidade_anuncio_item, status_anuncio_item, atributos_anuncio_item,
                permalink_anuncio_item, codigo_grade_ml, codigo_linha_grade_ml
            ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                idAnuncio, p.m.produto.id_produto, p.id, p.m.produto.nome_produto,
                p.m.item.valor_venda_anuncio_item, p.m.item.quantidade_anuncio_item, p.status,
                Object.keys(variante).length > 0 ? JSON.stringify(variante) : null,
                p.permalink, grade?.codigo_grade_ml ?? null, grade?.codigo_linha_grade_ml ?? null,
            ],
        )) as { insertId: number };
        const imagens = [...p.m.item.imagens!].sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem);
        for (let j = 0; j < imagens.length; j++) {
            await db.query(`insert into imagem (id_anuncio_item, url_imagem, ordem_exibicao_imagem) values (?, ?, ?)`, [resultadoItem.insertId, imagens[j].url_imagem, j]);
        }
    }

    // A variação nova sobe ativa: o anúncio-pai segue o status agregado (ativo se algum membro ativo),
    // e os irmãos pausados continuam pausados.
    if (detalhe.status_anuncio === "pausado") {
        await db.query(`update anuncio set status_anuncio = 'ativo' where id_anuncio = ?`, [idAnuncio]);
    }

    // Se o ML recalculou o family_id ao receber o membro novo, realinha o FAM-{id} local — senão a
    // próxima sincronização criaria um segundo anúncio para os mesmos MLBs.
    try {
        await reconciliarFamilyId(accessToken, idAnuncio, await buscarAnuncioDetalhe(idAnuncio));
    } catch (erro) {
        console.warn("Não foi possível reconciliar o family_id após adicionar variação:", erro);
    }

    return { ...await buscarAnuncioDetalhe(idAnuncio), avisos: avisosParaTela(avisos) };
};

// Edita um anúncio: monta o payload do ML, faz o PUT, atualiza descrição (endpoint separado)
// e só então persiste as mudanças no banco local para manter consistência com o ML.
// Explicação em português do único aviso do ML que tem consequência para os dados locais. O texto
// original do ML vem junto na lista, então o usuário vê os dois.
const MENSAGEM_PRECO_IGNORADO =
    "O Mercado Livre não aplicou o novo preço porque este anúncio tem automação de preços ativa. " +
    "O preço no sistema foi mantido igual ao do Mercado Livre para os dois não divergirem.";

// Traduz os avisos crus em mensagens para a tela. Quando há aviso de preço, a explicação nossa vem
// primeiro, porque é ela que diz o que aconteceu com o dado local.
const formatarAvisos = (avisos: AvisoMercadoLivre[]): string[] => {
    const doML = avisos.map((a) => `Mercado Livre: ${a.mensagem}`);
    return avisos.some(isAvisoDePrecoNaoAplicado) ? [MENSAGEM_PRECO_IGNORADO, ...doML] : doML;
};

// Mudar o family_name pode fazer o ML recalcular o family_id do grupo. O anúncio-pai local é
// identificado por "FAM-{family_id}", então um family_id novo deixaria esse registro apontando para
// uma família que não existe mais — e a próxima sincronização criaria um segundo anúncio para os
// mesmos MLBs. Relê um membro depois da edição e realinha o código local quando isso acontece.
const reconciliarFamilyId = async (accessToken: string, idAnuncio: number, detalhe: AnuncioComItens) => {
    const codigos = detalhe.itens
        .filter((i) => isCodigoMLB(i.codigo_anuncio_item))
        .map((i) => i.codigo_anuncio_item);
    if (codigos.length === 0) return;

    const membros = await buscarAnunciosEmLoteMercadoLivre(accessToken, codigos.slice(0, 1));
    const familyId = membros[0]?.family_id;
    if (familyId == null) return;

    const codigoAtual = `${PREFIXO_FAMILIA}${familyId}`;
    if (codigoAtual === detalhe.codigo_anuncio) return;

    await db.query(`update anuncio set codigo_anuncio = ? where id_anuncio = ?`, [codigoAtual, idAnuncio]);
};

// Extrai o id da foto a partir da URL do mlstatic. O id NÃO é só o "686561-MLB112283825903" que
// salta aos olhos: ele inclui o sufixo de data que vem depois — o id real é
// "686561-MLB112283825903_052026". Um regex que parasse nos dígitos devolvia um id que o ML não
// reconhece, e o PUT voltava com "Invalid pictures.id" / "Picture id ... does not exist"
// (verificado contra GET /items/MLB4713394939 em 22/09/2026).
//
// A URL tem a forma https://http2.mlstatic.com/D_<prefixo?><id>-<tamanho>.<ext>, onde o prefixo
// (NQ_NP_, NQ_NP_2X_) só aparece em miniatura e o tamanho é uma letra (O de original, I, V...).
// Devolve null para o que não for foto hospedada no ML — upload novo do próprio sistema, que vai
// como "source".
const extrairIdPictureML = (url: string): string | null => {
    const arquivo = url.split("?")[0].split("/").pop() ?? "";
    const semExtensao = arquivo.replace(/\.[a-z0-9]+$/i, "");
    const corpo = semExtensao.replace(/^D_(?:NQ_)?(?:NP_)?(?:2X_)?/, "");
    const semSufixo = corpo.replace(/-[A-Z]$/, "");
    return /^\d+-ML[A-Z]\d+(?:_\d+)?$/.test(semSufixo) ? semSufixo : null;
};

// Monta o array "pictures" do payload do ML a partir da galeria editada de UM item. Fotos já
// hospedadas no ML precisam ser referenciadas pelo id — reenviar uma existente como "source" faz o
// ML recusar com "Cannot update item". Só upload novo (URL local do próprio sistema) vai como
// source. O ML substitui o array inteiro; a primeira é a capa.
const montarPicturesML = (imagens: EdicaoImagem[]): ({ id: string } | { source: string })[] =>
    [...imagens]
        .sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem)
        .map((img) => {
            const idML = extrairIdPictureML(img.url_imagem);
            return idML ? { id: idML } : { source: img.url_imagem };
        });

// A tela manda a galeria em toda edição, mesmo quando o usuário só mexeu no estoque. Reenviar
// "pictures" sem necessidade é arriscado: o ML substitui o array inteiro, então uma foto trocada
// lá e ainda não sincronizada aqui seria sobrescrita pela cópia local antiga — e ainda expõe a
// edição a recusas de id que nada têm a ver com o que se quis mudar. Só vai ao ML a galeria que
// mudou de verdade (mesma ordem, mesmas URLs = não mudou).
const galeriaMudou = (recebidas: EdicaoImagem[] | undefined, atuais: { url_imagem: string; ordem_exibicao_imagem: number }[]): boolean => {
    if (recebidas === undefined) return false;

    const ordenar = (lista: { url_imagem: string; ordem_exibicao_imagem: number }[]) =>
        [...lista].sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem).map((i) => i.url_imagem);

    const novas = ordenar(recebidas);
    const antigas = ordenar(atuais);

    return novas.length !== antigas.length || novas.some((url, i) => url !== antigas[i]);
};

const MENSAGEM_NOME_RECUSADO =
    "O Mercado Livre não aceitou o novo nome deste anúncio. Ele pode recusar enquanto ainda processa " +
    "um anúncio recém-publicado ou outra troca de nome recente: tente de novo em um minuto. Nada foi alterado.";

// Renomeia o anúncio no ML (modelo User Products: o que se edita é o family_name, e o title é
// recalculado pelo ML). O caminho principal é o recurso da família
// (PUT /user-products-families/{family_id}): nos testes de 02/10/2026 e de 21/10/2026 (conta de
// teste e conta real) o PUT /items com family_name foi recusado em todos os casos, e o da família
// aceitou — inclusive com venda (21/10, MLB5343179005). Só quando o item não tem family_id, ou a
// família recusar, tenta o caminho antigo do PUT /items. Devolve o title novo quando o ML já o
// informa, ou null (recalculado depois, de forma assíncrona). Lança erro claro se os dois
// caminhos recusarem — antes de qualquer outra alteração da edição.
// ======================= ATRIBUTOS NA EDIÇÃO =======================
//
// A ficha do anúncio no ML pode ser corrigida depois de publicado: o PUT /items aceita
// "attributes" (testado no ML em 21/10/2026 — o atributo MAIN_MATERIAL mudou, o item continuou na
// mesma família e os outros atributos não foram apagados). É o que falta na tela de edição: até
// aqui só dava para mexer em nome, descrição, status, preço, estoque e imagens.
//
// Os atributos que vão ao ML são os do cadastro do produto — a mesma montagem da publicação:
// atributos do produto, medidas da embalagem e GTIN. O que não entra é a variação (cor, tamanho),
// que o ML compõe no título de cada anúncio, nem a tabela de medidas, que é escolhida por variante.

// Atributos do cadastro de um produto no formato do payload do ML, mais os valores por atributo e
// os dados do produto — o que a conferência da família precisa para comparar os membros.
// cacheGtin: a regra de GTIN vem da ficha da categoria no ML; numa família com vários produtos da
// mesma categoria, a busca é feita uma vez só.
const atributosProdutoParaEdicao = async (
    accessToken: string,
    idProduto: number,
    cacheGtin?: Map<string, RegraGtinML | null>,
): Promise<{
    payload: ({ id: string; value_name: string } | { id: string; value_id: string })[];
    valores: { id_atributo: number; valor: string }[];
    nome: string;
    idCategoria: number;
    // Medidas da embalagem do produto: no ML são atributo de nível de User Product, então divergência
    // entre os produtos do grupo separa o grupo em User Products diferentes.
    embalagem: MedidasEmbalagem | null;
    // Atributos que a categoria deixa variar (cor, tamanho...): são de cada item, e vão pelo
    // caminho do item, não pela ficha do grupo.
    atributosDeVariacao: { id_atributo: number; nome_atributo: string; codigo_atributo_ml: string | null; valor: string }[];
}> => {
    const produto = await buscarProdutoParaAnuncio(idProduto);
    if (!produto) return { payload: [], valores: [], nome: "", idCategoria: 0, embalagem: null, atributosDeVariacao: [] };

    const atributos = await buscarAtributosProdutoML(idProduto);

    // O GTIN só entra quando a categoria do ML cobra; a regra vem da ficha da categoria, e uma
    // categoria sem código do ML no cadastro local não tem regra nenhuma — segue sem GTIN.
    let gtin: ({ id: string; value_name: string } | { id: string; value_id: string })[] = [];
    let atributosCategoria: Awaited<ReturnType<typeof buscarCategoriaParaAnuncio>>["atributos"] = [];
    try {
        const { categoria, atributos: attrsCategoria } = await buscarCategoriaParaAnuncio(produto.id_categoria);
        atributosCategoria = attrsCategoria;
        if (categoria.codigo_categoria_ml) {
            const chave = categoria.codigo_categoria_ml;
            if (!cacheGtin) cacheGtin = new Map();
            if (!cacheGtin.has(chave)) {
                cacheGtin.set(chave, await buscarRegraGtinML(accessToken, chave));
            }
            gtin = atributosGtinML(cacheGtin.get(chave) ?? null, produto);
        }
    } catch {
        // Categoria sem código do ML: nada a mandar de GTIN.
    }

    // O que a categoria deixa variar é de cada item (a cor e o tamanho de cada variação). Entrar
    // aqui sobrescreveria a cor de todos os membros com a do primeiro, e o tamanho viria sem a
    // linha da tabela de medidas — o ML recusa ("Attribute [SIZE] is not valid").
    const idsQuePodemVariat = new Set(
        atributosCategoria.filter((a) => a.permite_variacao_categoria_atributo).map((a) => a.id_atributo),
    );
    const fixos = atributos.filter((a) => !idsQuePodemVariat.has(a.id_atributo));
    const deVariacao = atributos.filter((a) => idsQuePodemVariat.has(a.id_atributo));

    return {
        payload: [...mapearAtributosML(fixos), ...atributosEmbalagemML(produto), ...gtin],
        valores: atributos.map((a) => ({ id_atributo: a.id_atributo, valor: a.valor })),
        atributosDeVariacao: deVariacao.map((a) => ({
            id_atributo: a.id_atributo,
            nome_atributo: a.nome_atributo,
            codigo_atributo_ml: a.codigo_atributo_ml,
            valor: a.valor,
        })),
        nome: produto.nome_produto,
        idCategoria: produto.id_categoria,
        embalagem: {
            altura_embalagem_produto: produto.altura_embalagem_produto,
            largura_embalagem_produto: produto.largura_embalagem_produto,
            comprimento_embalagem_produto: produto.comprimento_embalagem_produto,
            peso_embalagem_produto: produto.peso_embalagem_produto,
        },
    };
};

// Só o que mudou vai no PUT: reenviar a ficha inteira a cada edição esbarraria em atributo que o
// ML não aceita no PUT (read_only) e sobrescreveria valor que o ML ajustou sozinho. O GTIN com
// motivo ("o produto não tem código") entra sempre — o ML resolve pelo value_id, e comparar pelo
// nome do valor não diria nada.
const atributosAlterados = (
    desejados: ({ id: string; value_name: string } | { id: string; value_id: string })[],
    atuais: { id: string; value_name: string | null }[] | undefined,
): ({ id: string; value_name: string } | { id: string; value_id: string })[] => {
    const porId = new Map((atuais ?? []).map((a) => [a.id, (a.value_name ?? "").trim().toLowerCase()]));

    return desejados.filter((d) => {
        if (!("value_name" in d)) return true;
        return porId.get(d.id) !== d.value_name.trim().toLowerCase();
    });
};

const renomearNoMercadoLivre = async (accessToken: string, codigoMLB: string, novoNome: string): Promise<string | null> => {
    const [item] = await buscarAnunciosEmLoteMercadoLivre(accessToken, [codigoMLB]);
    if (item?.family_id != null) {
        try {
            await renomearFamiliaUserProductsML(accessToken, item.family_id, novoNome);
            return null;
        } catch (erro) {
            // Sem swallow mudo: se a família recusa, o PUT abaixo volta a ser tentado, e o motivo
            // original precisa ficar no log para diferenciar "nome recusado" de outra falha.
            console.error("Renomear no ML recusado (página da família):", codigoMLB, (erro as ErroController)?.details ?? erro);
        }
    }

    try {
        const resposta = await atualizarAnuncioMercadoLivre(accessToken, codigoMLB, { family_name: novoNome });
        const titulo = (resposta as { title?: unknown } | null)?.title;
        return typeof titulo === "string" && titulo.trim() ? titulo : null;
    } catch (erro) {
        // A resposta inteira, não só a mensagem: o ML põe "family name" no campo "error".
        console.error("Renomear no ML recusado:", codigoMLB, (erro as ErroController)?.details ?? erro);
    }

    throw { status: 400, message: MENSAGEM_NOME_RECUSADO } as ErroController;
};

// Atributos de variacao (cor, tamanho, desenho) de um item do grupo: sao de cada variacao, e o ML
// recompoe o titulo do anuncio a partir deles. Vao ao ML no PUT do proprio item, e so depois que o
// ML aceita o cadastro do produto e o item local mudam - assim o produto nunca fica diferente do
// anuncio.
type VariacaoDoItem = {
    id_anuncio_item: number;
    id_produto: number;
    nomeProduto: string;
    valores: { id_atributo: number; nome_atributo: string; codigo_atributo_ml: string; valor: string }[];
    // So o que mudou, no formato do payload do ML. O resto nao vai: reenviar um valor que o
    // anuncio ja tem faz o ML revalidar ele, e um valor livre que o ML aceitou na publicacao
    // ("Vermelha" na cor) e recusado nessa hora ("nao e um valor aceito pelo Mercado Livre").
    alterados: { id_atributo: number; codigo_atributo_ml: string; valor: string }[];
    // O que veio da tela e diferente do que estava no cadastro do produto.
    mudou: boolean;
    tamanhoMudou: boolean;
    linhaGrade: string | null;
};

// Monta e valida as variacoes do grupo inteiro antes de qualquer PUT: se algo for recusado, nada
// e aplicado (a mesma regra do nome).
const prepararVariacoes = async (
    accessToken: string,
    detalhe: AnuncioComItens,
    recebidas: Map<number, EdicaoAnuncioItem>,
    cacheGtin: Map<string, RegraGtinML | null>,
    idCategoria: number,
    // Os atributos que o ML tem hoje em cada item: a comparação é com eles (e nao com o cadastro
    // do produto), porque e o ML quem manda no titulo do anuncio.
    atributosML: Map<number, { id: string; value_name: string | null }[]>,
): Promise<Map<number, VariacaoDoItem>> => {
    const resultado = new Map<number, VariacaoDoItem>();
    if (recebidas.size === 0 || idCategoria === 0) return resultado;

    // Quem pode variar, e com que codigo no ML: quem decide e a categoria (allow_variations).
    const { atributos: atributosCategoria } = await buscarCategoriaParaAnuncio(idCategoria);
    const quePodemVariat = atributosCategoria.filter((a) => a.permite_variacao_categoria_atributo && a.codigo_atributo_ml);

    // 1. So o que a categoria deixa variar pode ser editado por variacao.
    for (const recebido of recebidas.values()) {
        for (const atr of recebido.atributos_variacao ?? []) {
            if (quePodemVariat.some((a) => a.id_atributo === atr.id_atributo)) continue;
            const nome = atributosCategoria.find((a) => a.id_atributo === atr.id_atributo)?.nome_atributo ?? `Atributo ${atr.id_atributo}`;
            throw { status: 400, message: `${nome} não pode variar nesta categoria.` };
        }
    }

    // 2. Os valores de cada item: o que veio da tela sobre o que esta no cadastro do produto.
    for (const item of detalhe.itens) {
        if (!isCodigoMLB(item.codigo_anuncio_item) || !item.id_produto) continue;
        const { atributosDeVariacao, nome } = await atributosProdutoParaEdicao(accessToken, item.id_produto, cacheGtin);
        const base = atributosDeVariacao
            .filter((a) => a.codigo_atributo_ml && quePodemVariat.some((q) => q.id_atributo === a.id_atributo))
            .map((a) => ({
                id_atributo: a.id_atributo,
                nome_atributo: a.nome_atributo,
                codigo_atributo_ml: a.codigo_atributo_ml as string,
                valor: a.valor,
            }));
        const valores = base.map((b) => ({ ...b }));
        for (const novo of recebidas.get(item.id_anuncio_item)?.atributos_variacao ?? []) {
            const existente = valores.find((v) => v.id_atributo === novo.id_atributo);
            if (existente) {
                existente.valor = novo.valor;
                continue;
            }
            const def = quePodemVariat.find((q) => q.id_atributo === novo.id_atributo)!;
            valores.push({
                id_atributo: novo.id_atributo,
                nome_atributo: def.nome_atributo,
                codigo_atributo_ml: def.codigo_atributo_ml as string,
                valor: novo.valor,
            });
        }

        const tamanhoAntes = base.find((b) => b.codigo_atributo_ml === ATRIBUTO_TAMANHO_ML)?.valor;
        const tamanhoDepois = valores.find((v) => v.codigo_atributo_ml === ATRIBUTO_TAMANHO_ML)?.valor;
        const recebidos = recebidas.get(item.id_anuncio_item)?.atributos_variacao ?? [];
        const fichaML = atributosML.get(item.id_anuncio_item) ?? [];
        const alterados = recebidos
            .map((r) => {
                const atual = valores.find((v) => v.id_atributo === r.id_atributo);
                if (!atual) return null;
                const valorNoML = fichaML.find((a) => a.id === atual.codigo_atributo_ml)?.value_name ?? "";
                if (valorNoML.trim() === r.valor.trim()) return null;
                return { id_atributo: r.id_atributo, codigo_atributo_ml: atual.codigo_atributo_ml, valor: r.valor };
            })
            .filter((a): a is { id_atributo: number; codigo_atributo_ml: string; valor: string } => a !== null);

        resultado.set(item.id_anuncio_item, {
            id_anuncio_item: item.id_anuncio_item,
            id_produto: item.id_produto,
            nomeProduto: nome,
            valores,
            alterados,
            mudou: alterados.length > 0,
            tamanhoMudou: !!tamanhoDepois && tamanhoDepois !== tamanhoAntes,
            linhaGrade: null,
        });
    }

    // 3. Duas variacoes com a mesma combinacao viram o mesmo anuncio: o ML nao aceita.
    validarCombinacoesUnicas(
        quePodemVariat.map((a) => ({ id_atributo: a.id_atributo, nome_atributo: a.nome_atributo })),
        [...resultado.values()].map((v) => ({
            nome: v.nomeProduto,
            atributos: v.valores.map((x) => ({ id_atributo: x.id_atributo, valor: x.valor })),
        })),
    );

    // 4. Tamanho novo precisa da linha da tabela de medidas: sem ela o ML recusa ("Attribute [SIZE]
    // is not valid"), e com a linha errada o anuncio fica com o tamanho de outra variacao.
    for (const [idItem, recebido] of recebidas) {
        const item = detalhe.itens.find((i) => i.id_anuncio_item === idItem);
        const dados = resultado.get(idItem);
        if (!item?.codigo_grade_ml || !dados?.tamanhoMudou) continue;

        const linha = (recebido.codigo_linha_grade_ml ?? "").trim();
        if (!linha) throw { status: 400, message: "Escolha um tamanho da tabela de medidas." };

        const grade = await buscarGradeMercadoLivrePorId(accessToken, item.codigo_grade_ml);
        const achada = (grade.rows ?? []).map(descreverLinhaGrade).find((l) => l.codigo_linha_grade_ml === linha);
        const tamanho = dados.valores.find((v) => v.codigo_atributo_ml === ATRIBUTO_TAMANHO_ML)?.valor ?? "";
        if (!achada || (achada.tamanho ?? "").trim().toLowerCase() !== tamanho.trim().toLowerCase()) {
            throw { status: 400, message: "Escolha um tamanho da tabela de medidas." };
        }
        dados.linhaGrade = linha;
    }

    return resultado;
};

// Grava a variacao que o ML aceitou: o cadastro do produto (mesma funcao do PATCH da tela) e o item
// local, que e de onde a listagem tira cor e tamanho.
const aplicarVariacaoNoLocal = async (item: AnuncioItem, variacao: VariacaoDoItem, resposta: unknown) => {
    await atualizarDadosParaAnuncio(variacao.id_produto, {
        atributos: variacao.alterados.map((v) => ({ id_atributo: v.id_atributo, valor: v.valor })),
    });

    const ficha = (resposta as { attributes?: { id: string; value_name: string | null }[]; title?: string } | null) ?? null;
    const atributos = ficha?.attributes?.length
        ? montarAtributosVariacao(ficha as AnuncioML)
        : montarAtributosVariacaoDeValores(variacao.valores.map((v) => ({ codigo_atributo_ml: v.codigo_atributo_ml, valor: v.valor })));


    await db.query(
        `update anuncio_item
            set atributos_anuncio_item = ?, nome_anuncio_item = ?, codigo_linha_grade_ml = ?
          where id_anuncio_item = ?`,
        [
            atributos ? JSON.stringify(atributos) : null,
            ficha?.title ?? item.nome_anuncio_item,
            variacao.linhaGrade ?? item.codigo_linha_grade_ml,
            item.id_anuncio_item,
        ],
    );
};

// Troca da tabela de medidas do anúncio: cada variação passa a apontar para a linha
// correspondente da nova tabela. No Mercado Livre a tabela e a linha andam juntas no PUT — mandar
// só a tabela é recusado com "Attribute [SIZE_GRID_ROW_ID] is not valid" (verificado em 21/10/2026).
//
// A validação roda antes de qualquer PUT: se alguma variação ficar sem linha, ou com a linha de
// outro tamanho, nada é aplicado.
const prepararTrocaTabela = async (
    accessToken: string,
    detalhe: AnuncioComItens,
    recebidos: Map<number, EdicaoAnuncioItem>,
    novaTabela: string,
    tamanhoDe: (idAnuncioItem: number) => string | undefined,
): Promise<Map<number, { linha: string; tamanho: string }>> => {
    const grade = await buscarGradeMercadoLivrePorId(accessToken, novaTabela);
    const linhas = (grade.rows ?? []).map(descreverLinhaGrade);
    if (linhas.length === 0) {
        throw { status: 400, message: "A tabela de medidas escolhida não tem nenhum tamanho." };
    }

    const linhaPorItem = new Map<number, { linha: string; tamanho: string }>();
    for (const item of detalhe.itens) {
        if (!isCodigoMLB(item.codigo_anuncio_item)) continue;

        const linha = (recebidos.get(item.id_anuncio_item)?.codigo_linha_grade_ml ?? "").trim();
        if (!linha) {
            throw { status: 400, message: "Escolha o tamanho de cada variação na nova tabela de medidas." };
        }

        const achada = linhas.find((l) => l.codigo_linha_grade_ml === linha);
        if (!achada) {
            throw { status: 400, message: "Escolha um tamanho da nova tabela de medidas." };
        }

        // O tamanho da linha é o que a variação passa a ter: se a tela pediu outro, é confusão.
        const pedido = tamanhoDe(item.id_anuncio_item);
        if (pedido && achada.tamanho && pedido.trim().toLowerCase() !== achada.tamanho.trim().toLowerCase()) {
            throw { status: 400, message: "O tamanho da variação não bate com a linha escolhida na nova tabela." };
        }

        linhaPorItem.set(item.id_anuncio_item, { linha, tamanho: (achada.tamanho ?? "").trim() });
    }

    return linhaPorItem;
};

// Só vai ao ML o que mudou: reenviar o estoque local numa edição de descrição sobrescrevia o estoque
// real do ML quando os dois divergiam (webhook perdido). Preço alterado leva a quantidade junto —
// sozinho, o ML responde 400 em anúncio com automação de preços, em vez do 200 com aviso que
// extrairAvisosMercadoLivre trata.
const precoEEstoqueAlterados = (
    item: AnuncioItem,
    recebido: EdicaoAnuncioItem | undefined,
): { price?: number; available_quantity?: number } => {
    if (!recebido) return {};
    const preco = Number(recebido.valor_venda_anuncio_item);
    const quantidade = Number(recebido.quantidade_anuncio_item);
    if (preco !== Number(item.valor_venda_anuncio_item)) return { price: preco, available_quantity: quantidade };
    return quantidade !== Number(item.quantidade_anuncio_item) ? { available_quantity: quantidade } : {};
};

// Mesma regra da criação: não anunciar mais do que o produto tem. Só confere quem aumentou.
const validarEstoqueDaEdicao = async (detalhe: AnuncioComItens, recebidos: Map<number, EdicaoAnuncioItem>) => {
    const reservaConta = detalhe.status_anuncio === "ativo" || detalhe.status_anuncio === "pausado";
    for (const item of detalhe.itens) {
        const nova = Number(recebidos.get(item.id_anuncio_item)?.quantidade_anuncio_item);
        if (!item.id_produto || !(nova > Number(item.quantidade_anuncio_item))) continue;

        const [produto] = (await db.query(
            `select nome_produto, quantidade_produto from produto where id_produto = ?`,
            [item.id_produto],
        )) as { nome_produto: string; quantidade_produto: number }[];
        if (!produto) continue;

        // O próprio item já está na conta do reservado: volta a ficar disponível para ele.
        const proprio = reservaConta && item.status_anuncio_item !== "encerrado" ? Number(item.quantidade_anuncio_item) : 0;
        const disponivel = (await estoqueDisponivelProduto(item.id_produto, produto.quantidade_produto)) + proprio;
        if (nova > disponivel) {
            throw { status: 400, message: `${produto.nome_produto}: quantidade anunciada (${nova}) maior que o estoque disponível (${disponivel})` };
        }
    }
};

export const editarAnuncio = async (idAnuncio: number, dados: EdicaoAnuncio): Promise<ResultadoEdicaoAnuncio> => {
    exigirPrecoEEstoque(dados.itens ?? []);
    const detalhe = await buscarAnuncioDetalhe(idAnuncio);

    // Avisos acumulados de todos os PUTs feitos nesta edição (família manda um por membro).
    const avisos: AvisoMercadoLivre[] = [];

    // O que decide se há push ao ML é o anúncio ter um MLB, não a origem: anúncios criados aqui
    // (tipo_origem 'produto'/'familia') também são publicados no ML e guardam o MLB em
    // codigo_anuncio. Filtrar por "importado" deixava a edição desses só no banco local.
    const codigoML = detalhe.codigo_anuncio;
    const publicadoNoML = isCodigoMLB(codigoML);

    // Mapeia itens recebidos por id para casar com os itens persistidos.
    const itensRecebidos = new Map((dados.itens ?? []).map((i) => [i.id_anuncio_item, i]));
    await validarEstoqueDaEdicao(detalhe, itensRecebidos);

    // Anúncio-pai de família: cada item é um MLB separado. Não existe um único MLB a editar — então
    // preço/quantidade/status/galeria vão por PUT individual em cada membro, e a descrição também
    // (cada MLB tem a sua). Antes a descrição ficava só no banco local, e a ressincronização que o
    // webhook dispara segundos depois trazia de volta a descrição antiga do ML.
    if (isAnuncioFamilia(detalhe.codigo_anuncio)) {
        const accessToken = await obterTokenAcessoMercadoLivre();
        const novoStatusML =
            dados.status_anuncio !== undefined
                && dados.status_anuncio !== "rascunho"
                && dados.status_anuncio !== "em_analise"
                && dados.status_anuncio !== detalhe.status_anuncio
                ? STATUS_LOCAL_PARA_ML[dados.status_anuncio as "ativo" | "pausado" | "encerrado"]
                : undefined;

        // O nome é da família User Product, não de um anúncio: o ML replica para os irmãos da
        // MESMA página. Mas um grupo local pode ter membros em páginas diferentes: o ML não agrupa
        // itens com atributos fixos diferentes (seção 6 da referência) e cada família User Product
        // tem nome próprio — renomear só a do primeiro MLB deixava as outras com o nome antigo, e
        // os webhooks delas devolviam o nome velho ao banco local.
        const novoNome =
            dados.titulo_anuncio !== undefined && dados.titulo_anuncio !== detalhe.titulo_anuncio
                ? dados.titulo_anuncio
                : undefined;
        // Nome primeiro: se o Mercado Livre recusar em qualquer família, nada mais é aplicado.
        let nomeEnviado = false;
        const codigosMLB = detalhe.itens
            .filter((i) => isCodigoMLB(i.codigo_anuncio_item))
            .map((i) => i.codigo_anuncio_item);
        // Uma só ida ao ML: o multiget traz o family_id (a página certa de cada família) e os
        // atributos atuais de cada membro (para mandar só o que mudou na ficha).
        const membrosML = codigosMLB.length > 0 ? await buscarAnunciosEmLoteMercadoLivre(accessToken, codigosMLB) : [];
        const porCodigo = new Map(membrosML.map((m) => [m.id, m]));

        if (novoNome !== undefined && codigosMLB.length > 0) {
            const familyIds = [
                ...new Set(
                    membrosML
                        .map((m) => (m.family_id == null ? null : String(m.family_id)))
                        .filter((f): f is string => f !== null),
                ),
            ];
            for (const familyId of familyIds) {
                try {
                    await renomearFamiliaUserProductsML(accessToken, familyId, novoNome);
                    nomeEnviado = true;
                } catch (erro) {
                    console.error("Renomear família no ML recusado:", familyId, (erro as ErroController)?.details ?? erro);
                    throw {
                        status: 400,
                        message: `O Mercado Livre não aceitou o novo nome do grupo de anúncios (família ${familyId}). Ele pode recusar enquanto ainda processa um anúncio recém-publicado ou outra troca de nome recente: tente de novo em um minuto. Nada foi alterado.`,
                        details: (erro as ErroController)?.details,
                    } as ErroController;
                }
            }
        }

        // Ficha do anúncio: os atributos do cadastro de cada produto vão ao ML quando mudam. Cada
        // membro tem o seu produto, e por isso a sua própria ficha.
        const atributosPorItem = new Map<number, ({ id: string; value_name: string } | { id: string; value_id: string })[]>();
        const dadosDosProdutos: { nome: string; atributos: { id_atributo: number; valor: string }[]; embalagem: MedidasEmbalagem | null }[] = [];
        const cacheGtin = new Map<string, RegraGtinML | null>();
        let idCategoria = 0;
        for (const item of detalhe.itens) {
            if (!isCodigoMLB(item.codigo_anuncio_item) || !item.id_produto) continue;
            const { payload, valores, nome, idCategoria: idCat, embalagem } = await atributosProdutoParaEdicao(accessToken, item.id_produto, cacheGtin);
            if (idCategoria === 0) idCategoria = idCat;
            dadosDosProdutos.push({ nome, atributos: valores, embalagem });

            const alterados = atributosAlterados(payload, porCodigo.get(item.codigo_anuncio_item)?.attributes);
            if (alterados.length > 0) atributosPorItem.set(item.id_anuncio_item, alterados);
        }

        // Atributo fixo diferente entre os produtos é o que separa a família no ML (o #453 virou
        // dois anúncios). Valida antes de mandar: melhor recusar a edição do que deixar o grupo
        // quebrado no site do ML.
        if (atributosPorItem.size > 0 && dadosDosProdutos.length > 1 && idCategoria > 0) {
            const { atributos: atributosCategoria } = await buscarCategoriaParaAnuncio(idCategoria);
            validarAtributosComunsFamilia(atributosCategoria, dadosDosProdutos);
        }

        // Atributos de variação (cor, tamanho): são de cada item e vão no PUT dele. O ML recompõe o
        // título do anúncio a partir deles, e o cadastro do produto só muda depois que ele aceita.
        const variacoesRecebidas = new Map(
            (dados.itens ?? [])
                .filter((i) => i.atributos_variacao && i.atributos_variacao.length > 0)
                .map((i) => [i.id_anuncio_item, i]),
        );
        const variacoesPorItem = await prepararVariacoes(
            accessToken,
            detalhe,
            variacoesRecebidas,
            cacheGtin,
            idCategoria,
            new Map(detalhe.itens.map((i) => [i.id_anuncio_item, porCodigo.get(i.codigo_anuncio_item)?.attributes ?? []])),
        );
        const algumaVariacaoMudou = [...variacoesPorItem.values()].some((v) => v.mudou);

        // Troca da tabela de medidas: cada variação passa a apontar para a linha da nova tabela.
        const tabelaAtual = detalhe.itens.find((i) => i.codigo_grade_ml)?.codigo_grade_ml ?? null;
        const novaTabela = dados.codigo_grade_ml ?? null;
        const trocandoTabela = !!novaTabela && novaTabela !== tabelaAtual;
        const linhaNovaPorItem = trocandoTabela
            ? await prepararTrocaTabela(accessToken, detalhe, itensRecebidos, novaTabela, (idItem) =>
                  variacoesPorItem.get(idItem)?.valores.find((v) => v.codigo_atributo_ml === ATRIBUTO_TAMANHO_ML)?.valor,
              )
            : new Map<number, { linha: string; tamanho: string }>();
        // Cada PUT é isolado: se um membro recusar (ex.: ativar com estoque zero), os outros que já
        // deram certo continuam sendo gravados — mesma lógica de alterarStatusAnuncio, pra não deixar
        // o banco divergindo do ML quando a família tem vários itens editados de uma vez.
        const itensAplicados: EdicaoAnuncioItem[] = [];
        const falhas: string[] = [];

        const descricaoMudou = dados.descricao_anuncio !== undefined && dados.descricao_anuncio !== detalhe.descricao_anuncio;

        for (const item of detalhe.itens) {
            if (!isCodigoMLB(item.codigo_anuncio_item)) continue;
            if (descricaoMudou) {
                try {
                    await atualizarDescricaoMercadoLivre(accessToken, item.codigo_anuncio_item, dados.descricao_anuncio ?? "");
                } catch (erro) {
                    falhas.push(`${item.codigo_anuncio_item} (descrição): ${(erro as ErroController)?.message ?? "erro desconhecido"}`);
                }
            }
            const recebido = itensRecebidos.get(item.id_anuncio_item);
            const payloadItem: Record<string, unknown> = { ...precoEEstoqueAlterados(item, recebido) };
            // Status por item tem prioridade: cada membro da família pode ficar num status
            // diferente no ML (ex.: pausar só a cor que não vende). Sem override por item, cai no
            // status geral enviado pra tela toda (compatibilidade com o toggle em massa antigo).
            const statusItemRecebido = recebido?.status_anuncio_item;
            if (
                statusItemRecebido
                && statusItemRecebido !== "em_analise"
                && statusItemRecebido !== item.status_anuncio_item
            ) {
                payloadItem.status = STATUS_LOCAL_PARA_ML[statusItemRecebido as "ativo" | "pausado" | "encerrado"];
            } else if (novoStatusML) {
                payloadItem.status = novoStatusML;
            }
            // Galeria própria do membro: cada MLB da família tem seu próprio array de pictures no
            // ML, então a edição de imagem vai junto do PUT desse item específico, nunca dos outros.
            if (galeriaMudou(recebido?.imagens, item.imagens)) {
                payloadItem.pictures = montarPicturesML(recebido!.imagens!);
            }
            // Ficha do anúncio: o que mudou no cadastro do produto vai junto, só o que mudou.
            const atributosDoItem = atributosPorItem.get(item.id_anuncio_item);
            if (atributosDoItem && atributosDoItem.length > 0) {
                payloadItem.attributes = atributosDoItem;
            }
            // Variação do item: cor, tamanho e a linha da tabela de medidas, quando o tamanho mudou.
            const variacaoDoItem = variacoesPorItem.get(item.id_anuncio_item);
            if (variacaoDoItem?.mudou) {
                payloadItem.attributes = juntarAtributos(
                    (payloadItem.attributes ?? []) as AtributoPayloadML[],
                    variacaoDoItem.alterados.map((v) => ({ id: v.codigo_atributo_ml, value_name: v.valor })),
                    variacaoDoItem.linhaGrade ? [{ id: "SIZE_GRID_ROW_ID", value_name: variacaoDoItem.linhaGrade }] : [],
                );
            }
            // Troca da tabela: a tabela, a linha e o tamanho andam juntos no PUT. Sem o tamanho o ML
            // ignora a linha nova e o anúncio continua apontando para a tabela antiga.
            const linhaNova = linhaNovaPorItem.get(item.id_anuncio_item);
            if (linhaNova) {
                payloadItem.attributes = juntarAtributos(
                    (payloadItem.attributes ?? []) as AtributoPayloadML[],
                    [
                        { id: "SIZE_GRID_ID", value_name: novaTabela as string },
                        { id: "SIZE_GRID_ROW_ID", value_name: linhaNova.linha },
                        ...(linhaNova.tamanho ? [{ id: ATRIBUTO_TAMANHO_ML, value_name: linhaNova.tamanho }] : []),
                    ],
                );
            }
            if (Object.keys(payloadItem).length === 0) continue;

            try {
                const resposta = await atualizarAnuncioMercadoLivre(accessToken, item.codigo_anuncio_item, payloadItem);
                avisos.push(...extrairAvisosMercadoLivre(resposta));
                if (recebido) itensAplicados.push(recebido);
                // A variação só é gravada aqui: se o ML recusou, o cadastro do produto e o item
                // local continuam como estavam.
                if (variacaoDoItem?.mudou) {
                    await aplicarVariacaoNoLocal(item, variacaoDoItem, resposta);
                }
                // A tabela nova só passa a valer localmente depois que o ML aceitou.
                if (linhaNova) {
                    await db.query(
                        `update anuncio_item set codigo_grade_ml = ?, codigo_linha_grade_ml = ? where id_anuncio_item = ?`,
                        [novaTabela, linhaNova.linha, item.id_anuncio_item],
                    );
                }
            } catch (erro) {
                const motivo = (erro as ErroController)?.message ?? "erro desconhecido";
                falhas.push(`${item.codigo_anuncio_item}: ${motivo}`);
            }
        }

        // Recalcula o código do pai quando o ML troca a família do grupo: muda o nome do anúncio
        // ou a ficha de um membro, e o ML pode reagrupar o item em outra família.
        if (nomeEnviado || atributosPorItem.size > 0 || algumaVariacaoMudou) {
            await reconciliarFamilyId(accessToken, idAnuncio, detalhe);
        }

        const anuncioFamilia = await persistirEdicaoLocal(
            idAnuncio,
            { ...dados, itens: itensAplicados },
            avisos.some(isAvisoDePrecoNaoAplicado),
        );

        if (falhas.length > 0) {
            throw {
                status: 502,
                message: `Alguns itens da família não foram atualizados no Mercado Livre: ${falhas.join("; ")}`,
                details: formatarAvisos(avisos),
            };
        }

        // O ML aplica o nome novo de forma assíncrona; sem o aviso, o usuário (e os webhooks
        // que chegarem nesse intervalo) entendem como erro.
        const avisosFamilia = formatarAvisos(avisos);
        if (nomeEnviado) {
            avisosFamilia.push("O Mercado Livre leva cerca de 1 minuto para mostrar o novo nome.");
        }
        if (algumaVariacaoMudou) {
            avisosFamilia.push("O Mercado Livre leva cerca de 1 minuto para mostrar a variação atualizada.");
        }

        return { anuncio: anuncioFamilia, avisos: avisosFamilia };
    }

    const payload: Record<string, unknown> = {};

    // No modelo User Products quem se edita é o family_name, não o title (derivado dele mais os
    // atributos de variação). Vai num passo próprio, antes do resto — ver renomearNoMercadoLivre.
    const novoNome =
        dados.titulo_anuncio !== undefined && dados.titulo_anuncio !== detalhe.titulo_anuncio ? dados.titulo_anuncio : undefined;

    // "em_analise" é estado que só o ML produz (anúncio publicado que ele ainda não liberou):
    // não existe no vocabulário de status que a tela envia, então nunca entra no payload.
    if (
        dados.status_anuncio !== undefined
        && dados.status_anuncio !== "rascunho"
        && dados.status_anuncio !== "em_analise"
        && dados.status_anuncio !== detalhe.status_anuncio
    ) {
        payload.status = STATUS_LOCAL_PARA_ML[dados.status_anuncio as "ativo" | "pausado" | "encerrado"];
    }

    const temVariacoes = detalhe.itens.some((i) => extrairIdVariacaoML(i.codigo_anuncio_item) !== null);

    // Galeria pra persistir localmente depois do PUT: por padrão é a que veio da tela, item por
    // item. Só muda no caso de variação nativa, tratado abaixo.
    let itensParaPersistir = dados.itens;

    if (temVariacoes) {
        // ML exige enviar TODAS as variações; ausências são apagadas. Quem não mudou vai só com o id.
        const variacoes = detalhe.itens
            .map((item) => {
                const idVar = extrairIdVariacaoML(item.codigo_anuncio_item);
                if (idVar === null) return null;
                return { id: idVar, ...precoEEstoqueAlterados(item, itensRecebidos.get(item.id_anuncio_item)) };
            })
            .filter((v) => v !== null);
        if (variacoes.some((v) => Object.keys(v).length > 1)) payload.variations = variacoes;

        // Variação NATIVA do ML é um único MLB com sub-variações: as fotos são do anúncio como um
        // todo, não por variação (ver persistirAnuncioComVariacoes). Pega a galeria que qualquer
        // item mandou (a tela envia a mesma pra todos nesse caso) e aplica no nível raiz; depois
        // replica pra todos os itens locais, porque fisicamente é a mesma galeria no ML.
        const galeriaCompartilhada = detalhe.itens
            .map((item) => itensRecebidos.get(item.id_anuncio_item)?.imagens)
            .find((imgs) => imgs !== undefined);
        if (galeriaCompartilhada !== undefined) {
            // A comparação é contra a galeria do primeiro item: em variação nativa todos os itens
            // locais espelham a mesma galeria do MLB.
            if (galeriaMudou(galeriaCompartilhada, detalhe.itens[0]?.imagens ?? [])) {
                payload.pictures = montarPicturesML(galeriaCompartilhada);
            }
            itensParaPersistir = (dados.itens ?? []).map((i) => ({ ...i, imagens: galeriaCompartilhada }));
        }
    } else if (detalhe.itens.length > 0) {
        // Item único: preço, quantidade e galeria vão no nível raiz do anúncio (só existe um MLB).
        const item = detalhe.itens[0];
        const recebido = itensRecebidos.get(item.id_anuncio_item);
        Object.assign(payload, precoEEstoqueAlterados(item, recebido));
        if (galeriaMudou(recebido?.imagens, item.imagens)) {
            payload.pictures = montarPicturesML(recebido!.imagens!);
        }
    }

    // O que se grava como título local é o title que o ML devolve depois do PUT, não o nome
    // digitado: o ML recompõe o title juntando o family_name aos atributos de variação, então
    // gravar o digitado deixaria a tela mostrando um título diferente do que está no anúncio.
    let dadosPersistir: EdicaoAnuncio = { ...dados, itens: itensParaPersistir };

    // Atributos de variação do item único (cor, tamanho): preenchidos no PUT e gravados no
    // cadastro do produto só depois que o ML aceita.
    let variacaoItem: VariacaoDoItem | undefined;
    let linhaTabelaNova: string | null = null;

    if (publicadoNoML) {
        const accessToken = await obterTokenAcessoMercadoLivre();

        // Ficha do anúncio (item único): os atributos do cadastro do produto vão ao ML quando mudam.
        const itemUnicoAnuncio = detalhe.itens[0];
        if (itemUnicoAnuncio?.id_produto) {
            const [itemML] = await buscarAnunciosEmLoteMercadoLivre(accessToken, [codigoML]);
            const { payload: desejados, idCategoria } = await atributosProdutoParaEdicao(accessToken, itemUnicoAnuncio.id_produto);
            const alterados = atributosAlterados(desejados, itemML?.attributes);
            if (alterados.length > 0) payload.attributes = alterados;

            // Atributos de variação (cor, tamanho) do item: vão no nível raiz do anúncio.
            const variacoesRecebidas = new Map(
                (dados.itens ?? [])
                    .filter((i) => i.atributos_variacao && i.atributos_variacao.length > 0)
                    .map((i) => [i.id_anuncio_item, i]),
            );
            const variacoesPorItem = await prepararVariacoes(
                accessToken,
                detalhe,
                variacoesRecebidas,
                new Map(),
                idCategoria,
                new Map(detalhe.itens.map((i) => [i.id_anuncio_item, i.codigo_anuncio_item === codigoML ? itemML?.attributes ?? [] : []])),
            );
            variacaoItem = variacoesPorItem.get(itemUnicoAnuncio.id_anuncio_item);

            // Troca da tabela de medidas do anúncio.
            const tabelaAtual = detalhe.itens.find((i) => i.codigo_grade_ml)?.codigo_grade_ml ?? null;
            const novaTabela = dados.codigo_grade_ml ?? null;
            if (novaTabela && novaTabela !== tabelaAtual) {
                const linhaPorItem = await prepararTrocaTabela(
                    accessToken,
                    detalhe,
                    new Map((dados.itens ?? []).map((i) => [i.id_anuncio_item, i])),
                    novaTabela,
                    (idItem) => variacoesPorItem.get(idItem)?.valores.find((v) => v.codigo_atributo_ml === ATRIBUTO_TAMANHO_ML)?.valor,
                );
                const linha = linhaPorItem.get(itemUnicoAnuncio.id_anuncio_item);
                if (linha) {
                    linhaTabelaNova = linha.linha;
                    payload.attributes = juntarAtributos(
                        (payload.attributes ?? []) as AtributoPayloadML[],
                        [
                            { id: "SIZE_GRID_ID", value_name: novaTabela },
                            { id: "SIZE_GRID_ROW_ID", value_name: linha.linha },
                            ...(linha.tamanho ? [{ id: ATRIBUTO_TAMANHO_ML, value_name: linha.tamanho }] : []),
                        ],
                    );
                }
            }
            if (variacaoItem?.mudou) {
                payload.attributes = juntarAtributos(
                    (payload.attributes ?? []) as AtributoPayloadML[],
                    variacaoItem.alterados.map((v) => ({ id: v.codigo_atributo_ml, value_name: v.valor })),
                    variacaoItem.linhaGrade ? [{ id: "SIZE_GRID_ROW_ID", value_name: variacaoItem.linhaGrade }] : [],
                );
            }
        }

        if (novoNome !== undefined) {
            const tituloML = await renomearNoMercadoLivre(accessToken, codigoML, novoNome);
            if (tituloML) dadosPersistir = { ...dadosPersistir, titulo_anuncio: tituloML };
        }

        let respostaPut: unknown = null;
        if (Object.keys(payload).length > 0) {
            respostaPut = await atualizarAnuncioMercadoLivre(accessToken, codigoML, payload);
            avisos.push(...extrairAvisosMercadoLivre(respostaPut));
        }

        // A variação só é gravada depois que o ML aceitou: se recusou, o cadastro do produto e o
        // item local continuam como estavam.
        if (variacaoItem?.mudou && respostaPut && itemUnicoAnuncio) {
            await aplicarVariacaoNoLocal(itemUnicoAnuncio, variacaoItem, respostaPut);
        }

        // A tabela nova só passa a valer localmente depois que o ML aceitou.
        if (linhaTabelaNova && itemUnicoAnuncio) {
            await db.query(
                `update anuncio_item set codigo_grade_ml = ?, codigo_linha_grade_ml = ? where id_anuncio_item = ?`,
                [dados.codigo_grade_ml, linhaTabelaNova, itemUnicoAnuncio.id_anuncio_item],
            );
        }

        if (dados.descricao_anuncio !== undefined && dados.descricao_anuncio !== detalhe.descricao_anuncio) {
            await atualizarDescricaoMercadoLivre(accessToken, codigoML, dados.descricao_anuncio ?? "");
        }
    }

    const anuncio = await persistirEdicaoLocal(idAnuncio, dadosPersistir, avisos.some(isAvisoDePrecoNaoAplicado));

    // Mesmo aviso de propagação do nome da família: o ML recalcula o título derivado de forma assíncrona.
    const avisosFinais = formatarAvisos(avisos);
    if (publicadoNoML && novoNome !== undefined) {
        avisosFinais.push("O Mercado Livre leva cerca de 1 minuto para mostrar o novo nome.");
    }
    if (publicadoNoML && variacaoItem?.mudou) {
        avisosFinais.push("O Mercado Livre leva cerca de 1 minuto para mostrar a variação atualizada.");
    }

    return { anuncio, avisos: avisosFinais };
};

// Persiste no banco as mudanças do anúncio e de seus itens (após sucesso no ML).
// ignorarPreco: o ML respondeu 200 mas avisou que não aplicou o preço (automação de preços ativa).
// Nesse caso o preço local NÃO é regravado — gravar o valor recusado faria o banco divergir do ML.
const persistirEdicaoLocal = async (
    idAnuncio: number,
    dados: EdicaoAnuncio,
    ignorarPreco = false,
): Promise<AnuncioComItens> => {
    const campos: string[] = [];
    const valores: unknown[] = [];

    if (dados.titulo_anuncio !== undefined) { campos.push("titulo_anuncio = ?"); valores.push(dados.titulo_anuncio); }
    if (dados.descricao_anuncio !== undefined) { campos.push("descricao_anuncio = ?"); valores.push(dados.descricao_anuncio || null); }
    if (dados.status_anuncio !== undefined) { campos.push("status_anuncio = ?"); valores.push(dados.status_anuncio); }

    if (campos.length > 0) {
        valores.push(idAnuncio);
        await db.query(`update anuncio set ${campos.join(", ")} where id_anuncio = ?`, valores);
    }

    for (const item of dados.itens ?? []) {
        // available_quantity = 0 no ML pausa o item; reflete isso no status local.
        const statusItem = item.status_anuncio_item ?? (Number(item.quantidade_anuncio_item) === 0 ? "pausado" : undefined);
        const setItem: string[] = ["quantidade_anuncio_item = ?"];
        const valoresItem: unknown[] = [item.quantidade_anuncio_item];
        if (!ignorarPreco) {
            setItem.unshift("valor_venda_anuncio_item = ?");
            valoresItem.unshift(item.valor_venda_anuncio_item);
        }
        if (statusItem) { setItem.push("status_anuncio_item = ?"); valoresItem.push(statusItem); }
        valoresItem.push(item.id_anuncio_item, idAnuncio);
        await db.query(
            `update anuncio_item set ${setItem.join(", ")} where id_anuncio_item = ? and id_anuncio = ?`,
            valoresItem,
        );

        // Galeria própria do item: cada MLB tem a sua no ML, então cada um também tem a sua aqui.
        // Ausente = não mexe (edição que não tocou em imagens dele).
        if (item.imagens !== undefined) {
            await db.query(`delete from imagem where id_anuncio_item = ?`, [item.id_anuncio_item]);
            const ordenadas = [...item.imagens].sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem);
            for (let i = 0; i < ordenadas.length; i++) {
                await db.query(
                    `insert into imagem (id_anuncio_item, url_imagem, ordem_exibicao_imagem) values (?, ?, ?)`,
                    [item.id_anuncio_item, ordenadas[i].url_imagem, i],
                );
            }
        }
    }

    return buscarAnuncioDetalhe(idAnuncio);
};

// Altera apenas o status do anúncio (ação rápida de pausar/ativar/encerrar).
// Retorna os avisos que o ML devolveu junto do 200. Aqui o payload é só status, então não há risco
// de preço ignorado — mas um 200 com warning continua sendo informação que o usuário precisa ver.
export const alterarStatusAnuncio = async (
    idAnuncio: number,
    status: "ativo" | "pausado" | "encerrado",
): Promise<string[]> => {
    const detalhe = await buscarAnuncioDetalhe(idAnuncio);
    const avisos: AvisoMercadoLivre[] = [];

    if (isAnuncioFamilia(detalhe.codigo_anuncio)) {
        // Pai de família: aplica o status em cada MLB membro individualmente. Um membro pode
        // recusar (ex.: ativar com available_quantity 0), então cada PUT é isolado — os que
        // derem certo são gravados no banco, e o status do pai reflete o estado REAL resultante,
        // nunca o solicitado às cegas, para o banco não divergir do que ficou no ML.
        const accessToken = await obterTokenAcessoMercadoLivre();
        const statusFinal = new Map<number, StatusAnuncioItemLocal>();
        const falhas: string[] = [];

        for (const item of detalhe.itens) {
            if (!isCodigoMLB(item.codigo_anuncio_item)) continue;
            try {
                const resposta = await atualizarAnuncioMercadoLivre(accessToken, item.codigo_anuncio_item, {
                    status: STATUS_LOCAL_PARA_ML[status],
                });
                avisos.push(...extrairAvisosMercadoLivre(resposta));
                statusFinal.set(item.id_anuncio_item, status);
                await db.query(`update anuncio_item set status_anuncio_item = ? where id_anuncio_item = ?`, [
                    status,
                    item.id_anuncio_item,
                ]);
            } catch (erro) {
                statusFinal.set(item.id_anuncio_item, item.status_anuncio_item);
                const motivo = (erro as ErroController)?.message ?? "erro desconhecido";
                falhas.push(`${item.codigo_anuncio_item}: ${motivo}`);
            }
        }

        const agregado: StatusAnuncioItemLocal = statusFinal.size === 0
            ? status
            : [...statusFinal.values()].includes("ativo")
                ? "ativo"
                : [...statusFinal.values()].includes("pausado")
                    ? "pausado"
                    : "encerrado";

        await db.query(`update anuncio set status_anuncio = ? where id_anuncio = ?`, [agregado, idAnuncio]);

        if (falhas.length > 0) {
            throw {
                status: 502,
                message: `Não foi possível alterar o status de ${falhas.length} anúncio(s) da família: ${falhas.join("; ")}`,
                details: formatarAvisos(avisos),
            };
        }

        return formatarAvisos(avisos);
    } else if (isCodigoMLB(detalhe.codigo_anuncio)) {
        const accessToken = await obterTokenAcessoMercadoLivre();
        const resposta = await atualizarAnuncioMercadoLivre(accessToken, detalhe.codigo_anuncio, {
            status: STATUS_LOCAL_PARA_ML[status],
        });
        avisos.push(...extrairAvisosMercadoLivre(resposta));
    }

    await db.query(`update anuncio set status_anuncio = ? where id_anuncio = ?`, [status, idAnuncio]);

    return formatarAvisos(avisos);
};

// ======================= SINCRONIZAÇÃO INDIVIDUAL =======================

// Resolve o id_anuncio local a partir de um código MLB de item recebido do ML (ex.: numa
// notificação de webhook "items"/"items_prices" — ver #43). Cobre os dois formatos em que um MLB
// de item aparece: como o próprio codigo_anuncio do anúncio (avulso ou com variações nativas do
// ML) ou como codigo_anuncio_item de um membro de família (anuncio_item.codigo_anuncio_item).
// Devolve null quando o item ainda não foi sincronizado localmente nenhuma vez — nesse caso não há
// o que atualizar; ele só aparece depois do próximo sync completo (#21/#22).
export const buscarIdAnuncioPorCodigoItemML = async (codigoItemML: string): Promise<number | null> => {
    const porAnuncio = (await db.query(
        `select id_anuncio from anuncio where codigo_anuncio = ? limit 1`,
        [codigoItemML],
    )) as { id_anuncio: number }[];
    if (porAnuncio[0]) return porAnuncio[0].id_anuncio;

    const porItem = (await db.query(
        `select id_anuncio from anuncio_item where codigo_anuncio_item = ? limit 1`,
        [codigoItemML],
    )) as { id_anuncio: number }[];
    return porItem[0]?.id_anuncio ?? null;
};

// Recarrega do ML apenas UM anúncio local, sem varrer a conta inteira (que custa uma requisição de
// descrição por anúncio). Reaproveita os mesmos persistidores do sync em lote, então título, preço,
// quantidade, status, descrição e galeria ficam com a mesma forma nos dois caminhos. Os vínculos
// locais (id_produto no item, id_familia/id_produto no anúncio) são preservados: upsertAnuncio e
// upsertAnuncioItem não tocam nessas colunas ao atualizar.
export const sincronizarAnuncioIndividual = async (idAnuncio: number): Promise<AnuncioComItens> => {
    const detalhe = await buscarAnuncioDetalhe(idAnuncio);
    const accessToken = await obterTokenAcessoMercadoLivre();

    // Anúncio-pai de família: o codigo_anuncio é "FAM-{familyId}", não um MLB. Os MLBs reais estão
    // nos itens, então a busca vai por eles.
    if (isAnuncioFamilia(detalhe.codigo_anuncio)) {
        const codigos = detalhe.itens
            .filter((i) => isCodigoMLB(i.codigo_anuncio_item))
            .map((i) => i.codigo_anuncio_item);

        if (codigos.length === 0) {
            throw { status: 400, message: "Este anúncio de família não tem anúncios do Mercado Livre vinculados." };
        }

        const membros: AnuncioML[] = [];
        for (let i = 0; i < codigos.length; i += LOTE_ML) {
            membros.push(...await buscarAnunciosEmLoteMercadoLivre(accessToken, codigos.slice(i, i + LOTE_ML)));
        }

        if (membros.length === 0) {
            throw { status: 404, message: "Nenhum anúncio deste grupo foi encontrado no Mercado Livre." };
        }

        await persistirAnuncioFamilia(accessToken, detalhe.codigo_anuncio.slice(PREFIXO_FAMILIA.length), membros);
        return buscarAnuncioDetalhe(idAnuncio);
    }

    if (!/^MLB/i.test(detalhe.codigo_anuncio)) {
        throw { status: 400, message: "Este anúncio ainda não foi publicado no Mercado Livre." };
    }

    const [anuncioML] = await buscarAnunciosEmLoteMercadoLivre(accessToken, [detalhe.codigo_anuncio]);
    if (!anuncioML) {
        throw { status: 404, message: "Anúncio não encontrado no Mercado Livre." };
    }

    if (anuncioML.variations && anuncioML.variations.length > 0) {
        await persistirAnuncioComVariacoes(accessToken, anuncioML);
    } else {
        await persistirAnuncioAvulso(accessToken, anuncioML);
    }

    return buscarAnuncioDetalhe(idAnuncio);
};

// ======================= EXCLUSÃO =======================

// Vendas registradas localmente para o anúncio (pedido por item); venda manual nunca aponta para
// anuncio_item, então um número maior que zero aqui é sempre pedido do ML.
const contarVendasDoAnuncio = async (idAnuncio: number): Promise<number> => {
    const [linha] = (await db.query(
        `select count(distinct vi.id_venda) as vendas
         from venda_item vi
         join anuncio_item ai on ai.id_anuncio_item = vi.id_anuncio_item
         where ai.id_anuncio = ?`,
        [idAnuncio],
    )) as { vendas: number }[];
    return linha?.vendas ?? 0;
};

// Mesma coisa por anuncio_item (o membro notificado no webhook de família).
const contarVendasDoItem = async (idAnuncioItem: number): Promise<number> => {
    const [linha] = (await db.query(
        `select count(distinct id_venda) as vendas from venda_item where id_anuncio_item = ?`,
        [idAnuncioItem],
    )) as { vendas: number }[];
    return linha?.vendas ?? 0;
};

// Remove o anúncio do banco local e o apaga de vez no Mercado Livre — motivo para o encerramento
// antes: o ML só aceita PUT { deleted: "true" } num item closed, e a API não tem DELETE próprio
// (ver seção 2.1 de regras-e-uso-da-api.md). Rascunho (nunca publicado, sem MLB) sai só do banco.
//
// Anúncio com venda registrada sai APENAS do ML: quem aponta para ele é venda_item, com on delete
// restrict, porque apagar o anuncio_item soltaria a venda (relatório financeiro e a deduplicação
// do sync por uk_venda_item_venda_anuncio_item). E dando o delete local por vencido o sync
// ressuscitaria tudo: sincronizarVendasML reprocessa pedido já gravado, não acha o anúncio e o
// reimporta encerrado — fora a baixa de estoque que rodaria de novo sobre a venda recriada. Em vez
// do delete, o registro é ARQUIVADO (arquivado_anuncio): some da listagem de anúncios e o que fica
// dele só aparece no financeiro, amarrado à(s) venda(s). O webhook de item deletado cumpre o mesmo
// papel — ver removerAnuncioExcluidoNoML.
//
// O ML vai primeiro: se ele recusar, o registro local fica de pé e a operação pode ser repetida.
// Apagar o local antes deixaria um item órfão no ML sem nenhuma tela para alcançá-lo de novo.
// Devolve arquivadoLocal/vendas para o controller e a tela avisarem o que sobrou de cada remoção.
export const excluirAnuncio = async (
    idAnuncio: number,
): Promise<{ arquivadoLocal: boolean; vendas: number }> => {
    const detalhe = await buscarAnuncioDetalhe(idAnuncio);

    if (detalhe.status_anuncio === "ativo" || detalhe.status_anuncio === "pausado") {
        throw {
            status: 400,
            message: "Encerre o anúncio antes de excluí-lo: ele ainda está publicado no Mercado Livre.",
        };
    }

    // Anúncio-pai de família: o MLB de cada membro está nos itens, o codigo_anuncio é "FAM-{id}".
    const codigos = isAnuncioFamilia(detalhe.codigo_anuncio)
        ? detalhe.itens.map((item) => item.codigo_anuncio_item).filter(isCodigoMLB)
        : [detalhe.codigo_anuncio].filter(isCodigoMLB);

    if (codigos.length > 0) {
        const accessToken = await obterTokenAcessoMercadoLivre();
        const falhas: string[] = [];

        // Cada MLB é isolado, como em alterarStatusAnuncio: um membro recusado não pode impedir a
        // exclusão dos outros nem, muito menos, apagar o registro local dos que continuam no ML.
        for (const codigo of codigos) {
            try {
                await excluirAnuncioMercadoLivre(accessToken, codigo);
            } catch (erro) {
                falhas.push(`${codigo}: ${(erro as ErroController)?.message ?? "erro desconhecido"}`);
            }
        }

        if (falhas.length > 0) {
            throw {
                status: 502,
                message: `Não foi possível excluir ${falhas.length} anúncio(s) no Mercado Livre: ${falhas.join("; ")}`,
            };
        }
    }

    const vendas = await contarVendasDoAnuncio(idAnuncio);
    if (vendas > 0) {
        // Tombstone: o arquivado perde o código FAM-{family_id} (ganha sufixo de histórico) para o
        // código voltar a ficar livre — novo anúncio é pai novo, nunca o arquivado revivido.
        await db.query(
            `update anuncio set
                arquivado_anuncio = true,
                codigo_anuncio = if(codigo_anuncio like 'FAM-%', concat(codigo_anuncio, '-HIST-', id_anuncio), codigo_anuncio)
             where id_anuncio = ?`,
            [idAnuncio],
        );
        return { arquivadoLocal: true, vendas };
    }

    await db.query(`delete from anuncio where id_anuncio = ?`, [idAnuncio]);
    return { arquivadoLocal: false, vendas: 0 };
};

// Um anúncio pode sumir do ML sem passar pelo botão de excluir daqui: o vendedor apaga pelo site, ou
// o próprio ML descarta itens encerrados depois de um tempo. Quando isso acontece chega uma
// notificação "items" (#43), e ressincronizar não resolve — o registro local ficaria para sempre
// como encerrado apontando para um item que não existe mais.
//
// A checagem usa o mesmo multiget do sync: item apagado volta com "deleted" em sub_status, e item já
// descartado de vez não volta (o multiget só entrega os code 200). Nos dois casos ele saiu do ML.
// Devolve true quando removeu algo — ou quando o item saiu do ML e nada mais há a sincronizar —
// para quem chamou não ressincronizar em seguida. Com venda registrada o registro NÃO é removido
// (mesma regra do excluirAnuncio: venda_item aponta para anuncio_item com on delete restrict, e o
// sync reprocessaria o pedido, reimportando o anúncio e baixando estoque de novo): é ARQUIVADO,
// sumindo da listagem e restando só no financeiro. O arquivamento fica para o caso de o pai sair
// (anúncio avulso, ou último MLB do grupo); membro com venda num grupo vivo não arquiva nada, que
// os irmãos seguem sendo anúncios de verdade.
export const removerAnuncioExcluidoNoML = async (
    idAnuncio: number,
    codigoItemML: string,
): Promise<boolean> => {
    const accessToken = await obterTokenAcessoMercadoLivre();
    // GET direto, não o multiget: ele descarta todo item que não respondeu 200, e um erro
    // passageiro do ML seria lido como "item excluído", apagando o registro local.
    let item: AnuncioML | undefined;
    try {
        item = await buscarAnuncioMercadoLivre(accessToken, codigoItemML);
    } catch (erro) {
        if ((erro as ErroController)?.status !== 404) throw erro;
    }

    const saiuDoML = !item || (item.sub_status ?? []).includes("deleted");
    if (!saiuDoML) return false;

    const detalhe = await buscarAnuncioDetalhe(idAnuncio);

    // Família: só o membro notificado saiu. Os irmãos seguem publicados, então o pai fica — a menos
    // que este fosse o último MLB do grupo, caso em que não sobra anúncio nenhum para representar.
    if (isAnuncioFamilia(detalhe.codigo_anuncio)) {
        const restantes = detalhe.itens.filter(
            (i) => isCodigoMLB(i.codigo_anuncio_item) && i.codigo_anuncio_item !== codigoItemML,
        );

        const [membro] = detalhe.itens.filter((i) => i.codigo_anuncio_item === codigoItemML);
        if (membro && restantes.length > 0 && (await contarVendasDoItem(membro.id_anuncio_item)) > 0) {
            return true;
        }

        if (restantes.length > 0) {
            await db.query(`delete from anuncio_item where id_anuncio = ? and codigo_anuncio_item = ?`, [
                idAnuncio,
                codigoItemML,
            ]);
            return true;
        }
    }

    if ((await contarVendasDoAnuncio(idAnuncio)) > 0) {
        // Tombstone: igual ao excluirAnuncio — arquivado solta o código FAM-{family_id} para o
        // grupo poder nascer de novo como anúncio novo.
        await db.query(
            `update anuncio set
                arquivado_anuncio = true,
                codigo_anuncio = if(codigo_anuncio like 'FAM-%', concat(codigo_anuncio, '-HIST-', id_anuncio), codigo_anuncio)
             where id_anuncio = ?`,
            [idAnuncio],
        );
        return true;
    }
    await db.query(`delete from anuncio where id_anuncio = ?`, [idAnuncio]);
    return true;
};
