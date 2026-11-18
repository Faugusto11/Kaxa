import type {
    AnuncioDetalheModel,
    AnuncioModel,
    AnunciosContextModel,
    CriacaoAnuncioModel,
    EdicaoAnuncioModel,
    ResultadoCriacaoAnuncioModel,
    ResultadoEdicaoAnuncioModel,
    ResultadoExclusaoAnuncioModel,
    SelecaoCriacaoAnuncio,
} from "@/model/anuncioModel";
import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import { toast } from "react-hot-toast";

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
    // Vem do backend junto da listagem: com ele ligado, criar anúncio só valida no ML.
    const [modoHomologacao, setModoHomologacao] = useState(false);
    const [currentStep, setCurrentStep] = useState(1);
    const [variacaoAtual, setVariacaoAtual] = useState(0);
    const [selecaoCriacao, setSelecaoCriacao] = useState<SelecaoCriacaoAnuncio | null>(null);
    const [dadosCriacao, setDadosCriacao] = useState<CriacaoAnuncioModel | null>(null);
    const [anuncioCriado, setAnuncioCriado] = useState<AnuncioDetalheModel | null>(null);

    function resetCriacao() {
        setCurrentStep(1);
        setVariacaoAtual(0);
        setSelecaoCriacao(null);
        setDadosCriacao(null);
        setAnuncioCriado(null);
    }

    async function buscaTodosAnuncios() {
        try {
            const res = await fetch("/api/anuncios/", { credentials: "include" });
            const data = await res.json();
            if (res.ok) {
                setAllAnuncios(data.anuncios ?? []);
                setModoHomologacao(data.modo_homologacao === true);
            }
        } catch {
            toast.error("Erro ao carregar anuncios.");
        }
    }

    // O modo pode ter mudado em Configurações depois que a listagem foi carregada: o cadastro
    // relê ao abrir, para o aviso e o botão não mostrarem um estado antigo.
    async function atualizarModoHomologacao() {
        try {
            const res = await fetch("/api/configuracoes/", { credentials: "include" });
            if (res.ok) setModoHomologacao((await res.json()).modoHomologacaoML === true);
        } catch {
            // Mantém o último valor conhecido; a publicação em si segue o que está no backend.
        }
    }

    async function buscarDetalheAnuncio(id: number | string): Promise<AnuncioDetalheModel> {
        const res = await fetch(`/api/anuncios/${id}/detalhe`, { credentials: "include" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao carregar anúncio.");
        return data as AnuncioDetalheModel;
    }

    async function editarAnuncio(id: number | string, dados: EdicaoAnuncioModel): Promise<ResultadoEdicaoAnuncioModel> {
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
        return { anuncio: data.anuncio as AnuncioDetalheModel, avisos: (data.avisos ?? []) as string[] };
    }

    async function criarAnuncio(dados: CriacaoAnuncioModel): Promise<ResultadoCriacaoAnuncioModel> {
        const res = await fetch("/api/anuncios", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(dados),
        });
        const data = await res.json();
        if (!res.ok) {
            const detalhe = typeof data.details === "string" ? data.details : data.details?.message;
            throw new Error(detalhe || data.error || "Erro ao criar anúncio.");
        }
        // Modo homologação: o ML validou e não publicou nada, então não há anúncio para guardar
        // nem lista para recarregar.
        if (data.homologacao === true) {
            return { homologacao: true, mensagem: data.message as string };
        }

        await buscaTodosAnuncios();
        setAnuncioCriado(data.anuncio as AnuncioDetalheModel);
        return { ...(data.anuncio as AnuncioDetalheModel), avisos: (data.avisos ?? []) as string[] };
    }

    // Mesma checagem que a publicação faz (obrigatórios da categoria, SKU, estoque e o
    // POST /items/validate do ML), sem publicar nada: a tela de configuração a usa para barrar o
    // avanço enquanto houver erro, em vez de descobrir na hora de publicar.
    async function validarAnuncio(dados: CriacaoAnuncioModel): Promise<string[]> {
        const res = await fetch("/api/anuncios/validar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(dados),
        });
        const data = await res.json();
        if (!res.ok) {
            const detalhe = typeof data.details === "string" ? data.details : data.details?.message;
            throw new Error(detalhe || data.error || "O Mercado Livre recusou o anúncio.");
        }
        return (data.avisos ?? []) as string[];
    }

    async function alterarStatusAnuncio(id: number, status: "ativo" | "pausado" | "encerrado"): Promise<string[]> {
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
        return (data.avisos ?? []) as string[];
    }

    async function excluirAnuncio(id: number): Promise<ResultadoExclusaoAnuncioModel> {
        const res = await fetch(`/api/anuncios/${id}`, {
            method: "DELETE",
            credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) {
            const detalhe = typeof data.details === "string" ? data.details : data.details?.message;
            throw new Error(detalhe || data.error || "Erro ao excluir anúncio.");
        }
        await buscaTodosAnuncios();
        // Com venda registrada o anúncio sai do ML e é arquivado: a busca de cima já o devolve
        // fora da listagem, então quem chama pode aposentar a linha local direto.
        return { arquivadoLocal: data.arquivadoLocal === true, vendas: Number(data.vendas ?? 0) };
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
        variacaoAtual,
        setVariacaoAtual,
        selecaoCriacao,
        setSelecaoCriacao,
        dadosCriacao,
        setDadosCriacao,
        resetCriacao,
        anuncioCriado,
        buscarDetalheAnuncio,
        editarAnuncio,
        criarAnuncio,
        validarAnuncio,
        modoHomologacao,
        atualizarModoHomologacao,
        alterarStatusAnuncio,
        excluirAnuncio,
        enviarImagemAnuncio,
    };

    return (
        <AnuncioContext.Provider value={value}>
            {children}
        </AnuncioContext.Provider>
    );
};

export default AnuncioContext;
