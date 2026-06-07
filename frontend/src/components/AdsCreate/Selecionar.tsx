import { Info, Search, ArrowRight, Image } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useProductContext } from "@/Context/ProductContext";
import { useCategorieContext } from "@/Context/CategoriesContext";
import { useAnuncioContext } from "@/Context/AdsContext";
import type { ProductModel } from "@/model/productModel";

const Selecionar = () => {

  const { allProducts } = useProductContext()
  const { allCategories } = useCategorieContext()
  const { setCurrentStep, anuncioSelecionado, setAnuncioSelecionado } = useAnuncioContext()

  const selected = allProducts[0]

  function selecionaAnuncio(produto : ProductModel) {
    
  }

  return (
    <div>
      {/* Info banner */}
      <Alert className="mb-5 border-primary/30 bg-primary/10 text-primary [&>svg]:text-primary">
        <Info className="h-4 w-4" />
        <AlertDescription className="text-sm text-primary">
          Produtos com variações (cor, tamanho) devem ser anunciados como{" "}
          <strong>família</strong> — aparecem como único anúncio no ML com seleção de variação
          pelo comprador.
        </AlertDescription>
      </Alert>

      {/* Product list card */}
      <Card className="mb-4">
        <CardHeader className="px-5 py-4 border-b border-border">
          <CardTitle className="text-base">🔍 Selecionar Produto ou Família</CardTitle>
          <CardDescription>Escolha o item que deseja anunciar</CardDescription>
        </CardHeader>
        <CardContent className="p-5">

          {/* Search + filter row */}
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar produto..."
                className="block w-full pl-10 pr-3 py-2.5 border border-border rounded-lg bg-muted text-sm placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring transition-all"
              />
            </div>
            <ToggleGroup type="single" defaultValue="todos" className="bg-muted rounded-lg p-1 flex-shrink-0 h-auto">
              <ToggleGroupItem value="todos" className="px-3 py-1.5 text-sm font-semibold rounded-md data-[state=on]:bg-card data-[state=on]:shadow-sm data-[state=on]:text-foreground text-muted-foreground">
                Todos
              </ToggleGroupItem>
              <ToggleGroupItem value="individuais" className="px-3 py-1.5 text-sm font-semibold rounded-md data-[state=on]:bg-card data-[state=on]:shadow-sm data-[state=on]:text-foreground text-muted-foreground">
                Individuais
              </ToggleGroupItem>
              <ToggleGroupItem value="familias" className="px-3 py-1.5 text-sm font-semibold rounded-md data-[state=on]:bg-card data-[state=on]:shadow-sm data-[state=on]:text-foreground text-muted-foreground">
                Famílias
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {/* Product list */}
          <ScrollArea className="h-100 pr-1">
            <div className="flex flex-col gap-2">
              {allProducts.map((p) => {
                const isSel = p.id_produto === selected.id_produto;
                const semEstoque = p.quantidade_produto === 0;
                return (
                  <div
                    // onClick={() => setAnuncioSelecionado()}
                    key={p.id_produto}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border-2 transition-all cursor-pointer ${isSel
                      ? "border-primary bg-primary/5 shadow-[0_0_0_3px_rgba(0,166,62,.08)]"
                      : "border-border bg-card hover:border-border/80"
                      }`}
                  >
                    {/* Thumb */}
                    <div className="w-11 h-11 rounded-lg bg-muted border border-border flex-shrink-0 flex items-center justify-center text-muted-foreground/40">
                      <Image className="w-5 h-5" strokeWidth={1.5} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground leading-snug">{p.nome_produto}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {allCategories.map((c) => c.id_categoria === p.id_categoria ? c.nome_categoria : "")}<br />SKU: {p.sku_produto}
                            <br />
                            {p.gtin_produto !== "" ? `GTIN: ${p.gtin_produto}` : ""}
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
                        {/* {p.type === "family" && (
                          <Badge variant="outline" className="text-xs font-bold bg-purple-50 text-purple-600 border-purple-100 rounded-full">
                            Família
                          </Badge>
                        )}
                        {p.mlId && (
                          <Badge variant="outline" className="text-xs font-bold bg-primary/10 text-primary border-primary/20 rounded-full">
                            ML: {p.mlId}
                          </Badge>
                        )} */}
                        {semEstoque && (
                          <Badge variant="outline" className="text-xs font-bold bg-red-50 text-red-500 border-red-100 rounded-full">
                            Sem estoque
                          </Badge>
                        )}
                        {p.id_familia && (
                          <Badge variant="outline" className="text-xs font-bold bg-amber-50 text-amber-600 border-amber-100 rounded-full">
                            Tem família
                          </Badge>
                        )}
                      </div>

                      {/* {p.vars && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {p.vars.map((v) => (
                            <Badge key={v} variant="secondary" className="text-xs rounded px-2 py-0.5 font-normal text-muted-foreground">
                              {v}
                            </Badge>
                          ))}
                        </div>
                      )} */}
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
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Family alert */}
      {/* <Alert className="mb-4 border-amber-200 bg-amber-50 [&>svg]:text-amber-500">
        <AlertTriangle className="h-5 w-5" />
        <div className="flex-1">
          <AlertTitle className="text-sm font-bold text-amber-800 mb-0.5">
            Este produto pertence a uma família
          </AlertTitle>
          <AlertDescription className="text-xs text-amber-700 leading-relaxed mb-3">
            Este produto pertence a "Família Sapato Beira Rio (35-40)". Anunciar a família agrupa as variações em um único anúncio no ML, melhorando a experiência do comprador e o posicionamento.
          </AlertDescription>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold h-8 px-3.5">
              <Users className="w-3.5 h-3.5" />
              Anunciar família completa
            </Button>
            <Button size="sm" variant="outline" className="text-amber-700 border-amber-300 bg-card hover:bg-amber-50 text-xs font-semibold h-8 px-3.5">
              Anunciar só este produto
            </Button>
          </div>
        </div>
      </Alert> */}

      {/* Next button */}
      <div className="flex justify-end">
        <Button onClick={() => setCurrentStep(2)} className="gap-2 px-6 py-2.5 text-sm font-bold shadow-[0_4px_14px_rgba(0,166,62,.25)]">
          Configurar Anúncio
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

export default Selecionar;