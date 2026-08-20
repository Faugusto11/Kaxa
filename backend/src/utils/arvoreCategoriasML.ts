import { buscarCategoriasRaizMercadoLivre, buscarSubcategoriasMercadoLivre } from "./mercadoLivre.js";

// Busca por nome de categoria de verdade (não por predição de título de anúncio, que é o que faz
// o endpoint /sites/MLB/domain_discovery/search — usado antes aqui e trocado por isso porque
// termos curtos como "roupa" ou "perfume" acertavam domínios de nicho em vez da categoria principal).
// A árvore inteira do site MLB só tem uns 30 nós na raiz e a maioria das subcategorias já é folha
// (postável), então cacheamos ela em memória e refazemos a busca localmente por nome.

type NoFolhaCategoriaML = { id: string; name: string; caminho: string };

let cacheArvore: NoFolhaCategoriaML[] | null = null;
let cacheCarregadaEm = 0;
let carregamentoEmAndamento: Promise<NoFolhaCategoriaML[]> | null = null;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

async function mapComConcorrencia<T, R>(itens: T[], concorrencia: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const resultados: R[] = new Array(itens.length);
  let indice = 0;
  async function worker() {
    while (indice < itens.length) {
      const i = indice++;
      resultados[i] = await fn(itens[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concorrencia, itens.length) }, worker));
  return resultados;
}

async function carregarArvoreCategorias(accessToken: string): Promise<NoFolhaCategoriaML[]> {
  const folhas: NoFolhaCategoriaML[] = [];

  async function expandir(id: string, nome: string, caminho: string) {
    const filhos = await buscarSubcategoriasMercadoLivre(accessToken, id);
    if (filhos.length === 0) {
      folhas.push({ id, name: nome, caminho });
      return;
    }
    await mapComConcorrencia(filhos, 8, (filho) => expandir(filho.id, filho.name, `${caminho} > ${filho.name}`));
  }

  const raiz = await buscarCategoriasRaizMercadoLivre(accessToken);
  await mapComConcorrencia(raiz, 8, (categoria) => expandir(categoria.id, categoria.name, categoria.name));

  return folhas;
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

export async function buscarCategoriasPorNomeML(
  accessToken: string,
  termo: string,
): Promise<{ category_id: string; category_name: string; domain_name?: string }[]> {
  const termoNormalizado = normalizar(termo.trim());
  if (!termoNormalizado) return [];

  const arvore = await obterArvoreCategorias(accessToken);

  const pontuar = (no: NoFolhaCategoriaML): number => {
    const nomeNormalizado = normalizar(no.name);
    if (nomeNormalizado === termoNormalizado) return 0;
    if (nomeNormalizado.startsWith(termoNormalizado)) return 1;
    if (nomeNormalizado.includes(termoNormalizado)) return 2;
    return -1;
  };

  return arvore
    .map((no) => ({ no, pontuacao: pontuar(no) }))
    .filter((x) => x.pontuacao >= 0)
    .sort((a, b) => a.pontuacao - b.pontuacao || a.no.caminho.split(" > ").length - b.no.caminho.split(" > ").length)
    .slice(0, 8)
    .map((x) => ({ category_id: x.no.id, category_name: x.no.name, domain_name: x.no.caminho }));
}
