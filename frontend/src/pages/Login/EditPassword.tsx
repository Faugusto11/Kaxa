import { useNavigate } from "react-router-dom";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { Eye, EyeOff, Lock, Save } from "lucide-react";
import kanzasLogo from "@/assets/kanzas/kanzasGroup.png";
import { useAuthContext } from "@/Context/AuthContext";

function EditPassword() {
  const navigate = useNavigate();
  const [mostrarNova, setMostrarNova] = useState(false);
  const [mostrarConfirm, setMostrarConfirm] = useState(false);

  const {salvaNovaSenha, senha, setSenha} = useAuthContext()

  return (
    <div className="flex min-h-screen flex-col items-center justify-between bg-muted/30 p-4">
      <div className="flex items-center justify-center pt-12 pb-4">
        <img src={kanzasLogo} alt="Kanzas Group" className="h-14 object-contain" />
      </div>

      <Card className="w-full max-w-md shadow-lg">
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

        <form onSubmit={(e) => salvaNovaSenha(e)}>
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
                  {mostrarNova ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pr-10 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setMostrarConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {mostrarConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </CardContent>

          <CardFooter className="pt-2">
            <Button type="submit" className="w-full text-base font-semibold h-11 gap-2">
              <Save className="h-4 w-4" />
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
