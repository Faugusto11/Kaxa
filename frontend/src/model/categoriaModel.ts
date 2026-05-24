export interface CategoriaModel {
    codigo_categoria_ml: string,
    nome_categoria: string
}

export interface CategoriesContextModel{
    allCategories: CategoriaModel[],
    setAllCategories: React.Dispatch<React.SetStateAction<CategoriaModel[]>>

}