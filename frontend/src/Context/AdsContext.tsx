import type {
    AnuncioDetalheModel,
    AnuncioModel,
    AnunciosContextModel,
    EdicaoAnuncioModel,
} from "@/model/anuncioModel";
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

    async function buscarDetalheAnuncio(id: number | string): Promise<AnuncioDetalheModel> {
        const res = await fetch(`/api/anuncios/${id}/detalhe`, { credentials: "include" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao carregar anúncio.");
        return data as AnuncioDetalheModel;
    }

    async function editarAnuncio(id: number | string, dados: EdicaoAnuncioModel): Promise<AnuncioDetalheModel> {
        const res = await fetch(`/api/anuncios/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(dados),
        });
        const data = await res.json();
        if (!res.ok) {
            const detalhe = typeof data.details === "string" ? data.details : data.details?.message;
            throw new Error(detalhe || data.error || "Erro ao salvar anúncio.");
        }
        await buscaTodosAnuncios();
        return data.anuncio as AnuncioDetalheModel;
    }

    async function alterarStatusAnuncio(id: number, status: "ativo" | "pausado" | "encerrado"): Promise<void> {
        const res = await fetch(`/api/anuncios/${id}/status`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ status }),
        });
        const data = await res.json();
        if (!res.ok) {
            const detalhe = typeof data.details === "string" ? data.details : data.details?.message;
            throw new Error(detalhe || data.error || "Erro ao atualizar status.");
        }
    }

    async function enviarImagemAnuncio(arquivo: File): Promise<{ id: string; url: string }> {
        const res = await fetch("/api/anuncios/imagens", {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": arquivo.type,
                "X-Nome-Arquivo": encodeURIComponent(arquivo.name),
            },
            body: arquivo,
        });
        const data = await res.json();
        if (!res.ok) {
            const detalhe = typeof data.details === "string" ? data.details : data.details?.message;
            throw new Error(detalhe || data.error || "Erro ao enviar imagem.");
        }
        return data as { id: string; url: string };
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
        setAnuncioSelecionado,
        buscarDetalheAnuncio,
        editarAnuncio,
        alterarStatusAnuncio,
        enviarImagemAnuncio,
    };

    return (
        <AnuncioContext.Provider value={value}>
            {children}
        </AnuncioContext.Provider>
    );
};

export default AnuncioContext;
