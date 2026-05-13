// TIPAGENS DO SERVICE

export type DadosLogin = {
  usuario?: string;
  email?: string;
  senha?: string;
};

export type UsuarioAutenticado = {
  id: string;
  nome: string;
  email: string;
  perfil: string;
};

export type PayloadAutenticacao = {
  sub: string;
  nome: string;
  email: string;
  perfil: string;
};

// TIPAGENS DO CONTROLLER

export type ErroController = {
  status?: number;
  message?: string;
  details?: unknown;
};