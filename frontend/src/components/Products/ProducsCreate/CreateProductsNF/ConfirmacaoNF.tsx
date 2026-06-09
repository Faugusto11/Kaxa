import { ArrowLeft, CircleNotch, UploadSimple, Lock } from "@phosphor-icons/react";
import { Redacted } from "@/Context/DemoModeContext";
import { Button } from "@/components/ui/button";
import { useProductContext } from "@/Context/ProductContext";

function ReadonlyTable() {
  const { produtosEmCadastro } = useProductContext();

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-muted">
            {[
              "#",
              "Nome do Produto",
              "Qtd.",
              "Valor Unit.",
              "EAN",
              "NCM",
              "CEST",
              "Total",
            ].map((h, i) => (
              <th
                key={h}
                className={`px-3.5 py-2.5 text-xs font-bold text-muted-foreground tracking-[0.4px] uppercase border-b border-border ${i === 2 || i === 3 || i === 7 ? "text-right" : "text-left"} ${i === 7 ? "pr-5" : ""}`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {produtosEmCadastro.map((item, idx) => (
            <tr
              key={idx}
              className="border-b border-border last:border-b-0 hover:bg-muted"
            >
              <td className="px-3.5 py-3 text-sm font-semibold text-muted-foreground">
                {idx + 1}
              </td>
              <td className="px-3.5 py-3 text-sm font-semibold text-foreground">
                {item.nome_produto}
              </td>
              <td className="px-3.5 py-3 text-sm font-bold text-foreground text-right">
                {item.quantidade_produto}
              </td>
              <td className="px-3.5 py-3 text-sm text-foreground text-right">
                {item.custo_produto.toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                })}
              </td>
              <td className="px-3.5 py-3 font-mono text-sm text-muted-foreground">
                {item.gtin_produto ?? "—"}
              </td>
              <td className="px-3.5 py-3 font-mono text-sm text-muted-foreground">
                {item.ncm_produto ?? "—"}
              </td>
              <td className="px-3.5 py-3 font-mono text-sm text-muted-foreground">
                {item.cest_produto ?? "—"}
              </td>
              <td className="pr-5 py-3 text-[13px] font-bold text-foreground text-right">
                {(item.custo_produto * item.quantidade_produto).toLocaleString(
                  "pt-BR",
                  { style: "currency", currency: "BRL" },
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConfirmacaoNF() {
  const {
    notaNFe,
    produtosEmCadastro,
    setCurrentStep,
    confirmarCadastroNFe,
    isCadastrandoNFe,
  } = useProductContext();

  const totalQtd = produtosEmCadastro.reduce(
    (s, i) => s + Number(i.quantidade_produto),
    0,
  );
  const totalValor = produtosEmCadastro.reduce(
    (s, i) => s + Number(i.quantidade_produto) * i.custo_produto,
    0,
  );

  return (
    <div>
      <div className="flex items-start gap-3 bg-primary/10 border-[1.5px] border-primary/30 text-primary rounded-xl px-[18px] py-4 mb-5">
        <Lock size={18} className="flex-shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-bold mb-0.5">
            Revisão final antes do cadastro
          </div>
          <div className="text-sm opacity-85 leading-relaxed">
            Ao confirmar, a NF-e e todos os itens serão registrados no estoque.
            Esta ação não pode ser desfeita. Verifique o resumo abaixo.
          </div>
        </div>
      </div>

      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        <div className="px-6 py-4 border-b border-border">
          <div className="text-base font-bold text-foreground">
            Resumo do Cadastro
          </div>
          <div className="text-sm text-muted-foreground mt-0.5">
            Confira os totais antes de confirmar
          </div>
        </div>
        <div className="px-6 py-5 flex gap-0">
          {[
            {
              label: "Fornecedor",
              val: notaNFe?.fornecedor ?? "—",
              color: "text-foreground",
              redact: true,
            },
            {
              label: "Data de Emissão",
              val: notaNFe?.data_emissao
                ? new Date(notaNFe.data_emissao + "T00:00:00").toLocaleDateString("pt-BR")
                : "—",
              color: "text-foreground",
            },
            {
              label: "Itens na Nota",
              val: String(produtosEmCadastro.length),
              color: "text-foreground",
            },
            {
              label: "Unidades Totais",
              val: `${totalQtd} un.`,
              color: "text-foreground",
            },
            {
              label: "Valor Total da Nota",
              val: totalValor.toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
              }),
              color: "text-primary",
            },
          ].map(({ label, val, color, redact }, i, arr) => (
            <div
              key={label}
              className={`text-center px-4 ${i < arr.length - 1 ? "border-r border-border" : ""} ${i === 0 ? "pr-4 pl-0" : ""}`}
            >
              <div className={`text-base font-bold ${color}`}>{redact ? <Redacted>{val}</Redacted> : val}</div>
              <div className="text-sm text-muted-foreground mt-0.5 font-medium">
                {label}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden mb-5">
        <div className="px-6 py-4 border-b border-border">
          <div className="text-base font-bold text-foreground">
            Itens a Cadastrar
          </div>
        </div>
        <ReadonlyTable />
      </div>

      <div className="flex w-full items-center justify-end gap-3 mb-5">
        <Button
          onClick={confirmarCadastroNFe}
          disabled={isCadastrandoNFe}
          className="gap-2"
        >
          {isCadastrandoNFe ? (
            <>
              <CircleNotch size={16} className="animate-spin" /> Cadastrando…
            </>
          ) : (
            <>
              <UploadSimple size={16} /> Cadastrar no Estoque
            </>
          )}
        </Button>
        <Button
          variant="outline"
          onClick={() => setCurrentStep(2)}
          disabled={isCadastrandoNFe}
        >
          <ArrowLeft /> Voltar e Editar
        </Button>
      </div>
    </div>
  );
}

export default ConfirmacaoNF;
