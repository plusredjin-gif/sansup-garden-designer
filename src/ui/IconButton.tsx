import type { LucideIcon } from "lucide-react";

type Props = {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  tip?: string;
  onClick?: () => void;
  vertical?: boolean;
};

function canHover(): boolean {
  if (typeof window === "undefined" || typeof matchMedia !== "function") return true;
  return matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export default function IconButton({ icon: Icon, label, shortcut, active, disabled, tip, onClick }: Props) {
  const title = tip ?? (shortcut ? `${label} (${shortcut})` : label);
  return (
    <button
      type="button"
      className={`icon-btn ${active ? "active" : ""}`}
      title={canHover() ? title : undefined}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon size={20} strokeWidth={1.8} />
      <span className="icon-label">{label}</span>
    </button>
  );
}
