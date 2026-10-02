// Filtro de período sobre uma coluna datetime, com as datas escolhidas na tela ("AAAA-MM-DD").
//
// O fim é exclusivo no dia seguinte, e não "<= data_ate": a coluna é datetime, e comparar com a data
// pura viraria "<= AAAA-MM-DD 00:00:00", deixando de fora tudo o que aconteceu no último dia do
// período — inclusive a lista de um único dia, que voltaria vazia. E sem envolver a coluna numa
// função (date(coluna) <= ?), que anularia o índice dela.
//
// Acrescenta às listas de quem chama, para compor com os demais filtros da consulta.
export const filtrarPeriodo = (
    coluna: string,
    periodo: { data_de?: string; data_ate?: string },
    condicoes: string[],
    parametros: (string | number)[],
) => {
    if (periodo.data_de) {
        condicoes.push(`${coluna} >= ?`);
        parametros.push(periodo.data_de);
    }
    if (periodo.data_ate) {
        condicoes.push(`${coluna} < date_add(?, interval 1 day)`);
        parametros.push(periodo.data_ate);
    }
};
