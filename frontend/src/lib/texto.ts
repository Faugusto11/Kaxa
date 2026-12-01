// Sem acentos e em minúsculas dos dois lados da busca: quem procura "colonia" espera achar "Colônia".
export const normalizar = (texto: string) =>
  texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
