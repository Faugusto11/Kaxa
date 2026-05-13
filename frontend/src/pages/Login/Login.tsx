import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

function Login() {
  const [isOpen, setIsOpen] = useState(false);

  function toggleConfig() {
    setIsOpen((prev) => !prev);
  }

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <div
        className={`
        transition-all duration-300 ease-in-out
        p-1 absolute right-5 flex border-black rounded-full border-2
        ${isOpen ? "justify-between w-40" : "justify-center w-9"}
      `}
      >
        <Settings onClick={toggleConfig}></Settings>

        <p
          className={`
          transition-all duration-300 ease-in-out
          ${isOpen ? "opacity-100 ml-2" : "opacity-0 w-0 overflow-hidden"}
        `}
        >
          Configurações
        </p>
      </div>

      <h1 className="text-2xl md:text-3xl font-bold mb-6">
        Painel de Controle
      </h1>

      <div>
        <Link to="/produtos">
            <Card size="sm" className="max-w-1/5">
              <CardHeader>
                  <CardTitle>Produtos</CardTitle>
              </CardHeader>
            </Card>
        </Link>
      </div>
    </div>
  );
}

export default Login;
