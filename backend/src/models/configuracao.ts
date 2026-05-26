export type ConfiguracaoSistema = {
    id_configuracao_sistema: number;
    admin_senha_configuracao_sistema: string;
    codigo_recuperacao_configuracao_sistema: string | null;
    cnpj_configuracao_sistema: string | null;
    caminho_certificado_configuracao_sistema: string | null;
    senha_certificado_configuracao_sistema: string | null;
};

export type DadosConfiguracaoSistema = {
    cnpj?: string | null;
    caminhoCertificado?: string | null;
    senhaCertificado?: string | null;
};

export type StatusMercadoLivre = {
    status: "desconectado" | "conectado" | "erro";
    idUsuario: number | null;
    dataExpiracao: Date | string | null;
};

export type ConfiguracaoPublicaSistema = {
    cnpj: string | null;
    caminhoCertificado: string | null;
    senhaCertificadoConfigurada: boolean;
    mercadoLivre: StatusMercadoLivre;
};
