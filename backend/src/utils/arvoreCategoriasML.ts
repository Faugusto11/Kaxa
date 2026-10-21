import { buscarArvoreCompletaCategoriasMercadoLivre, obterTokenAcessoMercadoLivre } from "./mercadoLivre.js";

// Busca por nome de categoria de verdade (não por predição de título de anúncio, que é o que faz
// o endpoint /sites/MLB/domain_discovery/search — usado antes aqui e trocado por isso porque
// termos curtos como "roupa" ou "perfume" acertavam domínios de nicho em vez da categoria principal).
// A árvore do site MLB vem inteira de /sites/MLB/categories/all (um download só); guardamos em
// memória só as folhas (as categorias postáveis) e refazemos a busca localmente por nome.

// As folhas também carregam o total de anúncios da categoria (total_items_in_this_category):
// é ele que desempata nomes iguais — a categoria "certa" do nicho tem centenas de milhares, as
// homônimas de nicho errado têm poucos milhares.
type NoFolhaCategoriaML = { id: string; name: string; caminho: string; total: number };

let cacheArvore: NoFolhaCategoriaML[] | null = null;
let cacheCarregadaEm = 0;
let carregamentoEmAndamento: Promise<NoFolhaCategoriaML[]> | null = null;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

async function carregarArvoreCategorias(accessToken: string): Promise<NoFolhaCategoriaML[]> {
  const nos = await buscarArvoreCompletaCategoriasMercadoLivre(accessToken);

  return Object.values(nos)
    .filter((no) => !no.children_categories?.length)
    .map((no) => ({
      id: no.id,
      name: no.name,
      caminho: (no.path_from_root ?? [{ id: no.id, name: no.name }]).map((p) => p.name).join(" > "),
      total: no.total_items_in_this_category ?? 0,
    }));
}

async function obterArvoreCategorias(accessToken: string): Promise<NoFolhaCategoriaML[]> {
  const agora = Date.now();
  if (cacheArvore && agora - cacheCarregadaEm < CACHE_TTL_MS) return cacheArvore;
  if (carregamentoEmAndamento) return carregamentoEmAndamento;

  carregamentoEmAndamento = carregarArvoreCategorias(accessToken)
    .then((arvore) => {
      cacheArvore = arvore;
      cacheCarregadaEm = Date.now();
      return arvore;
    })
    .finally(() => {
      carregamentoEmAndamento = null;
    });

  return carregamentoEmAndamento;
}

// Reduz uma palavra ao singular aproximado, para "batom" achar "Batons" e "bolsa" achar "Bolsas".
// Não é um lematizador: só os plurais regulares do português que aparecem nos nomes de categoria
// (-ões/-ães → -ão, -ns → -m, -is → -l, -res/-zes/-ses → sem "es", -s → sem "s").
const singular = (palavra: string): string => {
  if (palavra.length <= 3) return palavra;
  if (/(oes|aes)$/.test(palavra)) return palavra.slice(0, -3) + "ao";
  if (palavra.endsWith("ns")) return palavra.slice(0, -2) + "m";
  if (/[aeou]is$/.test(palavra)) return palavra.slice(0, -2) + "l";
  if (/(r|z|s)es$/.test(palavra)) return palavra.slice(0, -2);
  if (palavra.endsWith("s")) return palavra.slice(0, -1);
  return palavra;
};

const palavras = (texto: string) => normalizar(texto).split(/[^a-z0-9]+/).filter(Boolean).map(singular);

// Pontuação de uma categoria para o termo, menor é melhor; -1 = não casa. Toda palavra do termo
// precisa casar (no começo de alguma palavra do nome); só se o nome não casar é que se tenta o
// caminho da categoria, com peso pior. Exportada para teste.
export function pontuarCategoria(nome: string, caminho: string, termo: string): number {
  const doTermo = palavras(termo);
  if (doTermo.length === 0) return -1;
  const doNome = palavras(nome);
  if (doNome.join(" ") === doTermo.join(" ")) return 0;
  const casaEm = (alvo: string[]) => doTermo.every((t) => alvo.some((p) => p.startsWith(t)));
  if (casaEm(doNome)) return doNome[0].startsWith(doTermo[0]) ? 1 : 2;
  if (casaEm(palavras(caminho))) return 3;
  return -1;
}

// Último recurso: quantas palavras do termo aparecem no nome (vale mais) ou no caminho. A pontuação
// fica acima de 3 para nunca passar na frente de um casamento completo.
export function pontuarParcial(nome: string, caminho: string, termo: string): number {
  const doTermo = palavras(termo);
  const doNome = palavras(nome);
  const doCaminho = palavras(caminho);
  const noNome = doTermo.filter((t) => doNome.some((p) => p.startsWith(t))).length;
  const noCaminho = doTermo.filter((t) => doCaminho.some((p) => p.startsWith(t))).length;
  if (noNome + noCaminho === 0) return -1;
  return 10 + (doTermo.length - noNome) * 2 + (doTermo.length - noCaminho);
}

export async function buscarCategoriasPorNomeML(
  accessToken: string,
  termo: string,
): Promise<{ category_id: string; category_name: string; domain_name?: string; caminho: string; total_anuncios: number }[]> {
  if (!normalizar(termo.trim())) return [];

  const arvore = await obterArvoreCategorias(accessToken);

  let encontradas = arvore
    .map((no) => ({ no, pontuacao: pontuarCategoria(no.name, no.caminho, termo) }))
    .filter((x) => x.pontuacao >= 0);

  // Nada casa com todas as palavras ("carteiras femininas": "feminina" não está em nenhum nome nem
  // caminho de carteira). Em vez de voltar vazio, mostra as que casam com mais palavras do termo.
  if (encontradas.length === 0) encontradas = arvore
    .map((no) => ({ no, pontuacao: pontuarParcial(no.name, no.caminho, termo) }))
    .filter((x) => x.pontuacao >= 0);

  return encontradas
    // Relevância: total de anúncios da categoria, do maior para o menor; pontuação só desempata.
    // Invertido em 21/10/2026 por realidade medida na árvore: com pontuação na frente, o casamento
    // exato do nicho errado ganhava mais — "Shampoos" de Pet Shop > Roedores tem nome inteiro igual
    // ao termo (p=0) e 205 anúncios, "Shampoos e Condicionadores" da Beleza casa em parte (p=1) e
    // tem 324 mil. O nicho certo do vendedor vive nas categorias grandes.
    .sort((a, b) => b.no.total - a.no.total || a.pontuacao - b.pontuacao)
    .slice(0, 12)
    // domain_name mantém o valor antigo (na prática o caminho) para não quebrar quem ainda lê esse campo.
    .map((x) => ({
      category_id: x.no.id,
      category_name: x.no.name,
      domain_name: x.no.caminho,
      caminho: x.no.caminho,
      total_anuncios: x.no.total,
    }));
}

// Caminho de uma categoria do ML lido da árvore em memória, sem chamar o ML; null se a árvore
// ainda não carregou (nesse caso quem mostra o caminho fica com o código de container mesmo).
// Usado pela listagem de categorias e pelo ramo ?id= da busca.
export function caminhoCategoriaML(codigo: string): string | null {
  return cacheArvore?.find((no) => no.id === codigo)?.caminho ?? null;
}

// Chamado ao subir o servidor: carrega a árvore em segundo plano para a primeira busca da tela de
// categorias não pagar o download. Sem Mercado Livre conectado não há o que carregar, e a busca
// tenta de novo quando for usada.
export function aquecerArvoreCategoriasML(): void {
  obterTokenAcessoMercadoLivre()
    .then((token) => obterArvoreCategorias(token))
    .then((arvore) => console.log(`Árvore de categorias do Mercado Livre carregada (${arvore.length} categorias).`))
    .catch(() => { /* sem conexão com o ML ainda; a busca carrega sob demanda */ });
}
