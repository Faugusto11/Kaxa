export type Anuncio = {
    id_anuncio: number;
    tipo_origem_anuncio: "produto" | "familia" | "importado";
    id_familia: number | null;
    id_produto: number | null;
    codigo_anuncio: string;
    titulo_anuncio: string;
    tipo_anuncio: "classico" | "premium";
    descricao_anuncio: string | null;
    status_anuncio: "rascunho" | "ativo" | "pausado" | "encerrado";
    permalink_anuncio: string | null;
};

export type AnuncioItem = {
    id_anuncio_item: number;
    id_anuncio: number;
    id_produto: number | null;
    codigo_anuncio_item: string;
    nome_anuncio_item: string | null;
    valor_venda_anuncio_item: number;
    quantidade_anuncio_item: number;
    status_anuncio_item: "ativo" | "pausado" | "encerrado";
    atributos_anuncio_item: Record<string, string> | null;
};

export type ImagemAnuncio = {
    id_imagem: number;
    url_imagem: string;
    ordem_exibicao_imagem: number;
};

export type AnuncioComItens = Anuncio & {
    itens: AnuncioItem[];
    // Galeria do anúncio (persistida no item primário; ordem 0 = capa).
    imagens: ImagemAnuncio[];
};

// Payload de edição: campos opcionais do anúncio + itens (variações) a atualizar.
export type EdicaoAnuncioItem = {
    id_anuncio_item: number;
    valor_venda_anuncio_item: number;
    quantidade_anuncio_item: number;
    status_anuncio_item?: "ativo" | "pausado" | "encerrado";
};

// Galeria final desejada, já na ordem (índice = ordem_exibicao_imagem, 0 = capa).
export type EdicaoImagem = {
    url_imagem: string;
    ordem_exibicao_imagem: number;
};

export type EdicaoAnuncio = {
    titulo_anuncio?: string;
    descricao_anuncio?: string | null;
    status_anuncio?: "rascunho" | "ativo" | "pausado" | "encerrado";
    itens?: EdicaoAnuncioItem[];
    imagens?: EdicaoImagem[];
};

export type AnuncioListagem = {
    id_anuncio: number;
    codigo_anuncio: string;
    titulo_anuncio: string;
    tipo_anuncio: "classico" | "premium";
    status_anuncio: "rascunho" | "ativo" | "pausado" | "encerrado";
    permalink_anuncio: string | null;
    tipo_origem_anuncio: "produto" | "familia" | "importado";
    id_familia: number | null;
    nome_familia: string | null;
    id_produto: number | null;
    nome_produto: string | null;
    preco_minimo: number | null;
    preco_maximo: number | null;
    quantidade_total: number;
    total_itens: number;
    total_variacoes: number;
    thumbnail: string | null;
};

export type ResultadoSincronizacao = {
    inseridos: number;
    atualizados: number;
    total: number;
};
