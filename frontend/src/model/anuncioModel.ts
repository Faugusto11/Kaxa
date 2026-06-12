export interface AnuncioModel {
  id_anuncio: number;
  id_familia: number;
  codigo_anuncio: string;
  titulo_anuncio: string;
  tipo_anuncio: "classico" | "premium";
  descricao_anuncio: string;
  status_anuncio: "rascunho" | "ativo" | "pausado" | "encerrado";
  permalink_anuncio: string;
}

export interface AnuncioItemModel {
  id_anuncio_item: number;
  id_anuncio: number;
  id_produto: number;
  codigo_anuncio_item: string;
  nome_anuncio_item: string;
  valor_venda_anuncio_item: number;
  quantidade_anuncio_item: number;
  status_anuncio_item: "ativo" | "pausado" | "encerrado";
  atributos_anuncio_item: JSON;
}

export interface Imagem {
  id_imagem: number;
  id_anuncio_item: number;
  url_imagem: string;
  ordem_exibicao_imagem: number;
}

export type StatusAnuncio = "rascunho" | "ativo" | "pausado" | "encerrado";

export interface AnuncioItemDetalhe {
  id_anuncio_item: number;
  codigo_anuncio_item: string;
  nome_anuncio_item: string | null;
  valor_venda_anuncio_item: number;
  quantidade_anuncio_item: number;
  status_anuncio_item: "ativo" | "pausado" | "encerrado";
  thumbnail: string | null;
}

export interface ImagemAnuncioModel {
  id_imagem: number;
  url_imagem: string;
  ordem_exibicao_imagem: number;
}

export interface AnuncioDetalheModel {
  id_anuncio: number;
  tipo_origem_anuncio: "produto" | "familia" | "importado";
  codigo_anuncio: string;
  titulo_anuncio: string;
  tipo_anuncio: "classico" | "premium";
  descricao_anuncio: string | null;
  status_anuncio: StatusAnuncio;
  permalink_anuncio: string | null;
  itens: AnuncioItemDetalhe[];
  imagens: ImagemAnuncioModel[];
}

export interface EdicaoAnuncioModel {
  titulo_anuncio?: string;
  descricao_anuncio?: string | null;
  status_anuncio?: StatusAnuncio;
  itens?: {
    id_anuncio_item: number;
    valor_venda_anuncio_item: number;
    quantidade_anuncio_item: number;
  }[];
  imagens?: { url_imagem: string; ordem_exibicao_imagem: number }[];
}

export interface AnunciosContextModel {
  allAnuncios: AnuncioModel[];
  setAllAnuncios: React.Dispatch<React.SetStateAction<AnuncioModel[]>>;
  currentStep: number;
  setCurrentStep: React.Dispatch<React.SetStateAction<number>>;
  setAnuncioSelecionado: React.Dispatch<
    React.SetStateAction<AnuncioModel | undefined>
  >;
  anuncioSelecionado: AnuncioModel | undefined;
  buscarDetalheAnuncio: (id: number | string) => Promise<AnuncioDetalheModel>;
  editarAnuncio: (id: number | string, dados: EdicaoAnuncioModel) => Promise<AnuncioDetalheModel>;
  alterarStatusAnuncio: (id: number, status: "ativo" | "pausado" | "encerrado") => Promise<void>;
  enviarImagemAnuncio: (arquivo: File) => Promise<{ id: string; url: string }>;
}
