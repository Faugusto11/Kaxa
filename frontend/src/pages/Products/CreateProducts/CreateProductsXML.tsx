import { useEffect } from "react";
import { ArrowLeft } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useProductContext } from "@/Context/ProductContext";
import CadastroXML from "@/components/Products/ProducsCreate/CreateProductsNF/CadastroXML";
import EditarNF from "@/components/Products/ProducsCreate/CreateProductsNF/EditarNF";
import ConfirmacaoNF from "@/components/Products/ProducsCreate/CreateProductsNF/ConfirmacaoNF";
import ConclusaoNF from "@/components/Products/ProducsCreate/CreateProductsNF/ConclusaoNF";

const CreateProductsXML = () => {
  const { currentStep, resetFluxoNFe } = useProductContext();

  useEffect(() => {
    resetFluxoNFe();
  }, []);

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <div className="mb-4">
        <Link to="/produtos">
          <Button variant="outline" size="icon" className="rounded-xl h-10 w-10">
            <ArrowLeft size={18} />
          </Button>
        </Link>
      </div>

      {currentStep === 1 && <CadastroXML />}
      {currentStep === 2 && <EditarNF />}
      {currentStep === 3 && <ConfirmacaoNF />}
      {currentStep === 4 && <ConclusaoNF />}
    </div>
  );
};

export default CreateProductsXML;
