// Chave de uma consulta de tarifa do ML: a tarifa depende de preço, tipo de anúncio e categoria, e
// é por esta combinação que as respostas de POST /api/anuncios/tarifas são guardadas e reaproveitadas.
// Mesmo formato da chave do backend (consultarTarifasEmLote em services/anuncios.ts).
export const chaveTarifa = (preco: number, tipo: "classico" | "premium", idCategoria: number | null) =>
  `${preco}|${tipo}|${idCategoria ?? ""}`;
