import React from 'react'

const footer = () => {
    return (
        <footer className="bg-slate-950 dark:bg-slate-950 px-6 md:px-16 py-10">
            <div className="max-w-[1280px] mx-auto flex flex-col md:flex-row justify-between items-center gap-8 text-[12.5px] text-muted-foreground text-center md:text-left">
                <div>
                    <div className="mb-3 font-playfair text-[18px] font-black text-foreground flex items-center gap-2">
                        <span className="w-[7px] h-[7px] bg-primary rounded-full inline-block"></span>
                        MODAMYM
                    </div>
                    <div className="h-[30px] flex items-center justify-center">
                        <img className="h-full w-auto object-contain" src="./assets/imgs/kanzasc.png" alt="kanzas logo"/>
                    </div>
                </div>
                <span className="max-w-[200px] md:max-w-none">© 2026 MODAMYM. Todos os direitos reservados.</span>
            </div>
        </footer>
    )
}

export default footer