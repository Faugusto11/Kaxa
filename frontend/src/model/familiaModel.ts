export interface FamilieModel {
  id_familia: number;
  nome_familia: string;
}

export interface FamiliesContextModel {
  setAllFamilies: React.Dispatch<React.SetStateAction<FamilieModel[]>>;
  allFamilies: FamilieModel[],
  adicionarFamilia: (e: React.FormEvent<Element>) => void,
  setNomeFamilia: React.Dispatch<React.SetStateAction<string>>,
  nomeFamilia: string,
  deletarFamilia: (id: number) => void 
}
