"use client";

import { ReactNode, useEffect, useRef } from "react";
import { LucideIcon } from "lucide-react";

export const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(2).padStart(5, "0")}`;
};

const VARIANTS = {
  default: "bg-raised text-ink hover:bg-line",
  primary: "bg-accent text-accent-ink hover:brightness-95",
  ghost: "text-ink-muted hover:bg-raised hover:text-ink",
};

export const Button = ({
  onClick,
  disabled,
  variant = "default",
  title,
  className = "",
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  variant?: keyof typeof VARIANTS;
  title?: string;
  className?: string;
  children: ReactNode;
}) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    className={`focus-visible:ring-accent inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
    onClick={onClick}
    disabled={disabled}
  >
    {children}
  </button>
);

export const Field = ({
  label,
  value,
  min,
  max,
  step = 0.1,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
}) => (
  <label className="flex items-center justify-between gap-2 text-sm">
    <span className="text-ink-muted">{label}</span>
    <input
      type="number"
      min={min}
      max={max}
      step={step}
      className="border-line bg-stage text-ink focus:border-accent h-8 w-24 rounded-md border px-2 text-right focus:outline-none"
      value={Number(value.toFixed(2))}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  </label>
);

export const Select = ({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) => (
  <label className="flex items-center justify-between gap-2 text-sm">
    <span className="text-ink-muted">{label}</span>
    <select
      className="border-line bg-stage text-ink focus:border-accent h-8 w-40 rounded-md border px-2 focus:outline-none"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </label>
);

export type RailItem<T extends string> = { id: T; label: string; icon: LucideIcon; disabled?: boolean };

export const Rail = <T extends string>({
  label,
  items,
  active,
  onChange,
}: {
  label: string;
  items: Array<RailItem<T>>;
  active: T | null;
  onChange: (id: T | null) => void;
}) => (
  <nav className="bg-panel flex w-11 shrink-0 flex-col items-center gap-1 py-2" aria-label={label}>
    {items.map(({ id, label, icon: Icon, disabled }) => (
      <button
        key={id}
        type="button"
        title={label}
        aria-label={label}
        aria-pressed={active === id}
        disabled={disabled}
        className={`focus-visible:ring-accent flex h-9 w-9 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-30 ${
          active === id ? "bg-raised text-accent" : "text-ink-muted hover:bg-raised hover:text-ink"
        }`}
        onClick={() => onChange(active === id ? null : id)}
      >
        <Icon size={18} />
      </button>
    ))}
  </nav>
);

export const useClickOutside = (open: boolean, onClose: () => void) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, onClose]);

  return ref;
};

export const Popover = ({ align, children }: { align: "left" | "right"; children: ReactNode }) => (
  <div
    className={`border-line bg-panel absolute top-full z-20 mt-1 w-80 rounded-md border shadow-xl ${align === "left" ? "left-0" : "right-0"}`}
  >
    {children}
  </div>
);

export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-line flex flex-col gap-2 border-b p-3">
    <h3 className="text-ink text-sm font-semibold">{title}</h3>
    {children}
  </section>
);

export const Note = ({ children }: { children: ReactNode }) => (
  <p className="text-ink-muted px-3 py-6 text-center text-sm">{children}</p>
);
