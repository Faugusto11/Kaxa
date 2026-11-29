import {
  AppWindow,
  Cube,
  CaretDown,
  CurrencyDollar,
  SquaresFour,
  Stack,
  SignOut,
  DotsThree,
  GearSix,
  Tag,
  X,
  ListBullets,
  Plus,
  FileArrowUp,
} from "@phosphor-icons/react";
import { useLocation, NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useAuthContext } from "@/Context/AuthContext";
import { useSidebar } from "@/Context/SidebarContext";
import logoKaxa from "@/assets/kaxa/kaxa.png";
import logoKaxaEscuro from "@/assets/kaxa/kaxa-escuro.png";

// ─────────────────────────────────────────────────────────────────
// DESKTOP: item direto
// ─────────────────────────────────────────────────────────────────
const DirectItem = ({
  to,
  icon,
  label,
}: {
  to: string;
  icon: ReactNode;
  label: string;
}) => (
  <NavLink
    to={to}
    end
    className={({ isActive }) =>
      `flex items-center h-[50px] rounded-lg no-underline w-full
       transition-colors duration-150 overflow-hidden
       ${
         isActive
           ? "bg-primary-soft text-primary-soft-foreground"
           : "text-sidebar-foreground hover:bg-black/[0.07] dark:hover:bg-white/[0.07]"
       }`
    }
  >
    <span className="px-[17px] flex justify-center shrink-0">{icon}</span>
    <span className="text-[17px] whitespace-nowrap">{label}</span>
  </NavLink>
);

// ─────────────────────────────────────────────────────────────────
// DESKTOP: label de seção com animação
// ─────────────────────────────────────────────────────────────────
const SectionLabel = ({ children, isExpanded }: { children: ReactNode; isExpanded: boolean }) => (
  <div
    style={{
      maxHeight: isExpanded ? 32 : 0,
      opacity: isExpanded ? 1 : 0,
      overflow: "hidden",
      transition: "max-height 0.25s ease 0.1s, opacity 0.2s ease 0.15s",
    }}
  >
    <span className="block px-[17px] pt-3 pb-0.5 text-[10px] font-semibold tracking-widest uppercase text-sidebar-foreground/50 whitespace-nowrap select-none">
      {children}
    </span>
  </div>
);

// ─────────────────────────────────────────────────────────────────
// DESKTOP: item colapsável
// ─────────────────────────────────────────────────────────────────
interface DesktopDropdownProps {
  icon: ReactNode;
  label: string;
  isExpanded: boolean;
  isActive: boolean;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}

const DesktopDropdown = ({
  icon,
  label,
  isActive,
  isOpen,
  onToggle,
  children,
}: DesktopDropdownProps) => (
  <div
    className="w-full rounded-lg"
    style={{
      backgroundColor: isOpen ? "color-mix(in oklch, var(--color-primary) 10%, transparent)" : "transparent",
      transition: isOpen
        ? "background-color 0.2s ease"
        : "background-color 0.15s ease 0.3s",
    }}
  >
    <button
      onClick={onToggle}
      className={`flex items-center h-[50px] rounded-lg w-full overflow-hidden
        transition-colors duration-150 cursor-pointer
        ${
          isActive && !isOpen
            ? "bg-primary-soft text-primary-soft-foreground"
            : isOpen
            ? "text-primary-soft-foreground"
            : "text-sidebar-foreground hover:bg-black/[0.07] dark:hover:bg-white/[0.07]"
        }`}
    >
      <span className="px-[17px] flex justify-center shrink-0">{icon}</span>
      <span className="text-[17px] whitespace-nowrap flex-1 text-left">{label}</span>
      <span className="pr-[21px] flex items-center shrink-0">
        <CaretDown
          size={16}
          className="transition-transform duration-300"
          style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
        />
      </span>
    </button>

    <div
      className="overflow-hidden"
      style={{
        maxHeight: isOpen ? 400 : 0,
        transition: "max-height 0.35s ease-in-out",
      }}
    >
      <div className="space-y-1 pt-0.5 pb-1 px-1.5">
        {children}
      </div>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────────
// DESKTOP: sub-item com ícone
// Quando collapsed: só o ícone aparece (texto clipado pelo overflow)
// Quando expanded: ícone + texto
// ─────────────────────────────────────────────────────────────────
const SubItem = ({
  to,
  icon,
  children,
}: {
  to: string;
  icon: ReactNode;
  children: ReactNode;
}) => (
  <NavLink
    to={to}
    end
    className={({ isActive }) =>
      `flex items-center h-[44px] rounded-lg no-underline transition-colors overflow-hidden whitespace-nowrap
       ${isActive ? "bg-primary-soft text-primary-soft-foreground font-semibold" : "text-primary-soft-foreground font-medium hover:bg-primary-soft"}`
    }
  >
    <span className="w-[60px] pl-[12px] flex items-center shrink-0">{icon}</span>
    <span className="text-[14px]">{children}</span>
  </NavLink>
);

// ─────────────────────────────────────────────────────────────────
// MOBILE OVERLAY: item direto
// ─────────────────────────────────────────────────────────────────
const MobileItem = ({
  to,
  icon,
  children,
  onClose,
}: {
  to: string;
  icon: ReactNode;
  children: ReactNode;
  onClose: () => void;
}) => (
  <NavLink
    to={to}
    end
    onClick={onClose}
    className={({ isActive }) =>
      `flex items-center gap-5 h-[50px] px-3 rounded-lg text-[17px]
       no-underline transition-colors whitespace-nowrap
       ${isActive ? "text-primary" : "text-muted-foreground hover:bg-white/[0.08]"}`
    }
  >
    <span className="w-[22px] flex justify-center shrink-0">{icon}</span>
    {children}
  </NavLink>
);

// MOBILE OVERLAY: item colapsável
const MobileDropdown = ({
  icon,
  label,
  isOpen,
  onToggle,
  children,
}: {
  icon: ReactNode;
  label: string;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}) => (
  <div>
    <button
      onClick={onToggle}
      className="flex items-center gap-5 h-[50px] px-3 rounded-lg w-full
        text-[17px] text-muted-foreground hover:bg-white/[0.08] transition-colors cursor-pointer"
    >
      <span className="w-[22px] flex justify-center shrink-0">{icon}</span>
      <span className="flex-1 text-left whitespace-nowrap">{label}</span>
      <CaretDown
        size={16}
        className="shrink-0 transition-transform duration-300"
        style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
      />
    </button>
    <div
      className="overflow-hidden"
      style={{
        maxHeight: isOpen ? 400 : 0,
        transition: "max-height 0.35s ease-in-out",
      }}
    >
      {children}
    </div>
  </div>
);

// MOBILE OVERLAY: sub-item
const MobileSubItem = ({
  to,
  children,
  onClose,
}: {
  to: string;
  children: ReactNode;
  onClose: () => void;
}) => (
  <NavLink
    to={to}
    end
    onClick={onClose}
    className={({ isActive }) =>
      `block pl-[54px] pr-4 py-[10px] text-[15px] rounded-lg
       no-underline transition-colors whitespace-nowrap
       ${isActive ? "bg-primary-soft text-primary-soft-foreground font-semibold" : "text-primary-soft-foreground hover:bg-primary-soft"}`
    }
  >
    {children}
  </NavLink>
);

// ─────────────────────────────────────────────────────────────────
// SIDEBAR PRINCIPAL
// ─────────────────────────────────────────────────────────────────
const Sidebar = () => {
  const { pathname } = useLocation();
  const { logout } = useAuthContext();
  const { isExpanded, isPinned, collapse } = useSidebar();

  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileProdutosOpen, setMobileProdutosOpen] = useState(false);
  const [mobileAnunciosOpen, setMobileAnunciosOpen] = useState(false);

  // Fecha ao mudar de rota — respeita isPinned no desktop
  useEffect(() => {
    if (!isPinned) collapse();
    setOpenDropdown(null);
    setMobileOpen(false);
    setMobileProdutosOpen(false);
    setMobileAnunciosOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Bloqueia scroll do body quando overlay mobile está aberto
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  // Fecha o overlay se o viewport virar desktop (ex: rotação do celular)
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setMobileOpen(false);
        setMobileProdutosOpen(false);
        setMobileAnunciosOpen(false);
      }
    };
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  // Sidebar comprimida: mostra sub-itens como ícones sem expandir
  // Sidebar expandida: toggle normal do dropdown
  const handleDropdown = (id: string) => {
    setOpenDropdown((prev) => (prev === id ? null : id));
  };

  const closeMobile = () => {
    setMobileOpen(false);
    setMobileProdutosOpen(false);
    setMobileAnunciosOpen(false);
  };

  const isProdutosActive = pathname.startsWith("/produtos");
  const isAnunciosActive = pathname.startsWith("/anuncios");

  return (
    <>
      {/* Backdrop — fecha sidebar expandida ao clicar fora (só quando não fixada) */}
      {isExpanded && !isPinned && (
        <div
          onClick={collapse}
          className="hidden md:block fixed inset-0 z-40"
        />
      )}

      {/* ══════════════════════════════════════════════════════════
          DESKTOP SIDEBAR
          Largura: 72px (colapsada) → 265px (expandida)
      ══════════════════════════════════════════════════════════ */}
      <aside
        style={{
          width: isExpanded ? 265 : 72,
          transition: "width 0.45s cubic-bezier(0.4, 0, 0.2, 1)",
        }}
        className="hidden md:flex fixed top-0 left-0 h-screen
          bg-sidebar flex-col z-50 overflow-hidden
          border-r border-black/8 dark:border-white/8"
      >
        {/* Logo */}
        <div className="bg-sidebar-header flex items-center gap-2 h-17.5 shrink-0 overflow-hidden border-b border-white/[0.08]">
          <span className="px-2 flex items-center justify-center shrink-0">
            <img src={logoKaxa} alt="Kaxa" className="h-12.25 w-auto dark:hidden" />
            <img src={logoKaxaEscuro} alt="Kaxa" className="hidden h-12.25 w-auto dark:block" />
          </span>
          {/* Nome + legenda. maxWidth 0 na sidebar colapsada: o texto some por
              completo em vez de ficar cortado no meio das letras nos 72px. */}
          <div
            style={{
              maxWidth: isExpanded ? 190 : 0,
              opacity: isExpanded ? 1 : 0,
              transition:
                "max-width 0.45s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.25s ease",
            }}
            className="flex flex-col justify-center overflow-hidden"
          >
            <span
              className="text-sidebar-header-foreground text-[28px] leading-tight whitespace-nowrap"
              style={{ fontFamily: "'Josefin Sans Variable', sans-serif" }}
            >
              Kaxa
            </span>
            <span className="font-heading text-[11px] leading-tight tracking-wide text-sidebar-header-foreground opacity-70 whitespace-nowrap select-none">
              Controle de estoque
            </span>
          </div>
        </div>

        {/* Links */}
        <nav className="flex-1 px-2 pt-3 pb-2 overflow-y-auto overflow-x-hidden space-y-1">
          <DirectItem
            to="/"
            icon={<SquaresFour size={22} />}
            label="Dashboard"
          />

          <SectionLabel isExpanded={isExpanded}>Catálogo</SectionLabel>

          <DesktopDropdown
            icon={<Cube size={22} />}
            label="Produtos"
            isExpanded={isExpanded}
            isOpen={openDropdown === "produtos"}
            isActive={isProdutosActive}
            onToggle={() => handleDropdown("produtos")}
          >
            <SubItem to="/produtos" icon={<ListBullets size={18} />}>
              Ver Produtos
            </SubItem>
            <SubItem to="/produtos/criar/manual" icon={<Plus size={18} />}>
              Cadastro Manual
            </SubItem>
            <SubItem to="/produtos/criar/xml" icon={<FileArrowUp size={18} />}>
              Entrada por NF-e
            </SubItem>
          </DesktopDropdown>

          <DirectItem
            to="/categorias"
            icon={<Tag size={22} />}
            label="Categorias"
          />

          <DirectItem
            to="/familias"
            icon={<Stack size={22} />}
            label="Famílias"
          />

          <SectionLabel isExpanded={isExpanded}>Vendas</SectionLabel>

          <DesktopDropdown
            icon={<AppWindow size={22} />}
            label="Anúncios"
            isExpanded={isExpanded}
            isOpen={openDropdown === "anuncios"}
            isActive={isAnunciosActive}
            onToggle={() => handleDropdown("anuncios")}
          >
            <SubItem to="/anuncios" icon={<ListBullets size={18} />}>
              Ver Anúncios
            </SubItem>
            <SubItem to="/anuncios/criar" icon={<Plus size={18} />}>
              Criar Anúncio
            </SubItem>
          </DesktopDropdown>

          <DirectItem
            to="/financeiro"
            icon={<CurrencyDollar size={22} />}
            label="Financeiro"
          />
        </nav>

        {/* Rodapé: configurações e logout */}
        <div className="shrink-0">
          <div className="px-2 pt-1 pb-2">
            <div className="border-t border-black/[0.08] dark:border-white/[0.08] mx-1 mb-1" />

            <div className="space-y-1">
              <DirectItem
                to="/configuracoes"
                icon={<GearSix size={22} />}
                label="Configurações"
              />
            </div>

            <div className="border-t border-black/[0.08] dark:border-white/[0.08] mx-1 my-1" />

            <button
              onClick={logout}
              className="flex items-center h-[50px] rounded-lg w-full overflow-hidden
                transition-colors duration-150 cursor-pointer text-destructive hover:bg-destructive/10"
            >
              <span className="px-[17px] flex justify-center shrink-0">
                <SignOut size={22} />
              </span>
              <span className="text-[17px] whitespace-nowrap">Sair</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ══════════════════════════════════════════════════════════
          MOBILE: BARRA INFERIOR
      ══════════════════════════════════════════════════════════ */}
      <nav
        className="md:hidden fixed bottom-0 left-0 w-full bg-sidebar z-50
        flex items-center justify-around border-t border-black/[0.08] dark:border-white/[0.08] px-2 py-1"
      >
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 px-4 py-2 rounded-lg transition-colors
            ${isActive ? "text-primary" : "text-sidebar-foreground"}`
          }
        >
          <SquaresFour size={22} />
          <span className="text-[10px] font-medium">Dashboard</span>
        </NavLink>

        <NavLink
          to="/produtos"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 px-4 py-2 rounded-lg transition-colors
            ${isActive ? "text-primary" : "text-sidebar-foreground"}`
          }
        >
          <Cube size={22} />
          <span className="text-[10px] font-medium">Produtos</span>
        </NavLink>

        <NavLink
          to="/anuncios"
          end
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 px-4 py-2 rounded-lg transition-colors
            ${isActive ? "text-primary" : "text-sidebar-foreground"}`
          }
        >
          <AppWindow size={22} />
          <span className="text-[10px] font-medium">Anúncios</span>
        </NavLink>

        <button
          onClick={() => setMobileOpen(true)}
          className="flex flex-col items-center gap-0.5 px-4 py-2 rounded-lg text-sidebar-foreground hover:text-primary transition-colors"
        >
          <DotsThree size={22} />
          <span className="text-[10px] font-medium">Mais</span>
        </button>
      </nav>

      {/* ══════════════════════════════════════════════════════════
          MOBILE: OVERLAY
      ══════════════════════════════════════════════════════════ */}
      <div
        style={{
          height: mobileOpen ? "100dvh" : 0,
          transition: "height 0.38s cubic-bezier(0.4, 0, 0.2, 1)",
        }}
        className="md:hidden fixed bottom-0 left-0 w-full bg-sidebar z-[60]
          overflow-hidden flex flex-col"
      >
        <div className="flex justify-end px-4 pt-10 pb-2 shrink-0">
          <button
            onClick={closeMobile}
            className="text-muted-foreground hover:text-foreground p-2 transition-colors"
          >
            <X size={32} />
          </button>
        </div>

        <div className="flex-1 px-4 pb-24 space-y-0.5 overflow-y-auto overflow-x-hidden">
          <MobileItem
            to="/"
            icon={<SquaresFour size={22} />}
            onClose={closeMobile}
          >
            Dashboard
          </MobileItem>

          <div className="border-t border-white/[0.08] my-2" />

          <MobileDropdown
            icon={<Cube size={22} />}
            label="Produtos"
            isOpen={mobileProdutosOpen}
            onToggle={() => setMobileProdutosOpen((p) => !p)}
          >
            <MobileSubItem to="/produtos" onClose={closeMobile}>
              Ver Produtos
            </MobileSubItem>
            <MobileSubItem to="/produtos/criar/manual" onClose={closeMobile}>
              Criar Produto
            </MobileSubItem>
          </MobileDropdown>

          <MobileItem
            to="/categorias"
            icon={<Tag size={22} />}
            onClose={closeMobile}
          >
            Categorias
          </MobileItem>

          <div className="border-t border-white/[0.08] my-2" />

          <MobileItem
            to="/familias"
            icon={<Stack size={22} />}
            onClose={closeMobile}
          >
            Famílias
          </MobileItem>

          <div className="border-t border-white/[0.08] my-2" />

          <MobileDropdown
            icon={<AppWindow size={22} />}
            label="Anúncios"
            isOpen={mobileAnunciosOpen}
            onToggle={() => setMobileAnunciosOpen((p) => !p)}
          >
            <MobileSubItem to="/anuncios" onClose={closeMobile}>
              Ver Anúncios
            </MobileSubItem>
            <MobileSubItem to="/anuncios/criar" onClose={closeMobile}>
              Criar Anúncio
            </MobileSubItem>
          </MobileDropdown>

          <div className="border-t border-white/[0.08] my-2" />

          <MobileItem
            to="/financeiro"
            icon={<CurrencyDollar size={22} />}
            onClose={closeMobile}
          >
            Financeiro
          </MobileItem>

          <div className="border-t border-white/[0.08] my-2" />

          <MobileItem
            to="/configuracoes"
            icon={<GearSix size={22} />}
            onClose={closeMobile}
          >
            Configurações
          </MobileItem>

          <div className="border-t border-white/[0.08] my-2" />

          <button
            onClick={() => {
              logout();
              closeMobile();
            }}
            className="flex items-center gap-5 h-[50px] px-3 rounded-lg text-[17px]
              text-destructive hover:text-destructive/80 w-full transition-colors"
          >
            <span className="w-[22px] flex justify-center shrink-0">
              <SignOut size={22} />
            </span>
            Sair
          </button>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
