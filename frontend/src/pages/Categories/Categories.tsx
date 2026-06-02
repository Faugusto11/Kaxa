import { ChevronDown, Plus, Search, SlidersHorizontal, Tag } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useCategorieContext } from "@/Context/CategoriesContext";
import { useEffect, useState } from "react";

const Categories = () => {

  const { allCategories } = useCategorieContext()

  const [categoriasPesquisadas, setCategoriasPesquisadas] = useState(allCategories);

  useEffect(() => {
      getAllCategories()
    }, [allCategories])
  
    function getAllCategories() {
      setCategoriasPesquisadas(allCategories);
    }
  
    function handleSearchCategorie(value: string) {
      const novosProdutos = allCategories.filter((c) =>
        c.nome_categoria.toLocaleLowerCase().includes(value.toLocaleLowerCase()),
      );
      setCategoriasPesquisadas(novosProdutos);
  
      if (value === "") {
        getAllCategories();
      }
    }

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <header className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
          Categorias e Atributos
        </h1>
        <p className="text-sm md:text-base text-slate-500 mt-1">
          Visualize as categorias utilizadas no catalogo e seus atributos de
          cadastro.
        </p>
      </header>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 mb-6">
        <div className="flex flex-col lg:flex-row gap-4 justify-between lg:items-end">
          <div className="relative w-full lg:max-w-2xl">
            <label
              htmlFor="category-search"
              className="block text-sm font-semibold text-slate-700 mb-2"
            >
              Pesquisar
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-slate-400" />
              </div>
              <input
                onChange={(e) => handleSearchCategorie(e.target.value)}
                id="category-search"
                type="text"
                placeholder="Buscar por nome ou ID..."
                className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-ring transition-all"
              />
            </div>
          </div>

          <div className="flex w-full lg:w-auto gap-3 items-center">
            {/* <Button
              variant="outline"
              className="flex-1 lg:flex-none rounded-xl py-5"
            >
              <SlidersHorizontal size={18} />
              Filtrar
            </Button> */}
            <Button className="flex-1 lg:flex-none rounded-xl py-5">
              <Plus size={18} />
              Nova Categoria
            </Button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 w-full overflow-hidden">
        <div className="px-4 md:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/40">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Lista de categorias
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Nome, ID e quantidade de atributos cadastrados.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-[620px] md:min-w-0">
            <thead className="bg-slate-50/50 border-b border-slate-100">
              <tr>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Categoria
                </th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  ID
                </th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">
                  Atributos
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categoriasPesquisadas.map((category, index) => (
                <tr
                  key={index}
                  className="hover:bg-slate-50/50 transition-colors"
                >
                  <td className="px-4 md:px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                        <Tag size={18} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {category.nome_categoria}
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Categoria Mercado Livre
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 md:px-6 py-4">
                    <span className="font-mono text-[12px] text-slate-500 bg-slate-50 px-2 py-1 rounded">
                      {category.codigo_categoria_ml}
                    </span>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-center">
                    <span className="text-[12px] font-medium text-slate-600">
                      {/* {category} atributos */}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Categories;
