import { XMLParser } from "fast-xml-parser";
import { gunzipSync } from "zlib";
import { NFeItem, NFeParsed } from "../models/utils.js";

// Função para construir o corpo da requisição pra consulta da NFe
const buildSoap = (cnpj: string, nfeCode: string, ambiente: "1" | "2" = "1") => {
    const cleanCnpj = cnpj.replace(/\D/g, "");
    const cleanNfeCode = nfeCode.replace(/\D/g, "");

    const cUFAutor = cleanNfeCode.substring(0, 2);

    const xmlContent = `<distDFeInt xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01"><tpAmb>${ambiente}</tpAmb><cUFAutor>${cUFAutor}</cUFAutor><CNPJ>${cleanCnpj}</CNPJ><consChNFe><chNFe>${cleanNfeCode}</chNFe></consChNFe></distDFeInt>`;

    return `<?xml version="1.0" encoding="utf-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:nfe="http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe"><soapenv:Header/><soapenv:Body><nfe:nfeDistDFeInteresse><nfe:nfeDadosMsg>${xmlContent}</nfe:nfeDadosMsg></nfe:nfeDistDFeInteresse></soapenv:Body></soapenv:Envelope>`;
};

// Extrai o nfeProc do XML (string) e retorna o objeto infNFe
function extrairInfNFe(xml: string): any {
    const parser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: "@_",
        isArray: (name) => name === "det",
        removeNSPrefix: true,
    });

    const parsed = parser.parse(xml);

    // Tenta nfeProc (NF-e autorizada com protocolo)
    const infNFe = parsed?.nfeProc?.NFe?.infNFe;
    if (infNFe) return infNFe;

    // Tenta NFe sozinha (sem protocolo, menos comum)
    const infNFeDirect = parsed?.NFe?.infNFe;
    if (infNFeDirect) return infNFeDirect;

    return null;
}

// Função para parsear o XML de resposta SOAP da Sefaz.
// A resposta vem como envelope SOAP onde o conteúdo real da NF-e
// está compactado em gzip e codificado em base64 dentro de <docZip>.
export const parseNFe = (soapXml: string): NFeParsed => {
    const soapParser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: "@_",
        isArray: (name) => name === "docZip",
        removeNSPrefix: true,
        textNodeName: "#text",
    });

    const soap = soapParser.parse(soapXml);

    // Navega pelo envelope SOAP até retDistDFeInt
    const body = soap?.Envelope?.Body;
    const retDist =
        body?.nfeDistDFeInteresseResponse?.nfeDistDFeInteresseResult?.retDistDFeInt
        ?? body?.retDistDFeInt;

    if (!retDist) {
        throw new Error("Resposta da Sefaz em formato inesperado.");
    }

    // Verifica o código de status da Sefaz
    const cStat = Number(retDist.cStat);
    if (cStat !== 138 && cStat !== 140) {
        const xMotivo: string = retDist.xMotivo ?? "Erro desconhecido";
        throw new Error(`Sefaz: ${xMotivo} (cStat ${cStat})`);
    }

    // Pega o primeiro docZip do lote
    const docZips: any[] = retDist?.loteDistDFeInt?.docZip ?? [];
    if (docZips.length === 0) {
        throw new Error("Nenhum documento encontrado para esta chave na Sefaz.");
    }

    const docZip = docZips[0];
    // O conteúdo base64 fica em #text quando o elemento tem atributos
    const base64Content: string =
        typeof docZip === "string" ? docZip : (docZip["#text"] ?? "");

    if (!base64Content) {
        throw new Error("Conteúdo do docZip está vazio.");
    }

    // Decodifica base64 e descomprime gzip
    let nfeXml: string;
    try {
        const compressed = Buffer.from(base64Content, "base64");
        nfeXml = gunzipSync(compressed).toString("utf-8");
    } catch {
        throw new Error("Falha ao descomprimir o documento da Sefaz.");
    }

    // Extrai infNFe do XML descomprimido
    const nfe = extrairInfNFe(nfeXml);
    if (!nfe) {
        throw new Error("Estrutura de NF-e inválida no XML.");
    }

    // ── Extrai os campos da nota ──────────────────────────────────────────────
    const chNFe: string = String(nfe["@_Id"] ?? "").replace("NFe", "");
    const fornecedor: string = nfe.emit?.xNome ?? "Desconhecido";
    const cnpjRaw: string = String(nfe.emit?.CNPJ ?? "").replace(/\D/g, "");
    const cnpjFornecedor: string = cnpjRaw.replace(
        /(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/,
        "$1.$2.$3/$4-$5",
    );
    const dataEmissao: string = String(nfe.ide?.dhEmi ?? nfe.ide?.dEmi ?? "").substring(0, 10);
    const numeroNota: string = String(nfe.ide?.nNF ?? "").padStart(9, "0");
    const valorTotal: number = Number(nfe.total?.ICMSTot?.vNF ?? 0);

    const detArray: any[] = Array.isArray(nfe.det) ? nfe.det : [nfe.det].filter(Boolean);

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
