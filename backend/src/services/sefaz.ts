import fs from 'fs';
import https from 'https';
import { buildSoap } from '../utils/xml.js';
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

console.log("CNPJ:", process.env.CNPJ);

// Acesso do certificado A1
const agent = new https.Agent({
  pfx: fs.readFileSync("./certificado.pfx"),
  passphrase: "SENHA_DO_CERTIFICADO",
});


// Função para consultar a NFe utilizando a chave
const getNFe = async (NFeCode: string) => {
    try {
        const response = await axios.post(
            "https://www1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx",
            buildSoap("CNPJ_DA_EMPRESA_VEM_DO_ENV", NFeCode),
            {
                httpsAgent: agent,
                headers: {
                "Content-Type": "text/xml;charset=UTF-8",
                SOAPAction:
                    "http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe/nfeDistDFeInteresse",
                },
            }
        );
    }
    catch (error) {
        console.error(error);
    }
}

export { getNFe };