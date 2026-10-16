import { useEffect, useState } from "react";
import { Search, ArrowRight } from "lucide-react";
import { ArrowClockwise } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import toast from "react-hot-toast";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useProductContext } from "@/Context/ProductContext";
import { useCategorieContext } from "@/Context/CategoriesContext";
import { useFamiliesContext } from "@/Context/FamiliesContext";
import { useAnuncioContext } from "@/Context/AdsContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import type { ProductModel } from "@/model/productModel";
import type { FamilieModel } from "@/model/familiaModel";
import type { FamiliaDetalheModel } from "@/model/anuncioModel";

type Filtro = "todos" | "individuais" | "familias";

type UsoAnuncio = { id_anuncio: number; codigo_anuncio: string; titulo_anuncio: string };

const Selecionar = () => {
  const { allProducts } = useProductContext();
  const { allCategories } = useCategorieContext();
  const { allFamilies } = useFamiliesContext();
  const { setCurrentStep, selecaoCriacao, setSelecaoCriacao, modoHomologacao } = useAnuncioContext();
  const { setDirty } = useUnsavedChanges();

  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [carregandoFamilia, setCarregandoFamilia] = useState<number | null>(null);
  // O que já está em anúncio ativo/pausado. O backend recusa de qualquer forma; aqui é para o usuário
  // ver antes de escolher e saber em qual anúncio está.
  const [emUso, setEmUso] = useState<{ produtos: Record<number, UsoAnuncio>; familias: Record<number, UsoAnuncio> }>({ produtos: {}, familias: {} });

  useEffect(() => {
    fetch("/api/anuncios/em-uso", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setEmUso(d))
      .catch(() => {});
  }, []);

  const produtosIndividuais = allProducts.filter((p) => !p.id_familia);

  const buscaLower = busca.trim().toLowerCase();
  const produtosFiltrados = filtro === "familias"
    ? []
    : produtosIndividuais.filter((p) => !buscaLower || p.nome_produto.toLowerCase().includes(buscaLower) || p.sku_produto.toLowerCase().includes(buscaLower));
  const familiasFiltradas = filtro === "individuais"
    ? []
    : allFamilies.filter((f) => !buscaLower || f.nome_familia.toLowerCase().includes(buscaLower));

  function selecionarProduto(produto: ProductModel) {
    if (produto.quantidade_produto === 0) return;
    const uso = emUso.produtos[produto.id_produto];
    if (uso) {
      toast.error(`Já anunciado em "${uso.titulo_anuncio}" (${uso.codigo_anuncio}). Encerre ou desvincule esse anúncio para criar outro.`);
      return;
    }
    if (selecaoCriacao?.tipo === "produto" && selecaoCriacao.produto.id_produto === produto.id_produto) {
      setSelecaoCriacao(null);
      return;
    }
    setSelecaoCriacao({ tipo: "produto", produto });
    setDirty(true);
  }

  async function selecionarFamilia(familia: FamilieModel) {
    if (familia.total_estoque === 0) return;
    const uso = emUso.familias[familia.id_familia];
    if (uso) {
      toast.error(`Família já anunciada em "${uso.titulo_anuncio}" (${uso.codigo_anuncio}). Para incluir produtos, use "Adicionar variação" na edição desse anúncio.`);
      return;
    }
    if (selecaoCriacao?.tipo === "familia" && selecaoCriacao.familia.familia.id_familia === familia.id_familia) {
      setSelecaoCriacao(null);
      return;
    }
    setCarregandoFamilia(familia.id_familia);
    try {
      const res = await fetch(`/api/familias/${familia.id_familia}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao carregar família.");
      setSelecaoCriacao({ tipo: "familia", familia: data as FamiliaDetalheModel });
      setDirty(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar família.");
    } finally {
      setCarregandoFamilia(null);
    }
  }

  return (
    <div>
      {/* Aviso na PRIMEIRA etapa, não na de revisão: as imagens sobem para a conta do ML já na
          configuração, então avisar só no fim seria avisar depois do único efeito irreversível. */}
      {modoHomologacao && (
        <div className="mb-4 rounded-2xl border border-warning bg-warning/10 px-5 py-4 text-sm text-foreground">
          <p className="font-bold mb-1">Modo homologação ativo</p>
          <p className="text-muted-foreground">
            Este ambiente não publica anúncios. Ao finalizar, o anúncio é enviado ao Mercado Livre apenas para
            validação — ele responde se passaria ou lista os erros, e nada é criado no ML nem no sistema. Duas
            ressalvas: as imagens que você enviar sobem para a sua conta de verdade, e editar ou pausar anúncios
            existentes continua valendo no Mercado Livre. Desligue em Configurações.
          </p>
        </div>
      )}

      {/* Product list card */}
      <Card className="mb-4">
        <CardHeader className="px-5 py-4 border-b border-border">
          <CardTitle className="text-base">Selecionar Produto ou Família</CardTitle>
          <CardDescription>Escolha o item que deseja anunciar</CardDescription>
        </CardHeader>
        <CardContent className="p-5">

          {/* Search + filter row */}
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar produto ou família..."
                className="block w-full pl-10 pr-3 py-2.5 border border-border rounded-lg bg-muted text-sm placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring transition-all"
              />
            </div>
            <ToggleGroup
              type="single"
              value={filtro}
              onValueChange={(v) => v && setFiltro(v as Filtro)}
              className="bg-muted border border-border rounded-lg p-1 flex-shrink-0 h-auto"
            >
              <ToggleGroupItem value="todos" className="px-3 py-1.5 text-sm font-semibold rounded-md data-[state=on]:bg-primary data-[state=on]:text-primary-foreground text-muted-foreground hover:text-foreground">
                Todos
              </ToggleGroupItem>
              <ToggleGroupItem value="individuais" className="px-3 py-1.5 text-sm font-semibold rounded-md data-[state=on]:bg-primary data-[state=on]:text-primary-foreground text-muted-foreground hover:text-foreground">
                Individuais
              </ToggleGroupItem>
              <ToggleGroupItem value="familias" className="px-3 py-1.5 text-sm font-semibold rounded-md data-[state=on]:bg-primary data-[state=on]:text-primary-foreground text-muted-foreground hover:text-foreground">
                Famílias
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {/* Product list */}
          <ScrollArea className="h-100 pr-1">
            <div className="flex flex-col gap-2">
              {familiasFiltradas.map((f) => {
                const isSel = selecaoCriacao?.tipo === "familia" && selecaoCriacao.familia.familia.id_familia === f.id_familia;
                const usoFamilia = emUso.familias[f.id_familia];
                const semEstoque = f.total_estoque === 0;
                const bloqueada = semEstoque || !!usoFamilia;
                const carregando = carregandoFamilia === f.id_familia;
                return (
                  <div
                    key={`familia-${f.id_familia}`}
                    onClick={() => !carregando && selecionarFamilia(f)}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border-2 transition-all ${bloqueada ? "opacity-60 cursor-not-allowed" : "cursor-pointer"} ${isSel
                      ? "border-primary bg-primary/5 shadow-[0_0_0_3px_rgba(0,166,62,.08)]"
                      : "border-border bg-card hover:border-border/80"
                      }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground leading-snug">{f.nome_familia}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{f.total_produtos} produto(s) na família</p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className={`text-xs ${semEstoque ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                            {semEstoque ? "Sem estoque" : `${f.total_estoque} un.`}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <Badge variant="outline" className="text-xs font-bold bg-info text-info-foreground border-info-foreground/20 rounded-full">
                          Família
                        </Badge>
                        {semEstoque && (
                          <Badge variant="outline" className="text-xs font-bold bg-destructive/10 text-destructive border-destructive/20 rounded-full">
                            Sem estoque
                          </Badge>
                        )}
                        {usoFamilia && (
                          <Badge variant="outline" className="text-xs font-bold bg-warning text-warning-foreground border-warning-foreground/20 rounded-full" title={usoFamilia.titulo_anuncio}>
                            Já anunciada · {usoFamilia.codigo_anuncio}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {carregando ? (
                      <ArrowClockwise className="w-5 h-5 mt-0.5 flex-shrink-0 animate-spin text-muted-foreground" />
                    ) : (
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 flex-shrink-0 transition-colors ${isSel ? "border-primary bg-primary" : "border-border"}`}>
                        {isSel && (
                          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {produtosFiltrados.map((p) => {
                const isSel = selecaoCriacao?.tipo === "produto" && selecaoCriacao.produto.id_produto === p.id_produto;
                const usoProduto = emUso.produtos[p.id_produto];
                const semEstoque = p.quantidade_produto === 0;
                const bloqueado = semEstoque || !!usoProduto;
                return (
                  <div
                    onClick={() => selecionarProduto(p)}
                    key={p.id_produto}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border-2 transition-all ${bloqueado ? "opacity-60 cursor-not-allowed" : "cursor-pointer"} ${isSel
                      ? "border-primary bg-primary/5 shadow-[0_0_0_3px_rgba(0,166,62,.08)]"
                      : "border-border bg-card hover:border-border/80"
                      }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground leading-snug">{p.nome_produto}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {allCategories.find((c) => c.id_categoria === p.id_categoria)?.nome_categoria ?? ""}<br />SKU: {p.sku_produto}
                            <br />
                            {p.gtin_produto ? `GTIN: ${p.gtin_produto}` : ""}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-sm font-bold text-foreground">R$ {p.custo_produto}</p>
                          <p className={`text-xs ${semEstoque ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                            {semEstoque ? "Sem estoque" : `${p.quantidade_produto} un.`}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {semEstoque && (
                          <Badge variant="outline" className="text-xs font-bold bg-destructive/10 text-destructive border-destructive/20 rounded-full">
                            Sem estoque
                          </Badge>
                        )}
                        {usoProduto && (
                          <Badge variant="outline" className="text-xs font-bold bg-warning text-warning-foreground border-warning-foreground/20 rounded-full" title={usoProduto.titulo_anuncio}>
                            Já anunciado · {usoProduto.codigo_anuncio}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Radio */}
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 flex-shrink-0 transition-colors ${isSel ? "border-primary bg-primary" : "border-border"}`}>
                      {isSel && (
                        <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                  </div>
                );
              })}

              {produtosFiltrados.length === 0 && familiasFiltradas.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-8">Nenhum item encontrado.</p>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex justify-end">
        <Button onClick={() => setCurrentStep(2)} disabled={!selecaoCriacao} className="px-6">
          Configurar Anúncio
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </div>
  );
};

export default Selecionar;
