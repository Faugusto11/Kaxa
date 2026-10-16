import { Link } from "react-router-dom";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { AVISO_SESSAO_EXPIRADA, useAuthContext } from "@/Context/AuthContext";
import { useEffect, useState } from "react";
import { Eye, EyeSlash, Lock, SignIn, MaskHappy } from "@phosphor-icons/react";
import toast from "react-hot-toast";
import { useDemoMode } from "@/Context/DemoModeContext";

function Login() {
  const { handleLogin, senha, setSenha, tempoEspera } = useAuthContext();
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const { demoMode, toggleDemoMode } = useDemoMode();

  // O redirect por sessão expirada recarrega a página, e um toast disparado antes disso morre
  // junto. Quem avisa é esta tela, já no carregamento novo.
  useEffect(() => {
    if (!sessionStorage.getItem(AVISO_SESSAO_EXPIRADA)) return;
    sessionStorage.removeItem(AVISO_SESSAO_EXPIRADA);
    toast.error("Sua sessão expirou. Faça login novamente.");
  }, []);

  async function handleSubmit(e: React.FormEvent<Element>) {
    e.preventDefault();
    if (tempoEspera > 0) return;
    if (!senha) {
      toast.error("Insira uma senha");
      return;
    }
    await handleLogin();
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-between bg-muted/50 p-4">
      <div className="flex items-center justify-center pt-12 pb-4">
      </div>

      <Card className="w-full max-w-md bg-background">
        <CardHeader className="space-y-2 text-center pb-6">
          <div className="flex justify-center mb-2">
            <div className="rounded-full bg-primary/10 p-3">
              <Lock className="h-6 w-6 text-primary" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Bem-vindo</CardTitle>
          <CardDescription className="text-base">
            Insira a senha do sistema para acessar
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-semibold">Senha</Label>
                <Link
                  to="/recuperar-senha"
                  className="text-sm font-medium text-primary hover:underline hover:text-primary/80 transition-colors"
                >
                  Esqueceu a senha?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={mostrarSenha ? "text" : "password"}
                  required
                  placeholder="••••••••"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-borda-campo bg-background px-3 py-2 pr-10 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {mostrarSenha ? <EyeSlash className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </CardContent>

          <CardFooter className="pt-2 flex-col gap-3">
            <Button
              type="submit"
              disabled={tempoEspera > 0}
              className="w-full text-base font-semibold h-11 gap-2"
            >
              <SignIn className="h-4 w-4" />
              {tempoEspera > 0 ? `Aguarde ${tempoEspera}s` : "Entrar"}
            </Button>
            {tempoEspera > 0 && (
              <p className="text-sm text-muted-foreground text-center">
                Muitas tentativas incorretas. Tente novamente em {tempoEspera} segundo{tempoEspera !== 1 ? "s" : ""}.
              </p>
            )}
          </CardFooter>
        </form>
      </Card>

      <footer className="py-8 flex flex-col items-center gap-3 text-center text-xs text-muted-foreground">
        <button
          onClick={toggleDemoMode}
          title={demoMode ? "Desativar modo apresentação" : "Ativar modo apresentação"}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
            demoMode
              ? "border-primary/40 bg-primary-soft text-primary-soft-foreground"
              : "border-border text-muted-foreground hover:text-foreground hover:bg-muted"
          }`}
        >
          <MaskHappy size={14} />
          {demoMode ? "Modo apresentação ativo" : "Modo apresentação"}
        </button>
        <span>Kanzas Group &copy; {new Date().getFullYear()} &middot; Sistema de Gestão de Comércio</span>
      </footer>
    </div>
  );
}

export default Login;
