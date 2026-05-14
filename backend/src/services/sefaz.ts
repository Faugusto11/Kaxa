import fs from 'fs';
import https from 'node:https';
import { buildSoap, parseNFe } from '../utils/xml.js';
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const createSefazAgent = () => {
    const pfxPath = process.env.A1_CERTIFICATE_PATH;

    if (!pfxPath) {
        throw new Error("A1_CERTIFICATE_PATH não configurado");
    }

    const pfxBuffer = fs.readFileSync(pfxPath);

    return new https.Agent({
        pfx: pfxBuffer,
        passphrase: process.env.A1_CERTIFICATE_PASSWORD || "",
    });
}

// Função para consultar a NFe utilizando a chave
const getNFe = async (NFeCode: string) => {
    const cnpj = process.env.CNPJ || "";
    
    const soapBody = buildSoap(cnpj, NFeCode);

    try {
        const response = await axios.post(
            "https://www1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx",
            soapBody,
            {
                httpsAgent: createSefazAgent(),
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
