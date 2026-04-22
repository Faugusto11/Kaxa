import React from "react";

interface CardProps {
  label: string;
  icon: React.ReactNode;
  value: string;
}

const Card = ({ label, icon, value }: CardProps) => {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex flex-col justify-between transition-shadow">
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-slate-500 text-sm font-medium">
          {label}
        </h3>
        <div className="p-2.5 border border-slate-100 rounded-xl bg-slate-50 text-slate-400">
          {icon}
        </div>
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900">R$ {value}</p>
      </div>
    </div>
  );
};

export default Card;
