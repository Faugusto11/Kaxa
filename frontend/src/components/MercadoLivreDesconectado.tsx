import { useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Eye, EyeSlash, PlugsConnected, Trash, WarningCircle } from "@phosphor-icons/react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMercadoLivre } from "@/Context/MercadoLivreContext";

// Apagar tudo que veio do Mercado Livre. É a outra saída para quem desconectou de vez ou conectou
// a conta errada: em vez de conviver com um acervo inacessível, zera o que veio de lá e o sistema
// volta ao estado de quem nunca integrou.
//
// Pede a senha do admin porque a sessão aberta prova que alguém entrou uma vez, não que quem está
// na tela agora pode apagar o histórico de vendas inteiro. Quem confere a senha é o backend.
const DialogoApagarDados = ({
  aberto,
  onOpenChange,
  onApagado,
}: {
  aberto: boolean;
  onOpenChange: (v: boolean) => void;
  onApagado: () => void;
}) => {
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [apagando, setApagando] = useState(false);

  const apagar = async () => {
    setApagando(true);
    try {
      const res = await fetch("/api/configuracoes/mercado-livre/apagar-dados", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ senha }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Não foi possível apagar os dados.");
        return;
      }

      const { anuncios = 0, vendas = 0 } = data.apagados ?? {};
      toast.success(`${anuncios} anúncio(s) e ${vendas} venda(s) apagados.`);
      setSenha("");
      onOpenChange(false);
      onApagado();
    } catch {
      toast.error("Não foi possível apagar os dados.");
    } finally {
      setApagando(false);
    }
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => { if (!apagando) onOpenChange(v); }}>
      <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <Trash size={17} className="text-destructive" />
            Apagar dados do Mercado Livre
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 py-5 flex flex-col gap-4">
          <div className="text-sm text-muted-foreground flex flex-col gap-2">
            <p>
              Serão apagados <span className="font-semibold text-foreground">todos os anúncios,
              vendas e o registro de notificações</span> vindos do Mercado Livre. Não tem volta.
            </p>
            <p>
              Produtos, famílias, categorias e as compras de entrada de estoque{" "}
              <span className="font-semibold text-foreground">não são afetados</span> — são cadastro
              próprio do sistema.
            </p>
            <p>
              O estoque <span className="font-semibold text-foreground">não volta ao que era</span>:
              as unidades baixadas pelas vendas já saíram da prateleira, e devolvê-las criaria
              estoque que não existe.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
              Senha de administrador
            </label>
            <div className="relative">
              <input
                type={mostrarSenha ? "text" : "password"}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && senha && !apagando) apagar(); }}
                autoComplete="current-password"
                className="block w-full pl-3 pr-9 py-2.5 border border-border rounded-lg bg-background text-sm
                           focus:outline-none focus:ring-1 focus:ring-ring transition-all"
              />
              <button
                type="button"
                onClick={() => setMostrarSenha((v) => !v)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors"
              >
                {mostrarSenha ? <EyeSlash size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>

        <DialogFooter className="px-6 pb-6 gap-2">
          <Button variant="outline" className="rounded-xl" disabled={apagando} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            className="rounded-xl"
            disabled={apagando || senha.trim() === ""}
            onClick={apagar}
          >
            {apagando ? "Apagando..." : "Apagar tudo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// Faixa fixa no topo da área autenticada enquanto não houver conta do Mercado Livre conectada.
// Persistente de propósito: um toast some e o usuário volta a clicar em botões que não funcionam
// mais. Some sozinha quando a conta reconecta, sem recarregar a página.
export const AvisoMercadoLivreDesconectado = () => {
  const { desconectadoComAcervo, recarregar } = useMercadoLivre();
  const { pathname } = useLocation();
  const [dialogoAberto, setDialogoAberto] = useState(false);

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
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            className="rounded-lg text-muted-foreground hover:text-destructive"
            onClick={() => setDialogoAberto(true)}
          >
            <Trash size={15} />
            Apagar dados
          </Button>
          <Link to="/configuracoes?aba=conexoes">
            <Button size="sm" variant="outline" className="rounded-lg">
              <PlugsConnected size={15} />
              Reconectar
            </Button>
          </Link>
        </div>
      </div>

      <DialogoApagarDados
        aberto={dialogoAberto}
        onOpenChange={setDialogoAberto}
        onApagado={recarregar}
      />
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
