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
    produtos: ProductModel[]
  };
  products: ProductModel[],
  setActualProduct: React.Dispatch<React.SetStateAction<ProductModel | null>>,
  actualProduct: ProductModel | null
}

export interface ProductModel {
    nome: string;
    qty: number;
    unit: number;
    ean: string;
    ncm: string;
    cest: string;
}