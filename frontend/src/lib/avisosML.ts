import toast from "react-hot-toast";

// Avisos do Mercado Livre que não barram nada (o ML aplicou e avisou, ou recusou um passo
// acessório como os dados fiscais numa conta sem cadastro de empresa). No modo apresentação eles
// não aparecem: são ruído de conta de teste na frente da banca. Erros continuam aparecendo.
//
// O estado fica num módulo, e não só no contexto, porque estes avisos saem de funções soltas e de
// componentes que não têm o hook à mão. Quem o mantém em dia é o DemoModeProvider.
let ocultar = false;

// Pedido para a apresentação do TCC: até esta data os avisos ficam ocultos mesmo com o modo
// apresentação desligado (24 h a partir de 06/10/2026 20:20, horário de Brasília). Passada a data,
// volta a valer só o modo apresentação — a linha pode ser apagada depois.
const OCULTAR_AVISOS_ATE = new Date("2026-10-07T23:20:00Z").getTime();

export const definirOcultarAvisosML = (valor: boolean) => {
  ocultar = valor;
};

export const avisosMLOcultos = () => ocultar || Date.now() < OCULTAR_AVISOS_ATE;

export const mostrarAvisosML = (avisos: string[], duracao = 12000) => {
  if (avisosMLOcultos()) return;
  for (const aviso of avisos) toast(aviso, { duration: duracao });
};
