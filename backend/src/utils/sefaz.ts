import fs from 'fs';
import https from 'node:https';
import { buildSoap, parseNFe } from './xml.js';
import axios from 'axios';
import dotenv from 'dotenv';
import { buscarConfiguracaoSistema, obterSenhaCertificado } from '../services/configuracao.js';

dotenv.config();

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
}

// Função para consultar a NFe utilizando a chave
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
                SOAPAction:
                    "http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe/nfeDistDFeInteresse",
                },
            }
        );

        const parsedNFe = parseNFe(response.data); // Valida e extrai os dados da NFe, lançando erro se a estrutura for inválida
        //Com esses dados é pra subir pro banco de dados depois

        return parsedNFe;
    }
    catch (error) {
        console.error("Erro no serviço Sefaz:", error);
        throw error;
    }
}

export { getNFe };
