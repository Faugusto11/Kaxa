// Monta a extensão do Claude Desktop (.mcpb, um zip) com o endereço do site de onde ela foi baixada:
// troca só o manifest.json do pacote público, que não traz endereço nenhum.

const TABELA_CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
const crc32 = (dados: Uint8Array) => ~dados.reduce((c, b) => TABELA_CRC[(c ^ b) & 255] ^ (c >>> 8), -1) >>> 0;

const inflar = async (dados: Uint8Array<ArrayBuffer>) =>
  new Uint8Array(await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());

const juntar = (...partes: Uint8Array[]) => {
  const tudo = new Uint8Array(partes.reduce((s, p) => s + p.length, 0));
  let i = 0;
  for (const p of partes) {
    tudo.set(p, i);
    i += p.length;
  }
  return tudo;
};

// Substitui um arquivo do zip: grava o conteúdo novo, sem compressão, no lugar do índice e aponta a
// entrada do índice para ele. O conteúdo antigo fica no pacote, sem ninguém apontando.
export async function trocarArquivoDoZip(zip: Uint8Array<ArrayBuffer>, arquivo: string, trocar: (texto: string) => string) {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let fim = zip.length - 22;
  while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
  if (fim < 0) throw new Error("Pacote da extensão inválido.");
  const inicioIndice = v.getUint32(fim + 16, true);

  const indice = zip.slice(inicioIndice, fim);
  const vi = new DataView(indice.buffer);
  for (let e = 0; e < indice.length; ) {
    const tamanhoNome = vi.getUint16(e + 28, true);
    const nome = indice.slice(e + 46, e + 46 + tamanhoNome);
    if (new TextDecoder().decode(nome) !== arquivo) {
      e += 46 + tamanhoNome + vi.getUint16(e + 30, true) + vi.getUint16(e + 32, true);
      continue;
    }
    const local = vi.getUint32(e + 42, true);
    const dados = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const bruto = zip.slice(dados, dados + vi.getUint32(e + 20, true));
    const atual = vi.getUint16(e + 10, true) === 0 ? bruto : await inflar(bruto);
    const novo = new TextEncoder().encode(trocar(new TextDecoder().decode(atual)));

    // Entrada do índice: sem flags, sem compressão, CRC e tamanhos novos, dados onde ficava o índice.
    vi.setUint16(e + 8, 0, true);
    vi.setUint16(e + 10, 0, true);
    vi.setUint32(e + 16, crc32(novo), true);
    vi.setUint32(e + 20, novo.length, true);
    vi.setUint32(e + 24, novo.length, true);
    vi.setUint32(e + 42, inicioIndice, true);

    const cabecalho = new Uint8Array(30);
    new DataView(cabecalho.buffer).setUint32(0, 0x04034b50, true);
    cabecalho.set(indice.slice(e + 6, e + 28), 4); // versão a tamanhos: mesmos campos, na mesma ordem
    new DataView(cabecalho.buffer).setUint16(26, tamanhoNome, true);

    const rodape = zip.slice(fim);
    new DataView(rodape.buffer).setUint32(16, inicioIndice + cabecalho.length + nome.length + novo.length, true);
    return juntar(zip.slice(0, inicioIndice), cabecalho, nome, novo, indice, rodape);
  }
  throw new Error("Pacote da extensão inválido.");
}

// Nome próprio por site: assim a extensão de uma instalação não substitui a de outra no Claude.
export const manifestoDoSite = (texto: string, origem: string) => {
  const manifesto = JSON.parse(texto);
  const { host } = new URL(origem);
  manifesto.name = `kaxa-${host.replace(/[^a-z0-9]+/gi, "-")}`;
  manifesto.display_name = `Kaxa (${host})`;
  manifesto.homepage = origem;
  manifesto.user_config.url.default = origem;
  return JSON.stringify(manifesto, null, 2);
};

export async function baixarExtensaoClaude() {
  const resposta = await fetch("/kaxa.mcpb");
  if (!resposta.ok) throw new Error("Não foi possível baixar a extensão.");
  const { origin } = window.location;
  const pacote = await trocarArquivoDoZip(new Uint8Array(await resposta.arrayBuffer()), "manifest.json", (t) => manifestoDoSite(t, origin));
  const url = URL.createObjectURL(new Blob([pacote], { type: "application/octet-stream" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "kaxa.mcpb";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // revogar já cancelaria o download em alguns navegadores
}
