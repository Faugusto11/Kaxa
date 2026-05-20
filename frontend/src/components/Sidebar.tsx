import { AppWindow, Boxes, DollarSign, LayoutDashboard, LogOut, Plus, Settings, Tags, X } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useEffect } from 'react'

// shadcn imports
import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSub,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuthContext } from '@/Context/AuthContext'

interface SidebarProps {
    sidebarOpen?: boolean;
    setSidebarOpen?: React.Dispatch<React.SetStateAction<boolean>>;
}

const Sidebar = ({ sidebarOpen = false, setSidebarOpen }: SidebarProps) => {
    const { pathname } = useLocation()

    const { logout } = useAuthContext()

    useEffect(() => {
        if (setSidebarOpen) {
            setSidebarOpen(false);
        }
    }, [pathname, setSidebarOpen]);

    const navItemClass = (path: string) =>
        pathname === path
            ? 'nav-item-active! bg-[rgba(0,166,62,0.2)]! text-[#4ade80]!'
            : 'text-white/75! hover:bg-white/[0.07]! hover:text-white/90!'

    return (
        <>
            {/* Backdrop para mobile */}
            {sidebarOpen && (
                <div 
                    onClick={() => setSidebarOpen && setSidebarOpen(false)} 
                    className="md:hidden fixed inset-0 z-40 bg-black/50 transition-opacity duration-300"
                    aria-label="Fechar menu"
                />
            )}

            <aside className={`
                fixed top-0 left-0 h-screen bg-[#101828] text-white! flex flex-col z-50 transition-transform duration-300 ease-in-out
                w-64 md:translate-x-0
                ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
            `}>

                <div className="px-6 pt-7 pb-6 border-b border-white/8 flex items-center justify-between gap-2.5">
                    <div>
                        <div className="font-playfair text-[16px] font-bold text-white">MODAMYM</div>
                        <div className="text-[9px] text-white/35 font-medium tracking-[1px] uppercase">Admin</div>
                    </div>
                    {/* Botão de fechar visível apenas no mobile */}
                    <button 
                        onClick={() => setSidebarOpen && setSidebarOpen(false)}
                        className="md:hidden text-slate-400 hover:text-white transition-colors p-1"
                        aria-label="Fechar menu"
                    >
                        <X size={20} />
                    </button>
                </div>

            <nav className="flex-1 px-3 py-4 overflow-y-auto">

                <div className="mb-6">
                    <div className="text-[10px] font-bold text-white/30 tracking-[1.2px] uppercase px-3 mb-1.5">Geral</div>
                    <a href="/" className={`${navItemClass('/')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                        <LayoutDashboard size={18} />
                        Dashboard
                    </a>
                </div>

                <div className="mb-6">
                    <div className="text-[10px] font-bold text-white/30 tracking-[1.2px] uppercase px-3 mb-1.5">Anúncios</div>
                    <a href="/anuncios" className={`${navItemClass('/anuncios')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                        <AppWindow size={18} />
                        Gestão de Anúncios
                    </a>
                    <a href="/anuncios/criar" className={`${navItemClass('/anuncios/criar')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                        <Plus size={18} />
                        Criar Anúncios
                    </a>
                </div>

                <div className="mb-6">
                    <div className="text-[10px] font-bold text-white/30 tracking-[1.2px] uppercase px-3 mb-1.5">Produtos</div>
                    <a href="/produtos" className={`${navItemClass('/produtos')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                        <Boxes size={18} />
                        Produtos
                    </a>
                    <a href="/categorias" className={`${navItemClass('/categorias')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                        <Tags size={18} />
                        Categorias
                    </a>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button className={`${navItemClass(`/produtos/criar/${pathname.split('/produtos/criar/')[1]}`)} border-none  w-full relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`} ><Plus size={18} />
                                Criar Produtos</button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className='bg-[#101828] text-sidebar-primary-foreground' side="right" align="end">
                            <DropdownMenuGroup>
                                <DropdownMenuSub>
                                    <DropdownMenuItem className={`${navItemClass('/produtos/criar/manual')} hover:bg-none! hover:text-[#4ade80]!`}><a href='/produtos/criar/manual'>Criar Produtos Manualmente</a></DropdownMenuItem>
                                    <DropdownMenuItem className={`${navItemClass('/produtos/criar/nf')} hover:bg-none! hover:text-[#4ade80]!`}><a href='/produtos/criar/nf'>Criar Produtos via N.F</a></DropdownMenuItem>
                                </DropdownMenuSub>
                            </DropdownMenuGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    {/* <a href='/produtos/criar' className={`${navItemClass('/produtos/criar')} w-full relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                        <Plus size={18} />
                        Criar Produtos
                    </a> */}

                </div>

                <div className="mb-6">
                    <div className="text-[10px] font-bold text-white/30 tracking-[1.2px] uppercase px-3 mb-1.5">Finanças</div>
                    <a href="/financeiro" className={`${navItemClass('/financeiro')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                        <DollarSign size={18} />
                        Faturamento e Lucros
                    </a>
                </div>

                <div className="mb-6">
                    <div className="text-[10px] font-bold text-white/30 tracking-[1.2px] uppercase px-3 mb-1.5">Famílias</div>
                    <a href="/familias" className={`${navItemClass('/familias')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                        <svg className="w-4.25 h-4.25 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" viewBox="0 0 24 24">
                            <rect x="2.5" y="2.5" width="7.5" height="9" rx="1" />
                            <line x1="2.5" y1="5.5" x2="10" y2="5.5" />
                            <line x1="5.5" y1="2.5" x2="5.5" y2="5.5" />

                            <rect x="2.5" y="13" width="7.5" height="8.5" rx="1" />
                            <line x1="2.5" y1="16" x2="10" y2="16" />
                            <line x1="5.5" y1="13" x2="5.5" y2="16" />

                            <rect x="11.5" y="7.75" width="9.5" height="13.75" rx="1" />
                            <line x1="11.5" y1="10.75" x2="21" y2="10.75" />
                            <line x1="15.5" y1="7.75" x2="15.5" y2="10.75" />
                        </svg>
                        Famílias
                    </a>
                </div>

                <div className="mb-6">
                    <div className="text-[10px] font-bold text-white/30 tracking-[1.2px] uppercase px-3 mb-1.5">Configurações</div>
                    <a href="/configuracoes" className={`${navItemClass('/configuracoes')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                        <Settings size={18} />
                        Configurações
                    </a>
                </div>
                
                <div className="mb-6">
                    <div className="text-[10px] font-bold text-white/30 tracking-[1.2px] uppercase px-3 mb-1.5">Sair</div>
                    <button onClick={logout} className={`relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                        <LogOut size={18} />
                        Sair
                    </button>
                </div>
            </nav>
        </aside>
        </>
    )
}

export default Sidebar
