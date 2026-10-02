import { Request, Response } from "express";
import { timingSafeEqual } from "node:crypto";
import { buscarConfiguracaoSistema, confirmarUrlNotificacoesML } from "../services/configuracao.js";
import { listarNotificacoesMercadoLivre, processarNotificacaoMercadoLivre } from "../services/integracoesMercadoLivre.js";
import { NotificacaoMercadoLivre } from "../models/mercadoLivre.js";

const corpoEValido = (corpo: unknown): corpo is NotificacaoMercadoLivre => {
    const c = corpo as Partial<NotificacaoMercadoLivre> | null;
    return (
        !!c &&
        typeof c._id === "string" &&
        typeof c.resource === "string" &&
        typeof c.topic === "string" &&
        (typeof c.user_id === "number" || typeof c.user_id === "string") &&
        (typeof c.application_id === "number" || typeof c.application_id === "string")
    );
};

// Callback pública (#43): o Mercado Livre não manda cookie de sessão, então esta rota fica de fora
// de exigirAutenticacao — a validação de que a notificação pertence à conta conectada acontece
// dentro de processarNotificacaoMercadoLivre, comparando user_id/application_id com o que está
// gravado em configuracao_sistema/token_mercado_livre.
//
// Responde 200 antes de processar — a doc do ML não é consistente quanto ao timeout aceito (varia
// entre ~500ms e 20s conforme a página), então o mais seguro é confirmar o recebimento primeiro e
// processar depois, sem bloquear a resposta na chamada à API do ML nem em nada mais. Isso também
// evita reenvio em loop: devolver erro faria o ML tentar de novo por um problema que reenviar não
// resolve; o resultado real (processada/ignorada/erro) fica em notificacao_mercado_livre para
// investigar depois. Processado inline (não enfileirado): o volume esperado é baixo — uma
// notificação por evento de pedido/anúncio — e o trabalho por notificação é pequeno (poucas
// queries + 1 chamada à API do ML), então enfileirar seria complexidade sem ganho real neste
// estágio.
// Limite global, não por IP: o ML entrega de vários endereços, e o IP que chega aqui é o do proxy.
// O ML manda uma notificação por evento — volume acima disto não é ele. Passar do limite responde
// 429, que o ML trata como falha de entrega e reenvia depois, então nada legítimo se perde (#49).
const LIMITE_NOTIFICACOES_POR_MINUTO = 120;
let janelaAtual = 0;
let notificacoesNaJanela = 0;

const dentroDoLimite = (): boolean => {
    const janela = Math.floor(Date.now() / 60_000);
    if (janela !== janelaAtual) {
        janelaAtual = janela;
        notificacoesNaJanela = 0;
    }
    notificacoesNaJanela++;
    return notificacoesNaJanela <= LIMITE_NOTIFICACOES_POR_MINUTO;
};

const segredosConferem = (recebido: string, esperado: string): boolean => {
    const a = Buffer.from(recebido);
    const b = Buffer.from(esperado);
    return a.length === b.length && timingSafeEqual(a, b);
};

// /eventos/{segredo} é sempre aceito com o segredo certo, e a primeira notificação que chega por ele
// confirma que o app do ML já aponta para a URL protegida. Até essa confirmação, /eventos sem
// segredo também é aceito — é o endereço que o painel do ML tinha antes, e cortá-lo antes da troca
// perderia notificação. Depois dela, só o caminho com segredo. Caminho errado responde 404, sem
// gravar auditoria nem chamar a API do ML: quem não conhece o caminho não chega ao código (#49).
const caminhoAutorizado = async (segredoRecebido: string | undefined): Promise<boolean> => {
    const configuracao = await buscarConfiguracaoSistema();
    const segredo = configuracao.segredo_webhook_ml_configuracao_sistema;

    if (segredoRecebido === undefined) return !configuracao.webhook_ml_confirmado_em_configuracao_sistema;
    if (!segredo || !segredosConferem(segredoRecebido, segredo)) return false;

    if (!configuracao.webhook_ml_confirmado_em_configuracao_sistema) await confirmarUrlNotificacoesML();
    return true;
};

export const receberEvento = async (req: Request, res: Response) => {
    if (!dentroDoLimite()) {
        return res.sendStatus(429);
    }

    if (!(await caminhoAutorizado(req.params.segredo as string | undefined))) {
        return res.sendStatus(404);
    }

    if (!corpoEValido(req.body)) {
        return res.status(400).json({ error: "Corpo da notificação fora do formato esperado" });
    }

    res.sendStatus(200);

    try {
        await processarNotificacaoMercadoLivre(req.body as NotificacaoMercadoLivre);
    } catch (error) {
        // processarNotificacaoMercadoLivre já captura e loga qualquer erro de processamento na
        // própria tabela de auditoria; chegar aqui é falha ao gravar o log em si.
        console.error("Falha ao registrar notificação do Mercado Livre:", error);
    }
};

export const listarEventos = async (req: Request, res: Response) => {
    try {
        const limite = req.query.limite ? Number(req.query.limite) : undefined;
        const notificacoes = await listarNotificacoesMercadoLivre(limite);
        return res.json({ notificacoes });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: "Erro interno" });
    }
};
