// Sons das notificações, gerados na hora (sem arquivo para baixar nem licença de terceiros).
// Cada tipo imita um objeto de loja, para ser reconhecido sem olhar a tela.
type Mesa = { ctx: BaseAudioContext; saida: AudioNode; t0: number };

const envelope = ({ ctx, saida }: Mesa, t: number, dur: number, volume: number, ataque: number, firme = false) => {
  const ganho = ctx.createGain();
  ganho.gain.setValueAtTime(0.0001, t);
  ganho.gain.exponentialRampToValueAtTime(volume, t + ataque);
  // Sopro e motor seguram o volume; batida e sino caem desde o início.
  if (firme) ganho.gain.setValueAtTime(volume, t + dur * 0.7);
  ganho.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  ganho.connect(saida);
  return ganho;
};

type OpcoesNota = { onda?: OscillatorType; ate?: number; ataque?: number; corte?: number; firme?: boolean };
const nota = (m: Mesa, freq: number, em: number, dur: number, volume: number, { onda = "sine", ate, ataque = 0.005, corte, firme }: OpcoesNota = {}) => {
  const t = m.t0 + em;
  const osc = m.ctx.createOscillator();
  osc.type = onda;
  osc.frequency.setValueAtTime(freq, t);
  if (ate) osc.frequency.exponentialRampToValueAtTime(ate, t + dur);
  let fim: AudioNode = osc;
  if (corte) {
    const filtro = m.ctx.createBiquadFilter();
    filtro.frequency.value = corte;
    fim = osc.connect(filtro);
  }
  fim.connect(envelope(m, t, dur, volume, ataque, firme));
  osc.start(t);
  osc.stop(t + dur + 0.02);
};

type OpcoesRuido = { q?: number; ate?: number; ataque?: number; filtro?: BiquadFilterType };
const ruido = (m: Mesa, freq: number, em: number, dur: number, volume: number, { q = 1, ate, ataque = 0.002, filtro = "bandpass" }: OpcoesRuido = {}) => {
  const t = m.t0 + em;
  const amostras = m.ctx.createBuffer(1, Math.ceil(m.ctx.sampleRate * dur), m.ctx.sampleRate);
  const canal = amostras.getChannelData(0);
  for (let i = 0; i < canal.length; i++) canal[i] = Math.random() * 2 - 1;
  const fonte = m.ctx.createBufferSource();
  fonte.buffer = amostras;
  const f = m.ctx.createBiquadFilter();
  f.type = filtro;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (ate) f.frequency.exponentialRampToValueAtTime(ate, t + dur);
  fonte.connect(f).connect(envelope(m, t, dur, volume, ataque));
  fonte.start(t);
};

// Os parciais não são múltiplos exatos da nota: é isso que soa como metal.
const PARCIAIS_SINO: [number, number, number][] = [
  [1, 1, 1],
  [2.01, 0.55, 0.75],
  [2.76, 0.4, 0.55],
  [5.4, 0.22, 0.25],
];
const sino = (m: Mesa, freq: number, em: number, dur: number, volume: number) => {
  for (const [razao, v, d] of PARCIAIS_SINO) nota(m, freq * razao, em, dur * d, volume * v, { ataque: 0.002 });
};
const moeda = (m: Mesa, freq: number, em: number, volume: number) => {
  nota(m, freq, em, 0.16, volume, { ataque: 0.001 });
  nota(m, freq * 1.52, em, 0.11, volume * 0.6, { ataque: 0.001 });
};
const pancada = (m: Mesa, freq: number, em: number, dur: number, volume: number) => {
  nota(m, freq, em, dur, volume, { ate: freq * 0.4, ataque: 0.002 });
  ruido(m, freq * 5, em, dur * 0.4, volume * 0.7, { filtro: "lowpass" });
};

// O ganho iguala o volume percebido entre os sons.
type Som = { rotulo: string; duracao: number; ganho: number; tocar: (m: Mesa) => void };

export const SONS: Record<string, Som> = {
  // Caixa registradora: tecla, gaveta abrindo, sino duplo e moedas.
  nova_venda: {
    rotulo: "Nova venda",
    duracao: 1.5,
    ganho: 0.75,
    tocar: (m) => {
      ruido(m, 1800, 0, 0.05, 0.9, { q: 2 });
      pancada(m, 170, 0.07, 0.12, 0.6);
      ruido(m, 2200, 0.08, 0.16, 0.5, { ate: 5200, ataque: 0.05 });
      sino(m, 2093, 0.22, 1.7, 0.35);
      sino(m, 2637, 0.31, 1.8, 0.4);
      [4100, 4700, 4300, 5100].forEach((f, i) => moeda(m, f, 0.45 + i * 0.075, 0.1));
    },
  },
  // Fita adesiva puxada na caixa e a campainha da entrega.
  envio_pronto: {
    rotulo: "Pronto para enviar",
    duracao: 1.35,
    ganho: 0.9,
    tocar: (m) => {
      ruido(m, 1400, 0, 0.3, 0.5, { ate: 4200, ataque: 0.03, q: 2 });
      pancada(m, 150, 0.32, 0.15, 0.6);
      sino(m, 1319, 0.5, 0.9, 0.4);
      sino(m, 1047, 0.75, 1.1, 0.45);
    },
  },
  // A mesma gaveta, ao contrário: fecha com força e o sino sai abafado e descendo.
  venda_cancelada: {
    rotulo: "Venda cancelada",
    duracao: 0.95,
    ganho: 0.9,
    tocar: (m) => {
      ruido(m, 4800, 0, 0.22, 0.45, { ate: 900, ataque: 0.08 });
      pancada(m, 130, 0.22, 0.28, 1);
      nota(m, 523, 0.34, 0.2, 0.3, { onda: "triangle" });
      nota(m, 392, 0.52, 0.4, 0.32, { onda: "triangle", ate: 370 });
    },
  },
  // Moedas caindo de volta, cada vez mais graves e espaçadas.
  estorno: {
    rotulo: "Estorno",
    duracao: 1.35,
    ganho: 1.4,
    tocar: (m) => {
      let em = 0;
      [5200, 4700, 4200, 3700, 3200, 2700, 2300].forEach((f, i) => {
        moeda(m, f, em, 0.3);
        em += 0.07 + i * 0.022;
      });
      pancada(m, 180, em, 0.2, 0.5);
    },
  },
  // Duas batidas numa caixa vazia.
  estoque_conferir: {
    rotulo: "Confira o estoque",
    duracao: 0.8,
    ganho: 0.9,
    tocar: (m) => {
      pancada(m, 180, 0, 0.22, 0.9);
      pancada(m, 150, 0.28, 0.32, 0.9);
    },
  },
  // Toca-discos parando.
  anuncio_pausado: {
    rotulo: "Anúncio pausado",
    duracao: 0.85,
    ganho: 0.6,
    tocar: (m) => {
      nota(m, 520, 0, 0.8, 0.4, { onda: "sawtooth", ate: 55, ataque: 0.02, corte: 1400, firme: true });
      nota(m, 660, 0, 0.7, 0.2, { onda: "triangle", ate: 70, ataque: 0.02, firme: true });
    },
  },
  // Porta de aço descendo e a tranca.
  anuncio_encerrado: {
    rotulo: "Anúncio encerrado",
    duracao: 1.15,
    ganho: 0.85,
    tocar: (m) => {
      for (let i = 0; i < 8; i++) ruido(m, 1500 - i * 110, i * 0.055, 0.05, 0.45, { q: 3 });
      pancada(m, 95, 0.47, 0.4, 1);
      ruido(m, 3200, 0.82, 0.035, 0.6, { q: 4 });
      ruido(m, 2100, 0.93, 0.05, 0.75, { q: 4 });
    },
  },
  // Sonar: um pulso e dois ecos.
  anuncio_em_analise: {
    rotulo: "Anúncio em análise",
    duracao: 1.5,
    ganho: 1.8,
    tocar: (m) => [0.4, 0.14, 0.05].forEach((v, i) => nota(m, 1180, i * 0.42, 0.65, v, { ate: 1120, ataque: 0.008 })),
  },
  // Campainha de porta de loja: abriu.
  anuncio_ativo: {
    rotulo: "Anúncio ativado",
    duracao: 1.3,
    ganho: 0.65,
    tocar: (m) => {
      sino(m, 659, 0, 1.1, 0.4);
      sino(m, 784, 0.16, 1.2, 0.4);
      sino(m, 1047, 0.32, 1.5, 0.42);
    },
  },
  // Etiquetadora de preço (clac-clac) e o bipe do leitor de código de barras.
  preco_alterado: {
    rotulo: "Preço alterado",
    duracao: 0.65,
    ganho: 0.6,
    tocar: (m) => {
      ruido(m, 2600, 0, 0.04, 0.9, { q: 1.5 });
      pancada(m, 320, 0.01, 0.06, 0.4);
      ruido(m, 1500, 0.11, 0.05, 0.9, { q: 1.5 });
      pancada(m, 240, 0.12, 0.07, 0.4);
      nota(m, 2730, 0.28, 0.3, 0.2, { onda: "square", corte: 5000, firme: true });
    },
  },
  // Sirene subindo, três vezes.
  alerta_teto: {
    rotulo: "Alerta acima do limite",
    duracao: 1,
    ganho: 0.85,
    tocar: (m) => {
      for (let i = 0; i < 3; i++) nota(m, 600, i * 0.3, 0.28, 0.3, { onda: "sawtooth", ate: 1250, ataque: 0.02, corte: 2600, firme: true });
    },
  },
  // Buzina grave em três degraus para baixo.
  alerta_piso: {
    rotulo: "Alerta abaixo do limite",
    duracao: 1,
    ganho: 0.45,
    tocar: (m) => {
      [330, 262, 196].forEach((f, i) => {
        nota(m, f, i * 0.27, i === 2 ? 0.42 : 0.24, 0.35, { onda: "square", ataque: 0.015, corte: 1500, firme: true });
        nota(m, f * 1.01, i * 0.27, i === 2 ? 0.42 : 0.24, 0.2, { onda: "sawtooth", ataque: 0.015, corte: 1500, firme: true });
      });
    },
  },
  // Fanfarra de vitória.
  alerta_meta: {
    rotulo: "Meta atingida",
    duracao: 1.5,
    ganho: 0.5,
    tocar: (m) => {
      const trompete = (f: number, em: number, dur: number) => {
        nota(m, f, em, dur, 0.3, { onda: "sawtooth", ataque: 0.025, corte: 3200, firme: true });
        nota(m, f * 1.005, em, dur, 0.2, { onda: "sawtooth", ataque: 0.025, corte: 3200, firme: true });
      };
      [523, 523, 523].forEach((f, i) => trompete(f, i * 0.13, 0.13));
      [523, 659, 784, 1047].forEach((f) => trompete(f, 0.42, 1));
      ruido(m, 7000, 0.42, 0.7, 0.18, { filtro: "highpass" });
    },
  },
};

// Tipo que ainda não tem som próprio.
const SOM_PADRAO: Som = {
  rotulo: "Aviso",
  duracao: 0.4,
  ganho: 1.4,
  tocar: (m) => {
    nota(m, 880, 0, 0.25, 0.4, { ataque: 0.02 });
    nota(m, 1320, 0.12, 0.25, 0.4, { ataque: 0.02 });
  },
};

// Agenda um som em qualquer contexto; o compressor segura a soma das camadas.
export const agendarSom = (ctx: BaseAudioContext, tipo: string, t0: number) => {
  const som = SONS[tipo] ?? SOM_PADRAO;
  const compressor = ctx.createDynamicsCompressor();
  const geral = ctx.createGain();
  geral.gain.value = som.ganho;
  compressor.connect(geral).connect(ctx.destination);
  som.tocar({ ctx, saida: compressor, t0 });
  return som.duracao;
};

let audio: AudioContext | null = null;
let livreEm = 0;

export const tocarSom = async (tipo: string) => {
  try {
    audio ??= new AudioContext();
    const pedido = performance.now();
    await audio.resume();
    // Antes da primeira interação o navegador segura o áudio: aviso antigo não toca atrasado.
    if (performance.now() - pedido > 1000) return;
    // Um por vez (venda e alerta chegam juntos); numa rajada, o que passaria de 4 s fica mudo.
    const inicio = Math.max(audio.currentTime + 0.02, livreEm);
    if (inicio - audio.currentTime > 4) return;
    livreEm = inicio + agendarSom(audio, tipo, inicio);
  } catch {
    // Sem áudio disponível: a notificação continua na tela.
  }
};
