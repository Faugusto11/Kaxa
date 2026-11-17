export type GrupoNotificacao = "alertas" | "vendas" | "geral";

export type NovaNotificacao = {
    origem: "mercado_livre" | "sistema" | "alerta";
    grupo: GrupoNotificacao;
    // Ícone e cor na tela: nova_venda, venda_cancelada, estorno, anuncio_pausado, preco_alterado, alerta...
    tipo: string;
    titulo: string;
    texto: string;
    link?: string | null;
    id_alerta?: number | null;
    // Evita duplicar quando o ML reenvia o mesmo evento. Nula: sem deduplicação.
    chave?: string | null;
};

export type Notificacao = Required<Omit<NovaNotificacao, "chave">> & {
    id: number;
    lida: boolean;
    data: string;
};

export type PreferenciasNotificacao = { mostrar: boolean; som: boolean };
