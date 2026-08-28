import { useEffect } from "react";
import { ArrowLeft } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { useProductContext } from "@/Context/ProductContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import CadastroManual from "@/components/Products/ProducsCreate/CreateProductsManual/Cadastro/CadastroManual";
import Confirmacao from "@/components/Products/ProducsCreate/CreateProductsManual/Confirmacao";
import Conclusao from "@/components/Products/ProducsCreate/CreateProductsManual/Conclusao";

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
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <div className="mb-4">
        <Link to="/produtos">
          <Button variant="outline" size="icon" className="rounded-xl h-10 w-10">
            <ArrowLeft size={18} />
          </Button>
        </Link>
      </div>

      <Stepper steps={STEPS} step={currentStep} />

      {currentStep === 1 && <CadastroManual />}
      {currentStep === 2 && <Confirmacao />}
      {currentStep === 3 && <Conclusao />}
    </div>
  );
};

export default CreateProductsManual;
