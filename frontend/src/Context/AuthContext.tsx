import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AuthContextModel } from "@/model/authModel";
import { Copy, Check } from "@phosphor-icons/react";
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
  const [codigoRecuperacao, setCodigoRecuperacao] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  function copiarCodigo() {
    if (!codigoRecuperacao) return;
    navigator.clipboard.writeText(codigoRecuperacao).then(() => {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    });
  }

  async function logout() {
    const requestOptions: RequestInit = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
    };

    fetch("/api/autenticacao/logout", requestOptions)
      .then(async (res) => {
        const data = await res.json();
        console.log(data);
        window.location.reload();
      });
  }

  async function handleLogin() {
    const requestOptions: RequestInit = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ senha }),
    };

    fetch("/api/autenticacao/login", requestOptions)
      .then(async (res) => {
        const data = await res.json();

        if (res.status !== 200) {
          toast.error(data.error);
          return;
        }

        setSession(true);
        sessionStorage.setItem("id", data.usuario.id);
        navigate("/");

        if (data.codigoRecuperacao !== null) {
          setCodigoRecuperacao(data.codigoRecuperacao);
        } else {
          toast.success(data.message);
        }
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
    e.preventDefault();

    const id = sessionStorage.getItem("id") || "";

    const requestOptions: RequestInit = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ codigoRecuperacao, id }),
    };

    fetch("/api/autenticacao/verifica-codigo", requestOptions)
      .then(async (res) => {
        const data = await res.json();
        if (res.status === 200) {
          toast.success(data.message ?? "Código verificado com sucesso.");
          setAlterarSenha(true);
          navigate("/alterar-senha");
        } else {
          toast.error(data.error ?? "Código inválido.");
        }
      });
  }

  async function salvaNovaSenha(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const requestOptions: RequestInit = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ senha }),
    };

    fetch("/api/autenticacao/alterar-senha", requestOptions)
      .then(async (res) => {
        const data = await res.json();

        if (res.status !== 200) {
          toast.error(data.error);
          return;
        }

        navigate("/login");
        setCodigoRecuperacao(data.codigoRecuperacao);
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
    salvaNovaSenha,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}

      <Dialog
        open={codigoRecuperacao !== null}
        onOpenChange={(open) => { if (!open) setCodigoRecuperacao(null); }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Guarde seu código de recuperação</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-2">
                <p>
                  Anote este código em um lugar seguro. Ele é a única forma de
                  recuperar o acesso ao sistema caso você esqueça a senha.
                </p>
                <p className="font-semibold text-destructive">
                  Se perder este código, perderá o acesso ao sistema permanentemente.
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-2 rounded-lg border bg-muted/50 px-4 py-3">
            <code className="flex-1 font-mono text-sm tracking-widest select-all">
              {codigoRecuperacao}
            </code>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={copiarCodigo}
              title="Copiar código"
            >
              {copiado ? (
                <Check className="h-4 w-4 text-green-500" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>

          <DialogFooter>
            <Button onClick={() => setCodigoRecuperacao(null)}>
              Já salvei o código
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AuthContext.Provider>
  );
};

export default AuthContext;
