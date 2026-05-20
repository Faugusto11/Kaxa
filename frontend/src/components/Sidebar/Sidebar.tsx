import {
  AppWindow,
  Boxes,
  DollarSign,
  LayoutDashboard,
  Layers,
  LogOut,
  Plus,
  Settings,
  Tag,
  X,
} from "lucide-react";

import { useLocation, NavLink } from "react-router-dom";
import { useEffect } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { useAuthContext } from "@/Context/AuthContext";

import SidebarItem from "./SidebarItem";
import {
  navBaseClass,
  navItemClass,
  navSectionClass,
} from "./sidebar.styles";

interface SidebarProps {
  sidebarOpen?: boolean;
  setSidebarOpen?: React.Dispatch<
    React.SetStateAction<boolean>
  >;
}

const Sidebar = ({
  sidebarOpen = false,
  setSidebarOpen,
}: SidebarProps) => {
  const { pathname } = useLocation();
  const { logout } = useAuthContext();

  useEffect(() => {
    setSidebarOpen?.(false);
  }, [pathname, setSidebarOpen]);

  const closeSidebar = () => {
    setSidebarOpen?.(false);
  };

  return (
    <>
      {sidebarOpen && (
        <div
          onClick={closeSidebar}
          className="md:hidden fixed inset-0 z-40 bg-black/50 transition-opacity duration-300"
        />
      )}

      <aside
        className={`
          fixed top-0 left-0 h-screen bg-[#101828]
          text-white flex flex-col z-50
          transition-transform duration-300 ease-in-out
          w-64 md:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* Header */}
        <div className="px-6 pt-7 pb-6 border-b border-white/8 flex items-center justify-between">
          <div>
            <div className="font-playfair text-[16px] font-bold text-white">
              MODAMYM
            </div>

            <div className="text-[9px] text-white/35 font-medium tracking-[1px] uppercase">
              Admin
            </div>
          </div>

          <button
            onClick={closeSidebar}
            className="md:hidden text-slate-400 hover:text-white transition-colors p-1"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 overflow-y-auto">

          {/* Geral */}
          <div className="mb-6">
            <div className={navSectionClass}>
              Geral
            </div>

            <SidebarItem
              to="/"
              icon={<LayoutDashboard size={18} />}
            >
              Dashboard
            </SidebarItem>
          </div>

          {/* Produtos */}
          <div className="mb-6">
            <div className={navSectionClass}>
              Produtos
            </div>

            <SidebarItem
              to="/produtos"
              icon={<Boxes size={18} />}
            >
              Produtos
            </SidebarItem>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className={`${navBaseClass} w-full text-white/75 hover:bg-white/[0.07] hover:text-white/90`}
                >
                  <Plus size={18} />
                  Criar Produtos
                </button>
              </DropdownMenuTrigger>

              <DropdownMenuContent
                className="bg-[#101828] text-sidebar-primary-foreground border border-white/10"
                side="right"
                align="start"
              >
                <DropdownMenuGroup>

                  <DropdownMenuItem asChild>
                    <NavLink
                      to="/produtos/criar/manual"
                      className={navItemClass({
                        isActive:
                          pathname ===
                          "/produtos/criar/manual",
                      })}
                    >
                      Criar Produtos Manualmente
                    </NavLink>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild>
                    <NavLink
                      to="/produtos/criar/nf"
                      className={navItemClass({
                        isActive: pathname === "/produtos/criar/nf",
                      })}
                    >
                      Criar Produtos via N.F
                    </NavLink>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild>
                    <NavLink
                      to="/produtos/criar/xml"
                      className={navItemClass({
                        isActive: pathname === "/produtos/criar/xml",
                      })}
                    >
                      Criar Produtos via XML
                    </NavLink>
                  </DropdownMenuItem>

                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <SidebarItem
              to="/categorias"
              icon={<Tag size={18} />}
            >
              Categorias
            </SidebarItem>
          </div>

          {/* Famílias */}
          <div className="mb-6">
            <div className={navSectionClass}>
              Famílias
            </div>

            <SidebarItem
              to="/familias"
              icon={<Layers size={18} />}
            >
              Famílias
            </SidebarItem>
          </div>

          {/* Anúncios */}
          <div className="mb-6">
            <div className={navSectionClass}>
              Anúncios (WIP)
            </div>

            <SidebarItem
              to="/anuncios"
              icon={<AppWindow size={18} />}
            >
              Gestão de Anúncios
            </SidebarItem>

            <SidebarItem
              to="/anuncios/criar"
              icon={<Plus size={18} />}
            >
              Criar Anúncios
            </SidebarItem>
          </div>

          {/* Análise Financeira */}
          <div className="mb-6">
            <div className={navSectionClass}>
              Análise Financeira (WIP)
            </div>

            <SidebarItem
              to="/financeiro"
              icon={<DollarSign size={18} />}
            >
              Faturamento e Lucros
            </SidebarItem>
          </div>

          {/* Configurações */}
          <div className="mb-6">
            <div className={navSectionClass}>
              Configurações
            </div>

            <SidebarItem
              to="/configuracoes"
              icon={<Settings size={18} />}
            >
              Configurações
            </SidebarItem>
          </div>

          {/* Logout */}
          <div className="mt-auto">
            <div className={navSectionClass}>
              Sair
            </div>

            <button
              onClick={logout}
              className={`${navBaseClass} w-full text-white/75 hover:bg-red-500/10 hover:text-red-400`}
            >
              <LogOut size={18} />
              Sair
            </button>
          </div>
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;