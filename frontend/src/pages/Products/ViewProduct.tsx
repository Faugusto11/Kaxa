import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Redacted, useDemoMode } from "@/Context/DemoModeContext";
import {
  PencilIcon,
  Package,
  Tag,
  Users,
  Barcode,
  Scales,
  Hash,
  Receipt,
  ClockCounterClockwise,
  Copy,
  Check } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import toast from "react-hot-toast";
import { rotuloOrigem } from "@/lib/origemMercadoria";
import { CLASSE_PAGINA } from "@/lib/layout";
import BotaoVoltar from "@/components/BotaoVoltar";

type AtributoDetalhe = {
  id_atributo: number;
  nome_atributo: string;
  valor: string;
  nome_unidade: string | null;
};

type EntradaDetalhe = {
  id_entrada_estoque: number;
  origem_entrada_estoque: "NFE" | "MANUAL";
  chave_nfe_entrada_estoque: string | null;
  fornecedor_entrada_estoque: string;
  data_entrada_estoque: string;
  observacao_entrada_estoque: string;
  quantidade_entrada_estoque_item: number;
  custo_unitario_entrada_item: number;
};

type ProdutoDetalhe = {
  id_produto: number;
  nome_produto: string;
  sku_produto: string;
  quantidade_produto: number;
  custo_produto: number;
  gtin_produto: string | null;
  ncm_produto: string | null;
  origem_produto: number | null;
  cest_produto: string | null;
  nome_categoria: string;
  nome_familia: string | null;
  id_familia: number | null;
};

const ViewProduct = () => {
  const { demoMode } = useDemoMode();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [produto, setProduto] = useState<ProdutoDetalhe | null>(null);
  const [atributos, setAtributos] = useState<AtributoDetalhe[]>([]);
  const [entradas, setEntradas] = useState<EntradaDetalhe[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [copiadoId, setCopiadoId] = useState<number | null>(null);

  function copiarChave(id: number, chave: string) {
    navigator.clipboard.writeText(chave);
    setCopiadoId(id);
    setTimeout(() => setCopiadoId(null), 2000);
  }

  async function carregarProduto() {
    try {
      setCarregando(true);
      const res = await fetch(`/api/produtos/${id}`, { credentials: "include" });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Produto não encontrado.");
        navigate("/produtos", { replace: true });
        return;
      }

      setProduto(data.produto);
      setAtributos(data.atributos ?? []);
      setEntradas(data.entradas ?? []);
    } catch {
      toast.error("Erro ao carregar produto.");
      navigate("/produtos", { replace: true });
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarProduto();
  }, [id]);

  function handleEditar() {
    navigate(`/produtos/editar/${id}`);
  }

  function formatarData(iso: string) {
    return new Date(iso).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  if (carregando) {
    return (
      <div className={CLASSE_PAGINA}>
        <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
          Carregando produto...
        </div>
      </div>
    );
  }

  if (!produto) return null;

  return (
    <div className={CLASSE_PAGINA}>

      {/* Header */}
      <header className="mb-6 md:mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <BotaoVoltar rotaReserva="/produtos" />
          <div>
            <p className="text-lg font-semibold text-foreground">{produto.nome_produto}</p>
            <p className="text-sm text-muted-foreground mt-0.5 font-mono"><Redacted>{produto.sku_produto}</Redacted></p>
          </div>
        </div>
        <Button
          variant="outline"
          className="text-primary hover:text-primary hover:bg-primary/10 border-primary/30 flex-shrink-0"
          onClick={handleEditar}
        >
          <PencilIcon size={16} className="mr-2" />
          Editar produto
        </Button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Coluna principal */}
        <div className="lg:col-span-2 space-y-6">

          {/* Cards de métricas */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="bg-card rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">Estoque</p>
              <p className={`text-2xl font-bold ${produto.quantidade_produto === 0 ? "text-destructive" : "text-foreground"}`}>
                {produto.quantidade_produto}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">unidades</p>
            </div>
            <div className="bg-card rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">Custo unit.</p>
              <p className="text-2xl font-bold text-foreground">
                {Number(produto.custo_produto).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
              </p>
            </div>
            <div className="bg-card rounded-xl border border-border p-4 col-span-2 sm:col-span-1">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">Estoque total</p>
              <p className="text-2xl font-bold text-foreground">
                {(produto.quantidade_produto * Number(produto.custo_produto)).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
              </p>
            </div>
          </div>

          {/* Dados fiscais */}
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-3 border-b border-border bg-muted/40">
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Receipt size={15} className="text-muted-foreground" />
                Dados fiscais
              </h2>
            </div>
            <div className="divide-y divide-border">
              <Row icon={<Barcode size={14} />} label="GTIN / EAN" value={produto.gtin_produto || "—"} mono />
              <Row icon={<Hash size={14} />} label="NCM" value={produto.ncm_produto || "—"} mono />
              <Row icon={<Scales size={14} />} label="CEST" value={produto.cest_produto || "—"} mono />
              <Row icon={<Hash size={14} />} label="Origem" value={rotuloOrigem(produto.origem_produto) ?? "—"} />
            </div>
          </div>

          {/* Atributos */}
          {atributos.length > 0 && (
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-muted/40">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Tag size={15} className="text-muted-foreground" />
                  Atributos
                </h2>
              </div>
              <div className="divide-y divide-border">
                {atributos.map((a) => (
                  <Row
                    key={a.id_atributo}
                    label={a.nome_atributo}
                    value={a.nome_unidade ? `${a.valor} ${a.nome_unidade}` : a.valor}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Histórico de entradas */}
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-3 border-b border-border bg-muted/40">
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <ClockCounterClockwise size={15} className="text-muted-foreground" />
                Histórico de entradas
              </h2>
            </div>
            {entradas.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted-foreground text-center">
                Nenhuma entrada registrada. Produto cadastrado manualmente sem nota fiscal.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="px-3 sm:px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider hidden sm:table-cell">Origem</th>
                      <th className="px-3 sm:px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider">Fornecedor</th>
                      <th className="px-3 sm:px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider text-center">Qtd.</th>
                      <th className="px-3 sm:px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right">Custo unit.</th>
                      <th className="px-3 sm:px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right hidden sm:table-cell">Data</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {entradas.map((e) => (
                      <tr key={e.id_entrada_estoque} className="hover:bg-muted/50 transition-colors">
                        <td className="px-3 sm:px-4 py-3 hidden sm:table-cell">
                          <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            e.origem_entrada_estoque === "NFE"
                              ? "bg-info text-info-foreground"
                              : "bg-muted text-muted-foreground"
                          }`}>
                            {e.origem_entrada_estoque === "NFE" ? "NF-e" : "Manual"}
                          </span>
                        </td>
                        <td className="px-3 sm:px-4 py-3">
                          <p className="text-sm text-foreground truncate max-w-[100px] min-[400px]:max-w-[140px] sm:max-w-[180px]"><Redacted>{e.fornecedor_entrada_estoque}</Redacted></p>
                          <p className="sm:hidden text-[11px] text-muted-foreground mt-0.5">
                            {e.origem_entrada_estoque === "NFE" ? "NF-e" : "Manual"} · {formatarData(e.data_entrada_estoque)}
                          </p>
                          {e.chave_nfe_entrada_estoque && (
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <p className="text-[10px] text-muted-foreground font-mono truncate max-w-[100px] sm:max-w-[150px]" title={demoMode ? undefined : e.chave_nfe_entrada_estoque}>
                                <Redacted>{e.chave_nfe_entrada_estoque}</Redacted>
                              </p>
                              <button
                                onClick={() => copiarChave(e.id_entrada_estoque, e.chave_nfe_entrada_estoque!)}
                                className="flex-shrink-0 text-muted-foreground hover:text-foreground transition-colors"
                                title="Copiar chave NF-e"
                              >
                                {copiadoId === e.id_entrada_estoque
                                  ? <Check size={12} className="text-primary" />
                                  : <Copy size={12} />
                                }
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="px-3 sm:px-4 py-3 text-center">
                          <span className="text-sm font-semibold text-foreground">{e.quantidade_entrada_estoque_item}</span>
                        </td>
                        <td className="px-3 sm:px-4 py-3 text-right">
                          <span className="text-sm font-semibold text-foreground">
                            {Number(e.custo_unitario_entrada_item).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          </span>
                        </td>
                        <td className="px-3 sm:px-4 py-3 text-right hidden sm:table-cell">
                          <span className="text-[12px] text-muted-foreground">{formatarData(e.data_entrada_estoque)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Coluna lateral */}
        <div className="space-y-6">

          {/* Categoria e Família */}
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-3 border-b border-border bg-muted/40">
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Package size={15} className="text-muted-foreground" />
                Classificação
              </h2>
            </div>
            <div className="divide-y divide-border">
              <div className="px-4 py-3 flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20 flex-shrink-0">
                  <Tag size={14} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">Categoria</p>
                  <p className="text-sm font-semibold text-foreground truncate">{produto.nome_categoria}</p>
                </div>
              </div>
              <div className="px-4 py-3 flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20 flex-shrink-0">
                  <Users size={14} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">Família</p>
                  {produto.nome_familia ? (
                    <Link
                      to={`/familias/editar/${produto.id_familia}`}
                      className="text-sm font-semibold text-primary hover:underline truncate block"
                    >
                      {produto.nome_familia}
                    </Link>
                  ) : (
                    <p className="text-sm text-muted-foreground">Sem família</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ID interno */}
          <div className="bg-card rounded-xl border border-border px-4 py-3">
            <p className="text-[11px] text-muted-foreground mb-1">ID interno</p>
            <p className="font-mono text-sm text-foreground">#{produto.id_produto}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

const Row = ({
  icon,
  label,
  value,
  mono,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}) => (
  <div className="px-4 py-3 flex items-center justify-between gap-4">
    <div className="flex items-center gap-2 text-muted-foreground">
      {icon}
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
    <span className={`text-sm font-medium text-foreground ${mono ? "font-mono" : ""}`}>{value}</span>
  </div>
);

export default ViewProduct;
