import React, { useState } from "react";
import Navbar from "../../components/Navbar";
import { Link } from "react-router-dom";
import EditProduct from "../../components/Products/EditProduct";
import { useProductContext } from "../../Context/ProductContext";
import type { ProductModel } from "../../model/productModel";

const Products = () => {

  const { products, actualProduct, setActualProduct } = useProductContext()

  const [isEditingProduct, setIsEditingProduct] = useState(false)

  function handleEditProduct(product : ProductModel) {
    setIsEditingProduct(true)
    setActualProduct(product)
  }

  return (
    <>
      <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
        <header className="mb-6 md:mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
            Gestão de Produtos
          </h1>
          <p className="text-sm md:text-base text-slate-500 mt-1">
            Gerencie seu catálogo centralizado de produtos e estoque.
          </p>
        </header>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 shrink-0 hover:bg-slate-50 transition-colors">
            <p className="text-xs text-slate-500 font-medium">Total de Itens</p>
            <p className="text-xl md:text-2xl font-bold text-slate-900 mt-2">
              1.842
            </p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 shrink-0 hover:bg-slate-50 transition-colors">
            <p className="text-xs text-slate-500 font-medium">
              Produtos Sem Estoque
            </p>
            <p className="text-xl md:text-2xl font-bold text-red-500 mt-2">14</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 shrink-0 hover:bg-slate-50 transition-colors">
            <p className="text-xs text-slate-500 font-medium">Valor em Estoque</p>
            <p className="text-xl md:text-2xl font-bold text-slate-900 mt-2">
              R$ 145K
            </p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 shrink-0 hover:bg-slate-50 transition-colors">
            <p className="text-xs text-slate-500 font-medium">Ativos no ML</p>
            <p className="text-xl md:text-2xl font-bold text-slate-900 mt-2">
              91%
            </p>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-y-4 gap-x-4 justify-between items-center">
            <div className="relative w-full md:max-w-md">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg
                  className="h-5 w-5 text-slate-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Buscar produto..."
                className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green transition-all"
              />
            </div>
            <div className="flex flex-col md:flex-row w-full md:w-auto gap-y-4 gap-x-3 items-stretch md:items-center">
              <div className="relative w-full md:w-48">
                <select className="appearance-none w-full pl-3 pr-10 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green transition-all">
                  <option>Categorias</option>
                  <option>Calçados</option>
                  <option>Bolsas</option>
                </select>
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <svg
                    className="h-4 w-4 text-slate-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </div>
              </div>
              <Link to={"/products/create"} className="flex items-center justify-center gap-2 bg-slate-900 px-5 py-2.5 rounded-lg font-semibold text-sm text-white hover:bg-slate-800 transition-all shadow-sm w-full md:w-auto">
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M12 4v16m8-8H4"
                  />
                </svg>
                Adicionar Produto
              </Link>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-100 w-full overflow-hidden">
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse min-w-[500px] md:min-w-0">
              <thead className="bg-slate-50/50 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Produto
                  </th>
                  <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider hidden md:table-cell">
                    SKU
                  </th>
                  <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider hidden lg:table-cell">
                    Categoria
                  </th>
                  <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">
                    Preço
                  </th>
                  <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">
                    Estoque
                  </th>
                  <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((product) => (
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-slate-100 flex-shrink-0 overflow-hidden border border-slate-100">
                          <img
                            src="https://www.figma.com/api/mcp/asset/87d18b6e-693f-47e4-9a06-ec827ae73103"
                            alt="Produto"
                            className="h-full w-full object-cover mix-blend-multiply"
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[13px] md:text-sm font-semibold text-slate-900 truncate max-w-[120px] md:max-w-[200px]">
                            {product.nome}
                          </h3>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 hidden md:table-cell">
                      <span className="font-mono text-[12px] text-slate-500">
                        SAP-BR-01
                      </span>
                    </td>
                    <td className="px-4 py-4 hidden lg:table-cell">
                      <span className="text-[12px] text-slate-500">Calçados</span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span className="text-[13px] md:text-sm font-bold text-slate-900">
                        {product.unit}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span className="text-[12px] md:text-xs font-medium text-emerald-600 bg-emerald-50 px-2 flex w-max mx-auto py-0.5 rounded-full">
                        {product.qty}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <button onClick={() => handleEditProduct(product)} className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-all">
                        <svg
                          className="h-5 w-5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                          />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 md:px-6 py-4 border-t border-slate-100 flex items-center justify-between text-sm bg-slate-50/50">
            <span className="text-slate-500 hidden sm:block">
              Mostrando <span className="font-bold text-slate-900">2</span> de{" "}
              <span className="font-bold text-slate-900">1.842</span>
            </span>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
              <button className="px-3 py-1.5 border border-slate-200 text-slate-400 bg-slate-50 rounded-lg">
                Anterior
              </button>
              <span className="text-xs font-bold sm:hidden">Pág 1/92</span>
              <button className="px-3 py-1.5 border border-slate-200 text-slate-600 bg-white rounded-lg shadow-sm">
                Próxima
              </button>
            </div>
          </div>
        </div>
      </div>

      {isEditingProduct && <>
        <div onClick={() => setIsEditingProduct(false)} className="fixed inset-0 bg-black opacity-15 z-50"/>
        <EditProduct />
      </>}
    </>
  );
};

export default Products;
