import type { ProductModel } from "./productModel";
import type { FamilieModel } from "./familiaModel";

export interface AnuncioModel {
  id_anuncio: number;
  id_familia: number;
  codigo_anuncio: string;
  titulo_anuncio: string;
  tipo_anuncio: "classico" | "premium";
  descricao_anuncio: string;
  status_anuncio: "rascunho" | "ativo" | "pausado" | "em_analise" | "encerrado";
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

export type StatusAnuncio = "rascunho" | "ativo" | "pausado" | "em_analise" | "encerrado";

export interface ImagemAnuncioModel {
  id_imagem: number;
  url_imagem: string;
  ordem_exibicao_imagem: number;
}

// Galeria própria do item: no Mercado Livre cada MLB (variação/membro de família) tem seu próprio
// array de pictures — o anúncio em si não tem imagens, quem tem são as variações.
export interface AnuncioItemDetalhe {
  id_anuncio_item: number;
  // Produto do cadastro que originou a variação. Null em anúncio importado, que não tem produto
  // vinculado — a ficha dele só existe no Mercado Livre.
  id_produto: number | null;
  codigo_anuncio_item: string;
  nome_anuncio_item: string | null;
  valor_venda_anuncio_item: number;
  quantidade_anuncio_item: number;
  status_anuncio_item: "ativo" | "pausado" | "encerrado";
  atributos_anuncio_item: Record<string, string> | null;
  // Ficha que o Mercado Livre tem deste anúncio (só leitura). Vem do multiget do detalhe.
  atributos_ml?: { id: string; nome: string; valor: string }[];
  imagens: ImagemAnuncioModel[];
  // Link público do MLB (como o comprador vê no Mercado Livre). Null em item ainda não publicado.
  permalink_anuncio_item: string | null;
  // Tabela de medidas com que o item foi publicado. Null fora de categoria de moda.
  codigo_grade_ml?: string | null;
  codigo_linha_grade_ml?: string | null;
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
  // true quando o anúncio (ou algum MLB membro, em anúncio de família) já teve venda no ML — o ML
  // congela title, condition e buying_mode a partir da primeira venda, mas o family_name (nome do
  // grupo) continua editável pela página da família.
  possui_venda_anuncio: boolean;
  // Em anúncio de família: membros caídos em famílias User Product diferentes no ML (o ML
  // não agrupa itens com atributos fixos divergentes) — cada família rende uma página de variação
  // própria lá, e o grupo aparece "quebrado" no site do ML mesmo estando inteiro aqui.
  familias_separadas_ml?: boolean;
}

export interface EdicaoAnuncioModel {
  titulo_anuncio?: string;
  descricao_anuncio?: string | null;
  status_anuncio?: StatusAnuncio;
  // Tabela de medidas do anúncio. Trocar a tabela troca o id da linha de cada variação: por isso
  // cada item da edição traz a linha correspondente da nova tabela.
  codigo_grade_ml?: string | null;
  itens?: {
    id_anuncio_item: number;
    valor_venda_anuncio_item: number;
    quantidade_anuncio_item: number;
    status_anuncio_item?: "ativo" | "pausado" | "encerrado";
    imagens?: { url_imagem: string; ordem_exibicao_imagem: number }[];
    // Atributos de variação deste item (cor, tamanho...), por id_atributo local. Vão ao ML antes
    // de serem gravados no produto: se o ML recusar, nada muda aqui.
    atributos_variacao?: { id_atributo: number; valor: string }[];
    // Linha da tabela de medidas do novo tamanho (quando o tamanho muda).
    codigo_linha_grade_ml?: string | null;
  }[];
}

// Um PUT no ML pode voltar 200 e ainda assim não ter aplicado tudo (ex.: preço recusado por
// automação de preços ativa no anúncio). Esses avisos vêm junto da resposta e precisam ser
// mostrados — senão a tela diz "salvo com sucesso" para algo que o ML não gravou.
export interface ResultadoEdicaoAnuncioModel {
  anuncio: AnuncioDetalheModel;
  avisos: string[];
}

// ── Tabela de medidas (guia de tamanhos) ──
//
// Em categoria de moda o Mercado Livre só publica com uma tabela de medidas da conta: o anúncio
// aponta para a tabela (SIZE_GRID_ID) e cada variação para a linha do seu tamanho
// (SIZE_GRID_ROW_ID). GET /api/anuncios/grades diz se a categoria exige e o que a conta já tem.

export interface LinhaGradeModel {
  codigo_linha_grade_ml: string;
  tamanho: string | null;
  descricao: string | null;
}

export interface GradeAnuncioModel {
  codigo_grade_ml: string;
  nome_grade: string;
  linhas: LinhaGradeModel[];
}

export interface SituacaoGradeModel {
  exige_grade: boolean;
  dominio_ml: string | null;
  // Atributos que o Mercado Livre usa para filtrar as tabelas (Marca, Gênero...), com o valor que
  // está no produto. Os que estiverem em branco aparecem em filtros_faltando e impedem a busca.
  filtros: { codigo_atributo_ml: string; nome_atributo: string; valor: string }[];
  filtros_faltando: string[];
  grades: GradeAnuncioModel[];
  // Tabela usada da última vez nesta modelagem (família, ou o próprio produto quando avulso). Vem
  // null quando não há histórico ou quando a tabela preferida não existe mais na conta do ML.
  grade_preferida: { codigo_grade_ml: string; origem: "familia" | "produto" } | null;
}

// Modelo do formulário de criação de tabela, lido da ficha do domínio no Mercado Livre: quais
// colunas de medida existem, quais são obrigatórias e que valores o atributo que separa as tabelas
// (o gênero) aceita. Muda de domínio para domínio — calça e camisa não medem as mesmas coisas.
export interface ColunaGradeModel {
  codigo_atributo_ml: string;
  nome_atributo: string;
  rotulo: string;
  obrigatorio: boolean;
  tipo_medida: string | null;
  unidade: string | null;
  // Lista fechada de valores, quando o Mercado Livre só aceita os dele (as "Equivalências").
  valores: string[];
}

export interface ModeloGradeModel {
  dominio_ml: string;
  atributo_template: { codigo_atributo_ml: string; nome_atributo: string; valores: string[] } | null;
  coluna_tamanho: ColunaGradeModel | null;
  colunas_medida: ColunaGradeModel[];
  // Colunas de lista obrigatórias em cada linha (FILTRABLE_SIZE, "Equivalências"): o Mercado Livre
  // recusa a tabela sem elas, mesmo marcando-as como read_only na ficha.
  colunas_lista: ColunaGradeModel[];
}

export interface TabelasMedidasModel {
  dominio_ml: string;
  grades: (GradeAnuncioModel & { valor_template: string })[];
  modelo: ModeloGradeModel;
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
  // Tabela de medidas escolhida (SIZE_GRID_ID). Só existe em categoria de moda, onde o Mercado
  // Livre recusa a publicação sem ela.
  codigo_grade_ml?: string | null;
}

export interface CriacaoAnuncioProdutoModel extends CriacaoAnuncioBaseModel {
  tipo_origem_anuncio: "produto";
  id_produto: number;
  valor_venda_anuncio_item: number;
  quantidade_anuncio_item: number;
  // Linha da tabela correspondente ao tamanho (SIZE_GRID_ROW_ID, "<grade>:<n>").
  codigo_linha_grade_ml?: string | null;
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
    codigo_linha_grade_ml?: string | null;
  }[];
  // Confirmado na conferência da família: atributos fixos diferem e o usuário aceitou que no ML
  // os produtos fiquem em anúncios separados.
  permitir_variacoes_separadas?: boolean;
}

export type CriacaoAnuncioModel = CriacaoAnuncioProdutoModel | CriacaoAnuncioFamiliaModel;

// Exclusão de anúncio encerrado. Com venda registrada ele sai de vez no Mercado Livre e é
// ARQUIVADO no sistema: some da listagem, e o que dele resta só aparece no financeiro, amarrado
// à venda — venda_item aponta para anuncio_item, então a linha não pode sair do banco de verdade.
export interface ResultadoExclusaoAnuncioModel {
  arquivadoLocal: boolean;
  vendas: number;
}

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
  // Sub-etapa de "Dados do Produto" no cadastro de família: índice da variação na tela.
  variacaoAtual: number;
  setVariacaoAtual: React.Dispatch<React.SetStateAction<number>>;
  selecaoCriacao: SelecaoCriacaoAnuncio | null;
  setSelecaoCriacao: React.Dispatch<React.SetStateAction<SelecaoCriacaoAnuncio | null>>;
  dadosCriacao: CriacaoAnuncioModel | null;
  setDadosCriacao: React.Dispatch<React.SetStateAction<CriacaoAnuncioModel | null>>;
  resetCriacao: () => void;
  anuncioCriado: AnuncioDetalheModel | null;
  buscarDetalheAnuncio: (id: number | string) => Promise<AnuncioDetalheModel>;
  editarAnuncio: (id: number | string, dados: EdicaoAnuncioModel) => Promise<ResultadoEdicaoAnuncioModel>;
  criarAnuncio: (dados: CriacaoAnuncioModel) => Promise<ResultadoCriacaoAnuncioModel>;
  // Roda no Mercado Livre a mesma validação da publicação, sem criar nada. Devolve os avisos
  // (coisas que o ML mudaria por conta própria) e lança quando o anúncio seria recusado.
  validarAnuncio: (dados: CriacaoAnuncioModel) => Promise<string[]>;
  // true quando o backend está em modo homologação: criar anúncio só valida no ML, sem publicar.
  modoHomologacao: boolean;
  atualizarModoHomologacao: () => Promise<void>;
  alterarStatusAnuncio: (id: number, status: "ativo" | "pausado" | "encerrado") => Promise<string[]>;
  excluirAnuncio: (id: number) => Promise<ResultadoExclusaoAnuncioModel>;
  enviarImagemAnuncio: (arquivo: File) => Promise<{ id: string; url: string }>;
}
