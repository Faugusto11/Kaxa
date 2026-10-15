import { useEffect } from "react";
import { Stepper } from "@/components/ui/stepper";
import { useProductContext } from "@/Context/ProductContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import CadastroManual from "@/components/Products/ProducsCreate/CreateProductsManual/Cadastro/CadastroManual";
import Confirmacao from "@/components/Products/ProducsCreate/CreateProductsManual/Confirmacao";
import Conclusao from "@/components/Products/ProducsCreate/CreateProductsManual/Conclusao";
import { CLASSE_PAGINA } from "@/lib/layout";
import BotaoVoltar from "@/components/BotaoVoltar";

const STEPS = ["Cadastrar", "Confirmar", "Concluído"];

const CreateProductsManual = () => {
  const { currentStep, resetFluxoNFe } = useProductContext();
  const { setDirty } = useUnsavedChanges();

  useEffect(() => {
    resetFluxoNFe();
  }, []);

  useEffect(() => {
    return () => setDirty(false);
  }, [setDirty]);

  return (
    <div className={CLASSE_PAGINA}>
      <div className="mb-4">
        <BotaoVoltar rotaReserva="/produtos" />
      </div>

      <Stepper steps={STEPS} step={currentStep} />

      {currentStep === 1 && <CadastroManual />}
      {currentStep === 2 && <Confirmacao />}
      {currentStep === 3 && <Conclusao />}
    </div>
  );
};

export default CreateProductsManual;
