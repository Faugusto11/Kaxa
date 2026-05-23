import type { FamilieModel, FamiliesContextModel } from "@/model/familiaModel";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";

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
  const navigate = useNavigate();

  const [allFamilies, setAllFamilies] = useState<FamilieModel[]>([]);

  const [nomeFamilia, setNomeFamilia] = useState("");

  function adicionarFamilia(e: React.FormEvent<Element>) {
    e.preventDefault();

    const requestOptions = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nomeFamilia: nomeFamilia,
      }),
    };

    fetch("/api/familias/cadastrar", requestOptions).then(async (res) => {
      const data = await res.json();

      if (res.status !== 201) {
        console.log(data);
        return;
      }
      console.log(data);

      await buscaTodasFamilias();

      navigate("/familias");
    });
  }

  function deletarFamilia(id: number) {
    const requestOptions = {
      method: "DELETE",
    };

    fetch(`/api/familias/${id}`, requestOptions).then(async (res) => {
      const data = await res.json();

      if (res.status !== 200) {
        console.log(data);
        return;
      }
      console.log(data);
      await buscaTodasFamilias();
    });
  }

  async function buscaTodasFamilias() {
    fetch("/api/familias/")
      .then((res) => res.json())
      .then((jsonBody) => setAllFamilies(jsonBody.families));
  }

  useEffect(() => {
    buscaTodasFamilias();
  }, []);

  const value: FamiliesContextModel = {
    allFamilies,
    setAllFamilies,
    adicionarFamilia,
    setNomeFamilia,
    nomeFamilia,
    deletarFamilia,
  };

  return (
    <FamiliesContext.Provider value={value}>
      {children}
    </FamiliesContext.Provider>
  );
};

export default FamiliesContext;
