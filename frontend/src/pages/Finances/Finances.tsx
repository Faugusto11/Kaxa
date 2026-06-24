import { ChartLineUp } from "@phosphor-icons/react";

export default function FaturamentoLucro() {
  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center gap-4">
        <div className="bg-muted text-muted-foreground p-5 rounded-full">
          <ChartLineUp size={32} />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-bold text-foreground">Faturamento e Lucro</h1>
          <p className="text-sm text-muted-foreground max-w-md">
            Ainda não há vendas registradas. Os indicadores de faturamento,
            custos e lucro aparecerão aqui assim que houver movimentação.
          </p>
        </div>
      </div>
    </div>
  );
}
