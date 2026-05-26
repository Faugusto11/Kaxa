import { Spinner } from "@/components/ui/spinner";
import type { AuthContextModel } from "@/model/authModel";
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import toast from "react-hot-toast";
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
  const [session, setSession] = useState<boolean | null>(null);
  const [alterarSenha, setAlterarSenha] = useState<boolean>(false);

  async function logout() {
    const requestOptions: RequestInit = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
    };

    fetch("/api/autenticacao/logout", requestOptions)
      .then(async (res) => {
        const data = await res.json()

        console.log(data)
        window.location.reload()
        // alert(data)
      })

  }

  async function handleLogin() {
    const requestOptions: RequestInit = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({
        senha,
      }),
    };

    fetch("/api/autenticacao/login", requestOptions)
      .then(async (res) => {
        const data = await res.json();

        if (res.status !== 200) {
          alert(data.error);

          return;
        }

        setSession(true);
        sessionStorage.setItem("id", data.usuario.id)
        navigate("/")

        if (data.codigoRecuperacao !== null) {
          alert("Salve esse código: " + data.codigoRecuperacao);
        }

        alert(data.message);
      })
      .catch((err) => {
        console.log(err);
      });
  }

  async function verificaAutenticacao() {
    try {
      const res = await fetch("/api/autenticacao/sessao", {
        credentials: "include",
      });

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

  async function verificaCodigoRecuperacao(codigoRecuperacao: string, e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()

    const id = sessionStorage.getItem("id") || ""

    const requestOptions: RequestInit = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({
        codigoRecuperacao,
        id
      }),
    };

    fetch("/api/autenticacao/verifica-codigo", requestOptions)
      .then(async (res) => {
        const data = await res.json()
        alert(data)
        if (res.status === 200) {
          setAlterarSenha(true)
          navigate("/alterar-senha")
        }
      })
  }

  async function salvaNovaSenha(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()

    const requestOptions: RequestInit = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({
        senha,
      }),
    };

    fetch("/api/autenticacao/alterar-senha", requestOptions)
      .then(async (res) => {
        const data = await res.json();

        if (res.status !== 200) {
          alert(data.error);
          return;
        }

        navigate("/login")

        alert("Salve esse código: " + data.codigoRecuperacao);

        alert(data.message);
      })
      .catch((err) => {
        console.log(err);
      });
  }

  useEffect(() => {
    verificaAutenticacao();
  }, []);

  const value: AuthContextModel = {
    handleLogin,
    setSenha,
    senha,
    session,
    setSession,
    logout,
    verificaCodigoRecuperacao,
    setAlterarSenha,
    alterarSenha,
    salvaNovaSenha
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
