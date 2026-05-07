"use client";

import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import type { ReactNode } from "react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  closeOnOutsideClick?: boolean;
  showClose?: boolean;
  ambient?: boolean;
  className?: string;
}

export default function Modal({
  open,
  onClose,
  closeOnOutsideClick = true,
  showClose = true,
  ambient = true,
  className,
  children,
}: ModalProps) {
  return (
    <div
      className={cn(
        "fixed z-50 inset-0 flex justify-center items-center transition-all duration-medium ease-out-expo",
        open ? "visible opacity-100" : "invisible opacity-0",
      )}
      style={{
        background: open
          ? "radial-gradient(ellipse 60% 50% at 50% 30%, rgba(94, 106, 210, 0.10), transparent 60%), rgba(8, 9, 10, 0.45)"
          : undefined,
        backdropFilter: open ? "blur(8px) saturate(110%)" : undefined,
        WebkitBackdropFilter: open ? "blur(8px) saturate(110%)" : undefined,
      }}
      onClick={closeOnOutsideClick ? onClose : () => {}}
      onKeyDown={(e) => {
        if (e.key === "Escape" && closeOnOutsideClick) {
          onClose();
        }
      }}
      role="presentation"
    >
      <div
        className={cn(
          "relative bg-popover text-popover-foreground border border-border-subtle rounded-2xl shadow-xl overflow-hidden transition-all duration-medium ease-out-expo",
          "flex flex-col max-h-[70vh] mx-4",
          open ? "scale-100 opacity-100 translate-y-0" : "scale-[0.98] opacity-0 translate-y-2",
          className,
        )}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px z-20"
          style={{
            background:
              "linear-gradient(90deg, transparent 5%, rgba(94, 106, 210, 0.7) 50%, transparent 95%)",
          }}
        />
        {ambient && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-40 z-0"
            style={{
              background:
                "radial-gradient(ellipse 80% 100% at 50% 0%, rgba(94, 106, 210, 0.10), transparent 70%)",
            }}
          />
        )}
        {showClose && (
          <button
            type="button"
            className="absolute top-3.5 right-3.5 z-20 inline-flex items-center justify-center w-8 h-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-elevated border border-transparent hover:border-border-subtle transition-all duration-base ease-out-expo"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={16} strokeWidth={2} />
          </button>
        )}
        <div className="relative flex flex-col flex-1 min-h-0 z-10">{children}</div>
      </div>
    </div>
  );
}

type PillTone = "neutral" | "info" | "success" | "warning" | "danger" | "primary";

const pillToneStyles: Record<PillTone, string> = {
  neutral: "bg-surface-elevated text-secondary border-border-subtle",
  info: "bg-info/10 text-info border-info/20",
  success: "bg-success-subtle text-success border-success/20",
  warning: "bg-warning-subtle text-warning border-warning/20",
  danger: "bg-danger-subtle text-danger border-danger/20",
  primary: "bg-accent text-primary border-primary/20",
};

export function ModalPill({
  tone = "neutral",
  children,
  pulse = false,
  className,
}: {
  tone?: PillTone;
  children: ReactNode;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-medium uppercase tracking-wider whitespace-nowrap",
        pillToneStyles[tone],
        className,
      )}
    >
      {pulse && (
        <span
          className={cn("w-1.5 h-1.5 rounded-full bg-current", pulse && "animate-live-pulse")}
        />
      )}
      {children}
    </span>
  );
}

export function ModalEyebrow({
  children,
  dot = true,
  className,
}: {
  children: ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground",
        className,
      )}
    >
      {dot && <span className="w-1 h-1 rounded-full bg-primary" />}
      {children}
    </span>
  );
}

export function ModalHeader({
  eyebrow,
  title,
  subtitle,
  pill,
  trailing,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  pill?: { tone?: PillTone; label: string; pulse?: boolean };
  trailing?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "shrink-0 px-7 pt-7 pb-5 border-b border-border-subtle",
        "bg-gradient-to-b from-surface-elevated/40 to-transparent",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex items-center gap-3">
          {typeof eyebrow === "string" ? <ModalEyebrow>{eyebrow}</ModalEyebrow> : eyebrow}
          {pill && (
            <ModalPill tone={pill.tone ?? "neutral"} pulse={pill.pulse}>
              {pill.label}
            </ModalPill>
          )}
        </div>
        {trailing && <div className="mr-10">{trailing}</div>}
      </div>
      <h2
        className="text-xl font-semibold text-foreground leading-tight"
        style={{ letterSpacing: "-0.02em" }}
      >
        {title}
      </h2>
      {subtitle && <p className="mt-2 text-sm text-secondary leading-snug max-w-xl">{subtitle}</p>}
    </header>
  );
}

export function ModalBody({
  children,
  padded = true,
  className,
}: {
  children: ReactNode;
  padded?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex-1 min-h-0 overflow-y-auto", padded && "px-7 py-6", className)}>
      {children}
    </div>
  );
}

export function ModalFooter({
  meta,
  children,
  className,
}: {
  meta?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <footer
      className={cn(
        "shrink-0 flex items-center justify-between gap-3 px-7 py-4 border-t border-border-subtle bg-surface-sunken/40",
        className,
      )}
    >
      <div className="text-[11px] font-mono text-muted-foreground tabular-nums truncate">
        {meta}
      </div>
      <div className="flex items-center gap-2 shrink-0">{children}</div>
    </footer>
  );
}

export function ModalDivider({ label, className }: { label?: string; className?: string }) {
  if (!label) {
    return <div className={cn("h-px bg-border-subtle", className)} />;
  }

  return (
    <div className={cn("flex items-center gap-3 my-4", className)}>
      <div className="flex-1 h-px bg-border-subtle" />
      <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </span>
      <div className="flex-1 h-px bg-border-subtle" />
    </div>
  );
}

interface SidePanelProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  closeOnOutsideClick?: boolean;
  showClose?: boolean;
  width?: string;
  className?: string;
}

export function SidePanel({
  open,
  onClose,
  closeOnOutsideClick = true,
  showClose = true,
  width = "min(640px, 92vw)",
  className,
  children,
}: SidePanelProps) {
  return (
    <div
      className={cn(
        "fixed z-50 inset-0 transition-all duration-medium ease-out-expo",
        open ? "visible opacity-100" : "invisible opacity-0",
      )}
      style={{
        background: open
          ? "radial-gradient(ellipse 60% 50% at 80% 30%, rgba(94, 106, 210, 0.08), transparent 60%), rgba(8, 9, 10, 0.40)"
          : undefined,
        backdropFilter: open ? "blur(6px) saturate(110%)" : undefined,
        WebkitBackdropFilter: open ? "blur(6px) saturate(110%)" : undefined,
      }}
      onClick={closeOnOutsideClick ? onClose : () => {}}
      onKeyDown={(e) => {
        if (e.key === "Escape" && closeOnOutsideClick) {
          onClose();
        }
      }}
      role="presentation"
    >
      <aside
        aria-modal="true"
        className={cn(
          "absolute right-0 top-0 bottom-0 bg-popover text-popover-foreground border-l border-border-subtle shadow-xl overflow-hidden",
          "flex flex-col",
          "transition-transform duration-medium ease-out-expo",
          open ? "translate-x-0" : "translate-x-full",
          className,
        )}
        style={{ width }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-px z-20"
          style={{
            background:
              "linear-gradient(180deg, transparent 5%, rgba(94, 106, 210, 0.6) 50%, transparent 95%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-32 z-0"
          style={{
            background:
              "radial-gradient(ellipse 100% 80% at 0% 50%, rgba(94, 106, 210, 0.08), transparent 70%)",
          }}
        />
        {showClose && (
          <button
            type="button"
            className="absolute top-3.5 right-3.5 z-20 inline-flex items-center justify-center w-8 h-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-elevated border border-transparent hover:border-border-subtle transition-all duration-base ease-out-expo"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={16} strokeWidth={2} />
          </button>
        )}
        <div className="relative flex flex-col flex-1 min-h-0 z-10">{children}</div>
      </aside>
    </div>
  );
}
