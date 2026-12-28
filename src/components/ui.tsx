"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-3xl border border-line bg-white p-5 shadow-sm sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

export type Tone = "blue" | "green" | "amber" | "red" | "slate";

const TONE_CLASS: Record<Tone, string> = {
  blue: "bg-tint text-blue-700 border-blue-200",
  green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-red-50 text-red-700 border-red-200",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
};

export function Badge({
  children,
  tone = "slate",
  className = "",
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-base font-bold leading-tight ${TONE_CLASS[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

const ALERT_CLASS: Record<Tone, string> = {
  blue: "border-blue-300 bg-tint text-blue-900",
  green: "border-emerald-300 bg-emerald-50 text-emerald-900",
  amber: "border-amber-300 bg-amber-50 text-amber-900",
  red: "border-red-300 bg-red-50 text-red-900",
  slate: "border-slate-300 bg-slate-50 text-slate-800",
};

export function Alert({
  tone = "blue",
  children,
  className = "",
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={`rounded-2xl border-2 px-5 py-4 text-lg font-bold leading-snug ${ALERT_CLASS[tone]} ${className}`}
    >
      {children}
    </div>
  );
}

export function PageTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-5">
      <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-3xl">
        {title}
      </h1>
      {subtitle ? <p className="mt-1.5 text-[17px] font-medium text-body">{subtitle}</p> : null}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  closable = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  closable?: boolean;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => {
        if (closable) onClose();
      }}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-2xl font-extrabold leading-snug text-ink">{title}</h2>
          {closable ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-line bg-white text-body hover:bg-canvas"
            >
              <X size={26} strokeWidth={2.5} />
            </button>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
}

export function InfoLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-line py-2.5 last:border-b-0">
      <span className="shrink-0 text-[16px] font-semibold text-muted">{label}</span>
      <span className="text-right text-[17px] font-bold text-ink">{children}</span>
    </div>
  );
}
