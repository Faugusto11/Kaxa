import React, { type ReactNode } from 'react'

interface StatsCardProps {
    icon: ReactNode,
    percentage: string,
    value: string,
    description: string,
    color: string
}

const StatsCard = ({ icon, percentage, value, description }: StatsCardProps) => {
    return (
        <div
            className="stat-card-deco relative bg-card rounded-xl p-4 md:p-6 border border-border shadow-sm overflow-hidden transition-shadow duration-200 hover:shadow-md">
            <div className="flex items-start justify-between mb-4">
                <div
                    className="w-10 h-10 md:w-11 md:h-11 rounded-lg md:rounded-xl flex items-center justify-center shrink-0 bg-primary/10 text-[<%= color %>]">
                    {icon}
                </div>
                <span
                    className="flex items-center gap-1 text-[11px] md:text-xs font-semibold rounded-full px-2 py-1 bg-primary/10 text-[<%= color %>]">
                    {percentage}
                </span>
            </div>
            <div className="text-xl md:text-3xl font-bold text-foreground tracking-tight leading-none mb-1">
                {value}
            </div>
            <div className="text-xs md:text-[13px] text-muted-foreground font-medium">
                {description}
            </div>
        </div>
    )
}

export default StatsCard