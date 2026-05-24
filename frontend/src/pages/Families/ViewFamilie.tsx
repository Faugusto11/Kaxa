import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Search, Plus, PencilIcon, TrashIcon, ArrowLeft, Image as ImageIcon, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { ProductModel } from "@/model/productModel";
import { useProductContext } from "@/Context/ProductContext";
import type { FamilieModel } from "@/model/familiaModel";
import { useFamiliesContext } from "@/Context/FamiliesContext";

const inputBase =
  "w-full border-[1.5px] rounded-[7px] px-2.5 py-1.5 text-sm font-medium text-[#101828] outline-none transition-all bg-muted hover:bg-muted focus:ring-1 focus:ring-ring focus:bg-white focus:shadow-[0_0_0_3px_rgba(59,130,246,0.08)] border-transparent";

const ViewFamilie = () => {
  const navigate = useNavigate();
  const { id } = useParams();

  const { allProducts } = useProductContext()

  const { allFamilies } = useFamiliesContext()

  const [familia, setFamilia] = useState<FamilieModel>();

  const [products, setProducts] = useState<ProductModel[]>([]);

  const [produtosPesquisados, setProdutoPesquisados] = useState<ProductModel[]>(products);

  const [deleteFamilyModalOpen, setDeleteFamilyModalOpen] = useState(false);

  const [deleteProductModalOpen, setDeleteProductModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<number | null>(null);

  const [editProductModalOpen, setEditProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);

  useEffect(() => {
    const familia = allFamilies.find((f) => f.id_familia === Number(id))
    setFamilia(familia)

    const produtosDaFamilia = allProducts.filter((p) => p.id_familia === Number(id) && p)
    setProducts(produtosDaFamilia)
  }, [])

  useEffect(() => {
    getAllProductsFamilie();
  }, [products]);

  function getAllProductsFamilie() {
    setProdutoPesquisados(products);
  }

  const confirmDeleteFamily = () => {
    setDeleteFamilyModalOpen(false);
    navigate("/familias");
  };

  const confirmDeleteProduct = () => {
    if (productToDelete !== null) {
      allProducts.forEach(p => {
        productToDelete === p.id_produto && (p.id_familia = null)
      });
      setProducts(products.filter((p) => p.id_produto !== productToDelete));
    }
    setDeleteProductModalOpen(false);
    setProductToDelete(null);
  };

  const handleEditClick = (product: any) => {
    setEditingProduct({ ...product });
    setEditProductModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingProduct) {
      setProducts(
        products.map((p) => (p.id_produto === editingProduct.id ? editingProduct : p))
      );
    }
    setEditProductModalOpen(false);
  };

  function handleSearchProduct(value: string) {
    const novasFamilias = products.filter((p) =>
      p.nome_produto.toLocaleLowerCase().includes(value.toLocaleLowerCase()),
    );
    setProdutoPesquisados(novasFamilias);
  }

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <header className="mb-6 md:mb-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link to="/familias">
            <Button variant="outline" size="icon" className="rounded-xl h-10 w-10">
              <ArrowLeft size={18} />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
              Família: {familia?.nome_familia}
            </h1>
            <p className="text-sm md:text-base text-slate-500 mt-1">
              Visualize os produtos vinculados a esta família.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 border-blue-200">
            <PencilIcon size={16} className="mr-2" />
            Editar Família
          </Button>
          <Button
            variant="outline"
            className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
            onClick={() => setDeleteFamilyModalOpen(true)}
          >
            <TrashIcon size={16} className="mr-2" />
            Excluir Família
          </Button>
        </div>
      </header>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 mb-6">
        <div className="flex flex-col lg:flex-row gap-4 justify-between lg:items-end">
          <div className="relative w-full lg:max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-slate-400" />
            </div>
            <input
              onChange={(e) => handleSearchProduct(e.target.value)}
              type="text"
              placeholder="Buscar produto nesta família..."
              className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-ring transition-all"
            />
          </div>

          <div className="flex w-full lg:w-auto gap-3 items-center">
            <Button className="w-full lg:w-auto rounded-xl py-5">
              <Plus size={18} className="mr-2" />
              Adicionar Produto
            </Button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 w-full overflow-hidden">
        <div className="px-4 md:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/40">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Lista de produtos
            </h2>
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-[620px] md:min-w-0">
            <thead className="bg-slate-50/50 border-b border-slate-100">
              <tr>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider w-16">
                  Imagem
                </th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Produto
                </th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">
                  Quantidade
                </th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">
                  Valor
                </th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {produtosPesquisados.map((product) => (
                <tr
                  key={product.id_produto}
                  className="hover:bg-slate-50/50 transition-colors"
                >
                  <td className="px-4 md:px-6 py-4">
                    {/* <div className="h-10 w-10 rounded-md overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
                      {produc ? (
                        <img src={product.imagem} alt={product.nome} className="h-full w-full object-cover" />
                      ) : (
                        <ImageIcon size={20} className="text-slate-400" />
                      )}
                    </div> */}
                  </td>
                  <td className="px-4 md:px-6 py-4">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {product.nome_produto}
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        SKU: {product.sku_produto}
                      </p>
                    </div>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-center">
                    <span className="text-[12px] font-medium text-emerald-600 bg-emerald-50 px-2 flex w-max mx-auto py-0.5 rounded-full">
                      {product.quantidade_produto}
                    </span>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-right">
                    <span className="text-sm font-bold text-slate-900">
                      {product.custo_produto.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </span>
                  </td>
                  <td className="px-4 md:px-6 py-3 text-right">
                    <div className="flex flex-col items-end gap-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50 justify-start"
                        onClick={() => handleEditClick(product)}
                      >
                        <PencilIcon size={14} className="mr-1.5" />
                        <span className="text-[11px] font-medium">Editar</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-red-600 hover:text-red-700 hover:bg-red-50 justify-start"
                        onClick={() => {
                          setProductToDelete(product.id_produto);
                          setDeleteProductModalOpen(true);
                        }}
                      >
                        <TrashIcon size={14} className="mr-1.5" />
                        <span className="text-[11px] font-medium">Excluir</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Nenhum produto cadastrado nesta família.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal - Delete Family */}
      <Dialog open={deleteFamilyModalOpen} onOpenChange={setDeleteFamilyModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-slate-900">
              Confirmar exclusão da Família
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-slate-600">
              Tem certeza que deseja excluir esta família? Esta ação removerá a associação com todos os produtos.
            </p>
          </div>
          <DialogFooter className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={() => setDeleteFamilyModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDeleteFamily}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal - Delete Product */}
      <Dialog open={deleteProductModalOpen} onOpenChange={setDeleteProductModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-slate-900">
              Remover Produto da Família
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-slate-600">
              Deseja remover este produto da família atual? O produto não será excluído do sistema.
            </p>
          </div>
          <DialogFooter className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={() => setDeleteProductModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDeleteProduct}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Remover
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal - Edit Product */}
      <Dialog open={editProductModalOpen} onOpenChange={setEditProductModalOpen}>
        <DialogContent className="max-w-xl rounded-2xl p-0 overflow-hidden gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-primary/10 p-1.5">
                <Package className="size-4 text-primary" />
              </div>
              <DialogTitle className="text-base font-semibold text-[#101828]">
                Detalhes do Produto
              </DialogTitle>
            </div>
          </DialogHeader>

          {editingProduct && (
            <div className="px-6 py-5 space-y-4">
              <div className="flex items-start gap-4 mb-2">
                <div className="h-16 w-16 rounded-md overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0">
                  {editingProduct.imagem ? (
                    <img src={editingProduct.imagem} alt={editingProduct.nome} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex items-center justify-center h-full w-full text-slate-400">
                      <ImageIcon size={24} />
                    </div>
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">
                    Nome do Produto <span className="text-red-400">*</span>
                  </Label>
                  <input
                    className={inputBase}
                    value={editingProduct.nome}
                    onChange={(e) => setEditingProduct({ ...editingProduct, nome: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">
                    SKU <span className="text-red-400">*</span>
                  </Label>
                  <input
                    className={inputBase}
                    value={editingProduct.sku}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">
                    NCM
                  </Label>
                  <input
                    className={`${inputBase} font-mono`}
                    value={editingProduct.ncm}
                    onChange={(e) => setEditingProduct({ ...editingProduct, ncm: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">
                    Quantidade <span className="text-red-400">*</span>
                  </Label>
                  <input
                    className={`${inputBase} text-right`}
                    type="number"
                    value={editingProduct.quantidade}
                    onChange={(e) => setEditingProduct({ ...editingProduct, quantidade: e.target.valueAsNumber })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#374151] uppercase tracking-wide">
                    Custo Unitário <span className="text-red-400">*</span>
                  </Label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#6A7282]">
                      R$
                    </span>
                    <input
                      className={`${inputBase} pl-8 text-right`}
                      type="number"
                      step={0.1}
                      value={editingProduct.valor}
                      onChange={(e) => setEditingProduct({ ...editingProduct, valor: e.target.valueAsNumber })}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="px-6 py-4 border-t border-[#E5E7EB] bg-[#F9FAFB] flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setEditProductModalOpen(false)}
              className="text-[#6A7282] hover:text-[#101828] hover:bg-[#F3F4F6]"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSaveProduct}
              className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
            >
              Salvar Alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ViewFamilie;
