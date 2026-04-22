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

export const ProductProvider = ({ children }: ProductProviderProps) => {
  const [nf, setNf] = useState("");
  const [actualProduct, setActualProduct] = useState<ProductModel | null>(null);

  const [products, setproducts] = useState<ProductModel[]>([
    {
      nome: "Blusa Feminina Estampada",
      qty: 20,
      unit: 48.9,
      ean: "7891234560001",
      ncm: "61091000",
      cest: "28.038.00",
    },
    {
      nome: "Calça Jeans Slim Feminina",
      qty: 15,
      unit: 129.9,
      ean: "7891234560002",
      ncm: "62034200",
      cest: "28.052.00",
    },
    {
      nome: "Vestido Midi Floral",
      qty: 10,
      unit: 189.9,
      ean: "7891234560003",
      ncm: "62044200",
      cest: "28.038.00",
    },
    {
      nome: "Camiseta Básica Unissex",
      qty: 30,
      unit: 39.9,
      ean: "7891234560004",
      ncm: "61091000",
      cest: "28.038.00",
    },
    {
      nome: "Shorts Alfaiataria",
      qty: 12,
      unit: 89.9,
      ean: "7891234560005",
      ncm: "62034900",
      cest: "28.052.00",
    },
  ]);

  const CHAVE_NFE = "35190412345678000123550010000012345678901234";

  async function consultarNFe() {
    try {
      const response = await fetch(`https://api.nfe.io/v1/nfe/${CHAVE_NFE}`, {
        headers: {
          Authorization: `Bearer ${import.meta.env.API_KEY_NFE_IO}`,
        },
      });
      console.log(response.json())
    } catch (error) {
      console.error("Erro ao consultar NF-e:", error);
    }
  }

    useEffect(() => {
      consultarNFe();
    }, []);

  const NOTA = {
    razao: "DISTRIBUIDORA TÊXTIL NORTE LTDA",
    cnpj: "12.345.678/0001-95",
    data: "24/03/2025",
    numero: "000012341",
    valor: "R$ 4.872,50",
    chave: "3524 0312 3456 7800 0195 5500 1000 0012 3412 3456 7890",
    produtos: products,
  };

  const value: ProductContextModel = {
    nf,
    setNf,
    NOTA,
    products,
    setActualProduct,
    actualProduct,
  };

  return (
    <ProductContext.Provider value={value}>{children}</ProductContext.Provider>
  );
};

export default ProductContext;
