import { useEffect } from "react";
import { Stepper } from "@/components/ui/stepper";
import Step3 from "../../components/AdsCreate/Step3";
import Step4 from "../../components/AdsCreate/Step4";
import { useAnuncioContext } from "@/Context/AdsContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import Selecionar from "../../components/AdsCreate/Selecionar";
import Configurar from "../../components/AdsCreate/Configurar";
import { CLASSE_PAGINA } from "@/lib/layout";
import BotaoVoltar from "@/components/BotaoVoltar";

const STEPS = ["Selecionar", "Dados do Produto", "Dados do Anúncio", "Revisar", "Concluído"];

const AdsCreate = () => {
  const { currentStep, variacaoAtual, selecaoCriacao, resetCriacao, atualizarModoHomologacao } = useAnuncioContext();
  const variacoes = selecaoCriacao?.tipo === "familia" ? selecaoCriacao.familia.produtos : [];
  const { setDirty } = useUnsavedChanges();

  useEffect(() => {
    atualizarModoHomologacao();
    return () => {
      resetCriacao();
      setDirty(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={CLASSE_PAGINA}>
      <div className="mb-4">
        <BotaoVoltar rotaReserva="/anuncios" />
      </div>

      <Stepper
        steps={STEPS}
        step={currentStep}
        subetapas={currentStep === 2 && variacoes.length > 1
          ? { rotulos: variacoes.map((p) => p.nome_produto), atual: Math.min(variacaoAtual, variacoes.length - 1) }
          : undefined}
      />

      {currentStep === 1 && <Selecionar />}
      {/* Escondido, não desmontado, enquanto a revisão está na tela: o formulário guarda o anúncio
          inteiro (fotos enviadas, preços, tabela de medidas) em estado local, e desmontá-lo fazia
          "Voltar e Editar" devolver a tela em branco. */}
      {(currentStep === 2 || currentStep === 3 || currentStep === 4) && (
        <div className={currentStep === 4 ? "hidden" : undefined}>
          <Configurar />
        </div>
      )}
      {currentStep === 4 && <Step3 />}
      {currentStep === 5 && <Step4 />}
    </div>
  );
};

export default AdsCreate;
