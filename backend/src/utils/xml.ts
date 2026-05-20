import { XMLParser } from "fast-xml-parser";
import { gunzipSync } from "zlib";
import { NFeItem, NFeParsed } from "../models/utils.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

const nfeParser = () =>
    new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: "@_",
        isArray: (name) => name === "det",
        removeNSPrefix: true,
        textNodeName: "#text",
    });

function formatarCnpj(raw: string): string {
    return raw
        .replace(/\D/g, "")
        .replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
}

// Extrai NFeParsed a partir de um objeto infNFe já parseado
function extrairDadosInfNFe(infNFe: any): NFeParsed {
    const chNFe: string = String(infNFe["@_Id"] ?? "").replace("NFe", "");
    const fornecedor: string = infNFe.emit?.xNome ?? "Desconhecido";
    const cnpjFornecedor: string = formatarCnpj(String(infNFe.emit?.CNPJ ?? ""));
    const dataEmissao: string = String(infNFe.ide?.dhEmi ?? infNFe.ide?.dEmi ?? "").substring(0, 10);
    const numeroNota: string = String(infNFe.ide?.nNF ?? "").padStart(9, "0");
    const valorTotal: number = Number(infNFe.total?.ICMSTot?.vNF ?? 0);

    const detArray: any[] = Array.isArray(infNFe.det)
        ? infNFe.det
        : [infNFe.det].filter(Boolean);

    const itens: NFeItem[] = detArray.map((det: any) => {
        const prod = det.prod;
        const nItem: number = Number(det["@_nItem"] ?? 0);
        const id_item = Number(
            `${Number(chNFe.substring(9, 23)) % 1000000}${String(nItem).padStart(3, "0")}`,
        );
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

    return { codigo_nfe: chNFe, fornecedor, cnpj_fornecedor: cnpjFornecedor, data_emissao: dataEmissao, numero_nota: numeroNota, valor_total: valorTotal, itens };
}

// ── Parse direto de arquivo XML (upload pelo usuário) ─────────────────────────
// Aceita procNFe (com protocolo) ou NFe puro.
export const parseNFeXmlDireto = (xmlString: string): NFeParsed => {
    const parsed = nfeParser().parse(xmlString);

    const infNFe =
        parsed?.nfeProc?.NFe?.infNFe ??
        parsed?.NFe?.infNFe;

    if (!infNFe) {
        throw new Error(
            "XML inválido ou não reconhecido. Envie o arquivo XML da NF-e (procNFe).",
        );
    }

    return extrairDadosInfNFe(infNFe);
};

// ── Parse da resposta SOAP da Sefaz (consulta por chave) ─────────────────────
export const parseNFe = (soapXml: string): NFeParsed => {
    const soapParser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: "@_",
        isArray: (name) => name === "docZip",
        removeNSPrefix: true,
        textNodeName: "#text",
    });

    const soap = soapParser.parse(soapXml);

    const body = soap?.Envelope?.Body;
    const retDist =
        body?.nfeDistDFeInteresseResponse?.nfeDistDFeInteresseResult?.retDistDFeInt ??
        body?.retDistDFeInt;

    if (!retDist) {
        throw new Error("Resposta da Sefaz em formato inesperado.");
    }

    const cStat = Number(retDist.cStat);
    if (cStat !== 138 && cStat !== 140) {
        const xMotivo: string = retDist.xMotivo ?? "Erro desconhecido";
        throw new Error(`Sefaz: ${xMotivo} (cStat ${cStat})`);
    }

    const docZips: any[] = retDist?.loteDistDFeInt?.docZip ?? [];
    if (docZips.length === 0) {
        throw new Error("Nenhum documento encontrado para esta chave na Sefaz.");
    }

    const docZip = docZips[0];
    const base64Content: string =
        typeof docZip === "string" ? docZip : (docZip["#text"] ?? "");

    if (!base64Content) {
        throw new Error("Conteúdo do docZip está vazio.");
    }

    let nfeXml: string;
    try {
        const compressed = Buffer.from(base64Content, "base64");
        nfeXml = gunzipSync(compressed).toString("utf-8");
    } catch {
        throw new Error("Falha ao descomprimir o documento da Sefaz.");
    }

    const inner = nfeParser().parse(nfeXml);

    // Caso 1: NF-e completa (procNFe) — tem os itens
    const infNFe = inner?.nfeProc?.NFe?.infNFe ?? inner?.NFe?.infNFe;
    if (infNFe) {
        return extrairDadosInfNFe(infNFe);
    }

    // Caso 2: resNFe — Sefaz retornou só o resumo sem itens (destinatário)
    const res = inner?.resNFe;
    if (res) {
        const fornecedor: string = res.xNome ?? "Desconhecido";
        const valorTotal: number = Number(res.vNF ?? 0);
        const chNFe: string = String(res.chNFe ?? "");
        throw new Error(
            `A Sefaz retornou apenas um resumo desta NF-e (sem itens). ` +
            `Fornecedor: ${fornecedor} | Valor: R$ ${valorTotal.toFixed(2)} | Chave: ${chNFe}. ` +
            `Use o cadastro via upload do XML para registrar os produtos desta nota.`,
        );
    }

    throw new Error("Estrutura de NF-e inválida no XML.");
};

// ── Construtor do envelope SOAP para consulta ─────────────────────────────────
const buildSoap = (cnpj: string, nfeCode: string, ambiente: "1" | "2" = "1") => {
    const cleanCnpj = cnpj.replace(/\D/g, "");
    const cleanNfeCode = nfeCode.replace(/\D/g, "");
    const cUFAutor = cleanNfeCode.substring(0, 2);
    const xmlContent = `<distDFeInt xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01"><tpAmb>${ambiente}</tpAmb><cUFAutor>${cUFAutor}</cUFAutor><CNPJ>${cleanCnpj}</CNPJ><consChNFe><chNFe>${cleanNfeCode}</chNFe></consChNFe></distDFeInt>`;
    return `<?xml version="1.0" encoding="utf-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:nfe="http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe"><soapenv:Header/><soapenv:Body><nfe:nfeDistDFeInteresse><nfe:nfeDadosMsg>${xmlContent}</nfe:nfeDadosMsg></nfe:nfeDistDFeInteresse></soapenv:Body></soapenv:Envelope>`;
};

export { buildSoap };
