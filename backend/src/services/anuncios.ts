import { db } from "../utils/banco.js";
import {
    atualizarAnuncioMercadoLivre,
    atualizarDescricaoMercadoLivre,
    buscarAnunciosEmLoteMercadoLivre,
    buscarDescricaoMercadoLivre,
    listarAnunciosMercadoLivre,
    obterTokenAcessoMercadoLivre,
    buscarUsuarioMercadoLivre,
    AnuncioML,
} from "../utils/mercadoLivre.js";
import { Anuncio, AnuncioComItens, AnuncioItem, AnuncioListagem, EdicaoAnuncio, ImagemAnuncio, ResultadoSincronizacao } from "../models/anuncios.js";

const LOTE_ML = 20;

// Prefixo do codigo_anuncio de um anúncio-pai que agrupa variações publicadas como MLBs separados,
// ligados pelo family_id do ML. Ex.: "FAM-524338486650312". Diferencia do anúncio único, cujo
// codigo_anuncio é o próprio MLB. Membros desse grupo têm codigo_anuncio_item = MLB real.
const PREFIXO_FAMILIA = "FAM-";

// Anúncio local que agrupa MLBs separados pelo family_id (variações de tamanho/cor publicadas como
// anúncios distintos no ML). Detectado pelo prefixo no codigo_anuncio.
const ehAnuncioFamilia = (codigoAnuncio: string): boolean => codigoAnuncio.startsWith(PREFIXO_FAMILIA);

// O codigo_anuncio_item de um membro de família é o próprio MLB (ex.: "MLB4514374795").
const ehCodigoMLB = (codigoItem: string): boolean => /^MLB\d+$/i.test(codigoItem);

// IDs de atributos do ML usados para nomear cada variação (tamanho/cor).
const obterValorAtributo = (anuncio: AnuncioML, id: string): string | null =>
    anuncio.attributes?.find((a) => a.id === id)?.value_name ?? null;

// Monta o nome da variação a partir de cor e tamanho. Ex.: "Cor: Azul / Tamanho: 38".
// Sem cor/tamanho, cai no título do anúncio para não ficar vazio.
const montarNomeVariacaoFamilia = (anuncio: AnuncioML): string => {
    const cor = obterValorAtributo(anuncio, "COLOR") ?? obterValorAtributo(anuncio, "MAIN_COLOR");
    const tamanho = obterValorAtributo(anuncio, "SIZE");
    const partes: string[] = [];
    if (cor) partes.push(`Cor: ${cor}`);
    if (tamanho) partes.push(`Tamanho: ${tamanho}`);
    return partes.length > 0 ? partes.join(" / ") : anuncio.title;
};

// Subconjunto de atributos de variação guardado em anuncio_item.atributos_anuncio_item (JSON).
const montarAtributosVariacao = (anuncio: AnuncioML): Record<string, string> | null => {
    const atributos: Record<string, string> = {};
    for (const id of ["SIZE", "COLOR", "MAIN_COLOR", "GENDER"]) {
        const valor = obterValorAtributo(anuncio, id);
        if (valor) atributos[id] = valor;
    }
    return Object.keys(atributos).length > 0 ? atributos : null;
};

// Status do anúncio-pai derivado dos membros: ativo se algum ativo, senão pausado se algum pausado.
const statusAgregadoFamilia = (membros: AnuncioML[]): "ativo" | "pausado" | "encerrado" => {
    const statuses = membros.map((m) => normalizarStatusML(m.status));
    if (statuses.includes("ativo")) return "ativo";
    if (statuses.includes("pausado")) return "pausado";
    return "encerrado";
};

// Agrupa uma lista por uma chave derivada de cada item.
const agruparPor = (lista: AnuncioML[], chave: (a: AnuncioML) => string): Map<string, AnuncioML[]> => {
    const mapa = new Map<string, AnuncioML[]>();
    for (const item of lista) {
        const k = chave(item);
        const grupo = mapa.get(k);
        if (grupo) grupo.push(item);
        else mapa.set(k, [item]);
    }
    return mapa;
};

// Quantidade de valores distintos (não nulos) de um atributo entre os membros.
const distintos = (membros: AnuncioML[], id: string): number => {
    const valores = new Set<string>();
    for (const m of membros) {
        const v = obterValorAtributo(m, id);
        if (v) valores.add(v);
    }
    return valores.size;
};

// (A) Família é variação REAL só se os membros diferem em SIZE e/ou COLOR (2+ valores distintos).
// Caso contrário é duplicação/republicação do mesmo produto (mesmo SKU/catálogo), não variação.
const ehFamiliaVariacao = (membros: AnuncioML[]): boolean =>
    distintos(membros, "SIZE") >= 2 ||
    distintos(membros, "COLOR") >= 2 ||
    distintos(membros, "MAIN_COLOR") >= 2;

// (B) Chave de deduplicação de anúncios repetidos: produto de catálogo, senão GTIN, senão o MLB.
const chaveDedup = (anuncio: AnuncioML): string =>
    anuncio.catalog_product_id || obterValorAtributo(anuncio, "GTIN") || anuncio.id;

// Combinação cor/tamanho — deduplica membros repetidos da MESMA variação dentro de uma família real.
const chaveVariacao = (anuncio: AnuncioML): string =>
    `${obterValorAtributo(anuncio, "COLOR") ?? obterValorAtributo(anuncio, "MAIN_COLOR") ?? ""}|${obterValorAtributo(anuncio, "SIZE") ?? ""}`;

// Escolhe o anúncio canônico entre duplicados: prioriza status ativo, depois o MLB mais novo (id maior).
const escolherCanonico = (membros: AnuncioML[]): AnuncioML => {
    const peso = (s: string) => (s === "active" ? 2 : s === "paused" ? 1 : 0);
    return [...membros].sort((a, b) => {
        const d = peso(b.status) - peso(a.status);
        if (d !== 0) return d;
        return Number(b.id.replace(/\D/g, "")) - Number(a.id.replace(/\D/g, ""));
    })[0];
};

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

// Extrai a galeria completa de um anúncio do ML (não só a capa), em HTTPS e tamanho cheio (-O).
// Sem pictures, cai na thumbnail. Mantém a ordem do ML (índice 0 = capa).
const extrairFotosML = (anuncio: AnuncioML): string[] => {
    const urls = (anuncio.pictures ?? [])
        .map((p) => p.secure_url || p.url || "")
        .filter((u) => u.length > 0)
        .map((u) => u.replace(/^http:/, "https:"));
    if (urls.length > 0) return urls;
    return anuncio.thumbnail ? [normalizarThumbnailML(anuncio.thumbnail)] : [];
};

// Regrava a galeria do item com TODAS as fotos do ML, na ordem (0 = capa). Substitui o conteúdo
// anterior para refletir adições/remoções/reordenação feitas no ML.
const sincronizarImagensItem = async (idAnuncioItem: number, urls: string[]) => {
    if (urls.length === 0) return;
    await db.query(`delete from imagem where id_anuncio_item = ?`, [idAnuncioItem]);
    for (let i = 0; i < urls.length; i++) {
        await db.query(
            `insert into imagem (id_anuncio_item, url_imagem, ordem_exibicao_imagem) values (?, ?, ?)`,
            [idAnuncioItem, urls[i], i],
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
            -- Conta variações: itens "-VAR-" (variação nativa do ML) e membros de família (MLBs
            -- separados, codigo = próprio MLB); exclui apenas o item "-UNICO" do anúncio simples.
            coalesce(sum(case when ai.codigo_anuncio_item like '%-UNICO' then 0 else 1 end), 0) as total_variacoes,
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

// Upsert de um anuncio_item; retorna o id (novo ou existente) para sincronizar a imagem.
const upsertAnuncioItem = async (
    idAnuncio: number,
    codigoItem: string,
    nomeItem: string | null,
    valor: number,
    quantidade: number,
    status: "ativo" | "pausado" | "encerrado",
    atributos: Record<string, string> | null,
): Promise<number | undefined> => {
    const resultadoItem = (await db.query(
        `insert into anuncio_item (
            id_anuncio, id_produto, codigo_anuncio_item, nome_anuncio_item,
            valor_venda_anuncio_item, quantidade_anuncio_item, status_anuncio_item, atributos_anuncio_item
        ) values (?, null, ?, ?, ?, ?, ?, ?)
        on duplicate key update
            nome_anuncio_item = values(nome_anuncio_item),
            valor_venda_anuncio_item = values(valor_venda_anuncio_item),
            quantidade_anuncio_item = values(quantidade_anuncio_item),
            status_anuncio_item = values(status_anuncio_item),
            atributos_anuncio_item = values(atributos_anuncio_item)`,
        [idAnuncio, codigoItem, nomeItem, valor, quantidade, status, atributos ? JSON.stringify(atributos) : null],
    )) as { insertId: number };

    return resultadoItem.insertId || (await db.query(
        `select id_anuncio_item from anuncio_item where id_anuncio = ? and codigo_anuncio_item = ?`,
        [idAnuncio, codigoItem],
    ) as { id_anuncio_item: number }[])[0]?.id_anuncio_item;
};

// Remove itens que existiam antes mas não vieram no payload atual do ML (ex.: anúncio que mudou de
// "-UNICO" para variações, ou membro de família que saiu do grupo).
const removerItensOrfaos = async (idAnuncio: number, codigosAtuais: string[]) => {
    if (codigosAtuais.length === 0) return;
    const placeholders = codigosAtuais.map(() => "?").join(", ");
    await db.query(
        `delete from anuncio_item where id_anuncio = ? and codigo_anuncio_item not in (${placeholders})`,
        [idAnuncio, ...codigosAtuais],
    );
};

// Upsert do anúncio (pai ou único); preserva vínculos manuais (id_familia/id_produto) ao atualizar.
// Retorna o id e se foi inserido (para contabilizar inseridos/atualizados).
const upsertAnuncio = async (
    codigoAnuncio: string,
    titulo: string,
    tipo: "classico" | "premium",
    status: "ativo" | "pausado" | "encerrado",
    permalink: string | null,
    descricao: string | null,
): Promise<{ idAnuncio: number; inserido: boolean }> => {
    const existentes = (await db.query(
        `select id_anuncio from anuncio where codigo_anuncio = ?`,
        [codigoAnuncio],
    )) as { id_anuncio: number }[];

    if (existentes.length > 0) {
        const idAnuncio = existentes[0].id_anuncio;
        await db.query(
            `update anuncio set titulo_anuncio = ?, tipo_anuncio = ?, status_anuncio = ?, permalink_anuncio = ?, descricao_anuncio = ?
             where id_anuncio = ?`,
            [titulo, tipo, status, permalink, descricao, idAnuncio],
        );
        return { idAnuncio, inserido: false };
    }

    const resultado = (await db.query(
        `insert into anuncio (
            tipo_origem_anuncio, id_familia, id_produto, codigo_anuncio,
            titulo_anuncio, tipo_anuncio, status_anuncio, permalink_anuncio, descricao_anuncio
        ) values ('importado', null, null, ?, ?, ?, ?, ?, ?)`,
        [codigoAnuncio, titulo, tipo, status, permalink, descricao],
    )) as { insertId: number };
    return { idAnuncio: resultado.insertId, inserido: true };
};

export const sincronizarAnunciosML = async (
    onProgresso?: (feito: number, total: number) => void | Promise<void>,
): Promise<ResultadoSincronizacao> => {
    const accessToken = await obterTokenAcessoMercadoLivre();
    const usuario = await buscarUsuarioMercadoLivre(accessToken);
    const resultadoIds = await listarAnunciosMercadoLivre(accessToken, usuario.id);

    const ids: string[] = resultadoIds?.results ?? [];

    if (ids.length === 0) {
        return { inseridos: 0, atualizados: 0, total: 0 };
    }

    // Busca todos os anúncios (em lotes de 20) ANTES de agrupar: membros de uma mesma família podem
    // cair em lotes diferentes, então o agrupamento por family_id precisa da lista completa.
    const anuncios: AnuncioML[] = [];
    for (let i = 0; i < ids.length; i += LOTE_ML) {
        anuncios.push(...await buscarAnunciosEmLoteMercadoLivre(accessToken, ids.slice(i, i + LOTE_ML)));
    }

    // Separa quem tem variação NATIVA do ML (tratado individualmente, item "-VAR-id") de quem é
    // candidato a agrupamento por family_id (variações publicadas como MLBs separados).
    const comVariacaoNativa = anuncios.filter((a) => a.variations && a.variations.length > 0);
    const semVariacaoNativa = anuncios.filter((a) => !a.variations || a.variations.length === 0);

    // Agrupa por family_id. Nem toda família é variação: o ML usa o mesmo family_id para
    // republicações/duplicatas do mesmo produto (mesmo SKU/catálogo, sem SIZE/COLOR distinto).
    const porFamilyId = new Map<string, AnuncioML[]>();
    const avulsos: AnuncioML[] = [];
    for (const anuncio of semVariacaoNativa) {
        const familyId = anuncio.family_id != null ? String(anuncio.family_id) : null;
        if (familyId) {
            const grupo = porFamilyId.get(familyId);
            if (grupo) grupo.push(anuncio);
            else porFamilyId.set(familyId, [anuncio]);
        } else {
            avulsos.push(anuncio);
        }
    }

    // Classifica cada family_id:
    //  (A) variação real (membros diferem em SIZE/COLOR) → vira anúncio-pai. Dentro dela, dedup por
    //      combinação cor/tamanho (mantém 1 MLB por variação).
    //  (B) não-variação → desmembra em avulsos, deduplicando republicações do mesmo produto
    //      (mesmo catálogo/GTIN) e mantendo só o canônico (ativo / MLB mais novo).
    const familias = new Map<string, AnuncioML[]>();
    for (const [familyId, membros] of porFamilyId) {
        if (membros.length >= 2 && ehFamiliaVariacao(membros)) {
            const unicos = [...agruparPor(membros, chaveVariacao).values()].map(escolherCanonico);
            if (unicos.length >= 2) {
                familias.set(familyId, unicos);
                continue;
            }
            // Após dedup sobrou só 1 variação distinta → trata como individual.
            avulsos.push(...unicos);
            continue;
        }
        // (B) duplicatas/individuais: um canônico por produto (catálogo/GTIN).
        for (const dups of agruparPor(membros, chaveDedup).values()) {
            avulsos.push(escolherCanonico(dups));
        }
    }

    let inseridos = 0;
    let atualizados = 0;
    const contabilizar = (inserido: boolean) => { if (inserido) inseridos++; else atualizados++; };

    // Progresso: cada unidade processada (anúncio nativo, família ou avulso) avança a barra.
    // É a etapa mais lenta (1 requisição de descrição por unidade), então reflete bem o andamento.
    const totalUnidades = comVariacaoNativa.length + familias.size + avulsos.length;
    let feito = 0;
    const avancar = async () => { feito++; await onProgresso?.(feito, totalUnidades); };
    await onProgresso?.(0, totalUnidades);

    // 1) Anúncios com variação nativa do ML: um item "-VAR-id" por variação.
    for (const anuncio of comVariacaoNativa) {
        const status = normalizarStatusML(anuncio.status);
        const fotos = extrairFotosML(anuncio);
        const descricao = await buscarDescricaoMercadoLivre(accessToken, anuncio.id);
        const { idAnuncio, inserido } = await upsertAnuncio(
            anuncio.id, anuncio.title, normalizarTipoAnuncio(anuncio.listing_type_id), status, anuncio.permalink, descricao || null,
        );
        contabilizar(inserido);

        const codigos: string[] = [];
        for (const variacao of anuncio.variations) {
            const codigoItem = `${anuncio.id}-VAR-${variacao.id}`;
            codigos.push(codigoItem);
            const nomeItem = variacao.attribute_combinations.map((a) => `${a.name}: ${a.value_name}`).join(" / ");
            const idItem = await upsertAnuncioItem(idAnuncio, codigoItem, nomeItem, variacao.price, variacao.available_quantity, status, null);
            if (idItem) await sincronizarImagensItem(idItem, fotos);
        }
        await removerItensOrfaos(idAnuncio, codigos);
        await avancar();
    }

    // 2) Famílias (2+ MLBs): um anúncio-pai e um item por MLB (cada um é uma variação tamanho/cor).
    for (const [familyId, membros] of familias) {
        const status = statusAgregadoFamilia(membros);
        const principal = escolherCanonico(membros);
        const titulo = principal.family_name || principal.title;
        const descricao = await buscarDescricaoMercadoLivre(accessToken, principal.id);
        const { idAnuncio, inserido } = await upsertAnuncio(
            `${PREFIXO_FAMILIA}${familyId}`, titulo, normalizarTipoAnuncio(principal.listing_type_id), status, principal.permalink, descricao || null,
        );
        contabilizar(inserido);

        const codigos: string[] = [];
        for (const membro of membros) {
            codigos.push(membro.id);
            const idItem = await upsertAnuncioItem(
                idAnuncio, membro.id, montarNomeVariacaoFamilia(membro),
                membro.price, membro.available_quantity, normalizarStatusML(membro.status),
                montarAtributosVariacao(membro),
            );
            if (idItem) await sincronizarImagensItem(idItem, extrairFotosML(membro));
        }
        await removerItensOrfaos(idAnuncio, codigos);
        await avancar();
    }

    // 3) Avulsos (sem variação nativa e sem família com 2+ membros): item único "-UNICO".
    for (const anuncio of avulsos) {
        const status = normalizarStatusML(anuncio.status);
        const descricao = await buscarDescricaoMercadoLivre(accessToken, anuncio.id);
        const { idAnuncio, inserido } = await upsertAnuncio(
            anuncio.id, anuncio.title, normalizarTipoAnuncio(anuncio.listing_type_id), status, anuncio.permalink, descricao || null,
        );
        contabilizar(inserido);

        const codigoItem = `${anuncio.id}-UNICO`;
        const idItem = await upsertAnuncioItem(idAnuncio, codigoItem, null, anuncio.price, anuncio.available_quantity, status, null);
        if (idItem) await sincronizarImagensItem(idItem, extrairFotosML(anuncio));
        await removerItensOrfaos(idAnuncio, [codigoItem]);
        await avancar();
    }

    // Remove anúncios importados obsoletos: encerrados no ML ou que mudaram de forma de agrupamento
    // (ex.: MLB que era avulso e agora virou item de um pai "FAM-..."). Vínculos manuais em anúncios
    // não-importados não são afetados. anuncio_item cai em cascata.
    const codigosValidos = [
        ...comVariacaoNativa.map((a) => a.id),
        ...[...familias.keys()].map((f) => `${PREFIXO_FAMILIA}${f}`),
        ...avulsos.map((a) => a.id),
    ];
    if (codigosValidos.length > 0) {
        const placeholders = codigosValidos.map(() => "?").join(", ");
        await db.query(
            `delete from anuncio where tipo_origem_anuncio = 'importado' and codigo_anuncio not in (${placeholders})`,
            codigosValidos,
        );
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

    // Galeria do anúncio = TODAS as fotos de TODOS os itens (capa + variações), na ordem dos itens
    // e depois pela ordem de exibição (0 = capa). Deduplica por URL para não repetir fotos comuns
    // entre variações. Reindexa ordem_exibicao_imagem sequencialmente para o frontend.
    const imagensBrutas = itens.length > 0
        ? ((await db.query(
            `select img.id_imagem, img.url_imagem, img.ordem_exibicao_imagem, img.id_anuncio_item
             from imagem img
             join anuncio_item ai on ai.id_anuncio_item = img.id_anuncio_item
             where ai.id_anuncio = ?
             order by img.id_anuncio_item asc, img.ordem_exibicao_imagem asc, img.id_imagem asc`,
            [idAnuncio],
        )) as (ImagemAnuncio & { id_anuncio_item: number })[])
        : [];

    const vistas = new Set<string>();
    const imagens: ImagemAnuncio[] = [];
    for (const img of imagensBrutas) {
        if (vistas.has(img.url_imagem)) continue;
        vistas.add(img.url_imagem);
        imagens.push({ id_imagem: img.id_imagem, url_imagem: img.url_imagem, ordem_exibicao_imagem: imagens.length });
    }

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

    // Anúncio-pai de família: cada item é um MLB separado. Não existe um único MLB a editar — então
    // preço/quantidade/status vão por PUT individual em cada membro. Título/descrição/galeria são por
    // anúncio no ML (cada um com seu tamanho), então só são persistidos localmente, sem push ao ML.
    if (ehAnuncioFamilia(detalhe.codigo_anuncio)) {
        const accessToken = await obterTokenAcessoMercadoLivre();
        const novoStatusML =
            dados.status_anuncio !== undefined && dados.status_anuncio !== "rascunho" && dados.status_anuncio !== detalhe.status_anuncio
                ? STATUS_LOCAL_PARA_ML[dados.status_anuncio]
                : undefined;

        for (const item of detalhe.itens) {
            if (!ehCodigoMLB(item.codigo_anuncio_item)) continue;
            const recebido = itensRecebidos.get(item.id_anuncio_item);
            const payloadItem: Record<string, unknown> = {};
            if (recebido) {
                payloadItem.price = Number(recebido.valor_venda_anuncio_item);
                payloadItem.available_quantity = Number(recebido.quantidade_anuncio_item);
            }
            if (novoStatusML) payloadItem.status = novoStatusML;
            if (Object.keys(payloadItem).length > 0) {
                await atualizarAnuncioMercadoLivre(accessToken, item.codigo_anuncio_item, payloadItem);
            }
        }

        return persistirEdicaoLocal(idAnuncio, dados);
    }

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

    // Galeria: ML substitui o array inteiro (1ª = capa). Fotos já hospedadas no ML devem ser
    // referenciadas pelo id (extraído da URL mlstatic), não por "source" — reenviar uma foto
    // existente como source em item ativo faz o ML rejeitar com "Cannot update item". Só uploads
    // novos (URLs locais) vão como source.
    if (dados.imagens !== undefined && dados.imagens.length > 0) {
        payload.pictures = [...dados.imagens]
            .sort((a, b) => a.ordem_exibicao_imagem - b.ordem_exibicao_imagem)
            .map((img) => {
                const idML = img.url_imagem.match(/(\d+-ML[A-Z]\d+)/);
                return idML ? { id: idML[1] } : { source: img.url_imagem };
            });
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

    // Galeria: regrava as imagens do item primário na ordem recebida (0 = capa). Não se aplica a
    // anúncio-pai de família: lá a galeria mostrada é a união das fotos de todos os MLBs (cada um com
    // a sua), então regravá-la no item primário misturaria fotos de variações diferentes.
    const codigoLinhas = (await db.query(
        `select codigo_anuncio from anuncio where id_anuncio = ?`,
        [idAnuncio],
    )) as { codigo_anuncio: string }[];
    const ehFamilia = codigoLinhas[0] ? ehAnuncioFamilia(codigoLinhas[0].codigo_anuncio) : false;

    if (dados.imagens !== undefined && !ehFamilia) {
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

    if (detalhe.tipo_origem_anuncio === "importado" && ehAnuncioFamilia(detalhe.codigo_anuncio)) {
        // Pai de família: aplica o status em cada MLB membro individualmente.
        const accessToken = await obterTokenAcessoMercadoLivre();
        for (const item of detalhe.itens) {
            if (!ehCodigoMLB(item.codigo_anuncio_item)) continue;
            await atualizarAnuncioMercadoLivre(accessToken, item.codigo_anuncio_item, {
                status: STATUS_LOCAL_PARA_ML[status],
            });
        }
    } else if (detalhe.tipo_origem_anuncio === "importado" && /^MLB/i.test(detalhe.codigo_anuncio)) {
        const accessToken = await obterTokenAcessoMercadoLivre();
        await atualizarAnuncioMercadoLivre(accessToken, detalhe.codigo_anuncio, {
            status: STATUS_LOCAL_PARA_ML[status],
        });
    }

    await db.query(`update anuncio set status_anuncio = ? where id_anuncio = ?`, [status, idAnuncio]);
};
