import type { GrupoNotificacao } from "@/model/notificacaoModel";

export const GRUPOS_NOTIFICACAO: GrupoNotificacao[] = ["alertas", "vendas", "geral"];
// Quantas o painel do sino mostra por divisão; o resto fica no "Ver todas".
export const POR_DIVISAO = 5;

// "há 5 min", "há 3 h", "há 2 d".
export const tempoRelativo = (iso: string) => {
  const minutos = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutos < 1) return "agora";
  if (minutos < 60) return `há ${minutos} min`;
  if (minutos < 1440) return `há ${Math.round(minutos / 60)} h`;
  return `há ${Math.round(minutos / 1440)} d`;
};

// Número do pedido dentro de um texto corrido ("#2000012345 · Vestido · R$ 90").
export const PEDIDO_NO_TEXTO = /(#\d{6,})/;

export const semNumeroDoPedido = (texto: string) => texto.replace(new RegExp(`${PEDIDO_NO_TEXTO.source}( · )?`, "g"), "");
