import { db } from "../utils/banco.js";
import {
    buscarAnunciosEmLoteMercadoLivre,
    listarAnunciosMercadoLivre,
    obterTokenAcessoMercadoLivre,
    buscarUsuarioMercadoLivre,
} from "../utils/mercadoLivre.js";
import { AnuncioListagem, ResultadoSincronizacao } from "../models/anuncios.js";

const LOTE_ML = 20;

const normalizarStatusML = (status: string): "ativo" | "pausado" | "encerrado" => {
    if (status === "active") return "ativo";
    if (status === "paused") return "pausado";
    return "encerrado";
};

const normalizarTipoAnuncio = (listingType: string): "classico" | "premium" => {
    return listingType === "gold_special" || listingType === "gold_pro" ? "premium" : "classico";
};

// Converte thumbnail do ML para URL HTTPS em tamanho maior (substitui -I por -O).
const normalizarThumbnailML = (thumbnail: string): string => {
    return thumbnail.replace(/-I\.jpg$/, "-O.jpg").replace(/^http:/, "https:");
};

const sincronizarImagensItem = async (idAnuncioItem: number, urlImagem: string) => {
    // Upsert da imagem principal do item: mantém ordem 0 como thumbnail.
    const existentes = (await db.query(
        `select id_imagem from imagem where id_anuncio_item = ? and ordem_exibicao_imagem = 0`,
        [idAnuncioItem],
    )) as { id_imagem: number }[];

    if (existentes.length > 0) {
        await db.query(
            `update imagem set url_imagem = ? where id_imagem = ?`,
            [urlImagem, existentes[0].id_imagem],
        );
    } else {
        await db.query(
            `insert into imagem (id_anuncio_item, url_imagem, ordem_exibicao_imagem) values (?, ?, 0)`,
            [idAnuncioItem, urlImagem],
        );
    }
};

export const listarAnunciosLocais = async (): Promise<AnuncioListagem[]> => {
    const linhas = (await db.query(
        `select
            a.id_anuncio,
            a.codigo_anuncio,
            a.titulo_anuncio,
            a.tipo_anuncio,
            a.status_anuncio,
            a.permalink_anuncio,
            a.tipo_origem_anuncio,
            a.id_familia,
            f.nome_familia,
            a.id_produto,
            p.nome_produto,
            min(ai.valor_venda_anuncio_item) as preco_minimo,
            coalesce(sum(ai.quantidade_anuncio_item), 0) as quantidade_total,
            (
                select img.url_imagem
                from anuncio_item ai2
                join imagem img on img.id_anuncio_item = ai2.id_anuncio_item
                where ai2.id_anuncio = a.id_anuncio
                order by ai2.id_anuncio_item asc, img.ordem_exibicao_imagem asc
                limit 1
            ) as thumbnail
        from anuncio a
        left join familia f on f.id_familia = a.id_familia
        left join produto p on p.id_produto = a.id_produto
        left join anuncio_item ai on ai.id_anuncio = a.id_anuncio
        group by a.id_anuncio
        order by a.id_anuncio desc`,
    )) as AnuncioListagem[];

    return linhas;
};

export const buscarVinculosDisponiveis = async () => {
    const familias = (await db.query(
        `select id_familia, nome_familia from familia order by nome_familia`,
    )) as { id_familia: number; nome_familia: string }[];

    const produtos = (await db.query(
        `select id_produto, nome_produto, sku_produto from produto where id_familia is null order by nome_produto`,
    )) as { id_produto: number; nome_produto: string; sku_produto: string }[];

    return { familias, produtos };
};

export const vincularAnuncio = async (
    idAnuncio: number,
    tipo: "familia" | "produto" | "desvincular",
    idVinculo: number | null,
) => {
    let resultado: { affectedRows: number | bigint };
    if (tipo === "familia") {
        resultado = (await db.query(
            `update anuncio set id_familia = ?, id_produto = null where id_anuncio = ?`,
            [idVinculo, idAnuncio],
        )) as { affectedRows: number | bigint };
    } else if (tipo === "produto") {
        resultado = (await db.query(
            `update anuncio set id_produto = ?, id_familia = null where id_anuncio = ?`,
            [idVinculo, idAnuncio],
        )) as { affectedRows: number | bigint };
    } else {
        resultado = (await db.query(
            `update anuncio set id_familia = null, id_produto = null where id_anuncio = ?`,
            [idAnuncio],
        )) as { affectedRows: number | bigint };
    }
    if (Number(resultado.affectedRows) === 0) {
        throw { status: 404, message: "Anúncio não encontrado" };
    }
};

export const sincronizarAnunciosML = async (): Promise<ResultadoSincronizacao> => {
    const accessToken = await obterTokenAcessoMercadoLivre();
    const usuario = await buscarUsuarioMercadoLivre(accessToken);
    const resultadoIds = await listarAnunciosMercadoLivre(accessToken, usuario.id);

    const ids: string[] = resultadoIds?.results ?? [];

    if (ids.length === 0) {
        return { inseridos: 0, atualizados: 0, total: 0 };
    }

    let inseridos = 0;
    let atualizados = 0;

    // Processa em lotes de 20 (limite da API do ML)
    for (let i = 0; i < ids.length; i += LOTE_ML) {
        const lote = ids.slice(i, i + LOTE_ML);
        const anuncios = await buscarAnunciosEmLoteMercadoLivre(accessToken, lote);

        for (const anuncio of anuncios) {
            const statusAnuncio = normalizarStatusML(anuncio.status);
            const tipoAnuncio = normalizarTipoAnuncio(anuncio.listing_type_id);
            const thumbnailPrincipal = normalizarThumbnailML(anuncio.thumbnail);

            const existentes = (await db.query(
                `select id_anuncio from anuncio where codigo_anuncio = ?`,
                [anuncio.id],
            )) as { id_anuncio: number }[];

            let idAnuncio: number;

            if (existentes.length > 0) {
                idAnuncio = existentes[0].id_anuncio;
                await db.query(
                    `update anuncio set
                        titulo_anuncio = ?,
                        tipo_anuncio = ?,
                        status_anuncio = ?,
                        permalink_anuncio = ?
                    where id_anuncio = ?`,
                    [anuncio.title, tipoAnuncio, statusAnuncio, anuncio.permalink, idAnuncio],
                );
                atualizados++;
            } else {
                const resultado = (await db.query(
                    `insert into anuncio (
                        tipo_origem_anuncio,
                        id_familia,
                        id_produto,
                        codigo_anuncio,
                        titulo_anuncio,
                        tipo_anuncio,
                        status_anuncio,
                        permalink_anuncio
                    ) values ('importado', null, null, ?, ?, ?, ?, ?)`,
                    [anuncio.id, anuncio.title, tipoAnuncio, statusAnuncio, anuncio.permalink],
                )) as { insertId: number };
                idAnuncio = resultado.insertId;
                inseridos++;
            }

            // Sincroniza os itens (variações ou item único) e suas imagens
            if (anuncio.variations && anuncio.variations.length > 0) {
                for (const variacao of anuncio.variations) {
                    const codigoItem = `${anuncio.id}-VAR-${variacao.id}`;
                    const nomeItem = variacao.attribute_combinations
                        .map((a) => `${a.name}: ${a.value_name}`)
                        .join(" / ");

                    const resultadoItem = (await db.query(
                        `insert into anuncio_item (
                            id_anuncio, id_produto, codigo_anuncio_item, nome_anuncio_item,
                            valor_venda_anuncio_item, quantidade_anuncio_item, status_anuncio_item
                        ) values (?, null, ?, ?, ?, ?, ?)
                        on duplicate key update
                            nome_anuncio_item = values(nome_anuncio_item),
                            valor_venda_anuncio_item = values(valor_venda_anuncio_item),
                            quantidade_anuncio_item = values(quantidade_anuncio_item),
                            status_anuncio_item = values(status_anuncio_item)`,
                        [idAnuncio, codigoItem, nomeItem, variacao.price, variacao.available_quantity, statusAnuncio],
                    )) as { insertId: number; affectedRows: number };

                    const idAnuncioItem = resultadoItem.insertId || (await db.query(
                        `select id_anuncio_item from anuncio_item where id_anuncio = ? and codigo_anuncio_item = ?`,
                        [idAnuncio, codigoItem],
                    ) as { id_anuncio_item: number }[])[0]?.id_anuncio_item;

                    if (idAnuncioItem) {
                        await sincronizarImagensItem(idAnuncioItem, thumbnailPrincipal);
                    }
                }
            } else {
                const codigoItem = `${anuncio.id}-UNICO`;

                const resultadoItem = (await db.query(
                    `insert into anuncio_item (
                        id_anuncio, id_produto, codigo_anuncio_item, nome_anuncio_item,
                        valor_venda_anuncio_item, quantidade_anuncio_item, status_anuncio_item
                    ) values (?, null, ?, null, ?, ?, ?)
                    on duplicate key update
                        valor_venda_anuncio_item = values(valor_venda_anuncio_item),
                        quantidade_anuncio_item = values(quantidade_anuncio_item),
                        status_anuncio_item = values(status_anuncio_item)`,
                    [idAnuncio, codigoItem, anuncio.price, anuncio.available_quantity, statusAnuncio],
                )) as { insertId: number };

                const idAnuncioItem = resultadoItem.insertId || (await db.query(
                    `select id_anuncio_item from anuncio_item where id_anuncio = ? and codigo_anuncio_item = ?`,
                    [idAnuncio, codigoItem],
                ) as { id_anuncio_item: number }[])[0]?.id_anuncio_item;

                if (idAnuncioItem) {
                    await sincronizarImagensItem(idAnuncioItem, thumbnailPrincipal);
                }
            }
        }
    }

    return { inseridos, atualizados, total: inseridos + atualizados };
};
