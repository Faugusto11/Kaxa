import React from 'react'

const Ads = () => {
  return (
     <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">

            <header className="mb-8">
                <h1 className="text-3xl font-bold text-slate-900">Gestão de Anúncios Mercado Livre</h1>
                <p className="text-modamym-slate-500 mt-1">Gerencie seus anúncios, acompanhe estoque e preços em tempo real.
                </p>
            </header>

            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 mb-6">
                <div className="flex flex-col md:flex-row gap-4 justify-between items-center">

                    <div className="relative w-full md:max-w-md">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <svg className="h-5 w-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </div>
                        <input type="text" placeholder="Buscar por título ou ID (MLB...)"
                            className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm placeholder-slate-400 
                                  focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green transition-all"/>
                    </div>

                    <div className="flex w-full md:w-auto gap-3 items-center">
                        <div className="relative flex-1 md:flex-none">
                            <select
                                className="appearance-none w-full md:w-48 pl-3 pr-10 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-sm 
                                       focus:outline-none focus:ring-2 focus:ring-modamym-green/20 focus:border-modamym-green transition-all">
                                <option>Todos os Status</option>
                                <option>Ativos</option>
                                <option>Pausados</option>
                                <option>Encerrados</option>
                            </select>
                            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                <svg className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24"
                                    stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                                        d="M19 9l-7 7-7-7" />
                                </svg>
                            </div>
                        </div>

                        <button className="flex items-center justify-center gap-2 bg-modamym-navy px-5 py-2.5 rounded-lg font-semibold text-sm
                                   hover:bg-gray-100 transition-all shadow-sm hover:shadow-md active:scale-95">
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            <span className="hidden sm:inline">Cadastrar Anúncio</span>
                        </button>
                    </div>

                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50/50 border-b border-slate-100">
                            <tr>
                                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Produto
                                </th>
                                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">ID ML
                                </th>
                                <th
                                    className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">
                                    Preço</th>
                                <th
                                    className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">
                                    Estoque</th>
                                <th
                                    className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">
                                    Status</th>
                                <th
                                    className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">
                                    Ações</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">

                            <tr className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-4">
                                        <div
                                            className="h-12 w-12 rounded-lg bg-slate-100 flex-shrink-0 overflow-hidden border border-slate-100">
                                            <img src="https://www.figma.com/api/mcp/asset/87d18b6e-693f-47e4-9a06-ec827ae73103"
                                                alt="Produto" className="h-full w-full object-cover"/>
                                        </div>
                                        <div className="max-w-xs md:max-w-sm">
                                            <h3 className="text-sm font-semibold text-slate-900 truncate"
                                                title="Sapato Beira Rio Salto Baixo Feminino Bico Fino">Sapato Beira Rio
                                                Salto Baixo Feminino Bico Fino</h3>
                                            <p className="text-[11px] text-slate-400 mt-0.5">Custo: R$ 89,90</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <span
                                        className="font-mono text-[12px] text-slate-500 bg-slate-50 px-2 py-1 rounded">MLB418612584</span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <span className="text-sm font-bold text-slate-900">R$ 143,08</span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span className="text-sm font-medium text-slate-600">12 unid.</span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span
                                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                                        Ativo
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <button
                                        className="p-1.5 text-slate-400 hover:text-modamym-green hover:bg-green-50 rounded-lg transition-all">
                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                                                d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                                        </svg>
                                    </button>
                                </td>
                            </tr>

                            <tr className="hover:bg-slate-50/50 transition-colors bg-red-50/10">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-4">
                                        <div
                                            className="h-12 w-12 rounded-lg bg-slate-100 flex-shrink-0 overflow-hidden border border-slate-100">
                                            <img src="https://www.figma.com/api/mcp/asset/424b91ba-63c4-49b3-ad27-0125bfbd78ca"
                                                alt="Produto" className="h-full w-full object-cover"/>
                                        </div>
                                        <div className="max-w-xs md:max-w-sm">
                                            <h3 className="text-sm font-semibold text-slate-900 truncate"
                                                title="Bota Beira Rio Luxo - Preto Napa Elegante Croco Malibu">Bota
                                                Beira Rio Luxo - Preto Napa Elegante Croco Malibu</h3>
                                            <p className="text-[11px] text-slate-400 mt-0.5">Custo: R$ 120,40</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <span
                                        className="font-mono text-[12px] text-slate-500 bg-slate-50 px-2 py-1 rounded">MLB429713695</span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <span className="text-sm font-bold text-slate-900">R$ 195,93</span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span className="text-sm font-bold text-red-500">0 unid.</span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <div className="flex flex-col items-center gap-1">
                                        <span
                                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800"
                                            title="Pausado automaticamente por falta de estoque">
                                            <svg className="h-3 w-3 mr-1 text-yellow-600" fill="none" viewBox="0 0 24 24"
                                                stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                                                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                            </svg>
                                            Pausado
                                        </span>
                                        <span className="text-[10px] text-red-600 font-medium">Sem estoque</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <button
                                        className="p-1.5 text-slate-400 hover:text-modamym-green hover:bg-green-50 rounded-lg transition-all">
                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                                                d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                                                d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                    </button>
                                </td>
                            </tr>

                            <tr className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-4">
                                        <div
                                            className="h-12 w-12 rounded-lg bg-slate-100 flex-shrink-0 overflow-hidden border border-slate-100 opacity-60">
                                            <img src="https://www.figma.com/api/mcp/asset/1ebec4e8-c7af-4b70-96f0-6b10a474ad55"
                                                alt="Produto" className="h-full w-full object-cover grayscale"/>
                                        </div>
                                        <div className="max-w-xs md:max-w-sm opacity-60">
                                            <h3 className="text-sm font-semibold text-slate-900 truncate"
                                                title="Parka Feminina Consciência Estilo E Conforto">Parka Feminina
                                                Consciência Estilo E Conforto</h3>
                                            <p className="text-[11px] text-slate-400 mt-0.5">Custo: R$ 115,00</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4 opacity-60">
                                    <span
                                        className="font-mono text-[12px] text-slate-500 bg-slate-50 px-2 py-1 rounded">MLB305419283</span>
                                </td>
                                <td className="px-6 py-4 text-right opacity-60">
                                    <span className="text-sm font-bold text-slate-900">R$ 283,96</span>
                                </td>
                                <td className="px-6 py-4 text-center opacity-60">
                                    <span className="text-sm font-medium text-slate-400">0 unid.</span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span
                                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-500">
                                        Encerrado
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <button
                                        className="p-1.5 text-slate-400 hover:text-modamym-navy hover:bg-slate-100 rounded-lg transition-all">
                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                    </button>
                                </td>
                            </tr>

                            <tr className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-4">
                                        <div
                                            className="h-12 w-12 rounded-lg bg-slate-100 flex-shrink-0 overflow-hidden border border-slate-100">
                                            <img src="https://www.figma.com/api/mcp/asset/41175501-a258-4311-b657-ded0ef37824f"
                                                alt="Produto" className="h-full w-full object-cover"/>
                                        </div>
                                        <div className="max-w-xs md:max-w-sm">
                                            <h3 className="text-sm font-semibold text-slate-900 truncate"
                                                title="Sapato Feminino Beira Rio Ultraconforto Napa Suprema">Sapato
                                                Feminino Beira Rio Ultraconforto Napa Suprema</h3>
                                            <p className="text-[11px] text-slate-400 mt-0.5">Custo: R$ 92,15</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <span
                                        className="font-mono text-[12px] text-slate-500 bg-slate-50 px-2 py-1 rounded">MLB510624371</span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <span className="text-sm font-bold text-slate-900">R$ 143,08</span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span className="text-sm font-medium text-slate-600">45 unid.</span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span
                                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                                        Ativo
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <button
                                        className="p-1.5 text-slate-400 hover:text-modamym-green hover:bg-green-50 rounded-lg transition-all">
                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                                                d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                                        </svg>
                                    </button>
                                </td>
                            </tr>

                        </tbody>
                    </table>
                </div>

                <div
                    className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <span className="text-sm text-slate-500 font-medium">
                        Total de anúncios: <span className="text-slate-900 font-bold">1.248</span>
                    </span>

                    <nav className="flex items-center gap-2">
                        <button
                            className="px-3 py-1.5 border border-slate-200 text-slate-400 bg-slate-50 rounded-lg cursor-not-allowed">Anterior</button>
                        <button
                            className="px-3 py-1.5 border border-slate-900 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 transition-colors">1</button>
                        <button
                            className="px-3 py-1.5 border border-slate-200 text-slate-600 bg-white rounded-lg font-medium hover:bg-slate-50 transition-colors">2</button>
                        <button
                            className="px-3 py-1.5 border border-slate-200 text-slate-600 bg-white rounded-lg font-medium hover:bg-slate-50 transition-colors">3</button>
                        <span className="text-slate-400">...</span>
                        <button
                            className="px-3 py-1.5 border border-slate-200 text-slate-600 bg-white rounded-lg hover:bg-slate-50 transition-colors">Próxima</button>
                    </nav>
                </div>
            </div>

    </div>
  )
}

export default Ads