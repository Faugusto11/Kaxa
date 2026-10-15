import { useEffect } from "react";
import { Stepper } from "@/components/ui/stepper";
import { useProductContext } from "@/Context/ProductContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import CadastroXML from "@/components/Products/ProducsCreate/CreateProductsNF/CadastroXML";
import EditarNF from "@/components/Products/ProducsCreate/CreateProductsNF/EditarNF";
import ConfirmacaoNF from "@/components/Products/ProducsCreate/CreateProductsNF/ConfirmacaoNF";
import ConclusaoNF from "@/components/Products/ProducsCreate/CreateProductsNF/ConclusaoNF";
import { CLASSE_PAGINA } from "@/lib/layout";
import BotaoVoltar from "@/components/BotaoVoltar";

const STEPS = ["Enviar NF-e", "Revisar Itens", "Confirmar", "Concluído"];

const CreateProductsXML = () => {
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

      {currentStep === 1 && <CadastroXML />}
      {currentStep === 2 && <EditarNF />}
      {currentStep === 3 && <ConfirmacaoNF />}
      {currentStep === 4 && <ConclusaoNF />}
    </div>
  );
};

export default CreateProductsXML;
