import { useTheme } from "@/Context/ThemeContext";

// Cores do protótipo validado (#69). O canvas não lê as variáveis CSS do tema, então ficam aqui,
// uma versão por tema. A paleta categórica tem ordem fixa: a cor segue o item, não a posição.
const CORES = {
  light: {
    primaria: "#008236",
    primariaSuave: "rgba(0,130,54,.10)",
    alerta: "#d93b3b",
    texto: "#626b65",
    grade: "#ebe9e5",
    card: "#fbfaf9",
    frente: "#1d2225",
    borda: "#dcdad6",
    anterior: "#b5b2ab",
    paleta: ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4"],
  },
  dark: {
    primaria: "#2f9a55",
    primariaSuave: "rgba(47,154,85,.16)",
    alerta: "#e66767",
    texto: "#9aa6ab",
    grade: "rgba(255,255,255,.08)",
    card: "#1d2326",
    frente: "#f6f8f8",
    borda: "rgba(255,255,255,.15)",
    anterior: "rgba(255,255,255,.35)",
    paleta: ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181"],
  },
};

export type CoresGrafico = (typeof CORES)["light"];
export const useCoresGrafico = (): CoresGrafico => CORES[useTheme().theme];
