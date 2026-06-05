import type { AnuncioModel, AnunciosContextModel } from "@/model/anuncioModel";
import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import { toast } from "react-hot-toast/headless";
import { useNavigate } from "react-router-dom";

type AnuncioProviderProps = {
    children: ReactNode;
};

const AnuncioContext = createContext<AnunciosContextModel | null>(null);

export const useAnuncioContext = () => {
    const ctx = useContext(AnuncioContext);
    if (!ctx) {
        throw new Error(
            "useAnuncioContext deve ser usado dentro de <AnuncioProvider>.",
        );
    }
    return ctx;
};

export const AnuncioProvider = ({ children }: AnuncioProviderProps) => {

    const [allAnuncios, setAllAnuncios] = useState<AnuncioModel[]>([]);
    const [currentStep, setCurrentStep] = useState(1);
    const [anuncioSelecionado, setAnuncioSelecionado] = useState<AnuncioModel>();

    async function buscaTodosAnuncios() {
        try {
            const res = await fetch("/api/anuncios/", { credentials: "include" });
            const data = await res.json();
            if (res.ok) {
                setAllAnuncios(data.anuncios ?? []);
            }
        } catch {
            toast.error("Erro ao carregar anuncios.");
        }
    }

    useEffect(() => {
        buscaTodosAnuncios();
    }, []);

    const value: AnunciosContextModel = {
        allAnuncios,
        setAllAnuncios,
        currentStep,
        setCurrentStep,
        anuncioSelecionado,
        setAnuncioSelecionado
    };

    return (
        <AnuncioContext.Provider value={value}>
            {children}
        </AnuncioContext.Provider>
    );
};

export default AnuncioContext;
