import { NavLink } from "react-router-dom";
import type { ReactNode } from "react";
import { navItemClass } from "./sidebar.styles";

interface SidebarItemProps {
  to: string;
  icon: ReactNode;
  children: ReactNode;
  onClick?: () => void;
}

const SidebarItem = ({
  to,
  icon,
  children,
  onClick,
}: SidebarItemProps) => {
  return (
    <NavLink
      to={to}
      end
      onClick={onClick}
      className={navItemClass}
    >
      {icon}
      {children}
    </NavLink>
  );
};

export default SidebarItem;