import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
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
    id_familia: 1, // Vestidos
    id_categoria: 1, // Vestidos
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
    id_familia: 1, // Vestidos
    id_categoria: 1, // Casual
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
    id_familia: 1, // Vestidos
    id_categoria: 1, // Festa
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
    id_familia: 2, // Blusas
    id_categoria: 2, // Casual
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
    id_familia: 2, // Blusas
    id_categoria: 2, // Social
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
    id_familia: 3, // Calças
    id_categoria: 3, // Jeans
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
    id_familia: 3, // Calças
    id_categoria: 3, // Jeans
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
    id_familia: 3, // Calças
    id_categoria: 3, // Alfaiataria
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
    id_familia: 4, // Saias
    id_categoria: 4, // Casual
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
    id_familia: 4, // Saias
    id_categoria: 4, // Midi
    nome_produto: "Saia Midi Plissada",
    quantidade_produto: 1,
    custo_produto: 89.9,
    sku_produto: "SAI-0010",
    gtin_produto: "7891000000103",
    ncm_produto: "62045200",
    cest_produto: undefined,
  },
];

export const ProductProvider = ({ children }: ProductProviderProps) => {
  const [nf, setNf] = useState("");
  const [actualProduct, setActualProduct] = useState<ProductModel | null>(null);

  const [allProducts, setAllProducts] = useState<ProductModel[]>([]);

  const [dialogOpen, setDialogOpen] = useState(false);

  const [produtosEmCadastro, setProdutosEmCadastro] = useState<ProductModel[]>(
    [],
  );

  const [currentStep, setCurrentStep] = useState(1);

  const [produtoEmEdicao, setProdutoEmEdicao] = useState<ProductModel>();

  const NOTA = {
    razao: "DISTRIBUIDORA TÊXTIL NORTE LTDA",
    cnpj: "12.345.678/0001-95",
    data: "24/03/2025",
    numero: "000012341",
    valor: "R$ 4.872,50",
    chave: "3524 0312 3456 7800 0195 5500 1000 0012 3412 3456 7890",
    produtos: allProducts,
  };

  function confirmarCadastroManual() {
    setCurrentStep(3)

    const requestOptions = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        origem_entrada_estoque: "MANUAL",
        produtos: produtosEmCadastro
      }),
    };


    fetch("http://localhost:3000/api/produtos/cadastrar", requestOptions)
      .then((res) => res.json())
      .then((jsonBody) => console.log(jsonBody)
      )
  }

  function buscaTodosProdutos() {
    fetch("http://localhost:3000/api/produtos")
      .then((res) => res.json())
      .then((jsonBody) => {
        setAllProducts(jsonBody.produtos)
      })
  }

  useEffect(() => {
    buscaTodosProdutos()
  }, [])

  const value: ProductContextModel = {
    nf,
    setNf,
    NOTA,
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
    confirmarCadastroManual
  };

  return (
    <ProductContext.Provider value={value}>{children}</ProductContext.Provider>
  );
};

export default ProductContext;
