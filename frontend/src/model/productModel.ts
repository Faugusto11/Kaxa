export interface ProductContextModel {
  nf: string;
  setNf: React.Dispatch<React.SetStateAction<string>>;
  NOTA: {
    razao: string;
    cnpj: string;
    data: string;
    numero: string;
    valor: string;
    chave: string;
    produtos: ProductModel[] | undefined
  };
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
  id_familia: number
  id_categoria: number
  nome_produto: string,
  quantidade_produto: number,
  custo_produto: number,
  sku_produto: string,
  gtin_produto: string | undefined,
  ncm_produto: string | undefined,
  cest_produto: string | undefined
}