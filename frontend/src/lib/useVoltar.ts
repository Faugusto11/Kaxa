import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";

// Voltar para a tela de onde o usuário veio, como o voltar do navegador (#64). Antes cada tela
// tinha um destino fixo, e quem abria um produto a partir de Famílias voltava para Produtos.
//
// Se a tela foi aberta direto (link colado, nova aba), não há tela anterior dentro do sistema e o
// histórico levaria para fora dele: aí vai para `rotaReserva`, a listagem do módulo. Quem diz isso
// é o `idx` que o React Router grava em `history.state` (0 na primeira entrada da sessão). O
// `location.key` não serve: ele deixa de ser "default" no primeiro `setSearchParams(..., { replace:
// true })`, e uma tela aberta direto que guarda filtro na URL mandaria o usuário para fora.
//
// `semConfirmar` pula o aviso de alterações não salvas: serve para o Cancelar (quem cancela já
// decidiu descartar) e para depois de salvar (o "sujo" ainda não foi limpo neste render).
export const useVoltar = (rotaReserva: string) => {
  const navigate = useNavigate();
  const { navegarProtegido } = useUnsavedChanges();

  return useCallback(
    (opcoes?: { semConfirmar?: boolean }) => {
      // Lido na hora do clique, não no render: o histórico muda sem a tela renderizar de novo.
      const temAnterior = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;
      if (opcoes?.semConfirmar) {
        if (temAnterior) navigate(-1);
        else navigate(rotaReserva, { replace: true });
        return;
      }
      if (temAnterior) navegarProtegido(-1);
      else navegarProtegido(rotaReserva, { replace: true });
    },
    [navigate, navegarProtegido, rotaReserva],
  );
};
