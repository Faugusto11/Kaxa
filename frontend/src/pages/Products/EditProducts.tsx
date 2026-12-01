import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Package } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import SelectOrigem from "@/components/Products/SelectOrigem";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProductContext } from "@/Context/ProductContext";
import { useCategorieContext } from "@/Context/CategoriesContext";
import { useFamiliesContext } from "@/Context/FamiliesContext";
import { useUnsavedChanges } from "@/Context/UnsavedChangesContext";
import type { AtributoModel } from "@/model/categoriaModel";
import { OpcaoCombobox } from "@/components/OpcaoCombobox";
import { CLASSE_PAGINA } from "@/lib/layout";
import { CLASSE_CAMPO_COMPACTO, CLASSE_ROTULO } from "@/components/ui/form-styles";
import BotaoVoltar from "@/components/BotaoVoltar";
import { useVoltar } from "@/lib/useVoltar";
import { CampoNumero } from "@/components/ui/campo-numero";
import { filtrarAtributo, soDecimal, soDigitos } from "@/lib/numeros";

// Campo de medida em branco é "não medido" (null), não zero: zero passaria por qualquer checagem de
// preenchimento e o Mercado Livre recusaria uma embalagem de 0 cm.
function numeroOuNulo(texto: string): number | null {
  const limpo = texto.replace(",", ".").trim();
  if (!limpo) return null;
  const numero = Number(limpo);
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}


const EditProducts = () => {
  // O produto vem do id na rota (#64): antes vinha só do contexto, e um F5 ou uma volta pelo
  // histórico abria a tela vazia e mandava para a listagem.
  const { id } = useParams();
  const { allProducts, carregandoProdutos, editarProduto } = useProductContext();
  const actualProduct = allProducts.find((p) => p.id_produto === Number(id)) ?? null;
  // Preenche o formulário uma vez por produto. A lista do contexto é recarregada por outras telas
  // e não pode apagar o que já foi digitado.
  const idCarregado = useRef<number | null>(null);
  const { allCategories } = useCategorieContext();
  const { allFamilies } = useFamiliesContext();
  const { setDirty } = useUnsavedChanges();
  const navigate = useNavigate();
  const voltar = useVoltar("/produtos");

  const [nome, setNome] = useState("");
  const [sku, setSku] = useState("");
  const [quantidade, setQuantidade] = useState<number>(0);
  const [custo, setCusto] = useState<number>(0);
  const [gtin, setGtin] = useState("");
  const [ncm, setNcm] = useState("");
  const [cest, setCest] = useState("");
  const [origem, setOrigem] = useState<number | null>(null);
  const [embalagem, setEmbalagem] = useState({ altura: "", largura: "", comprimento: "", peso: "" });
  const [categoria, setCategoria] = useState("");
  const [familia, setFamilia] = useState("");
  const [atributosObrigatorios, setAtributosObrigatorios] = useState<AtributoModel[]>([]);
  const [valoresAtributos, setValoresAtributos] = useState<Record<number, string>>({});
  const [salvando, setSalvando] = useState(false);
  const quantidadeLida = useRef<number | undefined>(undefined);
  const [categoriaInicial, setCategoriaInicial] = useState("");

  useEffect(() => {
    if (carregandoProdutos) return;
    if (!actualProduct) {
      toast.error("Produto não encontrado.");
      navigate("/produtos", { replace: true });
      return;
    }
    if (idCarregado.current === actualProduct.id_produto) return;
    idCarregado.current = actualProduct.id_produto;
    setNome(actualProduct.nome_produto);
    setSku(actualProduct.sku_produto);
    setQuantidade(actualProduct.quantidade_produto);
    quantidadeLida.current = actualProduct.quantidade_produto;
    setCusto(actualProduct.custo_produto);
    setGtin(actualProduct.gtin_produto ?? "");
    setNcm(actualProduct.ncm_produto ?? "");
    setCest(actualProduct.cest_produto ?? "");
    setOrigem(actualProduct.origem_produto ?? null);
    const medida = (v: number | null | undefined) => (v == null ? "" : String(v));
    setEmbalagem({
      altura: medida(actualProduct.altura_embalagem_produto),
      largura: medida(actualProduct.largura_embalagem_produto),
      comprimento: medida(actualProduct.comprimento_embalagem_produto),
      peso: medida(actualProduct.peso_embalagem_produto),
    });
    const catId = String(actualProduct.id_categoria);
    setCategoria(catId);
    setCategoriaInicial(catId);
    setFamilia(actualProduct.id_familia ? String(actualProduct.id_familia) : "");

    Promise.all([
      fetch(`/api/categorias/${actualProduct.id_categoria}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`/api/produtos/${actualProduct.id_produto}`, { credentials: "include" }).then((r) => r.json()),
    ])
      .then(([catData, prodData]) => {
        const obrig: AtributoModel[] = (catData.atributos ?? []).filter(
          (a: AtributoModel) => a.obrigatorio_categoria_atributo,
        );
        setAtributosObrigatorios(obrig);
        const vals: Record<number, string> = {};
        (prodData.atributos ?? []).forEach((a: { id_atributo: number; valor: string }) => {
          vals[a.id_atributo] = a.valor;
        });
        setValoresAtributos(vals);
      })
      .catch(() => setAtributosObrigatorios([]));
  }, [actualProduct, carregandoProdutos]);

  useEffect(() => {
    if (!categoria || categoria === categoriaInicial) return;
    fetch(`/api/categorias/${categoria}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        const obrig: AtributoModel[] = (d.atributos ?? []).filter(
          (a: AtributoModel) => a.obrigatorio_categoria_atributo,
        );
        setAtributosObrigatorios(obrig);
        setValoresAtributos({});
      })
      .catch(() => setAtributosObrigatorios([]));
  }, [categoria]);

  useEffect(() => {
    return () => setDirty(false);
  }, [setDirty]);

  if (!actualProduct) return null;

  async function handleSalvar() {
    // O early return acima já garante o produto, mas o TypeScript não propaga essa checagem para
    // dentro do closure — actualProduct é estado e poderia mudar entre a renderização e o clique.
    if (!actualProduct) return;
    if (!nome || !sku || !categoria) {
      toast.error("Preencha os campos obrigatórios.");
      return;
    }
    if (!Number.isInteger(quantidade)) {
      toast.error("Informe a quantidade.");
      return;
    }
    if (!Number.isFinite(Number(custo))) {
      toast.error("Informe o custo unitário.");
      return;
    }
    const atributosFaltando = atributosObrigatorios.some(
      (a) => !valoresAtributos[a.id_atributo]?.trim(),
    );
    if (atributosFaltando) {
      toast.error("Preencha todos os atributos obrigatórios da categoria.");
      return;
    }
    setSalvando(true);
    try {
      await editarProduto({
        id_produto: actualProduct.id_produto,
        id_familia: Number(familia) || null,
        id_categoria: Number(categoria),
        nome_produto: nome,
        quantidade_produto: quantidade,
        quantidade_anterior: quantidadeLida.current,
        custo_produto: custo,
        sku_produto: sku,
        gtin_produto: gtin || undefined,
        ncm_produto: ncm || undefined,
        cest_produto: cest || undefined,
        origem_produto: origem,
        altura_embalagem_produto: numeroOuNulo(embalagem.altura),
        largura_embalagem_produto: numeroOuNulo(embalagem.largura),
        comprimento_embalagem_produto: numeroOuNulo(embalagem.comprimento),
        peso_embalagem_produto: numeroOuNulo(embalagem.peso),
        atributos: atributosObrigatorios
          .filter((a) => valoresAtributos[a.id_atributo]?.trim())
          .map((a) => ({ id_atributo: a.id_atributo, valor: valoresAtributos[a.id_atributo].trim() })),
      });
      toast.success("Produto atualizado com sucesso!");
      setDirty(false);
      voltar({ semConfirmar: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar produto.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div
      className={CLASSE_PAGINA}
      onChangeCapture={() => setDirty(true)}
    >
      {/* Back button */}
      <div className="mb-4">
        <BotaoVoltar rotaReserva="/produtos" />
      </div>

      {/* Card */}
      <div className="bg-card rounded-2xl border-[1.5px] border-border overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center gap-2.5">
          <div className="rounded-lg bg-primary/10 p-1.5">
            <Package className="size-4 text-primary" />
          </div>
          <div>
            <div className="text-base font-bold text-foreground">Editar Produto</div>
            <div className="text-sm text-muted-foreground mt-0.5 truncate max-w-md">
              {actualProduct.nome_produto}
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="px-6 py-5 space-y-5">
          {/* Nome + SKU */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className={CLASSE_ROTULO}>
                Nome do Produto <span className="text-destructive">*</span>
              </Label>
              <input
                className={CLASSE_CAMPO_COMPACTO}
                placeholder="Ex: Camiseta Básica Branca"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                maxLength={255}
              />
            </div>
            <div className="space-y-1.5">
              <Label className={CLASSE_ROTULO}>
                SKU <span className="text-destructive">*</span>
              </Label>
              <input
                className={CLASSE_CAMPO_COMPACTO}
                placeholder="Ex: CAM-BRN-M"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                maxLength={80}
              />
            </div>
          </div>

          {/* Quantidade + Custo */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className={CLASSE_ROTULO}>
                Quantidade <span className="text-destructive">*</span>
              </Label>
              <CampoNumero
                className={`${CLASSE_CAMPO_COMPACTO} text-right`}
                valor={quantidade}
                onValor={setQuantidade}
              />
            </div>
            <div className="space-y-1.5">
              <Label className={CLASSE_ROTULO}>
                Custo Unitário <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                  R$
                </span>
                <CampoNumero
                  className={`${CLASSE_CAMPO_COMPACTO} pl-8 text-right`}
                  casas={2}
                  valor={custo}
                  onValor={setCusto}
                />
              </div>
            </div>
          </div>

          {/* GTIN / NCM / CEST */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
                GTIN / EAN
                <Badge variant="secondary" className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal">
                  opcional
                </Badge>
              </Label>
              <input
                className={`${CLASSE_CAMPO_COMPACTO} font-mono`}
                placeholder="0000000000000"
                inputMode="numeric"
                value={gtin}
                onChange={(e) => setGtin(soDigitos(e.target.value, 14))}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
                NCM
                <Badge variant="secondary" className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal">
                  opcional
                </Badge>
              </Label>
              <input
                className={`${CLASSE_CAMPO_COMPACTO} font-mono`}
                placeholder="0000.00.00"
                inputMode="numeric"
                value={ncm}
                onChange={(e) => setNcm(soDigitos(e.target.value, 8))}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
                CEST
                <Badge variant="secondary" className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal">
                  opcional
                </Badge>
              </Label>
              <input
                className={`${CLASSE_CAMPO_COMPACTO} font-mono`}
                placeholder="00.000.00"
                inputMode="numeric"
                value={cest}
                onChange={(e) => setCest(soDigitos(e.target.value, 7))}
              />
            </div>
          </div>


          {/* Origem da mercadoria: opcional aqui como NCM e CEST; exigida ao anunciar (#61). */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
              Origem da mercadoria
              <Badge variant="secondary" className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal">
                opcional
              </Badge>
            </Label>
            <SelectOrigem className={CLASSE_CAMPO_COMPACTO} valor={origem} onChange={setOrigem} />
          </div>

          {/* Embalagem — medida do produto físico, exigida pelo Mercado Livre em parte das
              categorias na hora de publicar. Opcional aqui de propósito: quem diz se falta é a
              validação do anúncio, não uma regra nossa. */}
          <div>
            <p className="text-xs font-bold text-foreground/70 uppercase tracking-wide mb-3">
              Embalagem <span className="normal-case font-normal tracking-normal text-muted-foreground">— o pacote pronto para envio: caixa, saco ou envelope. A espessura do pacote é a altura.</span>
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {([
                ["altura", "Altura", "cm"],
                ["largura", "Largura", "cm"],
                ["comprimento", "Comprimento", "cm"],
                ["peso", "Peso", "g"],
              ] as const).map(([campo, rotulo, unidade]) => (
                <div key={campo} className="space-y-1.5">
                  <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
                    {rotulo}
                    <Badge variant="secondary" className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal">
                      {unidade}
                    </Badge>
                  </Label>
                  <input
                    className={CLASSE_CAMPO_COMPACTO}
                    inputMode="decimal"
                    placeholder="0"
                    value={embalagem[campo]}
                    onChange={(e) => { setDirty(true); setEmbalagem((prev) => ({ ...prev, [campo]: soDecimal(e.target.value) })); }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Família + Categoria */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1">
                Família
                <Badge variant="secondary" className="text-[10px] px-1 py-0 font-normal normal-case tracking-normal">
                  opcional
                </Badge>
              </Label>
              <Select value={familia} onValueChange={(v) => { setDirty(true); setFamilia(v); }}>
                <SelectTrigger className="w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground outline-none transition-all bg-muted hover:bg-muted focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-transparent h-auto">
                  <SelectValue placeholder="Selecione uma família" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {allFamilies.map((f) => (
                      <SelectItem key={f.id_familia} value={String(f.id_familia)}>
                        {f.nome_familia}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className={CLASSE_ROTULO}>
                Categoria <span className="text-destructive">*</span>
              </Label>
              <Select value={categoria} onValueChange={(v) => { setDirty(true); setCategoria(v); }}>
                <SelectTrigger className="w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-foreground outline-none transition-all bg-muted hover:bg-muted focus:ring-1 focus:ring-ring focus:bg-background focus:shadow-[0_0_0_3px_rgba(0,166,62,0.08)] border-transparent h-auto">
                  <SelectValue placeholder="Selecione uma categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {allCategories.map((c) => (
                      <SelectItem key={c.id_categoria} value={String(c.id_categoria)}>
                        {c.nome_categoria}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Atributos obrigatórios */}
          {atributosObrigatorios.length > 0 && (
            <div className="border-t border-border pt-4">
              <p className="text-xs font-bold text-foreground/70 uppercase tracking-wide mb-3">
                Atributos obrigatórios da categoria
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {atributosObrigatorios.map((a) => (
                  <div key={a.id_atributo} className="space-y-1.5">
                    <Label className={CLASSE_ROTULO}>
                      {a.nome_atributo}
                      {a.nome_unidade && (
                        <span className="ml-1 normal-case font-normal text-muted-foreground">
                          ({a.nome_unidade})
                        </span>
                      )}
                      <span className="text-destructive ml-1">*</span>
                    </Label>
                    {a.opcoes && a.opcoes.length > 0 ? (
                      <OpcaoCombobox
                        opcoes={a.opcoes}
                        restrito={!!a.codigo_atributo_ml}
                        value={valoresAtributos[a.id_atributo] ?? ""}
                        onChange={(v) =>
                          setValoresAtributos((prev) => ({ ...prev, [a.id_atributo]: v }))
                        }
                        placeholder={a.codigo_atributo_ml ? "Escolha um valor da lista" : `Valor${a.nome_unidade ? ` em ${a.nome_unidade}` : ""}...`}
                        inputClassName={CLASSE_CAMPO_COMPACTO}
                      />
                    ) : (
                      <input
                        className={CLASSE_CAMPO_COMPACTO}
                        placeholder={`Valor${a.nome_unidade ? ` em ${a.nome_unidade}` : ""}...`}
                        value={valoresAtributos[a.id_atributo] ?? ""}
                        onChange={(e) =>
                          setValoresAtributos((prev) => ({
                            ...prev,
                            [a.id_atributo]: filtrarAtributo(a, e.target.value),
                          }))
                        }
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border bg-muted flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 *:w-full sm:*:w-auto">
          <Button variant="ghost" onClick={() => voltar({ semConfirmar: true })} className="text-muted-foreground hover:text-foreground">
            Cancelar
          </Button>
          <Button
            onClick={handleSalvar}
            disabled={salvando}
            className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
          >
            {salvando ? "Salvando..." : "Salvar alterações"}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default EditProducts;
