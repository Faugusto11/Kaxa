import { SidebarSimple, Eye, EyeSlash } from "@phosphor-icons/react";
import { useLocation } from "react-router-dom";
import { useSidebar } from "@/Context/SidebarContext";
import { useDemoMode } from "@/Context/DemoModeContext";
import { lazy, Suspense } from "react";

// Sob demanda: o painel traz o Popover (Radix + floating-ui), que pesaria no pacote inicial.
const SinoNotificacoes = lazy(() => import("@/components/Notificacoes/SinoNotificacoes"));

// Títulos por rota exata. Rotas com parâmetro (:id) entram em routePrefixTitles.
const routeTitles: Record<string, string> = {
  "/": "Painel de Controle",
  "/produtos": "Produtos",
  "/produtos/criar/manual": "Cadastro Manual",
  "/produtos/criar/xml": "Entrada por NF-e",
  "/categorias": "Categorias",
  "/categorias/criar": "Nova Categoria",
  "/anuncios": "Anúncios",
  "/anuncios/criar": "Criar Anúncio",
  "/anuncios/tabelas-medidas": "Tabelas de Medidas",
  "/financeiro": "Financeiro",
  "/familias": "Famílias",
  "/familias/criar": "Nova Família",
  "/configuracoes": "Configurações",
  "/notificacoes": "Notificações",
};

// Rotas com parâmetro, casadas por prefixo. Da mais específica para a mais genérica, porque
// "/produtos/" casaria também "/produtos/view/1" — a primeira correspondência vence.
const routePrefixTitles: [string, string][] = [
  ["/produtos/view/", "Detalhes do Produto"],
  ["/produtos/editar/", "Editar Produto"],
  ["/categorias/editar/", "Editar Categoria"],
  ["/anuncios/editar/", "Editar Anúncio"],
  ["/familias/editar/", "Editar Família"],
  ["/financeiro/vendas/", "Detalhe da Venda"],
  ["/financeiro/compras/", "Detalhe da Compra"],
];

const getTitle = (pathname: string): string => {
  if (routeTitles[pathname]) return routeTitles[pathname];
  return routePrefixTitles.find(([prefixo]) => pathname.startsWith(prefixo))?.[1] ?? "";
};

const Header = () => {
  const { pathname } = useLocation();
  const { handleToggle, isPinned } = useSidebar();
  const { demoMode, toggleDemoMode } = useDemoMode();
  const title = getTitle(pathname);

  return (
    <header className="flex sticky top-0 z-30 h-17.5 w-full bg-header/90 backdrop-blur-sm border-b border-black/[0.06] dark:border-white/[0.06] items-center px-3 shrink-0 relative">
      <button
        onClick={handleToggle}
        className="hidden md:flex items-center justify-center w-9 h-9 rounded-xl text-foreground hover:bg-black/[0.07] dark:hover:bg-white/[0.07] transition-colors duration-150 shrink-0"
        aria-label={isPinned ? "Recolher menu" : "Fixar menu"}
      >
        <SidebarSimple size={20} weight={isPinned ? "fill" : "regular"} />
      </button>
      <h1
        className="absolute left-1/2 -translate-x-1/2 max-w-[calc(100%-11rem)] md:max-w-[calc(100%-16rem)] text-[20px] sm:text-[24px] text-foreground truncate pointer-events-none"
        style={{ fontFamily: "'Josefin Sans Variable', sans-serif" }}
      >
        {title}
      </h1>
      <div className="ml-auto flex items-center gap-2">
        <Suspense fallback={<span className="w-9 h-9" />}>
          <SinoNotificacoes />
        </Suspense>
        <button
          onClick={toggleDemoMode}
          title={demoMode ? "Desativar modo apresentação" : "Ativar modo apresentação"}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 ${
            demoMode
              ? "bg-primary-soft text-primary-soft-foreground"
              : "text-muted-foreground hover:bg-black/[0.07] dark:hover:bg-white/[0.07]"
          }`}
        >
          {demoMode ? <EyeSlash size={16} /> : <Eye size={16} />}
          <span className="hidden sm:inline">{demoMode ? "Apresentação" : "Apresentação"}</span>
        </button>
      </div>
    </header>
  );
};

export default Header;
