import { Button } from "@/components/ui/button";
import { KeyRound, RectangleEllipsis, Road } from "lucide-react";
import React from "react";

const Config = () => {

  function SaveConfigurations() {
    
  }

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Configurações</h1>
        <p className="mt-1">
          Configure suas API keys e ajuste as opções do sistema.
        </p>
      </header>

      <form className="flex flex-col gap-5 bg-white p-4 md:p-6 rounded-lg border border-slate-200">
        <div className="relative flex-1">
          <KeyRound size={18} className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"/>
          <input
            type="text"
            placeholder="Insira aqui sua API key do Mercado Livre"
            className=" w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 placeholder-slate-400 focus:outline-none"
          />
        </div>
        
        <div className="relative flex-1">
          <KeyRound size={18} className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"/>
          <input
            type="text"
            placeholder="Insira aqui sua API key do Mercado Livre"
            className=" w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 placeholder-slate-400 focus:outline-none"
          />
        </div>
        
        <div className="relative flex-1">
          <Road size={18} className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"/>
          <input
            type="text"
            placeholder="Caminho"
            className=" w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 placeholder-slate-400 focus:outline-none"
          />
        </div>
        
        <div className="relative flex-1">
          <RectangleEllipsis size={18} className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"/>
          <input
            type="text"
            placeholder="Senha"
            className=" w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 placeholder-slate-400 focus:outline-none"
          />
        </div>
        
        <div className="relative flex-1">
          <RectangleEllipsis size={18} className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"/>
          <input
            type="text"
            placeholder="Confirme a senha"
            className=" w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 placeholder-slate-400 focus:outline-none"
          />
        </div>

        <Button variant={"default"} size={"lg"} onClick={SaveConfigurations} className="min-w-1/5 m-auto rounded-xl text-base">Salvar Configurações</Button>
      </form>
    </div>
  );
};

export default Config;
