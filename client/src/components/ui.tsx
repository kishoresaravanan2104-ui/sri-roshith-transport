import React, { createContext, useContext, useEffect } from "react";
import { createPortal } from "react-dom";
import { Loader2, X, AlertTriangle, CheckCircle2 } from "lucide-react";

export const ToastCtx = createContext<(msg: string, type?: "success" | "error") => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100 placeholder:text-slate-400";
export const thCls = "px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap";
export const tdCls = "px-3 py-2.5 text-sm text-slate-700 align-middle";

export function Btn({ children, onClick, variant = "primary", size = "md", type, disabled, className = "", title }: any) {
  const styles: Record<string, string> = {
    primary: "bg-[#0A1F44] text-white hover:bg-[#143a7d] shadow-sm",
    orange: "bg-orange-500 text-white hover:bg-orange-600 shadow-sm",
    outline: "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50",
    ghost: "text-slate-600 hover:bg-slate-100",
    danger: "bg-red-600 text-white hover:bg-red-700",
    success: "bg-emerald-600 text-white hover:bg-emerald-700",
  };
  const sizes: Record<string, string> = { sm: "px-2.5 py-1.5 text-xs", md: "px-3.5 py-2 text-sm", lg: "px-5 py-2.5 text-sm" };
  return (
    <button type={type || "button"} title={title} disabled={disabled} onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg font-semibold transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none ${styles[variant]} ${sizes[size]} ${className}`}>
      {children}
    </button>
  );
}

export function Field({ label, required, children, className = "" }: any) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-bold text-slate-600">{label}{required && <span className="text-red-500"> *</span>}</span>
      {children}
    </label>
  );
}

let modalLockCount = 0;

export function Modal({ title, onClose, children, wide }: any) {
  // Lock background scrolling while any modal is open (nested-safe).
  useEffect(() => {
    modalLockCount++;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      modalLockCount--;
      if (modalLockCount <= 0) { modalLockCount = 0; document.body.style.overflow = prevOverflow; }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Portal to <body>: guarantees true viewport-fixed positioning above the app
  // header (z-30) and sidebar (z-50), regardless of transformed ancestors
  // (page fade animations would otherwise become the containing block).
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-[#060f24]/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className={`anim-pop relative flex max-h-[90vh] w-full ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"} flex-col overflow-hidden rounded-2xl bg-white shadow-2xl`}>
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
          <h3 className="font-extrabold text-[#0A1F44]">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function Confirm({ message, onConfirm, onClose, confirmLabel = "Delete" }: any) {
  return (
    <Modal title="Please confirm" onClose={onClose}>
      <div className="flex gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600"><AlertTriangle size={20} /></div>
        <p className="text-sm text-slate-600 pt-2">{message}</p>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn variant="danger" onClick={onConfirm}>{confirmLabel}</Btn>
      </div>
    </Modal>
  );
}

const STATUS_STYLES: Record<string, string> = {
  Available: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "On Trip": "bg-blue-50 text-blue-700 ring-blue-200",
  Maintenance: "bg-amber-50 text-amber-800 ring-amber-200",
  Inactive: "bg-slate-100 text-slate-600 ring-slate-200",
  "On Leave": "bg-amber-50 text-amber-800 ring-amber-200",
  Pending: "bg-amber-50 text-amber-800 ring-amber-200",
  Confirmed: "bg-sky-50 text-sky-700 ring-sky-200",
  "Vehicle Assigned": "bg-violet-50 text-violet-700 ring-violet-200",
  "In Transit": "bg-indigo-50 text-indigo-700 ring-indigo-200",
  Delivered: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  Cancelled: "bg-red-50 text-red-700 ring-red-200",
  Scheduled: "bg-slate-100 text-slate-700 ring-slate-200",
  "Picked Up": "bg-cyan-50 text-cyan-700 ring-cyan-200",
  Paid: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "Partially Paid": "bg-amber-50 text-amber-800 ring-amber-200",
  Unpaid: "bg-red-50 text-red-700 ring-red-200",
};
export function Badge({ value }: { value?: string }) {
  if (!value) return <span className="text-slate-400">—</span>;
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${STATUS_STYLES[value] || "bg-slate-100 text-slate-700 ring-slate-200"}`}>{value}</span>;
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-400"><Loader2 className="animate-spin" size={32} /><span className="text-sm font-medium">{label}</span></div>;
}

export function Empty({ icon: Icon, title, sub, action }: any) {
  return (
    <div className="anim-fade flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-14 text-center">
      {Icon && <div className="mb-1 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0A1F44]/5 text-[#0A1F44]"><Icon size={26} /></div>}
      <p className="font-bold text-[#0A1F44]">{title}</p>
      {sub && <p className="max-w-sm text-sm text-slate-500">{sub}</p>}
      {action}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, sub, tone = "navy" }: any) {
  const tones: Record<string, string> = {
    navy: "bg-[#0A1F44] text-orange-400",
    orange: "bg-orange-500 text-white",
    green: "bg-emerald-600 text-white",
    red: "bg-red-500 text-white",
    blue: "bg-blue-600 text-white",
    amber: "bg-amber-500 text-white",
  };
  return (
    <div className="anim-fade group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(10,31,68,.05)] transition hover:shadow-[0_8px_24px_rgba(10,31,68,.10)] hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-1 text-2xl font-extrabold text-[#0A1F44]">{value}</p>
          {sub && <p className="mt-0.5 text-xs text-slate-400">{sub}</p>}
        </div>
        {Icon && <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tones[tone] || tones.navy}`}><Icon size={20} /></div>}
      </div>
    </div>
  );
}

export function PageHead({ title, sub, actions }: any) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0A1F44]">{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = "" }: any) {
  return <div className={`rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_10px_rgba(10,31,68,.05)] ${className}`}>{children}</div>;
}

export function SuccessNote({ children }: any) {
  return <div className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800"><CheckCircle2 size={17} className="mt-0.5 shrink-0" />{children}</div>;
}
