import { Menu, Moon, Plus, Search, Sun, X } from "lucide-react";

const look = { size: 18, strokeWidth: 1.75, "aria-hidden": true };

export const MenuIcon = () => <Menu {...look} />;
export const CloseIcon = () => <X {...look} />;
export const SearchIcon = () => <Search {...look} />;
export const SunIcon = ({ className }: { className?: string }) => <Sun {...look} className={className} />;
export const MoonIcon = ({ className }: { className?: string }) => <Moon {...look} className={className} />;
export const PlusIcon = ({ className }: { className?: string }) => <Plus {...look} className={className} />;
