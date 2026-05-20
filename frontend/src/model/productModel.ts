export interface NFeItemModel {
  nome: string;
  quantidade: number;
  valor: number;
  ean: string | null;
  ncm: string | null;
  cest: string | null;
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

export interface ProductContextModel {
  nf: string;
  setNf: React.Dispatch<React.SetStateAction<string>>;
  // dados reais da NF-e consultada
  notaNFe: NFeParsedModel | null;
  isConsultandoNFe: boolean;
  erroConsultaNFe: string | null;
  sugerirXml: boolean;
  origemNFe: "sefaz" | "xml" | null;
  isCadastrandoNFe: boolean;
  consultarNFe: () => Promise<void>;
  uploadXmlNFe: (xmlString: string) => Promise<void>;
  confirmarCadastroNFe: () => Promise<void>;
  restaurarItensNFe: () => void;
  allProducts: ProductModel[],
  setAllProducts: React.Dispatch<React.SetStateAction<ProductModel[]>>,
  setActualProduct: React.Dispatch<React.SetStateAction<ProductModel | null>>,
  actualProduct: ProductModel | null,
  seedProdutos: ProductModel[],
  setDialogOpen: React.Dispatch<React.SetStateAction<boolean>>,
  dialogOpen: boolean,
  setProdutosEmCadastro: React.Dispatch<React.SetStateAction<ProductModel[]>>,
  produtosEmCadastro: ProductModel[],
  setCurrentStep: React.Dispatch<React.SetStateAction<number>>,
  currentStep: number,
  setProdutoEmEdicao: React.Dispatch<React.SetStateAction<ProductModel | undefined>>,
  produtoEmEdicao: ProductModel | undefined,
  confirmarCadastroManual: () => void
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
  cest_produto: string | undefined
}