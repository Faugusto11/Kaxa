import { Spinner } from "@/components/ui/spinner";
import type { AuthContextModel } from "@/model/authModel";
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";

type AuthProviderProps = {
  children: ReactNode;
};

const AuthContext = createContext<AuthContextModel | null>(null);

export const useAuthContext = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuthContext deve ser usado dentro de <AuthProvider>.");
  }
  return ctx;
};

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const navigate = useNavigate();

  const [senha, setSenha] = useState<string>("");
  const [session, setSession] = useState<boolean | null>(false);

  async function handleLogin() {
    const requestOptions = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        senha: senha,
      }),
    };

    fetch("http://localhost:3000/api/autenticacao/login", requestOptions)
      .then(async (res) => {
        const data = await res.json();
        if (res.status !== 200) {
          alert(`${data.error}`);
          return;
        }
        navigate("/home");
        console.log(data);
        if (data.codigoRecuperacao !== null) {
          alert(
            "Salve esse código, caso esqueça a sua senha: " +
              data.codigoRecuperacao,
          );
        }
        alert(data.message); // Autenticacao realizada com sucesso
      })
      .catch((err) => {
        console.log(err);
      });
  }

  async function verificaAutenticacao() {
    try {
      const res = await fetch("http://localhost:3000/api/autenticacao/sessao", {
        credentials: "include",
      });

      const data = await res.json();
      console.log(data)
      console.log(res)

      if (res.status === 200) {
        setSession(true);
        return;
      }

      setSession(false);
    } catch (error) {
      console.log(error);
      setSession(false);
    }
  }

  useEffect(() => {
    verificaAutenticacao();
  }, []);

  useEffect(() => {
    verificaAutenticacao();
  }, []);

  const value: AuthContextModel = {
    handleLogin,
    setSenha,
    senha,
    session,
    setSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
