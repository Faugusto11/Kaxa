import { db } from "../utils/banco.js";
import {
    buscarConfiguracaoMercadoLivre,
    buscarEnvioMercadoLivre,
    buscarPedidosMercadoLivre,
    buscarPrazoEnvioML,
    EnvioMercadoLivre,
    obterTokenAcessoMercadoLivre,
} from "../utils/mercadoLivre.js";
import { comCacheML, MINUTO } from "../utils/cacheML.js";
import { ErroController } from "../models/utils.js";

// Envios das vendas do ML agrupados como na tela de vendas do próprio ML. Nada é gravado: a
// situação muda várias vezes por dia e só interessa enquanto o envio está aberto. Fica em memória por
// pouco tempo, e a notificação do ML a descarta antes (processarNotificacaoMercadoLivre).

export type SituacaoEnvio = "hoje" | "proximos" | "transito" | "finalizada";
export type EnvioDaVenda = {
    id_venda: number;
    situacao: SituacaoEnvio;
    // Prazo para despachar e dia em que o ML libera um envio retido; só nos envios por despachar.
    despachar_ate: string | null;
    liberado_em: string | null;
};

const FINALIZADOS = new Set(["delivered", "not_delivered", "cancelled"]);
// Ainda "ready_to_ship" para o ML, mas o pacote já saiu da mão do vendedor.
const JA_ENTREGUE_AO_ML = new Set(["picked_up", "dropped_off", "in_hub", "in_packing_list"]);

const diaEmSaoPaulo = (data: Date | string) =>
    new Date(data).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

// "2026-12-01T00:00:00.000Z" é o dia 01/12, não um instante: converter de fuso voltaria um dia.
export const diaLiberacaoEnvio = (envio: Pick<EnvioMercadoLivre, "status" | "substatus" | "lead_time">): string | null =>
    envio.status === "pending" && envio.substatus === "buffered" ? (envio.lead_time?.buffering?.date?.slice(0, 10) ?? null) : null;

// Espera ação do vendedor: pronto para despacho, ainda com ele, e fora do Full.
export const envioParaDespachar = (envio: Pick<EnvioMercadoLivre, "status" | "substatus" | "logistic">): boolean =>
    envio.status === "ready_to_ship" &&
    !JA_ENTREGUE_AO_ML.has(envio.substatus ?? "") &&
    envio.logistic?.type !== "fulfillment";

export const situacaoDoEnvio = (
    envio: Pick<EnvioMercadoLivre, "status" | "substatus" | "logistic" | "lead_time">,
    prazo: string | null,
    agora = new Date(),
): SituacaoEnvio => {
    if (FINALIZADOS.has(envio.status)) return "finalizada";
    if (envio.status === "shipped" || envio.logistic?.type === "fulfillment") return "transito";
    if (envio.status === "ready_to_ship" && !envioParaDespachar(envio)) return "transito";

    const dia = prazo ? diaEmSaoPaulo(prazo) : diaLiberacaoEnvio(envio);
    if (!dia) return envio.status === "ready_to_ship" ? "hoje" : "proximos";
    return dia <= diaEmSaoPaulo(agora) ? "hoje" : "proximos";
};

// Pedido mais antigo que isto já foi entregue ou devolvido: a tela o trata como finalizado.
const DIAS_CONSULTADOS = 60;
const CONSULTAS_SIMULTANEAS = 8;
// Envio finalizado não muda mais: não consulta de novo.
const finalizados = new Set<number>();

export const listarEnvios = async (): Promise<{ desde: string; envios: EnvioDaVenda[] }> => {
    const accessToken = await obterTokenAcessoMercadoLivre();
    const idUsuario = (await buscarConfiguracaoMercadoLivre())?.id_usuario_token_mercado_livre;
    if (!idUsuario) throw { status: 400, message: "Conecte o Mercado Livre pelo OAuth em Configurações" } as ErroController;

    const desde = new Date(Date.now() - DIAS_CONSULTADOS * 24 * 60 * 60_000);
    // Canceladas não entram: a tela já as conta como finalizadas pelo status da venda.
    const pedidos = (
        await comCacheML(accessToken, "envios:pedidos", MINUTO, () => buscarPedidosMercadoLivre(accessToken, idUsuario, "paid", desde))
    ).filter((p) => p.shipping?.id);
    if (pedidos.length === 0) return { desde: desde.toISOString(), envios: [] };

    const vendas = (await db.query("select id_venda, cod_venda from venda where cod_venda in (?)", [
        pedidos.map((p) => String(p.id)),
    ])) as { id_venda: number; cod_venda: string }[];
    const idPorPedido = new Map(vendas.map((v) => [v.cod_venda, v.id_venda]));

    // Os pedidos de um carrinho dividem o mesmo envio: uma consulta por envio.
    const vendasPorEnvio = new Map<number, number[]>();
    for (const pedido of pedidos) {
        const idVenda = idPorPedido.get(String(pedido.id));
        if (idVenda === undefined) continue;
        const idEnvio = Number(pedido.shipping!.id);
        vendasPorEnvio.set(idEnvio, [...(vendasPorEnvio.get(idEnvio) ?? []), idVenda]);
    }

    const consultar = async (idEnvio: number): Promise<Omit<EnvioDaVenda, "id_venda">> => {
        if (finalizados.has(idEnvio)) return { situacao: "finalizada", despachar_ate: null, liberado_em: null };
        const { envio, prazo } = await comCacheML(accessToken, `envios:${idEnvio}`, 2 * MINUTO, async () => {
            const lido = await buscarEnvioMercadoLivre(accessToken, idEnvio);
            const aberto = lido.status !== "shipped" && !FINALIZADOS.has(lido.status);
            return { envio: lido, prazo: aberto ? await buscarPrazoEnvioML(accessToken, idEnvio) : null };
        });
        const situacao = situacaoDoEnvio(envio, prazo);
        if (situacao === "finalizada") finalizados.add(idEnvio);
        const porDespachar = situacao === "hoje" || situacao === "proximos";
        return { situacao, despachar_ate: porDespachar ? prazo : null, liberado_em: diaLiberacaoEnvio(envio) };
    };

    const envios: EnvioDaVenda[] = [];
    const ids = [...vendasPorEnvio.keys()];
    for (let i = 0; i < ids.length; i += CONSULTAS_SIMULTANEAS) {
        await Promise.all(
            ids.slice(i, i + CONSULTAS_SIMULTANEAS).map(async (idEnvio) => {
                const dados = await consultar(idEnvio);
                for (const id_venda of vendasPorEnvio.get(idEnvio)!) envios.push({ id_venda, ...dados });
            }),
        );
    }
    return { desde: desde.toISOString(), envios };
};
