import type { FamilieModel, FamiliesContextModel } from "@/model/familiaModel";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import toast from "react-hot-toast";

type FamiliesProviderProps = {
  children: ReactNode;
};

const FamiliesContext = createContext<FamiliesContextModel | null>(null);

export const useFamiliesContext = () => {
  const ctx = useContext(FamiliesContext);
  if (!ctx) {
    throw new Error(
      "useFamiliesContext deve ser usado dentro de <FamiliesProvider>.",
    );
  }
  return ctx;
};

export const FamiliesProvider = ({ children }: FamiliesProviderProps) => {
  const [allFamilies, setAllFamilies] = useState<FamilieModel[]>([]);

  async function buscaTodasFamilias() {
    try {
      const res = await fetch("/api/familias/", { credentials: "include" });
      const data = await res.json();
      if (res.ok) {
        setAllFamilies(data.families ?? []);
      }
    } catch {
      toast.error("Erro ao carregar famílias.");
    }
  }

  async function adicionarFamilia(nomeFamilia: string, idsProdutos: number[]) {
    const res = await fetch("/api/familias/cadastrar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ nomeFamilia, idsProdutos }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Erro ao cadastrar família.");
    }

    await buscaTodasFamilias();
  }

  async function deletarFamilia(id: number) {
    const res = await fetch(`/api/familias/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Erro ao deletar família.");
    }

    await buscaTodasFamilias();
  }

  useEffect(() => {
    buscaTodasFamilias();
  }, []);

  const value: FamiliesContextModel = {
    allFamilies,
    setAllFamilies,
    adicionarFamilia,
    deletarFamilia,
  };

  return (
    <FamiliesContext.Provider value={value}>
      {children}
    </FamiliesContext.Provider>
  );
};

export default FamiliesContext;
