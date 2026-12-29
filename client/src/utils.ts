export const inr = (n: any) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });

export function fmtDate(d?: string | null): string {
  if (!d) return "—";
  const dt = new Date(d.length <= 10 ? d + "T00:00:00" : d);
  if (isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
export function fmtDateTime(d?: string | null): string {
  if (!d) return "—";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return String(d);
  return dt.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
export const todayInput = () => new Date().toISOString().slice(0, 10);

export function expiryBadge(date?: string | null): { label: string; cls: string } {
  if (!date) return { label: "Not set", cls: "bg-slate-100 text-slate-600" };
  const days = Math.floor((new Date(date + "T23:59:59").getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: `Expired ${fmtDate(date)}`, cls: "bg-red-100 text-red-700" };
  if (days <= 30) return { label: `Expires ${fmtDate(date)} (${days}d)`, cls: "bg-amber-100 text-amber-800" };
  return { label: fmtDate(date), cls: "bg-emerald-50 text-emerald-700" };
}

export function downloadCSV(filename: string, headers: string[], rows: any[][]) {
  const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers, ...rows].map((r) => r.map(esc).join(",")).join("\n");
  triggerDownload(filename.replace(/\.xls$/i, ".csv"), new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
}
/** Excel-readable .xls (HTML table workbook) — opens in MS Excel / LibreOffice. */
export function downloadExcel(filename: string, headers: string[], rows: any[][]) {
  const esc = (v: any) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body><table border="1"><thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></body></html>`;
  triggerDownload(filename.endsWith(".xls") ? filename : filename.replace(/\.\w+$/, "") + ".xls", new Blob(["\ufeff" + html], { type: "application/vnd.ms-excel" }));
}
function triggerDownload(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const waNumber = (phone: string) => {
  const d = String(phone || "").replace(/\D/g, "");
  if (!d) return "";
  return d.length === 10 ? "91" + d : d;
};
export const whatsappLink = (phone: string, text: string) => {
  const n = waNumber(phone);
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
};
export const mapsLink = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
export const mapsEmbed = (q: string) => `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;

export const printArea = () => window.print();
