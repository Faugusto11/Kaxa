export const navBaseClass =
  "relative flex items-center gap-2.75 px-3 py-2.25 rounded-[9px] text-[13.5px] font-medium no-underline transition-all duration-150";

export const navSectionClass =
  "text-[10px] font-bold text-white/30 tracking-[1.2px] uppercase px-3 mb-1.5";

export const navItemClass = ({
  isActive,
}: {
  isActive: boolean;
}) =>
  `${navBaseClass} ${
    isActive
      ? "bg-[rgba(0,166,62,0.2)] text-[#4ade80]"
      : "text-white/75 hover:bg-white/[0.07] hover:text-white/90"
  }`;