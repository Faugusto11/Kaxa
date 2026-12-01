// Respostas do Mercado Livre guardadas em memória por pouco tempo. Só para consulta de tela: quem
// publica, emite nota ou processa notificação lê direto do ML.
// shortcut: vale para um processo só e zera ao reiniciar; com mais de um backend, levar para fora.

type Entrada = { recurso: string; expiraEm: number; valor: Promise<unknown> };

const MAX_ENTRADAS = 2000;
const entradas = new Map<string, Entrada>();

export const SEGUNDO = 1000;
export const MINUTO = 60 * SEGUNDO;
export const HORA = 60 * MINUTO;

// O token entra na chave para uma conta reconectada nunca ver dados da anterior. Chamadas iguais ao
// mesmo tempo dividem uma requisição, e erro não fica guardado.
export const comCacheML = async <T>(accessToken: string, recurso: string, ttlMs: number, buscar: () => Promise<T>): Promise<T> => {
  const chave = `${accessToken}|${recurso}`;
  let entrada = entradas.get(chave);

  if (!entrada || entrada.expiraEm <= Date.now()) {
    const nova: Entrada = { recurso, expiraEm: Date.now() + ttlMs, valor: buscar() };
    nova.valor.catch(() => {
      if (entradas.get(chave) === nova) entradas.delete(chave);
    });
    // Apaga antes de gravar para a chave renovada ir ao fim da fila de descarte.
    entradas.delete(chave);
    entradas.set(chave, nova);
    if (entradas.size > MAX_ENTRADAS) entradas.delete(entradas.keys().next().value!);
    entrada = nova;
  }

  // Cópia: quem recebe pode alterar o objeto sem estragar o guardado.
  return structuredClone(await (entrada.valor as Promise<T>));
};

export const esquecerCacheML = (prefixo: string): void => {
  for (const [chave, { recurso }] of entradas) if (recurso.startsWith(prefixo)) entradas.delete(chave);
};
