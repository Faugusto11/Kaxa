import { Button } from "@/components/ui/button";
import { Eye, EyeOff, KeyRound, RectangleEllipsis, Road } from "lucide-react";
import React, { useState } from "react";

const Config = () => {
  // variáveis para os inputs
  const [apiKeyMercadoLivre, setApiKeyMercadoLivre] = useState("");
  const [apiKeySecret, setApiKeySecret] = useState("");
  const [caminhoPasta, setCaminhoPasta] = useState("");
  const [senha, setSenha] = useState("");
  const [senhaConfirmada, setSenhaConfirmada] = useState("");

  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarSenhaConfirmada, setMostrarSenhaConfirmada] = useState(false);

  function SaveConfigurations(
    event: React.MouseEvent<HTMLButtonElement, MouseEvent>,
  ) {
    event?.preventDefault();

    if (
      apiKeyMercadoLivre.trim() === "" ||
      apiKeySecret.trim() === "" ||
      caminhoPasta.trim() === ""
    ) {
      alert(
        "Por favor, preencha todos os campos obrigatórios antes de salvar as configurações.",
      );
      return;
    }

    if (
      senha.length < 8 ||
      !senha.match(/[A-Z]/) ||
      !senha.match(/[a-z]/) ||
      !senha.match(/\d/) ||
      !senha.match(/[^A-Za-z0-9]/)
    ) {
      alert(
        "A senha não atende aos requisitos de segurança. Por favor, verifique e tente novamente.",
      );
      return;
    } else if (senha !== senhaConfirmada) {
      alert("As senhas não coincidem. Por favor, verifique e tente novamente.");
      return;
    }

    const configData = [
      { key: "API_KEY_MERCADO_LIVRE", value: apiKeyMercadoLivre },
      { key: "API_SECRET", value: apiKeySecret },
      { key: "CAMINHO_PASTA", value: caminhoPasta },
      { key: "SENHA", value: senha },
    ];

    const token = localStorage.getItem("token");

    fetch("/api/configuracoes/salvar", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(configData),
    }).then((response) => {
      if (response.ok) {
        console.log("Configurações salvas com sucesso!");
      }
    });

    alert("Configurações salvas com sucesso!");
  }

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Configurações</h1>
        <p className="mt-1">
          Configure suas API keys e ajuste as opções do sistema.
        </p>
        <span className="text-sm text-slate-500">
          todos os campos são obrigatórios
        </span>
      </header>

      <form className="flex flex-col gap-5 bg-white p-4 md:p-6 rounded-lg border border-slate-200">
        {/* API Keys */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="api-key"
            className="text-sm font-medium text-slate-700"
          >
            API Key do Mercado Livre
          </label>
          <div className="relative flex-1">
            <KeyRound
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
            />
            <input
              id="api-key"
              value={apiKeyMercadoLivre}
              onChange={(e) => setApiKeyMercadoLivre(e.target.value)}
              type="text"
              placeholder="Insira aqui sua API key do Mercado Livre"
              className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 placeholder-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {/* API Keys */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="api-secret"
            className="text-sm font-medium text-slate-700"
          >
            API Secret
          </label>
          <div className="relative flex-1">
            <KeyRound
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
            />
            <input
              id="api-secret"
              value={apiKeySecret}
              onChange={(e) => setApiKeySecret(e.target.value)}
              type="text"
              placeholder="Insira aqui sua API secret do Mercado Livre"
              className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 placeholder-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Caminho do certificado */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="certificate-path"
            className="text-sm font-medium text-slate-700"
          >
            Caminho do certificado
          </label>
          <div className="relative flex-1">
            <Road
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
            />
            <input
              id="certificate-path"
              value={caminhoPasta}
              onChange={(e) => setCaminhoPasta(e.target.value)}
              type="text"
              placeholder="Caminho do diretório do certificado"
              autoComplete="off"
              className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 placeholder-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Senha */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="password"
            className="text-sm font-medium text-slate-700"
          >
            Senha
          </label>
          <div className="relative flex-1">
            <RectangleEllipsis
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
            />
            <input
              id="password"
              onChange={(e) => setSenha(e.target.value)}
              value={senha}
              type={mostrarSenha ? "text" : "password"}
              placeholder="Senha"
              className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 placeholder-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setMostrarSenha(!mostrarSenha)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {mostrarSenha ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {/* Requisitos de senha */}
          <ul
            className={`w-full sm:w-7/10 text-sm text-slate-500 mt-2 list-disc list-inside space-y-0.5 grid grid-cols-2`}
          >
            <div>
              <li
                className={`${senha.length < 8 ? "text-gray-500" : "text-green-500"}`}
              >
                Mínimo de 8 caracteres
              </li>
              <li
                className={`${senha.match(/[A-Z]/) ? "text-green-500" : "text-gray-500"}`}
              >
                Ao menos uma letra maiúscula
              </li>
              <li
                className={`${senha.match(/[a-z]/) ? "text-green-500" : "text-gray-500"}`}
              >
                Ao menos uma letra minúscula
              </li>
            </div>
            <div>
              <li
                className={`${senha.match(/\d/) ? "text-green-500" : "text-gray-500"}`}
              >
                Ao menos um número
              </li>
              <li
                className={`${senha.match(/[^A-Za-z0-9]/) ? "text-green-500" : "text-gray-500"}`}
              >
                Ao menos um caractere especial (ex: !@#$%)
              </li>
            </div>
          </ul>
        </div>

        {/* Confirmar Senha */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="confirm-password"
            className="text-sm font-medium text-slate-700"
          >
            Confirmar senha
          </label>
          <div className="relative flex-1">
            <RectangleEllipsis
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
            />
            <input
              id="confirm-password"
              onChange={(e) => setSenhaConfirmada(e.target.value)}
              value={senhaConfirmada}
              type={mostrarSenhaConfirmada ? "text" : "password"}
              placeholder="Confirme a senha"
              className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 placeholder-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setMostrarSenhaConfirmada(!mostrarSenhaConfirmada)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {mostrarSenhaConfirmada ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}
            </button>
          </div>
        </div>

        <Button
          variant={"default"}
          size={"lg"}
          onClick={(event) => SaveConfigurations(event)}
          className="min-w-1/5 m-auto rounded-xl text-base"
        >
          Salvar Configurações
        </Button>
      </form>
    </div>
  );
};

export default Config;
