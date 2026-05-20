import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  type NFeParsedModel,
  type ProductContextModel,
  type ProductModel,
} from "../model/productModel";

type ProductProviderProps = {
  children: ReactNode;
};

const ProductContext = createContext<ProductContextModel | null>(null);

export const useProductContext = () => {
  const ctx = useContext(ProductContext);
  if (!ctx) {
    throw new Error(
      "useProductContext deve ser usado dentro de <ProductProvider>.",
    );
  }
  return ctx;
};

export const seedProdutos: ProductModel[] = [
  {
    id_produto: 1,
    id_familia: 1,
    id_categoria: 1,
    nome_produto: "Vestido Curto Floral",
    quantidade_produto: 1,
    custo_produto: 79.9,
    sku_produto: "VES-0001",
    gtin_produto: "7891000000011",
    ncm_produto: "62044300",
    cest_produto: undefined,
  },
  {
    id_produto: 2,
    id_familia: 1,
    id_categoria: 1,
    nome_produto: "Vestido Midi Liso",
    quantidade_produto: 1,
    custo_produto: 89.9,
    sku_produto: "VES-0002",
    gtin_produto: "7891000000028",
    ncm_produto: "62044300",
    cest_produto: undefined,
  },
  {
    id_produto: 3,
    id_familia: 1,
    id_categoria: 1,
    nome_produto: "Vestido Longo Festa",
    quantidade_produto: 1,
    custo_produto: 159.9,
    sku_produto: "VES-0003",
    gtin_produto: "7891000000035",
    ncm_produto: "62044300",
    cest_produto: undefined,
  },
  {
    id_produto: 4,
    id_familia: 2,
    id_categoria: 2,
    nome_produto: "Blusa Básica Algodão",
    quantidade_produto: 1,
    custo_produto: 39.9,
    sku_produto: "BLU-0004",
    gtin_produto: "7891000000042",
    ncm_produto: "61091000",
    cest_produto: undefined,
  },
  {
    id_produto: 5,
    id_familia: 2,
    id_categoria: 2,
    nome_produto: "Blusa Social Manga Longa",
    quantidade_produto: 1,
    custo_produto: 69.9,
    sku_produto: "BLU-0005",
    gtin_produto: "7891000000059",
    ncm_produto: "61091000",
    cest_produto: undefined,
  },
  {
    id_produto: 6,
    id_familia: 3,
    id_categoria: 3,
    nome_produto: "Calça Jeans Skinny",
    quantidade_produto: 1,
    custo_produto: 99.9,
    sku_produto: "CAL-0006",
    gtin_produto: "7891000000066",
    ncm_produto: "62046200",
    cest_produto: undefined,
  },
  {
    id_produto: 7,
    id_familia: 3,
    id_categoria: 3,
    nome_produto: "Calça Jeans Mom",
    quantidade_produto: 1,
    custo_produto: 109.9,
    sku_produto: "CAL-0007",
    gtin_produto: "7891000000073",
    ncm_produto: "62046200",
    cest_produto: undefined,
  },
  {
    id_produto: 8,
    id_familia: 3,
    id_categoria: 3,
    nome_produto: "Calça Alfaiataria Feminina",
    quantidade_produto: 1,
    custo_produto: 119.9,
    sku_produto: "CAL-0008",
    gtin_produto: undefined,
    ncm_produto: "62046900",
    cest_produto: undefined,
  },
  {
    id_produto: 9,
    id_familia: 4,
    id_categoria: 4,
    nome_produto: "Saia Jeans Curta",
    quantidade_produto: 1,
    custo_produto: 59.9,
    sku_produto: "SAI-0009",
    gtin_produto: "7891000000097",
    ncm_produto: "62045200",
    cest_produto: undefined,
  },
  {
    id_produto: 10,
    id_familia: 4,
    id_categoria: 4,
    nome_produto: "Saia Midi Plissada",
    quantidade_produto: 1,
    custo_produto: 89.9,
    sku_produto: "SAI-0010",
    gtin_produto: "7891000000103",
    ncm_produto: "62045200",
    cest_produto: undefined,
  },
];

// Converte um item da NF-e para o formato ProductModel usado na tabela de edição
function nfeItemToProduct(item: NFeParsedModel["itens"][number]): ProductModel {
  return {
    id_produto: 0,
    id_familia: null,
    id_categoria: 0,
    nome_produto: item.nome,
    quantidade_produto: item.quantidade,
    custo_produto: item.valor,
    sku_produto: "",
    gtin_produto: item.ean ?? undefined,
    ncm_produto: item.ncm ?? undefined,
    cest_produto: item.cest ?? undefined,
  };
}

export const ProductProvider = ({ children }: ProductProviderProps) => {
  const [nf, setNf] = useState("");
  const [actualProduct, setActualProduct] = useState<ProductModel | null>(null);
  const [allProducts, setAllProducts] = useState<ProductModel[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [produtosEmCadastro, setProdutosEmCadastro] = useState<ProductModel[]>([]);
  const [currentStep, setCurrentStep] = useState(1);
  const [produtoEmEdicao, setProdutoEmEdicao] = useState<ProductModel>();

  // ── Estado da NF-e ──────────────────────────────────────────────────────────
  const [notaNFe, setNotaNFe] = useState<NFeParsedModel | null>(null);
  const [isConsultandoNFe, setIsConsultandoNFe] = useState(false);
  const [erroConsultaNFe, setErroConsultaNFe] = useState<string | null>(null);
  const [sugerirXml, setSugerirXml] = useState(false);
  const [origemNFe, setOrigemNFe] = useState<"sefaz" | "xml" | null>(null);
  const [isCadastrandoNFe, setIsCadastrandoNFe] = useState(false);

  // Processa dados de uma NF-e (chamado por consultarNFe e uploadXmlNFe)
  function aplicarNFe(data: NFeParsedModel) {
    setNotaNFe(data);
    setProdutosEmCadastro(data.itens.map(nfeItemToProduct));
    setCurrentStep(2);
  }

  // Consulta a NF-e na Sefaz (Step 1 → Step 2)
  async function consultarNFe() {
    const chaveClean = nf.replace(/\D/g, "");
    if (chaveClean.length !== 44) {
      setErroConsultaNFe("A chave de acesso deve ter exatamente 44 dígitos.");
      return;
    }

    setIsConsultandoNFe(true);
    setErroConsultaNFe(null);
    setSugerirXml(false);
    setOrigemNFe("sefaz");
    setNotaNFe(null);

    try {
      const res = await fetch("/api/produtos/nfe/consultar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chave_nfe: chaveClean }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao consultar a Sefaz.");

      aplicarNFe(data as NFeParsedModel);
    } catch (err: any) {
      const msg: string = err?.message ?? "Erro desconhecido ao consultar a nota.";
      setErroConsultaNFe(msg);
      // Indica que o erro é de nota incompleta (resNFe) → sugerir XML
      setSugerirXml(msg.includes("resumo"));
    } finally {
      setIsConsultandoNFe(false);
    }
  }

  // Processa XML da NF-e enviado pelo usuário (Step 1 → Step 2)
  async function uploadXmlNFe(xmlString: string) {
    setIsConsultandoNFe(true);
    setErroConsultaNFe(null);
    setOrigemNFe("xml");
    setNotaNFe(null);
    try {
      const res = await fetch("/api/produtos/nfe/upload-xml", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ xml: xmlString }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao processar o XML.");
      aplicarNFe(data as NFeParsedModel);
    } catch (err: any) {
      setErroConsultaNFe(err?.message ?? "Erro desconhecido ao processar o XML.");
    } finally {
      setIsConsultandoNFe(false);
    }
  }

  // Salva a NF-e revisada no estoque (Step 3 → Step 4)
  async function confirmarCadastroNFe() {
    if (!notaNFe) return;

    setIsCadastrandoNFe(true);
    try {
      const res = await fetch("/api/produtos/nfe/cadastrar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chave_nfe: notaNFe.codigo_nfe,
          fornecedor: notaNFe.fornecedor,
          data_emissao: notaNFe.data_emissao,
          itens: produtosEmCadastro.map((p) => ({
            nome_produto: p.nome_produto,
            quantidade: p.quantidade_produto,
            custo_unitario: p.custo_produto,
            gtin: p.gtin_produto ?? null,
            ncm: p.ncm_produto ?? null,
            cest: p.cest_produto ?? null,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao cadastrar no estoque.");

      // Recarrega a lista de produtos após o cadastro
      buscaTodosProdutos();
      setCurrentStep(4);
    } catch (err: any) {
      alert(err?.message ?? "Erro ao salvar a NF-e.");
    } finally {
      setIsCadastrandoNFe(false);
    }
  }

  // Restaura os itens da tabela para os valores originais da nota consultada
  function restaurarItensNFe() {
    if (!notaNFe) return;
    setProdutosEmCadastro(notaNFe.itens.map(nfeItemToProduct));
  }

  // ── Cadastro manual ─────────────────────────────────────────────────────────
  function confirmarCadastroManual() {
    setCurrentStep(3);

    const requestOptions = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        origem_entrada_estoque: "MANUAL",
        produtos: produtosEmCadastro,
      }),
    };

    fetch("/api/produtos/cadastrar", requestOptions)
      .then((res) => res.json())
      .then((jsonBody) => console.log(jsonBody));
  }

  function buscaTodosProdutos() {
    fetch("/api/produtos")
      .then((res) => res.json())
      .then((jsonBody) => setAllProducts(jsonBody.produtos));
  }

  useEffect(() => {
    buscaTodosProdutos();
  }, []);

  const value: ProductContextModel = {
    nf,
    setNf,
    notaNFe,
    isConsultandoNFe,
    erroConsultaNFe,
    isCadastrandoNFe,
    consultarNFe,
    uploadXmlNFe,
    sugerirXml,
    origemNFe,
    confirmarCadastroNFe,
    restaurarItensNFe,
    allProducts,
    setActualProduct,
    actualProduct,
    setAllProducts,
    seedProdutos,
    setDialogOpen,
    dialogOpen,
    produtosEmCadastro,
    setProdutosEmCadastro,
    setCurrentStep,
    currentStep,
    produtoEmEdicao,
    setProdutoEmEdicao,
    confirmarCadastroManual,
  };

  return (
    <ProductContext.Provider value={value}>{children}</ProductContext.Provider>
  );
};

export default ProductContext;
