import { Link, useNavigate } from "react-router-dom";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";
import kanzasLogo from "@/assets/kanzas/kanzasGroup.png";
import { useAuthContext } from "@/Context/AuthContext";
import { useState } from "react";

function RecoverPassword() {
  const navigate = useNavigate();

  const { verificaCodigoRecuperacao } = useAuthContext()

  const [codigoRecuperacao, setCodigoRecuperacao] = useState("")

  return (
    <div className="flex min-h-screen flex-col items-center justify-between bg-muted/30 p-4">
      <div className="flex items-center justify-center pt-12 pb-4">
        <img src={kanzasLogo} alt="Kanzas Group" className="h-14 object-contain" />
      </div>

      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-2 text-center pb-6">
          <div className="flex justify-center mb-2">
            <div className="rounded-full bg-primary/10 p-3">
              <KeyRound className="h-6 w-6 text-primary" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Recuperar Senha</CardTitle>
          <CardDescription className="text-base">
            Insira o código de recuperação gerado pelo sistema.
          </CardDescription>
        </CardHeader>

        <form onSubmit={(e) => verificaCodigoRecuperacao(codigoRecuperacao, e)}>
          <CardContent className="space-y-5">
            <div className="space-y-2.5">
              <Label htmlFor="code" className="text-sm font-semibold flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                Código de Recuperação
              </Label>
              <input
                id="code"
                type="text"
                placeholder="MODAMYM-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"
                required
                value={codigoRecuperacao}
                onChange={(e) => setCodigoRecuperacao(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-colors text-center tracking-wider font-mono"
              />
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-3 pt-2">
            <Button type="submit" className="w-full text-base font-semibold h-11 gap-2">
              <ShieldCheck className="h-4 w-4" />
              Validar Código
            </Button>
            <Link
              to="/login"
              className="flex items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar para o Login
            </Link>
          </CardFooter>
        </form>
      </Card>

      <footer className="py-8 text-center text-xs text-muted-foreground">
        Kanzas Group &copy; {new Date().getFullYear()} &middot; Sistema de Gestão de Comércio
      </footer>
    </div>
  );
}

export default RecoverPassword;
