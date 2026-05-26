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
            min(ai.valor_venda_anuncio_item) as preco_minimo,
            coalesce(sum(ai.quantidade_anuncio_item), 0) as quantidade_total
        from anuncio a
        left join anuncio_item ai on ai.id_anuncio = a.id_anuncio
        group by a.id_anuncio
        order by a.id_anuncio desc`,
    )) as AnuncioListagem[];

    return linhas;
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

            // Sincroniza os itens (variações ou item único)
            if (anuncio.variations && anuncio.variations.length > 0) {
                for (const variacao of anuncio.variations) {
                    const codigoItem = `${anuncio.id}-VAR-${variacao.id}`;
                    const nomeItem = variacao.attribute_combinations
                        .map((a) => `${a.name}: ${a.value_name}`)
                        .join(" / ");

                    await db.query(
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
                    );
                }
            } else {
                const codigoItem = `${anuncio.id}-UNICO`;
                await db.query(
                    `insert into anuncio_item (
                        id_anuncio, id_produto, codigo_anuncio_item, nome_anuncio_item,
                        valor_venda_anuncio_item, quantidade_anuncio_item, status_anuncio_item
                    ) values (?, null, ?, null, ?, ?, ?)
                    on duplicate key update
                        valor_venda_anuncio_item = values(valor_venda_anuncio_item),
                        quantidade_anuncio_item = values(quantidade_anuncio_item),
                        status_anuncio_item = values(status_anuncio_item)`,
                    [idAnuncio, codigoItem, anuncio.price, anuncio.available_quantity, statusAnuncio],
                );
            }
        }
    }

    return { inseridos, atualizados, total: inseridos + atualizados };
};
