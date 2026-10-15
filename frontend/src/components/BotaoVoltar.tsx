import { ArrowLeft } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useVoltar } from "@/lib/useVoltar";

// Seta de voltar do topo das telas. Volta para a tela anterior real; `rotaReserva` só vale quando
// a tela foi aberta direto pela URL (ver useVoltar).
const BotaoVoltar = ({ rotaReserva, className }: { rotaReserva: string; className?: string }) => {
  const voltar = useVoltar(rotaReserva);

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={() => voltar()}
      title="Voltar"
      aria-label="Voltar"
      className={cn("rounded-xl h-10 w-10 flex-shrink-0", className)}
    >
      <ArrowLeft size={18} />
    </Button>
  );
};

export default BotaoVoltar;
