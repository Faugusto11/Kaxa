import { Request } from "express";

const MAX_TENTATIVAS_LIVRES = 3;
const LOCKOUT_BASE_MS = 30_000; // 30s na 4ª tentativa
const LOCKOUT_MAX_MS = 15 * 60_000; // teto de 15 min

interface EntradaIP {
  tentativas: number;
  bloqueadoAte: number; // timestamp ms
  ultimaTentativa: number; // timestamp ms
}

const tentativas = new Map<string, EntradaIP>();

// Sem limpeza o Map crescia para sempre: cada IP que errou uma vez ficava guardado (#58). Uma
// entrada desbloqueada e parada há mais que o teto do lockout já não muda nenhuma decisão.
const INTERVALO_LIMPEZA_MS = 10 * 60_000;
setInterval(() => {
  const agora = Date.now();
  for (const [ip, entrada] of tentativas) {
    if (agora >= entrada.bloqueadoAte && agora - entrada.ultimaTentativa > LOCKOUT_MAX_MS) {
      tentativas.delete(ip);
    }
  }
}, INTERVALO_LIMPEZA_MS).unref();

// Último salto do X-Forwarded-For: é o que o nosso nginx acrescentou, o único que o cliente não
// consegue forjar.
export const obterIp = (req: Request) => {
  const cabecalho = req.headers["x-forwarded-for"];
  const valor = Array.isArray(cabecalho) ? cabecalho[cabecalho.length - 1] : cabecalho;
  const ultimo = valor?.split(",").pop()?.trim();
  return ultimo || req.ip || "unknown";
};

const calcularLockout = (tentativaAtual: number): number => {
  const fator = tentativaAtual - MAX_TENTATIVAS_LIVRES;
  return Math.min(LOCKOUT_BASE_MS * Math.pow(2, fator - 1), LOCKOUT_MAX_MS);
};

export const verificarRateLimit = (ip: string): void => {
  const agora = Date.now();
  const entrada = tentativas.get(ip);

  if (entrada && agora < entrada.bloqueadoAte) {
    const restanteSegundos = Math.ceil((entrada.bloqueadoAte - agora) / 1000);
    throw {
      status: 429,
      message: `Muitas tentativas. Aguarde ${restanteSegundos} segundo${restanteSegundos !== 1 ? "s" : ""}.`,
      details: { aguardeSegundos: restanteSegundos },
    };
  }
};

export const registrarFalha = (ip: string): void => {
  const agora = Date.now();
  const entrada = tentativas.get(ip) ?? { tentativas: 0, bloqueadoAte: 0, ultimaTentativa: 0 };

  // Reincidência logo depois do bloqueio mantém a contagem, para o próximo bloqueio dobrar (DEF-14).
  // Só quem ficou parado mais que o teto volta do zero — o mesmo critério da limpeza do Map.
  if (entrada.ultimaTentativa > 0 && agora - entrada.ultimaTentativa > LOCKOUT_MAX_MS) {
    entrada.tentativas = 0;
  }
  entrada.ultimaTentativa = agora;
  entrada.bloqueadoAte = 0;

  entrada.tentativas += 1;

  if (entrada.tentativas > MAX_TENTATIVAS_LIVRES) {
    entrada.bloqueadoAte = agora + calcularLockout(entrada.tentativas);
  }

  tentativas.set(ip, entrada);
};

export const registrarSucesso = (ip: string): void => {
  tentativas.delete(ip);
};
