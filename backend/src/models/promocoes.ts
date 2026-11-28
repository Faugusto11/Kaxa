// Campanhas e promoções do Mercado Livre (#51). Ver services/promocoes.ts.

// Campanhas desligadas por enquanto: tela, rotas, webhook e varredura dependem desta chave. O código
// e a tabela promocao_anuncio continuam, para a funcionalidade ser retomada depois.
export const CAMPANHAS_ATIVAS = false;

export type StatusPromocao = "candidato" | "programado" | "ativo";

// Uma linha de promocao_anuncio, já com o custo do produto vinculado para a tela avaliar a margem.
export type PromocaoLocal = {
    codigo_item_ml: string;
    id_anuncio: number;
    titulo_anuncio: string;
    tipo: string;
    codigo_campanha: string;
    nome: string | null;
    status: StatusPromocao;
    preco_original: number | null;
    preco_promocional: number | null;
    preco_minimo: number | null;
    preco_maximo: number | null;
    preco_sugerido: number | null;
    codigo_oferta: string | null;
    inicio: Date | string | null;
    fim: Date | string | null;
    custo: number | null;
};

export type ItemCampanhaPromocao = {
    codigo_item_ml: string;
    // Null quando o item da campanha não existe no sistema (anúncio nunca sincronizado).
    id_anuncio: number | null;
    titulo_anuncio: string | null;
    status: StatusPromocao;
    preco_original: number | null;
    preco_promocional: number | null;
    preco_minimo: number | null;
    preco_maximo: number | null;
    preco_sugerido: number | null;
    codigo_oferta: string | null;
    custo: number | null;
    // Oferta relâmpago: faixa de unidades que o ML aceita reservar (convite) ou quantas foram
    // reservadas (depois da adesão). Null nos outros tipos.
    estoque_minimo: number | null;
    estoque_maximo: number | null;
    estoque_reservado: number | null;
    // Quantidade anunciada do item no sistema: teto da reserva, já que o ML não reserva o que não há.
    quantidade_anunciada: number | null;
};

export type CampanhaPromocao = {
    codigo: string;
    tipo: string;
    nome: string | null;
    // Como o ML devolve (started, pending...): a campanha em si não vai para o banco.
    status: string;
    inicio: string | null;
    fim: string | null;
    prazo_adesao: string | null;
    itens: ItemCampanhaPromocao[];
};

export type ItemAnuncioPromocao = {
    codigo_item_ml: string;
    nome: string | null;
    preco: number | null;
    custo: number | null;
    promocoes: PromocaoLocal[];
};

export type DescontoProprio = {
    preco_promocional: number;
    // Datas "AAAA-MM-DD".
    inicio: string;
    fim: string;
    confirmar_margem_negativa?: boolean;
};

export type AdesaoCampanha = {
    codigo_campanha: string;
    tipo: string;
    // Ausente nas campanhas de oferta pronta, em que o preço vem do próprio convite.
    preco_promocional?: number;
    // Só em oferta relâmpago: unidades reservadas para a oferta, dentro da faixa do convite.
    estoque?: number;
    confirmar_margem_negativa?: boolean;
};
