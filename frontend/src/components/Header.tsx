import { SidebarSimple } from "@phosphor-icons/react";
import { useLocation } from "react-router-dom";
import { useSidebar } from "@/Context/SidebarContext";

const routeTitles: Record<string, string> = {
  "/": "Painel de Controle",
  "/produtos": "Produtos",
  "/produtos/criar": "Cadastro de Produtos",
  "/produtos/criar/manual": "Cadastro Manual",
  "/produtos/criar/xml": "Entrada por NF-e",
  "/produtos/editar": "Editar Produto",
  "/categorias": "Categorias",
  "/anuncios": "Anúncios",
  "/anuncios/criar": "Criar Anúncio",
  "/financeiro": "Financeiro",
  "/familias": "Famílias",
  "/familias/criar": "Nova Família",
  "/configuracoes": "Configurações",
};

const getTitle = (pathname: string): string => {
  if (routeTitles[pathname]) return routeTitles[pathname];
  if (pathname.startsWith("/familias/view/")) return "Família";
  return "";
};

const Header = () => {
  const { pathname } = useLocation();
  const { handleToggle, isPinned } = useSidebar();
  const title = getTitle(pathname);

  return (
    <header className="flex sticky top-0 z-30 h-17.5 w-full bg-header/90 backdrop-blur-sm border-b border-black/[0.06] dark:border-white/[0.06] items-center px-3 shrink-0 relative">
      <button
        onClick={handleToggle}
        className="hidden md:flex items-center justify-center w-9 h-9 rounded-lg text-foreground hover:bg-black/[0.07] dark:hover:bg-white/[0.07] transition-colors duration-150 shrink-0"
        aria-label={isPinned ? "Recolher menu" : "Fixar menu"}
      >
        <SidebarSimple size={20} weight={isPinned ? "fill" : "regular"} />
      </button>
      <h1
        className="absolute left-1/2 -translate-x-1/2 text-[24px] text-foreground truncate pointer-events-none"
        style={{ fontFamily: "'Josefin Sans Variable', sans-serif" }}
      >
        {title}
      </h1>
    </header>
  );
};

export default Header;
