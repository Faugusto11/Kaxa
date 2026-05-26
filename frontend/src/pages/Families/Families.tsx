import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Eye, TrashIcon, Tag } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useFamiliesContext } from "@/Context/FamiliesContext";
import type { FamilieModel } from "@/model/familiaModel";

const Families = () => {
  const { allFamilies, deletarFamilia } = useFamiliesContext();

  const [familiasPesquisadas, setFamiliasPesquisadas] =
    useState<FamilieModel[]>(allFamilies);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [familyToDelete, setFamilyToDelete] = useState<number | null>(null);

  useEffect(() => {
    getAllFamilies();
  }, [allFamilies]);

  function getAllFamilies() {
    setFamiliasPesquisadas(allFamilies);
  }

  const confirmDelete = async () => {
    if (familyToDelete !== null) {
      try {
        await deletarFamilia(familyToDelete);
        toast.success("Família excluída com sucesso.");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao excluir família.");
      }
    }
    setDeleteModalOpen(false);
    setFamilyToDelete(null);
  };

  function handleSearchFamilie(value: string) {
    const novasFamilias = allFamilies.filter((p) =>
      p.nome_familia.toLocaleLowerCase().includes(value.toLocaleLowerCase()),
    );
    setFamiliasPesquisadas(novasFamilias);
  }

  return (
    <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">
      <header className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
          Famílias
        </h1>
        <p className="text-sm md:text-base text-slate-500 mt-1">
          Gerencie as famílias de produtos do seu catálogo.
        </p>
      </header>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 mb-6">
        <div className="flex flex-col lg:flex-row gap-4 justify-between lg:items-end">
          <div className="relative w-full lg:max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-slate-400" />
            </div>
            <input
              onChange={(e) => handleSearchFamilie(e.target.value)}
              type="text"
              placeholder="Buscar família..."
              className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-ring transition-all"
            />
          </div>

          <div className="flex w-full lg:w-auto gap-3 items-center">
            <Link to="/familias/criar" className="w-full lg:w-auto">
              <Button className="w-full rounded-xl py-5">
                <Plus size={18} className="mr-2" />
                Nova Família
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 w-full overflow-hidden">
        <div className="px-4 md:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/40">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Lista de famílias
            </h2>
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-155 md:min-w-0">
            <thead className="bg-slate-50/50 border-b border-slate-100">
              <tr>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Família
                </th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">
                  Produtos
                </th>
                <th className="px-4 md:px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {familiasPesquisadas.map((family) => (
                <tr
                  key={family.id_familia}
                  className="hover:bg-slate-50/50 transition-colors"
                >
                  <td className="px-4 md:px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                        <Tag size={18} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {family.nome_familia}
                        </h3>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-center">
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-[12px] font-semibold text-slate-700">
                        {family.total_produtos} {family.total_produtos === 1 ? "produto" : "produtos"}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {Number(family.total_estoque)} em estoque
                      </span>
                    </div>
                  </td>
                  <td className="px-4 md:px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <Link to={`/familias/view/${family.id_familia}`}>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 border-blue-200"
                        >
                          <Eye size={16} />
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                        onClick={() => {
                          setFamilyToDelete(family.id_familia);
                          setDeleteModalOpen(true);
                        }}
                      >
                        <TrashIcon size={16} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {allFamilies.length === 0 && (
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Nenhuma família encontrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-slate-900">
              Confirmar exclusão
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-slate-600">
              Tem certeza que deseja excluir esta família? Esta ação não pode
              ser desfeita.
            </p>
          </div>
          <DialogFooter className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setDeleteModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Families;
