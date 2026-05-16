import fs from 'fs';
import https from 'node:https';
import { buildSoap, parseNFe } from '../utils/xml.js';
import axios from 'axios';
import { buscarConfiguracaoSistema, obterSenhaCertificado } from './configuracao.js';

const createSefazAgent = async () => {
    const configuracao = await buscarConfiguracaoSistema();
    const pfxPath = configuracao.caminho_certificado_configuracao_sistema;

    if (!pfxPath) {
        throw new Error("Certificado A1 não configurado");
    }

    const pfxBuffer = fs.readFileSync(pfxPath);
    const passphrase = await obterSenhaCertificado();

    return new https.Agent({
        pfx: pfxBuffer,
        passphrase,
    });
};

const getNFe = async (NFeCode: string) => {
    const configuracao = await buscarConfiguracaoSistema();
    const cnpj = configuracao.cnpj_configuracao_sistema || "";

    if (!cnpj) {
        throw new Error("CNPJ não configurado");
    }

    const soapBody = buildSoap(cnpj, NFeCode);

    try {
        const response = await axios.post(
            "https://www1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx",
            soapBody,
            {
                httpsAgent: await createSefazAgent(),
                headers: {
                    "Content-Type": "text/xml;charset=UTF-8",
                    SOAPAction: "http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe/nfeDistDFeInteresse",
                },
            }
        );

        return parseNFe(response.data);
    } catch (error) {
        console.error("Erro no serviço Sefaz:", error);
        throw error;
    }
};

export { getNFe };
