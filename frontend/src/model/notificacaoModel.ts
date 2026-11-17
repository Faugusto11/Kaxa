export type GrupoNotificacao = "alertas" | "vendas" | "geral";

export interface NotificacaoModel {
  id: number;
  origem: "mercado_livre" | "sistema" | "alerta";
  grupo: GrupoNotificacao;
  tipo: string;
  titulo: string;
  texto: string;
  link: string | null;
  id_alerta: number | null;
  lida: boolean;
  data: string;
}

export interface PreferenciasNotificacaoModel {
  mostrar: boolean;
  som: boolean;
}
