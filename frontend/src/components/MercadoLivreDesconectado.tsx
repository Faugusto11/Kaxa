import { Link, Outlet, useLocation } from "react-router-dom";
import { PlugsConnected, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useMercadoLivre } from "@/Context/MercadoLivreContext";

// Faixa fixa no topo da área autenticada enquanto não houver conta do Mercado Livre conectada.
// Persistente de propósito: um toast some e o usuário volta a clicar em botões que não funcionam
// mais. Some sozinha quando a conta reconecta, sem recarregar a página.
export const AvisoMercadoLivreDesconectado = () => {
  const { desconectadoComAcervo } = useMercadoLivre();
  const { pathname } = useLocation();

  // Em Configurações o aviso seria barulho: é exatamente a tela onde se resolve o problema. E
  // quem nunca conectou a conta não perdeu nada — para esse caso existe o onboarding.
  if (!desconectadoComAcervo || pathname.startsWith("/configuracoes")) return null;

  return (
    <div className="bg-destructive/10 border-b border-destructive/20 px-4 md:px-6 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <WarningCircle size={18} weight="fill" className="text-destructive flex-shrink-0" />
        <p className="text-sm text-foreground flex-1 min-w-[15rem]">
          <span className="font-semibold">Conta do Mercado Livre desconectada.</span>{" "}
          <span className="text-muted-foreground">
            Os anúncios e as vendas continuam salvos, mas nada pode ser criado, editado ou
            consultado até a conta ser reconectada.
          </span>
        </p>
        <Link to="/configuracoes?aba=conexoes">
          <Button size="sm" variant="outline" className="rounded-lg">
            <PlugsConnected size={15} />
            Reconectar
          </Button>
        </Link>
      </div>
    </div>
  );
};

// Tela no lugar da página inteira, para as rotas que não têm o que mostrar sem a conta: criação e
// edição de anúncio, tabelas de medidas e o Financeiro. O backend recusa essas chamadas de todo
// jeito (middlewares/mercadoLivre.ts); aqui a recusa vira explicação em vez de erro solto.
export const BloqueioMercadoLivre = () => (
  <div className="flex flex-col items-center justify-center text-center gap-4 px-6 py-20">
    <div className="h-14 w-14 rounded-2xl bg-destructive/10 flex items-center justify-center">
      <PlugsConnected size={26} className="text-destructive" />
    </div>
    <div className="max-w-md">
      <h2 className="text-lg font-bold text-foreground">Conta do Mercado Livre desconectada</h2>
      <p className="text-sm text-muted-foreground mt-1.5">
        Esta tela trabalha direto com a conta do Mercado Livre — anúncios, tabelas de medidas,
        vendas e faturamento. Sem a conta conectada não é possível realizar essas ações.
      </p>
    </div>
    <Link to="/configuracoes?aba=conexoes">
      <Button className="rounded-xl">
        <PlugsConnected size={17} />
        Ir para Configurações
      </Button>
    </Link>
  </div>
);

// Guarda das rotas que não podem sequer abrir sem a conta: criar e editar anúncio, tabelas de
// medidas. Valem mesmo em instalação nova — publicar exige OAuth, tendo acervo ou não.
export const RotaExigeMercadoLivre = () => {
  const { conectado } = useMercadoLivre();

  if (conectado === null) return <Spinner className="size-8 absolute top-1/2 left-1/2" />;
  if (!conectado) return <BloqueioMercadoLivre />;

  return <Outlet />;
};

// Guarda das telas que mostram acervo — Anúncios e Financeiro. Só fecha para quem já integrou e
// perdeu a conexão: antes da primeira conexão elas abrem vazias, como sempre abriram, e quem
// conduz o usuário dali é o onboarding do Mercado Livre.
export const RotaExigeMercadoLivreComAcervo = () => {
  const { conectado, desconectadoComAcervo } = useMercadoLivre();

  if (conectado === null) return <Spinner className="size-8 absolute top-1/2 left-1/2" />;
  if (desconectadoComAcervo) return <BloqueioMercadoLivre />;

  return <Outlet />;
};
