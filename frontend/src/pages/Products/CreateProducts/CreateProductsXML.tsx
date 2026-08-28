import { useEffect } from "react";
import { ArrowLeft } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { useProductContext } from "@/Context/ProductContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import CadastroXML from "@/components/Products/ProducsCreate/CreateProductsNF/CadastroXML";
import EditarNF from "@/components/Products/ProducsCreate/CreateProductsNF/EditarNF";
import ConfirmacaoNF from "@/components/Products/ProducsCreate/CreateProductsNF/ConfirmacaoNF";
import ConclusaoNF from "@/components/Products/ProducsCreate/CreateProductsNF/ConclusaoNF";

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
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <div className="mb-4">
        <Link to="/produtos">
          <Button variant="outline" size="icon" className="rounded-xl h-10 w-10">
            <ArrowLeft size={18} />
          </Button>
        </Link>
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
