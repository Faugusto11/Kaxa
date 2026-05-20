// shadcn imports
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EllipsisVertical,
  PencilIcon,
  ShareIcon,
  TrashIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { seedProdutos, useProductContext } from "../../Context/ProductContext";
import type { ProductModel } from "../../model/productModel";
import { Plus, Search } from "lucide-react";

const categorias = [
  { id: 1, nome: "Vestido" },
  { id: 2, nome: "Blusa" },

  { id: 3, nome: "Calça" },
  { id: 4, nome: "Saia" },
];

const Products = () => {
  const { allProducts, setActualProduct } = useProductContext();

  const [currentPage, setCurrentPage] = useState(0);
  const [produtosPorPagina, setProdutosPorPagina] = useState("5");

  const offset = currentPage * parseInt(produtosPorPagina);
  const limit = offset + parseInt(produtosPorPagina);

  const [produtosPesquisados, setProdutosPesquisados] = useState<
    ProductModel[]
  >(allProducts);

  useEffect(() => {
    getAllProducts()
  }, [allProducts])

  function getAllProducts() {
    setProdutosPesquisados(allProducts);
  }

  function handleSearchProduct(value: string) {
    const novosProdutos = allProducts.filter((p) =>
      p.nome_produto.toLocaleLowerCase().includes(value.toLocaleLowerCase()),
    );
    setProdutosPesquisados(novosProdutos);

    if (value === "") {
      getAllProducts();
    }
  }

  function handleSearchProductByCategory(value: string) {
    if (value === "todos") {
      setProdutosPesquisados(allProducts);
      return;
    }

    const categoria = categorias.find(
      (c) => c.nome.toLocaleLowerCase() === value.toLocaleLowerCase(),
    );

    const novosProdutos = allProducts.filter(
      (p) => p.id_categoria === categoria?.id,
    );
    setProdutosPesquisados(novosProdutos);
  }

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <header className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
          Gestão de Produtos
        </h1>
        <p className="text-sm md:text-base text-slate-500 mt-1">
          Gerencie seu catálogo centralizado de produtos e estoque.
        </p>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 shrink-0 hover:bg-slate-50 transition-colors">
          <p className="text-xs text-slate-500 font-medium">Total de Itens</p>
          <p className="text-xl md:text-2xl font-bold text-slate-900 mt-2">
            {allProducts.length}
          </p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 shrink-0 hover:bg-slate-50 transition-colors">
          <p className="text-xs text-slate-500 font-medium">
            Produtos Sem Estoque
          </p>
          <p className="text-xl md:text-2xl font-bold text-red-500 mt-2">{allProducts.map((p) => p.quantidade_produto === 0)}</p>
        </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-y-4 gap-x-4 justify-between items-center">
          <div className="relative w-full md:max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-slate-400" />
            </div>
            <input
              onChange={(e) => handleSearchProduct(e.target.value)}
              type="text"
              placeholder="Buscar produto..."
              className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-ring transition-all"
            />
          </div>
          <div className="flex flex-col md:flex-row w-full md:w-auto gap-y-4 gap-x-3 items-stretch md:items-center">
            <Select
              onValueChange={(value) => handleSearchProductByCategory(value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Selecione uma categoria"></SelectValue>
              </SelectTrigger>
              <SelectContent align="start">
                <SelectGroup>
                  <SelectLabel>Categorias</SelectLabel>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="vestido">Vestido</SelectItem>
                  <SelectItem value="blusa">Blusa</SelectItem>
                  <SelectItem value="calça">Calça</SelectItem>
                  <SelectItem value="saia">Saia</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            <Link to={"/produtos/criar"}>
              <Button className="rounded-xl py-5">
                <Plus size={18} />
                Adicionar Produto
              </Button>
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
              {produtosPesquisados?.slice(offset, limit).map((product) => (
                <tr key={product.id_produto} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0">
                        <h3 className="text-[13px] md:text-sm font-semibold text-slate-900 truncate max-w-[120px] md:max-w-[200px]">
                          {product.nome_produto}
                        </h3>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 hidden md:table-cell">
                    <span className="font-mono text-[12px] text-slate-500">
                      {product.sku_produto}
                    </span>
                  </td>
                  <td className="px-4 py-4 hidden lg:table-cell">
                    {categorias.map(
                      (c) =>
                        product.id_categoria === c.id && (
                          <span className="text-[12px] text-slate-500">
                            {c.nome}
                          </span>
                        ),
                    )}
                  </td>
                  <td className="px-4 py-4 text-right">
                    <span className="text-[13px] md:text-sm font-bold text-slate-900">
                      {product.custo_produto}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <span className="text-[12px] md:text-xs font-medium text-emerald-600 bg-emerald-50 px-2 flex w-max mx-auto py-0.5 rounded-full">
                      {product.quantidade_produto}
                    </span>
                  </td>
                  <td className="text-right pr-7">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild className="inline-block">
                        <EllipsisVertical />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuGroup>
                          <Link
                            onClick={() => setActualProduct(product)}
                            to={`editar`}
                          >
                            <DropdownMenuItem className="hover:bg-secondary! text-foreground!">
                              <PencilIcon color="black" />
                              Edit
                            </DropdownMenuItem>
                          </Link>
                          <DropdownMenuItem variant="destructive">
                            <TrashIcon />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-4 md:px-6 py-4 border-t border-slate-100 flex items-center text-sm bg-sidebar">
          <div className="flex items-center justify-between gap-4 w-full">
            <Field orientation="horizontal" className="w-fit">
              <FieldLabel htmlFor="select-rows-per-page">
                Produtos por página
              </FieldLabel>
              <Select
                value={produtosPorPagina}
                onValueChange={(value) => {
                  setProdutosPorPagina(value);
                  setCurrentPage(0);
                }}
              >
                <SelectTrigger className="w-20" id="select-rows-per-page">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="start">
                  <SelectGroup>
                    <SelectItem value="5">5</SelectItem>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Pagination className="mx-0 w-auto">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    className={`${offset === 0 && "hover:none cursor-not-allowed pointer-events-none border-none"} border border-ring cursor-pointer`}
                    onClick={() => {
                      if (currentPage > 0) {
                        setCurrentPage((prev) => prev - 1);
                      }
                    }}
                  />
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext
                    className={`${
                      limit >= (allProducts.length ?? 0) &&
                      "hover:none cursor-not-allowed pointer-events-none border-none"
                    } border border-ring cursor-pointer`}
                    onClick={() => {
                      if (limit < (produtosPesquisados.length ?? 0)) {
                        setCurrentPage((prev) => prev + 1);
                      }
                    }}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Products;
