import { useNavigate } from "react-router-dom";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import toast from "react-hot-toast";
import { Eye, EyeSlash, Lock, FloppyDisk } from "@phosphor-icons/react";
import { useAuthContext } from "@/Context/AuthContext";

function EditPassword() {
  const navigate = useNavigate();
  const [mostrarNova, setMostrarNova] = useState(false);
  const [mostrarConfirm, setMostrarConfirm] = useState(false);
  const [confirmar, setConfirmar] = useState("");

  const {salvaNovaSenha, senha, setSenha} = useAuthContext()

  // Mesmo padrão de validação da página de Configurações: confere coincidência e tamanho mínimo
  // antes de enviar a nova senha.
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (senha !== confirmar) {
      toast.error("A confirmação da senha não confere.");
      return;
    }
    if (senha.length < 6) {
      toast.error("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }
    salvaNovaSenha(e);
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
          <CardTitle className="text-2xl font-bold tracking-tight">Nova Senha</CardTitle>
          <CardDescription className="text-base">
            Crie uma nova senha segura para acessar o sistema.
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-5">
            <div className="space-y-2.5">
              <Label htmlFor="new-password" className="text-sm font-semibold">Nova Senha</Label>
              <div className="relative">
                <input
                  id="new-password"
                  type={mostrarNova ? "text" : "password"}
                  placeholder="••••••••"
                  required
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pr-10 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setMostrarNova((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {mostrarNova ? <EyeSlash className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <Label htmlFor="confirm-password" className="text-sm font-semibold">Confirmar Nova Senha</Label>
              <div className="relative">
                <input
                  id="confirm-password"
                  type={mostrarConfirm ? "text" : "password"}
                  placeholder="••••••••"
                  required
                  value={confirmar}
                  onChange={(e) => setConfirmar(e.target.value)}
                  className={`flex h-10 w-full rounded-md border bg-background px-3 py-2 pr-10 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-colors ${
                    confirmar && senha !== confirmar ? "border-destructive" : "border-input"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setMostrarConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {mostrarConfirm ? <EyeSlash className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {confirmar && senha !== confirmar && (
                <p className="text-xs text-destructive">As senhas não conferem.</p>
              )}
            </div>
          </CardContent>

          <CardFooter className="pt-2">
            <Button type="submit" disabled={!!confirmar && senha !== confirmar} className="w-full text-base font-semibold h-11 gap-2">
              <FloppyDisk className="h-4 w-4" />
              Salvar Nova Senha
            </Button>
          </CardFooter>
        </form>
      </Card>

      <footer className="py-8 text-center text-xs text-muted-foreground">
        Kanzas Group &copy; {new Date().getFullYear()} &middot; Sistema de Gestão de Comércio
      </footer>
    </div>
  );
}

export default EditPassword;
