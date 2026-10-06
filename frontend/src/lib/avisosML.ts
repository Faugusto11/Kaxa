import toast from "react-hot-toast";

// Avisos do Mercado Livre que não barram nada (o ML aplicou e avisou, ou recusou um passo
// acessório como os dados fiscais numa conta sem cadastro de empresa). No modo apresentação eles
// não aparecem: são ruído de conta de teste na frente da banca. Erros continuam aparecendo.
//
// O estado fica num módulo, e não só no contexto, porque estes avisos saem de funções soltas e de
// componentes que não têm o hook à mão. Quem o mantém em dia é o DemoModeProvider.
let ocultar = false;

export const definirOcultarAvisosML = (valor: boolean) => {
  ocultar = valor;
};

export const avisosMLOcultos = () => ocultar;

export const mostrarAvisosML = (avisos: string[], duracao = 12000) => {
  if (ocultar) return;
  for (const aviso of avisos) toast(aviso, { duration: duracao });
};
