import { db } from "../utils/banco.js";
import {
    atualizarAnuncioMercadoLivre,
    atualizarDescricaoMercadoLivre,
    buscarAnunciosEmLoteMercadoLivre,
    listarAnunciosMercadoLivre,
    obterTokenAcessoMercadoLivre,
    buscarUsuarioMercadoLivre,
} from "../utils/mercadoLivre.js";
import { Anuncio, AnuncioComItens, AnuncioItem, AnuncioListagem, EdicaoAnuncio, ImagemAnuncio, ResultadoSincronizacao } from "../models/anuncios.js";

const LOTE_ML = 20;

const normalizarStatusML = (status: string): "ativo" | "pausado" | "encerrado" => {
    if (status === "active") return "ativo";
    if (status === "paused") return "pausado";
    return "encerrado";
};

// Mapeia status local para o valor aceito pela API do ML (lowercase, case sensitive).
const STATUS_LOCAL_PARA_ML: Record<"ativo" | "pausado" | "encerrado", "active" | "paused" | "closed"> = {
    ativo: "active",
    pausado: "paused",
    encerrado: "closed",
};

// O id de variação do ML fica embutido em codigo_anuncio_item como "{MLB}-VAR-{id}".
// Itens sem variação usam o sufixo "-UNICO" e não têm id de variação.
const extrairIdVariacaoML = (codigoItem: string): number | null => {
    const match = codigoItem.match(/-VAR-(\d+)$/);
    return match ? Number(match[1]) : null;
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
            max(ai.valor_venda_anuncio_item) as preco_maximo,
            coalesce(sum(ai.quantidade_anuncio_item), 0) as quantidade_total,
            count(ai.id_anuncio_item) as total_itens,
            coalesce(sum(case when ai.codigo_anuncio_item like '%-VAR-%' then 1 else 0 end), 0) as total_variacoes,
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
            const codigosItensAtuais: string[] = [];
            if (anuncio.variations && anuncio.variations.length > 0) {
                for (const variacao of anuncio.variations) {
                    const codigoItem = `${anuncio.id}-VAR-${variacao.id}`;
                    codigosItensAtuais.push(codigoItem);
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
                codigosItensAtuais.push(codigoItem);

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

            // Remove itens órfãos: existiam antes mas não vieram no payload atual do ML.
            // Ex.: anúncio antes salvo como "-UNICO" que agora tem variações (ou vice-versa).
            if (codigosItensAtuais.length > 0) {
                const placeholders = codigosItensAtuais.map(() => "?").join(", ");
                await db.query(
                    `delete from anuncio_item
                     where id_anuncio = ? and codigo_anuncio_item not in (${placeholders})`,
                    [idAnuncio, ...codigosItensAtuais],
                );
            }
        }
    }

    return { inseridos, atualizados, total: inseridos + atualizados };
};

// ======================= DETALHE / EDIÇÃO =======================

// Retorna um anúncio local com seus itens (variações) para preencher a tela de edição.
export const buscarAnuncioDetalhe = async (idAnuncio: number): Promise<AnuncioComItens> => {
    const anuncios = (await db.query(
        `select
            id_anuncio, tipo_origem_anuncio, id_familia, id_produto, codigo_anuncio,
            titulo_anuncio, tipo_anuncio, descricao_anuncio, status_anuncio, permalink_anuncio
        from anuncio where id_anuncio = ?`,
        [idAnuncio],
    )) as Anuncio[];

    const anuncio = anuncios[0];
    if (!anuncio) {
        throw { status: 404, message: "Anúncio não encontrado" };
    }

    const itens = (await db.query(
        `select
            ai.id_anuncio_item, ai.id_anuncio, ai.id_produto, ai.codigo_anuncio_item,
            ai.nome_anuncio_item, ai.valor_venda_anuncio_item, ai.quantidade_anuncio_item,
            ai.status_anuncio_item, ai.atributos_anuncio_item,
            (
                select img.url_imagem from imagem img
                where img.id_anuncio_item = ai.id_anuncio_item
                order by img.ordem_exibicao_imagem asc limit 1
            ) as thumbnail
        from anuncio_item ai
        where ai.id_anuncio = ?
        order by ai.id_anuncio_item asc`,
        [idAnuncio],
    )) as (AnuncioItem & { thumbnail: string | null })[];

    // Galeria do anúncio = imagens do item primário (1º item), ordenadas (0 = capa).
    const idItemPrimario = itens[0]?.id_anuncio_item ?? null;
    const imagens = idItemPrimario
        ? ((await db.query(
            `select id_imagem, url_imagem, ordem_exibicao_imagem
             from imagem where id_anuncio_item = ?
             order by ordem_exibicao_imagem asc, id_imagem asc`,
            [idItemPrimario],
        )) as ImagemAnuncio[])
        : [];

    return { ...anuncio, itens, imagens };
};

// Edita um anúncio: monta o payload do ML, faz o PUT, atualiza descrição (endpoint separado)
// e só então persiste as mudanças no banco local para manter consistência com o ML.
export const editarAnuncio = async (idAnuncio: number, dados: EdicaoAnuncio): Promise<AnuncioComItens> => {
    const detalhe = await buscarAnuncioDetalhe(idAnuncio);

    // Anúncios importados do ML têm codigo MLB-XXXX; sem ele não há o que sincronizar.
    const codigoML = detalhe.codigo_anuncio;
    const ehImportado = detalhe.tipo_origem_anuncio === "importado" && /^MLB/i.test(codigoML);

    // Mapeia itens recebidos por id para casar com os itens persistidos.
    const itensRecebidos = new Map((dados.itens ?? []).map((i) => [i.id_anuncio_item, i]));

    const payload: Record<string, unknown> = {};

    if (dados.titulo_anuncio !== undefined && dados.titulo_anuncio !== detalhe.titulo_anuncio) {
        payload.title = dados.titulo_anuncio;
    }

    if (dados.status_anuncio !== undefined && dados.status_anuncio !== "rascunho" && dados.status_anuncio !== detalhe.status_anuncio) {
        payload.status = STATUS_LOCAL_PARA_ML[dados.status_anuncio];
    }

    const temVariacoes = detalhe.itens.some((i) => extrairIdVariacaoML(i.codigo_anuncio_item) !== null);

    if (temVariacoes) {
        // ML exige enviar TODAS as variações; ausências são apagadas. Usa valor recebido ou o atual.
        payload.variations = detalhe.itens
            .map((item) => {
                const idVar = extrairIdVariacaoML(item.codigo_anuncio_item);
                if (idVar === null) return null;
                const recebido = itensRecebidos.get(item.id_anuncio_item);
                return {
                    id: idVar,
                    price: Number(recebido?.valor_venda_anuncio_item ?? item.valor_venda_anuncio_item),
                    available_quantity: Number(recebido?.quantidade_anuncio_item ?? item.quantidade_anuncio_item),
                };
            })
            .filter((v) => v !== null);
    } else if (detalhe.itens.length > 0) {
        // Item único: preço e quantidade vão no nível raiz do anúncio.
        const item = detalhe.itens[0];
        const recebido = itensRecebidos.get(item.id_anuncio_item);
        payload.price = Number(recebido?.valor_venda_anuncio_item ?? item.valor_venda_anuncio_item);
        payload.available_quantity = Number(recebido?.quantidade_anuncio_item ?? item.quantidade_anuncio_item);
    }

    // Galeria: ML substitui o array inteiro (1ª = capa). Envia todas por "source" (URL).
    if (dados.imagens !== undefined && dados.imagens.length > 0) {
        payload.pictures = [...dados.imagens]
            .sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem)
            .map((img) => ({ source: img.url_imagem }));
    }

    if (ehImportado) {
        const accessToken = await obterTokenAcessoMercadoLivre();

        if (Object.keys(payload).length > 0) {
            await atualizarAnuncioMercadoLivre(accessToken, codigoML, payload);
        }

        if (dados.descricao_anuncio !== undefined && dados.descricao_anuncio !== detalhe.descricao_anuncio) {
            await atualizarDescricaoMercadoLivre(accessToken, codigoML, dados.descricao_anuncio ?? "");
        }
    }

    return persistirEdicaoLocal(idAnuncio, dados);
};

// Persiste no banco as mudanças do anúncio e de seus itens (após sucesso no ML).
const persistirEdicaoLocal = async (idAnuncio: number, dados: EdicaoAnuncio): Promise<AnuncioComItens> => {
    const campos: string[] = [];
    const valores: unknown[] = [];

    if (dados.titulo_anuncio !== undefined) { campos.push("titulo_anuncio = ?"); valores.push(dados.titulo_anuncio); }
    if (dados.descricao_anuncio !== undefined) { campos.push("descricao_anuncio = ?"); valores.push(dados.descricao_anuncio || null); }
    if (dados.status_anuncio !== undefined) { campos.push("status_anuncio = ?"); valores.push(dados.status_anuncio); }

    if (campos.length > 0) {
        valores.push(idAnuncio);
        await db.query(`update anuncio set ${campos.join(", ")} where id_anuncio = ?`, valores);
    }

    for (const item of dados.itens ?? []) {
        // available_quantity = 0 no ML pausa o item; reflete isso no status local.
        const statusItem = item.status_anuncio_item ?? (Number(item.quantidade_anuncio_item) === 0 ? "pausado" : undefined);
        const setItem: string[] = ["valor_venda_anuncio_item = ?", "quantidade_anuncio_item = ?"];
        const valoresItem: unknown[] = [item.valor_venda_anuncio_item, item.quantidade_anuncio_item];
        if (statusItem) { setItem.push("status_anuncio_item = ?"); valoresItem.push(statusItem); }
        valoresItem.push(item.id_anuncio_item, idAnuncio);
        await db.query(
            `update anuncio_item set ${setItem.join(", ")} where id_anuncio_item = ? and id_anuncio = ?`,
            valoresItem,
        );
    }

    // Galeria: regrava as imagens do item primário na ordem recebida (0 = capa).
    if (dados.imagens !== undefined) {
        const primario = (await db.query(
            `select id_anuncio_item from anuncio_item where id_anuncio = ? order by id_anuncio_item asc limit 1`,
            [idAnuncio],
        )) as { id_anuncio_item: number }[];

        const idItemPrimario = primario[0]?.id_anuncio_item;
        if (idItemPrimario) {
            await db.query(`delete from imagem where id_anuncio_item = ?`, [idItemPrimario]);
            const ordenadas = [...dados.imagens].sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem);
            for (let i = 0; i < ordenadas.length; i++) {
                await db.query(
                    `insert into imagem (id_anuncio_item, url_imagem, ordem_exibicao_imagem) values (?, ?, ?)`,
                    [idItemPrimario, ordenadas[i].url_imagem, i],
                );
            }
        }
    }

    return buscarAnuncioDetalhe(idAnuncio);
};

// Altera apenas o status do anúncio (ação rápida de pausar/ativar/encerrar).
export const alterarStatusAnuncio = async (
    idAnuncio: number,
    status: "ativo" | "pausado" | "encerrado",
): Promise<void> => {
    const detalhe = await buscarAnuncioDetalhe(idAnuncio);

    if (detalhe.tipo_origem_anuncio === "importado" && /^MLB/i.test(detalhe.codigo_anuncio)) {
        const accessToken = await obterTokenAcessoMercadoLivre();
        await atualizarAnuncioMercadoLivre(accessToken, detalhe.codigo_anuncio, {
            status: STATUS_LOCAL_PARA_ML[status],
        });
    }

    await db.query(`update anuncio set status_anuncio = ? where id_anuncio = ?`, [status, idAnuncio]);
};
