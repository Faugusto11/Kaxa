export interface CategoriaModel {
  id_categoria: number;
  codigo_categoria_ml: string | null;
  nome_categoria: string;
  total_atributos?: number;
}

export interface AtributoModel {
  id_atributo: number;
  nome_atributo: string;
  codigo_atributo_ml: string | null;
  id_unidade: number | null;
  nome_unidade: string | null;
  obrigatorio_categoria_atributo?: boolean;
}

export interface UnidadeModel {
  id_unidade: number;
  nome_unidade: string;
}

export interface AtributoInput {
  nome_atributo: string;
  id_atributo?: number | null;
  id_unidade?: number | null;
  variante: boolean;
  obrigatorio: boolean;
}

export interface DependentesModel {
  produtos: { id_produto: number; nome_produto: string; sku_produto: string }[];
  atributos_orfaos: { id_atributo: number; nome_atributo: string }[];
}

export interface CategoriesContextModel {
  allCategories: CategoriaModel[];
  setAllCategories: React.Dispatch<React.SetStateAction<CategoriaModel[]>>;
  adicionarCategoria: (nome: string, atributos: AtributoInput[]) => Promise<void>;
  editarCategoria: (id: number, nome: string, atributos: AtributoInput[]) => Promise<void>;
  deletarCategoria: (id: number, idCategoriaDestino?: number, migracoes?: { id_produto: number; id_categoria_destino: number }[]) => Promise<void>;
  buscarDependentes: (id: number) => Promise<DependentesModel>;
}
