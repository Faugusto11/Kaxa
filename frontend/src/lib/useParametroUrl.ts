import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

// Estado de tela guardado na query string (#64): aba, busca, página. Assim o voltar devolve a
// listagem como o usuário a deixou, e o link pode ser compartilhado.
//
// A troca usa `replace`: digitar na busca ou mudar de página não pode encher o histórico, senão o
// voltar passaria letra por letra antes de sair da tela. O valor padrão não vai para a URL.
export const useParametroUrl = (chave: string, padrao = "") => {
  const [params, setParams] = useSearchParams();
  const valor = params.get(chave) ?? padrao;

  const definir = useCallback(
    (novo: string) => {
      // Parte da URL atual, não do `atuais` do React Router: ele é o valor do último render, e duas
      // trocas no mesmo clique (busca e página 0, por exemplo) fariam a segunda apagar a primeira.
      setParams(
        () => {
          const proximos = new URLSearchParams(window.location.search);
          if (novo === padrao || novo === "") proximos.delete(chave);
          else proximos.set(chave, novo);
          return proximos;
        },
        { replace: true },
      );
    },
    [chave, padrao, setParams],
  );

  return [valor, definir] as const;
};

// Mesma coisa para número (página da tabela). Valor inválido na URL volta ao padrão.
export const useParametroUrlNumero = (chave: string, padrao = 0) => {
  const [texto, definirTexto] = useParametroUrl(chave, String(padrao));
  const numero = Number(texto);
  const valor = Number.isInteger(numero) && numero >= 0 ? numero : padrao;

  const definir = useCallback((novo: number) => definirTexto(String(novo)), [definirTexto]);

  return [valor, definir] as const;
};
