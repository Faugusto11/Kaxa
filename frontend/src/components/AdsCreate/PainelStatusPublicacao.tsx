import { CheckCircle, WarningCircle } from "@phosphor-icons/react";

// Painel lateral da etapa "Dados do Produto" (criação de anúncio): mostra, de uma olhada, o que
// ainda falta para o anúncio ir ao Mercado Livre. Vai fixo na lateral (sticky) enquanto a ficha é
// longa — em família, com uma coluna de atributos por produto — e repete os avisos que antes eram
// banners no topo da página, sem competir com o formulário.
export type StatusPublicacaoItem = {
  rotulo: string;
  ok: boolean;
  detalhe?: string;
};

type Props = {
  carregandoCategoria: boolean;
  nomeCategoria: string;
  // Atributos obrigatórios que não têm código do ML: não adianta preencher, é bloqueio da categoria.
  bloqueio: string[];
  // Checagens da etapa (atributos obrigatórios, dados fiscais, tabela de medidas).
  itens: StatusPublicacaoItem[];
};

const PainelStatusPublicacao = ({ carregandoCategoria, nomeCategoria, bloqueio, itens }: Props) => {
  return (
    <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden lg:sticky lg:top-6 mb-5">
      <div className="px-5 py-4 border-b border-border">
        <div className="text-sm font-bold text-foreground">Status da publicação</div>
        <div className="text-xs text-muted-foreground mt-0.5">O que falta para este anúncio</div>
      </div>

      <div className="p-5 flex flex-col gap-4">
        {carregandoCategoria ? (
          <p className="text-xs text-muted-foreground">Carregando a ficha da categoria...</p>
        ) : (
          <>
            {bloqueio.length > 0 && (
              <div className="rounded-xl border border-destructive/25 bg-destructive/10 p-3">
                <p className="text-xs font-bold text-destructive mb-1">Atributos sem código do Mercado Livre</p>
                <p className="text-xs leading-relaxed text-foreground/80">
                  {bloqueio.join(", ")} {bloqueio.length === 1 ? "é obrigatório" : "são obrigatórios"} na categoria
                  "{nomeCategoria}", mas {bloqueio.length === 1 ? "não tem" : "não têm"} código do ML — não adianta
                  preencher aqui. Importe os atributos do Mercado Livre na categoria.
                </p>
              </div>
            )}

            {itens.map((item) => (
              <div
                key={item.rotulo}
                className={`rounded-xl border p-3 ${
                  item.ok ? "border-border bg-muted/40" : "border-warning-foreground/25 bg-warning/10"
                }`}
              >
                <div className="flex items-center gap-2">
                  {item.ok ? (
                    <CheckCircle weight="fill" size={16} className="text-primary flex-shrink-0" />
                  ) : (
                    <WarningCircle weight="fill" size={16} className="text-warning-foreground flex-shrink-0" />
                  )}
                  <p className="text-xs font-bold text-foreground">{item.rotulo}</p>
                </div>
                {item.detalhe && (
                  <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{item.detalhe}</p>
                )}
              </div>
            ))}

            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Os campos desta etapa gravam sozinhos no cadastro do produto, campo a campo.
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default PainelStatusPublicacao;
