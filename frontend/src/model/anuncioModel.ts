import type { ProductModel } from "./productModel";
import type { FamilieModel } from "./familiaModel";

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

export interface ImagemAnuncioModel {
  id_imagem: number;
  url_imagem: string;
  ordem_exibicao_imagem: number;
}

// Galeria própria do item: no Mercado Livre cada MLB (variação/membro de família) tem seu próprio
// array de pictures — o anúncio em si não tem imagens, quem tem são as variações.
export interface AnuncioItemDetalhe {
  id_anuncio_item: number;
  codigo_anuncio_item: string;
  nome_anuncio_item: string | null;
  valor_venda_anuncio_item: number;
  quantidade_anuncio_item: number;
  status_anuncio_item: "ativo" | "pausado" | "encerrado";
  atributos_anuncio_item: Record<string, string> | null;
  imagens: ImagemAnuncioModel[];
  // Link público do MLB (como o comprador vê no Mercado Livre). Null em item ainda não publicado.
  permalink_anuncio_item: string | null;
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
  // true quando o anúncio (ou algum MLB membro, em anúncio de família) já teve venda no ML —
  // a partir da primeira venda o título não pode mais ser alterado (regra do próprio Mercado Livre).
  possui_venda_anuncio: boolean;
}

export interface EdicaoAnuncioModel {
  titulo_anuncio?: string;
  descricao_anuncio?: string | null;
  status_anuncio?: StatusAnuncio;
  itens?: {
    id_anuncio_item: number;
    valor_venda_anuncio_item: number;
    quantidade_anuncio_item: number;
    status_anuncio_item?: "ativo" | "pausado" | "encerrado";
    imagens?: { url_imagem: string; ordem_exibicao_imagem: number }[];
  }[];
}

// Um PUT no ML pode voltar 200 e ainda assim não ter aplicado tudo (ex.: preço recusado por
// automação de preços ativa no anúncio). Esses avisos vêm junto da resposta e precisam ser
// mostrados — senão a tela diz "salvo com sucesso" para algo que o ML não gravou.
export interface ResultadoEdicaoAnuncioModel {
  anuncio: AnuncioDetalheModel;
  avisos: string[];
}

// ── Criação de anúncio (wizard /anuncios/criar) ──

export interface AtributoProdutoMLModel {
  id_atributo: number;
  nome_atributo: string;
  codigo_atributo_ml: string | null;
  valor: string;
}

// Produto-membro de uma família, já com os atributos preenchidos (usado para saber o que varia
// entre membros e o que falta preencher antes de publicar).
export interface ProdutoFamiliaModel extends ProductModel {
  atributos: AtributoProdutoMLModel[];
}

export interface FamiliaDetalheModel {
  familia: FamilieModel;
  produtos: ProdutoFamiliaModel[];
}

export type SelecaoCriacaoAnuncio =
  | { tipo: "produto"; produto: ProductModel }
  | { tipo: "familia"; familia: FamiliaDetalheModel };

export interface CriacaoImagemModel {
  url_imagem: string;
  ordem_exibicao_imagem: number;
}

interface CriacaoAnuncioBaseModel {
  titulo_anuncio: string;
  descricao_anuncio?: string;
  tipo_anuncio: "classico" | "premium";
  imagens: CriacaoImagemModel[];
}

export interface CriacaoAnuncioProdutoModel extends CriacaoAnuncioBaseModel {
  tipo_origem_anuncio: "produto";
  id_produto: number;
  valor_venda_anuncio_item: number;
  quantidade_anuncio_item: number;
}

export interface CriacaoAnuncioFamiliaModel extends CriacaoAnuncioBaseModel {
  tipo_origem_anuncio: "familia";
  id_familia: number;
  // `imagens` por item são as fotos só daquela variação — cada uma é um anúncio próprio no ML, com
  // galeria própria. Vazio significa herdar as imagens comuns do anúncio.
  itens: {
    id_produto: number;
    valor_venda_anuncio_item: number;
    quantidade_anuncio_item: number;
    imagens?: CriacaoImagemModel[];
  }[];
}

export type CriacaoAnuncioModel = CriacaoAnuncioProdutoModel | CriacaoAnuncioFamiliaModel;

// Criação em modo homologação não produz anúncio: o ML só confirma que o payload passaria.
// `avisos` são as causas de tipo "warning" do POST /items/validate: não impediram a publicação,
// mas dizem o que o Mercado Livre mudou por conta própria.
export type ResultadoCriacaoAnuncioModel =
  | (AnuncioDetalheModel & { avisos?: string[] })
  | { homologacao: true; mensagem: string };

export interface AnunciosContextModel {
  allAnuncios: AnuncioModel[];
  setAllAnuncios: React.Dispatch<React.SetStateAction<AnuncioModel[]>>;
  currentStep: number;
  setCurrentStep: React.Dispatch<React.SetStateAction<number>>;
  selecaoCriacao: SelecaoCriacaoAnuncio | null;
  setSelecaoCriacao: React.Dispatch<React.SetStateAction<SelecaoCriacaoAnuncio | null>>;
  dadosCriacao: CriacaoAnuncioModel | null;
  setDadosCriacao: React.Dispatch<React.SetStateAction<CriacaoAnuncioModel | null>>;
  resetCriacao: () => void;
  anuncioCriado: AnuncioDetalheModel | null;
  buscarDetalheAnuncio: (id: number | string) => Promise<AnuncioDetalheModel>;
  editarAnuncio: (id: number | string, dados: EdicaoAnuncioModel) => Promise<ResultadoEdicaoAnuncioModel>;
  criarAnuncio: (dados: CriacaoAnuncioModel) => Promise<ResultadoCriacaoAnuncioModel>;
  // true quando o backend está em modo homologação: criar anúncio só valida no ML, sem publicar.
  modoHomologacao: boolean;
  alterarStatusAnuncio: (id: number, status: "ativo" | "pausado" | "encerrado") => Promise<string[]>;
  excluirAnuncio: (id: number) => Promise<void>;
  enviarImagemAnuncio: (arquivo: File) => Promise<{ id: string; url: string }>;
}
