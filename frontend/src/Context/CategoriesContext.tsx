import type { CategoriaModel, CategoriesContextModel } from "@/model/categoriaModel";
import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import { toast } from "react-hot-toast/headless";
import { useNavigate } from "react-router-dom";

type CategoriesProviderProps = {
    children: ReactNode;
};

const CategorieContext = createContext<CategoriesContextModel | null>(null);

export const useCategorieContext = () => {
    const ctx = useContext(CategorieContext);
    if (!ctx) {
        throw new Error(
            "useCategorieContext deve ser usado dentro de <CategoriesProvider>.",
        );
    }
    return ctx;
};

export const CategoriesProvider = ({ children }: CategoriesProviderProps) => {
    const navigate = useNavigate();

    const [allCategories, setAllCategories] = useState<CategoriaModel[]>([]);

    const [nomeFamilia, setNomeFamilia] = useState("");

    // function adicionarFamilia(e: React.FormEvent<Element>) {
    //     e.preventDefault();

    //     const requestOptions = {
    //         method: "POST",
    //         headers: { "Content-Type": "application/json" },
    //         body: JSON.stringify({
    //             nomeFamilia: nomeFamilia,
    //         }),
    //     };

    //     fetch("/api/familias/cadastrar", requestOptions).then(async (res) => {
    //         const data = await res.json();

    //         if (res.status !== 201) {
    //             console.log(data);
    //             return;
    //         }
    //         console.log(data);

    //         await buscaTodasFamilias();

    //         navigate("/familias");
    //     });
    // }

    async function buscaTodasCategorias() {
        try {
            const res = await fetch("/api/categorias/", { credentials: "include" });
            const data = await res.json();
            if (res.ok) {
                setAllCategories(data.categorias ?? []);
            }
        } catch {
            toast.error("Erro ao carregar categorias.");
        }
    }

    useEffect(() => {
        buscaTodasCategorias();
    }, []);

    const value: CategoriesContextModel = {
        allCategories,
        setAllCategories
    };

    return (
        <CategorieContext.Provider value={value}>
            {children}
        </CategorieContext.Provider>
    );
};

export default CategorieContext;
