import logo from "@/assets/kaxa/kaxa.png";

// A permissão é do navegador e vale por aparelho; por isso a escolha fica aqui, e não no servidor.
const CHAVE = "kaxa-notificacao-sistema";

export const suportaNotificacaoSistema = () => "Notification" in window;

export const notificacaoSistemaBloqueada = () => suportaNotificacaoSistema() && Notification.permission === "denied";

export const notificacaoSistemaLigada = () =>
  suportaNotificacaoSistema() && Notification.permission === "granted" && localStorage.getItem(CHAVE) === "1";

// Devolve se ficou ligada. O navegador só pergunta se a chamada vier de um clique.
export const ligarNotificacaoSistema = async (ligar: boolean) => {
  if (!ligar) {
    localStorage.removeItem(CHAVE);
    return false;
  }
  if (!suportaNotificacaoSistema() || (await Notification.requestPermission()) !== "granted") return false;
  localStorage.setItem(CHAVE, "1");
  return true;
};

export const mostrarNotificacaoSistema = (n: { id: number | string; titulo: string; texto: string }, aoClicar?: () => void) => {
  if (!notificacaoSistemaLigada()) return;
  try {
    // A mesma tag em várias abas vira um aviso só. Sem som próprio: quem toca é o som do tipo.
    const aviso = new Notification(n.titulo, { body: n.texto, icon: logo, tag: `kaxa-${n.id}`, silent: true });
    aviso.onclick = () => {
      window.focus();
      aviso.close();
      aoClicar?.();
    };
  } catch {
    // shortcut: no Chrome do Android o construtor não existe (exige service worker); lá fica só o popup da página.
  }
};
