export interface NFeItemModel {
  nome: string;
  quantidade: number;
  valor: number;
  ean: string | null;
  ncm: string | null;
  cest: string | null;
  codigo_fornecedor: string | null;
}

export interface NFeParsedModel {
  codigo_nfe: string;
  fornecedor: string;
  cnpj_fornecedor: string;
  data_emissao: string;
  numero_nota: string;
  valor_total: number;
  itens: NFeItemModel[];
}

export interface ResultadoNFeModel {
  novos: number;
  atualizados: number;
}

export interface ProductContextModel {
  notaNFe: NFeParsedModel | null;
  isConsultandoNFe: boolean;
  erroConsultaNFe: string | null;
  isCadastrandoNFe: boolean;
  uploadXmlNFe: (xmlString: string) => Promise<void>;
  confirmarCadastroNFe: (produtosOverride?: ProductModel[]) => Promise<void>;
  restaurarItensNFe: () => void;
  categoriaIdNFe: number | null;
  setCategoriaIdNFe: React.Dispatch<React.SetStateAction<number | null>>;
  resultadoNFe: ResultadoNFeModel | null;
  allProducts: ProductModel[],
  carregandoProdutos: boolean,
  setAllProducts: React.Dispatch<React.SetStateAction<ProductModel[]>>,
  setActualProduct: React.Dispatch<React.SetStateAction<ProductModel | null>>,
  actualProduct: ProductModel | null,
  setDialogOpen: React.Dispatch<React.SetStateAction<boolean>>,
  dialogOpen: boolean,
  setProdutosEmCadastro: React.Dispatch<React.SetStateAction<ProductModel[]>>,
  produtosEmCadastro: ProductModel[],
  setCurrentStep: React.Dispatch<React.SetStateAction<number>>,
  currentStep: number,
  setProdutoEmEdicao: React.Dispatch<React.SetStateAction<ProductModel | undefined>>,
  produtoEmEdicao: ProductModel | undefined,
  confirmarCadastroManual: (produtosOverride?: ProductModel[]) => void
  resetFluxoNFe: () => void,
  deletarProduto: (id: number) => void,
  buscaTodosProdutos: () => void,
  editarProduto: (produto: ProductModel) => Promise<void>,
  conflitosDuplicidadeManual: ConflitoDuplicidadeModel[] | null,
  resolverConflitosDuplicidadeManual: (resolucoes: Record<number, { acao: "somar" | "novo" }>) => void,
  cancelarConflitosDuplicidadeManual: () => void,
  conflitosDuplicidadeNFe: ConflitoDuplicidadeModel[] | null,
  resolverConflitosDuplicidadeNFe: (resolucoes: Record<number, { acao: "somar" | "novo" }>) => void,
  cancelarConflitosDuplicidadeNFe: () => void,
}

// export interface ProductModel {
//     nome: string;
//     qty: number;
//     unit: number;
//     ean: string;
//     ncm: string;
//     cest: string;
// }

export interface ProductModel {
  id_produto: number,
  id_familia?: number | null
  id_categoria: number
  nome_produto: string,
  quantidade_produto: number,
  custo_produto: number,
  sku_produto: string,
  gtin_produto: string | undefined,
  ncm_produto: string | undefined,
  cest_produto: string | undefined,
  atributos?: { id_atributo: number; valor: string }[],
  // Resolução de conflito de SKU ou GTIN já duplicado em outro produto (ver ConflitoDuplicidadeModel
  // abaixo): "somar" reaproveita id_produto_duplicado e incrementa o estoque dele em vez de criar um
  // produto novo; "novo" ignora o produto existente e cadastra normalmente — só é oferecido para
  // conflito de GTIN, já que SKU é único no banco (uk_produto_sku).
  acao_duplicidade?: "somar" | "novo",
  id_produto_duplicado?: number,
}

// Produto já cadastrado com o mesmo SKU ou GTIN de um item que está sendo cadastrado agora (cadastro
// manual ou NF-e) — devolvido pelo backend (status 409) para o usuário escolher entre somar ao
// estoque existente ou cadastrar um produto novo mesmo assim (esta última opção só é oferecida
// quando tipo === "gtin"; SKU é a identidade única do produto no banco).
export interface ConflitoDuplicidadeModel {
  index: number;
  tipo: "sku" | "gtin";
  valor: string;
  produto_existente: {
    id_produto: number;
    nome_produto: string;
    sku_produto: string;
    quantidade_produto: number;
  };
}