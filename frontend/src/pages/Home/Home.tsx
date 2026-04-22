import StatsCard from '../../components/StatsCard'

function Home() {
    return (
        <div className="px-4 py-6 md:p-8 pb-24 md:pb-8 flex-1 w-full mx-auto max-w-7xl">

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6 md:mb-8">
                <StatsCard description='Receita este mês' color='#00A63E' value='R$48.290' percentage='+18%' icon={<svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><line x1="12" x2="12" y1="1" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>} />
                <StatsCard description='Pedidos totais' color='#3B82F6' value='342' percentage='+7%' icon={<svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" x2="21" y1="6" y2="6" /></svg>} />
                <StatsCard description='Clientes ativos' color='#F59E0B' value='1' percentage='+23%' icon={<svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>} />
                <StatsCard description='Ticket médio' color='#EF4444' value='R$141' percentage='-3%' icon={<svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>} />
            </div>

            <div className="flex flex-col lg:grid lg:grid-cols-[1.6fr_1fr] gap-4 mb-6 md:mb-8">

                {/* Receita Mensal */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden w-full flex flex-col">
                    <div className="px-4 md:px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                        <div>
                            <div className="text-[14.5px] font-bold text-slate-900">Receita Mensal</div>
                            <div className="text-[12px] text-slate-500 mt-0.5">Janeiro – Março 2026</div>
                        </div>
                        <button className="px-3 py-1.5 bg-slate-50 rounded-lg text-xs font-semibold border border-slate-200 text-slate-600 hover:border-modamym-green hover:text-modamym-green transition-colors">
                            Este ano
                        </button>
                    </div>

                    <div className="p-4 md:p-6 overflow-x-auto w-full flex-1">
                        <div className="flex items-end gap-2 h-[200px] min-w-[450px] px-1">
                            {[
                                { label: 'Jan', height: '60%', active: false },
                                { label: 'Fev', height: '75%', active: false },
                                { label: 'Mar', height: '90%', active: true },
                                { label: 'Abr', height: '40%', active: false },
                                { label: 'Mai', height: '60%', active: false },
                                { label: 'Jun', height: '66%', active: false },
                                { label: 'Jul', height: '77%', active: false },
                                { label: 'Ago', height: '80%', active: false },
                                { label: 'Set', height: '65%', active: false },
                                { label: 'Out', height: '85%', active: false },
                                { label: 'Nov', height: '95%', active: false },
                                { label: 'Dez', height: '100%', active: false },
                            ].map(({ label, height, active }) => (
                                <div key={label} className="flex-1 flex flex-col items-center gap-2">
                                    <div className="flex-1 bg-slate-50 rounded-md w-full flex items-end overflow-hidden">
                                        <div
                                            className={`w-full rounded-md ${active ? 'bg-[linear-gradient(180deg,#00A63E,#059669)]' : 'bg-[rgba(0,166,62,0.12)]'}`}
                                            style={{ height }}
                                        />
                                    </div>
                                    <span className={`text-[10px] font-medium ${active ? 'text-slate-900 font-bold' : 'text-slate-400'}`}>
                                        {label}
                                    </span>
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-2 lg:flex justify-between mt-5 pt-4 border-t border-slate-100 gap-y-3 lg:gap-0">
                            <div className="text-center lg:text-left">
                                <div className="text-[16px] md:text-[18px] font-bold text-slate-900">R$48.290</div>
                                <div className="text-[11px] text-slate-500">Março (atual)</div>
                            </div>
                            <div className="text-center lg:text-left">
                                <div className="text-[16px] md:text-[18px] font-bold text-slate-900">R$39.840</div>
                                <div className="text-[11px] text-slate-500">Fevereiro</div>
                            </div>
                            <div className="text-center lg:text-left">
                                <div className="text-[16px] md:text-[18px] font-bold text-slate-900">R$32.100</div>
                                <div className="text-[11px] text-slate-500">Janeiro</div>
                            </div>
                            <div className="text-center lg:text-left">
                                <div className="text-[16px] md:text-[18px] font-bold text-[#00A63E]">+18%</div>
                                <div className="text-[11px] text-slate-500">vs mês anterior</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Vendas por Categoria */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden w-full flex flex-col">
                    <div className="px-4 md:px-6 py-4 border-b border-slate-100">
                        <div className="text-[14.5px] font-bold text-slate-900">Vendas por Categoria</div>
                        <div className="text-[12px] text-slate-500 mt-0.5">Distribuição atual</div>
                    </div>
                    <div className="p-6 flex-1 flex flex-col items-center justify-center">
                        <div className="flex flex-col sm:flex-row items-center gap-6">
                            <svg className="shrink-0 w-32 h-32 md:w-[140px] md:h-[140px]" viewBox="0 0 140 140">
                                <circle cx="70" cy="70" r="50" fill="none" stroke="#F4F6F8" strokeWidth="22" />
                                <circle cx="70" cy="70" r="50" fill="none" stroke="#00A63E" strokeWidth="22"
                                    strokeDasharray="131.9 314.16" strokeDashoffset={0} strokeLinecap="butt"
                                    transform="rotate(-90 70 70)" />
                                <circle cx="70" cy="70" r="50" fill="none" stroke="#3B82F6" strokeWidth="22"
                                    strokeDasharray="87.96 314.16" strokeDashoffset={-131.9}
                                    strokeLinecap="butt" transform="rotate(-90 70 70)" />
                                <circle cx="70" cy="70" r="50" fill="none" stroke="#F59E0B" strokeWidth="22"
                                    strokeDasharray="56.55 314.16" strokeDashoffset={-219.86}
                                    strokeLinecap="butt" transform="rotate(-90 70 70)" />
                                <circle cx="70" cy="70" r="50" fill="none" stroke="#E5E7EB" strokeWidth="22"
                                    strokeDasharray="37.7 314.16" strokeDashoffset={-276.41}
                                    strokeLinecap="butt" transform="rotate(-90 70 70)" />
                                <text x="70" y="65" textAnchor="middle" fontSize="20" fontWeight="700"
                                    fill="#101828" fontFamily="DM Sans,sans-serif">42%</text>
                                <text x="70" y="82" textAnchor="middle" fontSize="10" fill="#99A1AF"
                                    fontFamily="DM Sans,sans-serif">Calçados</text>
                            </svg>
                            <div className="flex flex-col gap-3 w-full sm:w-auto">
                                {[
                                    { color: '#00A63E', label: 'Calçados', pct: '42%' },
                                    { color: '#3B82F6', label: 'Jaquetas', pct: '28%' },
                                    { color: '#F59E0B', label: 'Botas', pct: '18%' },
                                    { color: '#E5E7EB', label: 'Outros', pct: '12%' },
                                ].map(({ color, label, pct }) => (
                                    <div key={label} className="flex items-center gap-2.5">
                                        <div className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: color }} />
                                        <span className="text-[13px] text-slate-500">{label}</span>
                                        <span className="text-[13px] font-bold text-slate-900 ml-auto pl-4">{pct}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex flex-col xl:grid xl:grid-cols-[1.6fr_1fr] gap-4">

                {/* Pedidos Recentes */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden w-full flex flex-col">
                    <div className="px-4 md:px-6 py-4 md:py-5 border-b border-slate-100 flex items-center justify-between">
                        <div>
                            <div className="text-[14.5px] font-bold text-slate-900">Pedidos Recentes</div>
                            <div className="text-[12px] text-slate-500 mt-0.5">12 pedidos aguardando processamento</div>
                        </div>
                        <button className="px-4 py-2 bg-slate-50 rounded-lg text-xs font-semibold border border-slate-200 text-slate-600 hover:border-modamym-green hover:text-modamym-green transition-colors">
                            Ver todos →
                        </button>
                    </div>
                    <div className="overflow-x-auto w-full">
                        <table className="w-full text-left border-collapse min-w-[600px] whitespace-nowrap">
                            <thead className="bg-slate-50/80 border-b border-slate-100">
                                <tr>
                                    {['Pedido', 'Cliente', 'Produto', 'Valor', 'Status', 'Ação'].map((h) => (
                                        <th key={h} className="px-4 md:px-6 py-3.5 text-[11px] font-bold text-slate-500 tracking-wider uppercase">
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {[
                                    {
                                        id: '#4821', name: 'Ana Souza', email: 'ana@email.com', initial: 'A',
                                        gradient: 'linear-gradient(135deg,#00A63E,#059669)',
                                        product: 'Parka Feminina Consciência', value: 'R$285,60',
                                        status: 'Pago', statusClass: 'bg-[#e8f7ee] text-[#00A63E]',
                                    },
                                    {
                                        id: '#4820', name: 'Carlos Lima', email: 'carlos@email.com', initial: 'C',
                                        gradient: 'linear-gradient(135deg,#3B82F6,#6366F1)',
                                        product: 'Bota Beira Rio Napa', value: 'R$134,93',
                                        status: 'Enviado', statusClass: 'bg-blue-50 text-blue-500',
                                    },
                                    {
                                        id: '#4819', name: 'Maria Oliveira', email: 'maria@email.com', initial: 'M',
                                        gradient: 'linear-gradient(135deg,#F59E0B,#EF4444)',
                                        product: 'Sapato Ultraconforto', value: 'R$143,92',
                                        status: 'Pendente', statusClass: 'bg-amber-50 text-amber-500',
                                    },
                                ].map((row) => (
                                    <tr key={row.id} className="hover:bg-slate-50/50 transition-colors">
                                        <td className="px-4 md:px-6 py-3.5">
                                            <span className="font-bold text-slate-900 text-sm">{row.id}</span>
                                        </td>
                                        <td className="px-4 md:px-6 py-3.5">
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                                                    style={{ background: row.gradient }}
                                                >
                                                    {row.initial}
                                                </div>
                                                <div>
                                                    <div className="text-[13px] font-semibold text-slate-900">{row.name}</div>
                                                    <div className="text-[11px] text-slate-500">{row.email}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 md:px-6 py-3.5 text-slate-600 text-[13px] max-w-[160px] overflow-hidden text-ellipsis">
                                            {row.product}
                                        </td>
                                        <td className="px-4 md:px-6 py-3.5 font-bold text-slate-900 text-[14px]">
                                            {row.value}
                                        </td>
                                        <td className="px-4 md:px-6 py-3.5">
                                            <span className={`inline-flex items-center gap-[5px] px-2.5 py-1 rounded-full text-[11px] font-semibold ${row.statusClass}`}>
                                                {row.status}
                                            </span>
                                        </td>
                                        <td className="px-4 md:px-6 py-3.5">
                                            <button className="px-3 md:px-4 py-1.5 rounded-lg border border-slate-200 bg-white text-[12px] font-semibold text-slate-600 transition hover:border-[#00A63E] hover:text-[#00A63E]">
                                                Ver
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Top Produtos */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden w-full h-fit">
                    <div className="px-4 md:px-6 py-4 border-b border-slate-100">
                        <div className="text-[14.5px] font-bold text-slate-900">Top Produtos</div>
                        <div className="text-[12px] text-slate-500 mt-0.5">Mais vendidos este mês</div>
                    </div>

                    <div className="p-4 md:p-6 flex flex-col divide-y divide-slate-100">
                        {[
                            {
                                rank: 1, rankClass: 'bg-emerald-50 text-[#00A63E]',
                                img: 'https://www.figma.com/api/mcp/asset/424b91ba-63c4-49b3-ad27-0125bfbd78ca',
                                name: 'Parka Consciência', sales: '84 vendas', revenue: 'R$23.990',
                            },
                            {
                                rank: 2, rankClass: 'bg-emerald-50 text-[#00A63E]',
                                img: 'https://www.figma.com/api/mcp/asset/87d18b6e-693f-47e4-9a06-ec827ae73103',
                                name: 'Bota Beira Rio Napa', sales: '67 vendas', revenue: 'R$9.040',
                            },
                            {
                                rank: 3, rankClass: 'bg-slate-50 text-slate-500',
                                img: 'https://www.figma.com/api/mcp/asset/1ebec4e8-c7af-4b70-96f0-6b10a474ad55',
                                name: 'Sapato Salto Baixo', sales: '52 vendas', revenue: 'R$7.484',
                            },
                            {
                                rank: 4, rankClass: 'bg-slate-50 text-slate-500',
                                img: 'https://www.figma.com/api/mcp/asset/41175501-a258-4311-b657-ded0ef37824f',
                                name: 'Sapato Ultraconforto', sales: '48 vendas', revenue: 'R$6.908',
                            },
                        ].map(({ rank, rankClass, img, name, sales, revenue }) => (
                            <div key={rank} className="flex items-center gap-3 py-3">
                                <div className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0 ${rankClass}`}>
                                    {rank}
                                </div>
                                <div className="w-11 h-11 rounded-lg border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                                    <img src={img} alt="" className="w-10 h-10 object-contain mix-blend-multiply" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="text-[13px] font-semibold text-slate-900 truncate">{name}</div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">{sales}</div>
                                </div>
                                <div className="text-sm font-bold text-slate-900 shrink-0">{revenue}</div>
                            </div>
                        ))}
                    </div>
                </div>

            </div>
        </div>
    )
}

export default Home