import Card from "../../components/Finances/Card";

export default function FaturamentoLucro() {
  return (
    <>
      <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl space-y-6">

        {/* Header e Controles de Período */}
        <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Faturamento e Lucro</h1>
            <p className="text-slate-500 text-sm mt-1">Acompanhe o desempenho financeiro da sua loja no Mercado Livre</p>
          </div>

          <div className="flex flex-col md:flex-row flex-wrap items-start md:items-center gap-3 w-full lg:w-auto">
            {/* Seletor Rápido */}
            <div className="inline-flex bg-white rounded-xl shadow-sm border border-slate-200 p-1">
              <button className="px-3.5 py-2 text-sm font-medium rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors">Hoje</button>
              <button className="px-3.5 py-2 text-sm font-medium rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors">Esta semana</button>
              <button className="px-3.5 py-2 text-sm font-medium rounded-lg bg-emerald-800 text-white shadow-sm transition-colors">Este mês</button>
              <button className="px-3.5 py-2 text-sm font-medium rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors">Este ano</button>
            </div>

            {/* Data Customizada */}
            <div className="flex items-center bg-white rounded-xl shadow-sm border border-slate-200 p-1 pl-3">
              <input type="date" defaultValue="2023-11-01" className="text-sm text-slate-600 focus:outline-none bg-transparent font-medium cursor-pointer" />
              <span className="text-slate-400 text-sm mx-2">até</span>
              <input type="date" defaultValue="2023-11-30" className="text-sm text-slate-600 focus:outline-none bg-transparent font-medium cursor-pointer" />
              <button className="ml-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors">Aplicar</button>
            </div>

            {/* Exportar CSV */}
            <button className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-white border border-slate-200 text-slate-700 rounded-xl shadow-sm hover:bg-slate-50 transition-colors whitespace-nowrap ml-auto md:ml-0">
              <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Exportar CSV
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">

          <Card label="Receita Bruta Total" icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          } value="45.230,00" />

          <Card label="Custo Total Produtos" icon={
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
          } value="18.230,00" />

          <Card label="Total Taxas ML" icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
          } value="6.100,00" />

          <Card label="Lucro Líquido Total" icon={
               <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
          } value="20.900,00" />
          
          <Card label="Ticket Médio p/ Venda" icon={
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
                </svg>
          } value="2125,00" />

        </div>

        {/* Alertas e Destaques */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Card 1 (Sucesso) */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 flex items-start gap-4 hover:bg-slate-50 transition-colors">
            <div className="bg-emerald-100 text-emerald-600 p-2.5 rounded-full shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Produto mais lucrativo</h4>
              <p className="text-xs text-slate-500 mt-0.5">Fone de Ouvido Bluetooth Premium</p>
              <div className="mt-2">
                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-700">Margem: +45%</span>
              </div>
            </div>
          </div>

          {/* Card 2 (Perigo) */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 flex items-start gap-4 hover:bg-slate-50 transition-colors">
            <div className="bg-rose-100 text-rose-600 p-2.5 rounded-full shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Margem Negativa</h4>
              <p className="text-xs text-rose-600 font-medium mt-0.5">2 produtos vendidos abaixo do custo</p>
              <button className="mt-2 text-xs font-medium text-slate-500 hover:text-slate-800 underline transition-colors cursor-pointer">Verificar produtos</button>
            </div>
          </div>

          {/* Card 3 (Aviso) */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 flex items-start gap-4 hover:bg-slate-50 transition-colors">
            <div className="bg-amber-100 text-amber-600 p-2.5 rounded-full shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Sem NF-e / Custo</h4>
              <p className="text-xs text-amber-700 font-medium mt-0.5">5 produtos com custo desconhecido</p>
              <button className="mt-2 text-xs font-medium text-slate-500 hover:text-slate-800 underline transition-colors cursor-pointer">Atualizar custos</button>
            </div>
          </div>
        </div>

        {/* Área do Gráfico */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 w-full">
          <h2 className="text-lg font-bold text-slate-900 mb-4">Evolução do Faturamento e Lucro Líquido</h2>
          <div className="min-h-[300px] w-full bg-slate-50 rounded-xl flex items-center justify-center border-2 border-dashed border-slate-300">
            <p className="text-slate-400 font-medium flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
              </svg>
              [ Área reservada para o Gráfico - Chart.js / ApexCharts ]
            </p>
          </div>
        </div>

        {/* Tabela de Desempenho por Produto */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-slate-900">Desempenho por Produto</h2>
            <div className="relative w-full sm:w-72">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Buscar produto..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-50/80 text-slate-500 font-medium border-b border-slate-100">
                <tr>
                  <th scope="col" className="px-6 py-4 cursor-pointer hover:text-slate-800 transition-colors group">
                    <div className="flex items-center gap-1">Produto</div>
                  </th>
                  <th scope="col" className="px-6 py-4 cursor-pointer hover:text-slate-800 transition-colors group">
                    <div className="flex items-center gap-1">Qtd. Vendida</div>
                  </th>
                  <th scope="col" className="px-6 py-4 cursor-pointer hover:text-slate-800 transition-colors group">
                    <div className="flex items-center gap-1">Receita Gerada</div>
                  </th>
                  <th scope="col" className="px-6 py-4 cursor-pointer hover:text-slate-800 transition-colors group">
                    <div className="flex items-center gap-1">Custo Total</div>
                  </th>
                  <th scope="col" className="px-6 py-4 cursor-pointer hover:text-slate-800 transition-colors group">
                    <div className="flex items-center gap-1">Taxas ML</div>
                  </th>
                  <th scope="col" className="px-6 py-4 cursor-pointer text-slate-900 font-semibold bg-slate-100/50">
                    <div className="flex items-center gap-1">
                      Lucro Líquido
                      <svg className="w-3.5 h-3.5 text-slate-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                      </svg>
                    </div>
                  </th>
                  <th scope="col" className="px-6 py-4 cursor-pointer hover:text-slate-800 transition-colors group">
                    <div className="flex items-center gap-1">Margem (%)</div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {/* Linha 1 */}
                <tr className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <img
                        src="https://images.unsplash.com/photo-1612497843482-1dd239fe51df?ixlib=rb-1.2.1&auto=format&fit=crop&w=100&q=80"
                        alt="Fone de Ouvido Bluetooth Premium"
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                      />
                      <div>
                        <p className="font-medium text-slate-900">Fone de Ouvido Bluetooth Premium</p>
                        <p className="text-xs text-slate-500 mt-0.5">SKU: FON-BT-01</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">150</td>
                  <td className="px-6 py-4 font-semibold text-slate-800">R$ 15.000,00</td>
                  <td className="px-6 py-4 text-slate-600">R$ 5.000,00</td>
                  <td className="px-6 py-4 text-slate-600">R$ 3.250,00</td>
                  <td className="px-6 py-4 font-bold text-emerald-600 bg-slate-50/30">R$ 6.750,00</td>
                  <td className="px-6 py-4">
                    <span className="px-2.5 py-1 inline-flex items-center bg-emerald-100 text-emerald-700 rounded-md text-xs font-bold">+45%</span>
                  </td>
                </tr>

                {/* Linha 2 */}
                <tr className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <div>
                        <p className="font-medium text-slate-900">Relógio Smartwatch Pro</p>
                        <p className="text-xs text-slate-500 mt-0.5">SKU: REL-SW-PRO</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">80</td>
                  <td className="px-6 py-4 font-semibold text-slate-800">R$ 8.000,00</td>
                  <td className="px-6 py-4 text-slate-600">R$ 4.000,00</td>
                  <td className="px-6 py-4 text-slate-600">R$ 1.600,00</td>
                  <td className="px-6 py-4 font-bold text-emerald-600 bg-slate-50/30">R$ 2.400,00</td>
                  <td className="px-6 py-4">
                    <span className="px-2.5 py-1 inline-flex items-center bg-emerald-100 text-emerald-700 rounded-md text-xs font-bold">+30%</span>
                  </td>
                </tr>

                {/* Linha 3 */}
                <tr className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                      </div>
                      <div>
                        <p className="font-medium text-slate-900">Capa Anti-Impacto Celular</p>
                        <p className="text-xs text-slate-500 mt-0.5">SKU: CAP-CEL-05</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">200</td>
                  <td className="px-6 py-4 font-semibold text-slate-800">R$ 4.000,00</td>
                  <td className="px-6 py-4 text-slate-600">R$ 1.000,00</td>
                  <td className="px-6 py-4 text-slate-600">R$ 1.800,00</td>
                  <td className="px-6 py-4 font-bold text-emerald-600 bg-slate-50/30">R$ 1.200,00</td>
                  <td className="px-6 py-4">
                    <span className="px-2.5 py-1 inline-flex items-center bg-emerald-100 text-emerald-700 rounded-md text-xs font-bold">+30%</span>
                  </td>
                </tr>

                {/* Linha 4 (Margem Negativa) */}
                <tr className="hover:bg-rose-50/50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <div>
                        <p className="font-medium text-slate-900">Película de Vidro Temperado</p>
                        <p className="text-xs text-slate-500 mt-0.5">SKU: PEL-VID-01</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">50</td>
                  <td className="px-6 py-4 font-semibold text-slate-800">R$ 500,00</td>
                  <td className="px-6 py-4 text-slate-600">R$ 400,00</td>
                  <td className="px-6 py-4 text-slate-600">R$ 150,00</td>
                  <td className="px-6 py-4 font-bold text-rose-600 bg-rose-50/30">- R$ 50,00</td>
                  <td className="px-6 py-4">
                    <span className="px-2.5 py-1 inline-flex items-center bg-rose-100 text-rose-700 rounded-md text-xs font-bold">-10%</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Footer da Tabela / Paginação */}
          <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between text-sm bg-slate-50/50">
            <span className="text-slate-500">
              Mostrando <span className="font-medium text-slate-900">4</span> de <span className="font-medium text-slate-900">128</span> produtos
            </span>
            <div className="flex items-center gap-2">
              <button className="px-3 py-1.5 border border-slate-200 text-slate-400 bg-slate-50 rounded-lg cursor-not-allowed">Anterior</button>
              <button className="px-3 py-1.5 border border-slate-900 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 transition-colors">1</button>
              <button className="px-3 py-1.5 border border-slate-200 text-slate-600 bg-white rounded-lg font-medium hover:bg-slate-50 transition-colors">2</button>
              <button className="px-3 py-1.5 border border-slate-200 text-slate-600 bg-white rounded-lg font-medium hover:bg-slate-50 transition-colors">3</button>
              <span className="text-slate-400">...</span>
              <button className="px-3 py-1.5 border border-slate-200 text-slate-600 bg-white rounded-lg hover:bg-slate-50 transition-colors">Próxima</button>
            </div>
          </div>
        </div>

      </div>
    </>
  );
}