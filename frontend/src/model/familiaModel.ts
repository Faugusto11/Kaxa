export interface FamilieModel {
  id_familia: number;
  nome_familia: string;
  total_produtos: number;
  total_estoque: number;
}

export interface FamiliesContextModel {
  setAllFamilies: React.Dispatch<React.SetStateAction<FamilieModel[]>>;
  allFamilies: FamilieModel[];
  carregando: boolean;
  adicionarFamilia: (nomeFamilia: string, idsProdutos: number[]) => Promise<void>;
  deletarFamilia: (id: number) => Promise<void>;
}
