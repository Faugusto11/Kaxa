import { useState } from 'react'
import { useLocation } from 'react-router-dom'

const Navbar = () => {
    const { pathname } = useLocation()
    const [sidebarOpen, setSidebarOpen] = useState(false)

    const navItemClass = (path: string) =>
        pathname === path
            ? 'nav-item-active bg-[rgba(0,166,62,0.2)] text-[#4ade80]'
            : 'text-white/75 hover:bg-white/[0.07] hover:text-white/90'

    return (
        <>
            <header className="md:hidden sticky top-0 z-40 h-16 w-full bg-white/80 backdrop-blur-md border-b border-slate-100 shadow-sm flex items-center justify-end px-4 md:px-6 lg:px-8 transition-all">
                <div className="flex items-center gap-x-2 xl:gap-x-4 shrink-0 transition-all">
                    <button className="relative p-2 text-slate-400 hover:text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-slate-100 rounded-full">
                        <svg className="w-5 h-5 lg:w-[22px] lg:h-[22px]" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                        <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
                    </button>

                    <button onClick={() => setSidebarOpen(true)} className="relative p-2 text-slate-400 hover:text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-slate-100 rounded-full">
                        <svg className="w-5 h-5 lg:w-[22px] lg:h-[22px]" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                            <path d="M4 7h16" />
                            <path d="M4 12h16" />
                            <path d="M4 17h16" />
                        </svg>
                    </button>
                </div>
            </header>

            {sidebarOpen && (
                <div onClick={() => setSidebarOpen(false)} className="w-full bg-black opacity-15 z-50 absolute left-0 right-0" />
            )}

            <aside className={`transition-all ${sidebarOpen ? 'hidden left-0' : '-left-full'} sm:w-64 w-52 flex text-white! bg-[#101828] h-screen fixed top-0 flex-col z-60`}>

                <div className="px-6 pt-7 pb-6 border-b border-white/8 flex items-center gap-2.5">
                    <div>
                        <div className="font-playfair text-[16px] font-bold text-white">MODAMYM</div>
                        <div className="text-[9px] text-white/35 font-medium tracking-[1px] uppercase">Admin</div>
                    </div>
                </div>

                <nav className="flex-1 px-3 py-4 overflow-y-auto">

                    <div className="mb-6">
                        <div className="text-[10px] font-bold text-white/30 tracking-[1.2px] uppercase px-3 mb-1.5">Geral</div>
                        <a href="/" className={`${navItemClass('/')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                            <svg className="w-4.25 h-4.25 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <rect x="3" y="3" width="7" height="7" rx="1" />
                                <rect x="14" y="3" width="7" height="7" rx="1" />
                                <rect x="3" y="14" width="7" height="7" rx="1" />
                                <rect x="14" y="14" width="7" height="7" rx="1" />
                            </svg>
                            Dashboard
                        </a>
                    </div>

                    <div className="mb-6">
                        <div className="text-[10px] font-bold text-white/30 tracking-[1.2px] uppercase px-3 mb-1.5">Anúncios</div>
                        <a href="/ads" className={`${navItemClass('/ads')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                            <svg className="w-4.25 h-4.25 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <path d="M19 11H5m14 0a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2m14 0V9a2 2 0 0 0-2-2M5 11V9a2 2 0 0 1 2-2m0 0V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2M7 7h10" />
                            </svg>
                            Gestão de Anúncios
                        </a>
                        <a href="/ads/create" className={`${navItemClass('/ads/create')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                            <svg className="w-4.25 h-4.25 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <path d="M12 5v14m-7-7h14" />
                            </svg>
                            Criar Anúncios
                        </a>
                    </div>

                    <div className="mb-6">
                        <div className="text-[10px] font-bold text-white/30 tracking-[1.2px] uppercase px-3 mb-1.5">Produtos</div>
                        <a href="/products" className={`${navItemClass('/products')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                            <svg className="w-4.25 h-4.25 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                                <line x1="3" x2="21" y1="6" y2="6" />
                                <path d="M16 10a4 4 0 0 1-8 0" />
                            </svg>
                            Produtos
                        </a>
                        <a href="/products/create" className={`${navItemClass('/products/create')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                            <svg className="w-4.25 h-4.25 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <path d="M12 5v14m-7-7h14" />
                            </svg>
                            Criar Produtos
                        </a>
                    </div>

                    <div className="mb-6">
                        <div className="text-[10px] font-bold text-white/30 tracking-[1.2px] uppercase px-3 mb-1.5">Finanças</div>
                        <a href="/finances" className={`${navItemClass('/finances')} relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] cursor-pointer text-[13.5px] font-medium no-underline transition-all duration-150`}>
                            <svg className="w-4.25 h-4.25 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <line x1="12" x2="12" y1="1" y2="23" />
                                <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                            </svg>
                            Faturamento e Lucros
                        </a>
                    </div>
                </nav>
            </aside>
        </>
    )
}

export default Navbar