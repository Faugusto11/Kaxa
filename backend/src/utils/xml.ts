import { XMLParser } from "fast-xml-parser";
import { NFeItem, NFeParsed } from "../models/utils.js";

// Função para construir o corpo da requisição pra consulta da NFe
const buildSoap = (cnpj: string, nfeCode: string, ambiente: "1" | "2" = "1") => {
    const cleanCnpj = cnpj.replace(/\D/g, "");
    const cleanNfeCode = nfeCode.replace(/\D/g, "");

    const cUFAutor = cleanNfeCode.substring(0, 2);

    const xmlContent = `<distDFeInt xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01"><tpAmb>${ambiente}</tpAmb><cUFAutor>${cUFAutor}</cUFAutor><CNPJ>${cleanCnpj}</CNPJ><consChNFe><chNFe>${cleanNfeCode}</chNFe></consChNFe></distDFeInt>`;

    return `<?xml version="1.0" encoding="utf-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:nfe="http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe"><soapenv:Header/><soapenv:Body><nfe:nfeDistDFeInteresse><nfe:nfeDadosMsg>${xmlContent}</nfe:nfeDadosMsg></nfe:nfeDistDFeInteresse></soapenv:Body></soapenv:Envelope>`;
};


// Função para parsear o XML de resposta da consulta da NFe, ele extraí os dados relevantes e retorna um objeto estruturado
export const parseNFe = (xml: string): NFeParsed => {
    const parser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: "@_",
        isArray: (name) => name === "det",
    });

    const parsed = parser.parse(xml);
    const nfe = parsed?.nfeProc?.NFe?.infNFe;

    if (!nfe) throw new Error("Estrutura de NF-e inválida no XML.");

    const chNFe: string = nfe["@_Id"].replace("NFe", "");
    const fornecedor: string = nfe.emit?.xNome ?? "Desconhecido";
    const cnpjFornecedor: string = String(nfe.emit?.CNPJ ?? "").replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
    const dataEmissao: string = nfe.ide?.dhEmi?.substring(0, 10) ?? "";
    const numeroNota: string = String(nfe.ide?.nNF ?? "").padStart(9, "0");
    const valorTotal: number = Number(nfe.total?.ICMSTot?.vNF ?? 0);

    const detArray: any[] = Array.isArray(nfe.det) ? nfe.det : [nfe.det];

    const itens: NFeItem[] = detArray.map((det: any) => {
        const prod = det.prod;
        const nItem: number = Number(det["@_nItem"]);

        // id_item: usa cProd como base + nItem para garantir unicidade por nota
        const id_item = Number(`${Number(chNFe.substring(9, 23)) % 1000000}${String(nItem).padStart(3, "0")}`);

        const ean = String(prod.cEAN ?? "").replace(/\D/g, "") || null;
        const ncm = String(prod.NCM ?? "").replace(/\D/g, "") || null;
        const cest = String(prod.CEST ?? "").replace(/\D/g, "") || null;

        return {
            id_item,
            nome: prod.xProd ?? "",
            quantidade: Number(prod.qCom ?? 0),
            valor: Number(prod.vUnCom ?? 0),
            ean: ean ? ean.substring(0, 13) : null,
            ncm: ncm ? ncm.substring(0, 8) : null,
            cest: cest ? cest.substring(0, 7) : null,
        };
    });

    return {
        codigo_nfe: chNFe,
        fornecedor,
        cnpj_fornecedor: cnpjFornecedor,
        data_emissao: dataEmissao,
        numero_nota: numeroNota,
        valor_total: valorTotal,
        itens,
    };
};

export { buildSoap };
