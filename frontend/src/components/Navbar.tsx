import { useLocation } from 'react-router-dom'

interface NavbarProps {
    setSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const Navbar = ({ setSidebarOpen }: NavbarProps) => {
    const { pathname } = useLocation()

    return (
        <header className="md:hidden sticky top-0 z-30 h-16 w-full bg-white/80 backdrop-blur-md border-b border-slate-100 shadow-sm flex items-center justify-end px-4 md:px-6 lg:px-8 transition-all">
            <div className="flex items-center gap-x-2 xl:gap-x-4 shrink-0 transition-all">
                <button onClick={() => setSidebarOpen(true)} className="relative p-2 text-slate-400 hover:text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-slate-100 rounded-full" aria-label="Abrir menu">
                    <svg className="w-5 h-5 lg:w-[22px] lg:h-[22px]" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                        <path d="M4 7h16" />
                        <path d="M4 12h16" />
                        <path d="M4 17h16" />
                    </svg>
                </button>
            </div>
        </header>
    )
}

export default Navbar