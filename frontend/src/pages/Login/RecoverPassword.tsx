import { Link, useNavigate } from "react-router-dom";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

function RecoverPassword() {
  const navigate = useNavigate();

  const handleRecover = (e: React.FormEvent) => {
    e.preventDefault();
    // Simular validação do código e navegação para tela de nova senha
    navigate("/edit-password");
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-2 text-center pb-6">
          <CardTitle className="text-3xl font-bold tracking-tight">Recuperar Senha</CardTitle>
          <CardDescription className="text-base">
            Insira o código de recuperação enviado para o seu e-mail.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleRecover}>
          <CardContent className="space-y-5">
            <div className="space-y-2.5">
              <Label htmlFor="code" className="text-sm font-semibold">Código de Recuperação</Label>
              <input
                id="code"
                type="text"
                placeholder="Ex: 123456"
                required
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-colors text-center text-lg tracking-widest"
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-4 pt-2">
            <Button type="submit" className="w-full text-base font-semibold h-11">
              Validar Código
            </Button>
            <Link
              to="/login"
              className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors text-center"
            >
              Voltar para o Login
            </Link>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}

export default RecoverPassword;
