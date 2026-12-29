import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { Badge, Btn, Card, Confirm, Empty, Field, Modal, PageHead, Spinner, inputCls, useToast } from "../components/ui";
import Logo from "../components/Logo";
import { fmtDate, inr, todayInput, whatsappLink } from "../utils";
import { Eye, MessageCircle, Plus, Printer, ReceiptText, Search, Trash2 } from "lucide-react";

function amountInWords(n: number): string {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (x: number): string => x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? " " + ones[x % 10] : "");
  const three = (x: number): string => Math.floor(x / 100) ? ones[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " + two(x % 100) : "") : two(x);
  if (!n) return "Zero Rupees Only";
  const parts: string[] = [];
  const cr = Math.floor(n / 10000000); n %= 10000000;
  const lk = Math.floor(n / 100000); n %= 100000;
  const th = Math.floor(n / 1000); n %= 1000;
  if (cr) parts.push(two(cr) + " Crore");
  if (lk) parts.push(two(lk) + " Lakh");
  if (th) parts.push(two(th) + " Thousand");
  if (n) parts.push(three(n));
  return parts.join(" ").trim() + " Rupees Only";
}

export function InvoiceDocument({ inv, settings }: any) {
  const b = inv.booking; const c = inv.customer;
  const cgst = inv.gst_amount ? Math.round(inv.gst_amount / 2) : 0;
  const sgst = inv.gst_amount ? inv.gst_amount - cgst : 0;
  return (
    <div className="print-area bg-white p-6 text-sm text-slate-800 sm:p-8" style={{ fontFamily: "Arial, sans-serif" }}>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-[3px] border-[#0A1F44] pb-4">
        <Logo />
        <div className="text-right text-xs leading-relaxed text-slate-600">
          <p className="text-base font-black text-[#0A1F44]">TAX INVOICE</p>
          <p>{settings.address || "Transport Nagar, Coimbatore, Tamil Nadu"}</p>
          <p>Phone: {settings.phone || ""} • Email: {settings.email || ""}</p>
          <p>GSTIN: <b>{settings.gstin || "—"}</b></p>
        </div>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg bg-slate-50 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Billed To</p>
          <p className="mt-1 text-base font-extrabold text-[#0A1F44]">{c?.name || b?.customer_name || "—"}</p>
          {c?.company && <p className="text-slate-600">{c.company}</p>}
          <p className="text-slate-600">{c?.address || ""}</p>
          <p className="text-slate-600">Phone: {c?.phone || b?.customer_phone || ""}</p>
          {c?.gstin && <p className="text-slate-600">GSTIN: <b>{c.gstin}</b></p>}
        </div>
        <div className="rounded-lg bg-slate-50 p-4 text-right sm:justify-self-end">
          <p><span className="text-slate-400">Invoice No: </span><b className="text-[#0A1F44]">{inv.invoice_no}</b></p>
          <p><span className="text-slate-400">Invoice Date: </span><b>{fmtDate(inv.date)}</b></p>
          <p><span className="text-slate-400">Booking ID: </span><b>{inv.booking_id}</b></p>
          <p><span className="text-slate-400">Booking Date: </span><b>{fmtDate(b?.date)}</b></p>
          <p><span className="text-slate-400">Vehicle No: </span><b>{b?.vehicle_reg_no || "—"}</b></p>
          <p className="mt-1"><Badge value={inv.payment_status} /></p>
        </div>
      </div>
      <div className="mt-5 rounded-lg border border-slate-200 p-4">
        <p><span className="text-slate-400">Route: </span><b>{b?.pickup} → {b?.delivery}</b></p>
        <p className="mt-1"><span className="text-slate-400">Goods: </span><b>{b?.goods_desc || "Goods transport"} {b?.goods_weight ? `(${b.goods_weight})` : ""}</b></p>
      </div>
      <table className="mt-5 w-full text-sm">
        <thead><tr className="bg-[#0A1F44] text-left text-white">
          <th className="rounded-l-lg px-3 py-2.5">Description</th><th className="px-3 py-2.5 text-right">Amount</th><th className="rounded-r-lg px-3 py-2.5 text-right w-28">—</th>
        </tr></thead>
        <tbody>
          <tr className="border-b border-slate-100"><td className="px-3 py-2.5">Transport charges — {b?.pickup} to {b?.delivery}</td><td className="px-3 py-2.5 text-right font-semibold">{inr(inv.transport_charge)}</td><td /></tr>
          {Number(inv.additional_charges) > 0 && <tr className="border-b border-slate-100"><td className="px-3 py-2.5">Additional charges (loading / other)</td><td className="px-3 py-2.5 text-right font-semibold">{inr(inv.additional_charges)}</td><td /></tr>}
          {inv.gst_percent > 0 && <>
            <tr className="border-b border-slate-100"><td className="px-3 py-2.5">CGST @ {Number(inv.gst_percent) / 2}%</td><td className="px-3 py-2.5 text-right">{inr(cgst)}</td><td /></tr>
            <tr className="border-b border-slate-100"><td className="px-3 py-2.5">SGST @ {Number(inv.gst_percent) / 2}%</td><td className="px-3 py-2.5 text-right">{inr(sgst)}</td><td /></tr>
          </>}
          <tr className="border-b-2 border-[#0A1F44] bg-orange-50 font-extrabold text-[#0A1F44]"><td className="px-3 py-3">TOTAL AMOUNT</td><td className="px-3 py-3 text-right text-base">{inr(inv.total_amount)}</td><td /></tr>
          <tr><td className="px-3 py-2.5 text-slate-500">Advance / Amount Paid</td><td className="px-3 py-2.5 text-right font-semibold text-emerald-700">− {inr(inv.advance_paid)}</td><td /></tr>
          <tr className="bg-slate-50 font-extrabold"><td className="px-3 py-2.5">BALANCE DUE</td><td className="px-3 py-2.5 text-right">{inr(inv.balance_due)}</td><td /></tr>
        </tbody>
      </table>
      <p className="mt-3 text-xs text-slate-500"><b>Amount in words:</b> {amountInWords(Math.round(inv.total_amount))}</p>
      <div className="mt-8 flex items-end justify-between gap-6">
        <p className="max-w-xs text-xs leading-relaxed text-slate-400">Payment terms: Balance payable on delivery / as agreed. Please quote Invoice No {inv.invoice_no} & Booking ID {inv.booking_id} in all payments.</p>
        <div className="text-center">
          <p className="mb-10 text-xs text-slate-400">For SRI ROSHITH TRANSPORT</p>
          <p className="border-t border-slate-300 pt-2 text-xs font-bold text-slate-600">Authorised Signatory</p>
        </div>
      </div>
    </div>
  );
}

export default function InvoicesPage({ user, presetBooking, clearPreset }: any) {
  const toast = useToast();
  const isAdmin = user.role === "admin";
  const [invoices, setInvoices] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [settings, setSettings] = useState<any>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<any>({ booking_id: "", date: todayInput(), additional_charges: 0, gst_percent: 0 });
  const [view, setView] = useState<any>(null);
  const [confirmDel, setConfirmDel] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setInvoices(await api.get(`/api/invoices${q ? `?q=${encodeURIComponent(q)}` : ""}`));
      if (isAdmin) setBookings(await api.get("/api/bookings"));
      setSettings(await api.get("/api/settings").catch(() => ({})));
    } catch (e: any) { toast(e.message, "error"); } finally { setLoading(false); }
  }, [q, isAdmin]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!presetBooking || loading) return;
    const existing = invoices.find((i) => i.booking_id === presetBooking.id);
    clearPreset?.();
    if (existing) setView(existing);
    else {
      setForm({ booking_id: presetBooking.id, date: todayInput(), additional_charges: 0, gst_percent: 0 });
      setCreateOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetBooking, loading]);

  const bookingById = (id: string) => bookings.find((b) => b.id === id);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const bk = bookingById(form.booking_id);
    try {
      const inv = await api.post("/api/invoices", { ...form, transport_charge: Number(bk?.charge || 0), additional_charges: Number(form.additional_charges || 0), gst_percent: Number(form.gst_percent || 0) });
      toast(`Invoice ${inv.invoice_no} generated.`);
      setCreateOpen(false); load(); setView(inv);
    } catch (err: any) { toast(err.message, "error"); }
  }

  return (
    <div className="anim-fade">
      <PageHead title="Invoices" sub="GST invoices in ₹ — generate from any booking, print/PDF, or share on WhatsApp. Advance paid & balance auto-calculate from payments."
        actions={
          <>
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className={inputCls + " w-52 pl-9"} placeholder="Search invoice / booking…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            {isAdmin && <Btn variant="orange" onClick={() => { setForm({ booking_id: bookings[0]?.id || "", date: todayInput(), additional_charges: 0, gst_percent: 0 }); setCreateOpen(true); }}><Plus size={16} /> New Invoice</Btn>}
          </>
        } />

      {loading ? <Spinner label="Loading invoices…" /> : invoices.length === 0 ? (
        <Empty icon={ReceiptText} title="No invoices yet" sub={isAdmin ? "Generate an invoice from any booking — transport charge is picked up automatically." : "Invoices issued for your bookings will appear here."} />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[840px]">
            <thead><tr className="border-b border-slate-100 bg-slate-50/70">
              {["Invoice No", "Date", "Customer", "Booking", "Total", "Paid", "Balance Due", "Status", "Actions"].map(h => <th key={h} className="px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">{h}</th>)}
            </tr></thead>
            <tbody>{invoices.map((iv: any) => (
              <tr key={iv.id} className="border-b border-slate-50 hover:bg-slate-50/80">
                <td className="px-3 py-2.5 text-sm font-extrabold text-[#0A1F44]">{iv.invoice_no}</td>
                <td className="px-3 py-2.5 text-sm">{fmtDate(iv.date)}</td>
                <td className="px-3 py-2.5 text-sm"><b>{iv.customer?.name || iv.booking?.customer_name || "—"}</b></td>
                <td className="px-3 py-2.5 text-sm">{iv.booking_id}</td>
                <td className="px-3 py-2.5 text-sm font-bold">{inr(iv.total_amount)}</td>
                <td className="px-3 py-2.5 text-sm text-emerald-700">{inr(iv.advance_paid)}</td>
                <td className="px-3 py-2.5 text-sm font-bold">{inr(iv.balance_due)}</td>
                <td className="px-3 py-2.5"><Badge value={iv.payment_status} /></td>
                <td className="px-3 py-2.5">
                  <div className="flex gap-1">
                    <Btn variant="ghost" size="sm" title="View / print invoice" onClick={() => setView(iv)}><Eye size={15} /></Btn>
                    <a href={whatsappLink(iv.customer?.phone || iv.booking?.customer_phone || "", `Hello ${iv.customer?.name || iv.booking?.customer_name}, your invoice ${iv.invoice_no} for booking ${iv.booking_id} (${iv.booking?.pickup} → ${iv.booking?.delivery}) totals ${inr(iv.total_amount)}. Advance paid: ${inr(iv.advance_paid)}. Balance due: ${inr(iv.balance_due)} (${iv.payment_status}). – SRI ROSHITH TRANSPORT`)} target="_blank" rel="noreferrer">
                      <Btn variant="ghost" size="sm" title="Share on WhatsApp"><MessageCircle size={15} className="text-emerald-600" /></Btn>
                    </a>
                    {isAdmin && <Btn variant="ghost" size="sm" title="Delete invoice" onClick={() => setConfirmDel(iv)}><Trash2 size={15} className="text-red-500" /></Btn>}
                  </div>
                </td>
              </tr>))}</tbody>
          </table>
        </Card>
      )}

      {createOpen && (
        <Modal title="Generate Invoice" onClose={() => setCreateOpen(false)}>
          <form onSubmit={create} className="grid gap-4 sm:grid-cols-2">
            <Field label="Booking" required className="sm:col-span-2">
              <select className={inputCls} required value={form.booking_id} onChange={(e) => setForm({ ...form, booking_id: e.target.value })}>
                <option value="">— Select booking —</option>
                {bookings.map((b: any) => {
                  const has = invoices.some((i) => i.booking_id === b.id);
                  return <option key={b.id} value={b.id} disabled={has}>{b.id} • {b.customer_name} • {b.pickup} → {b.delivery} • Charge {inr(b.charge)}{has ? " (invoice exists)" : ""}</option>;
                })}
              </select>
            </Field>
            {form.booking_id && bookingById(form.booking_id) && (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 sm:col-span-2">
                Transport charge auto-filled from booking: <b>{inr(bookingById(form.booking_id).charge)}</b> • Already paid: <b>{inr(bookingById(form.booking_id).paid_amount)}</b> • Vehicle: <b>{bookingById(form.booking_id).vehicle_reg_no || "—"}</b>
              </p>
            )}
            <Field label="Invoice Date"><input className={inputCls} type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Additional Charges (₹)"><input className={inputCls} type="number" min="0" value={form.additional_charges} onChange={(e) => setForm({ ...form, additional_charges: e.target.value })} placeholder="Loading, detention…" /></Field>
            <Field label="GST Rate"><select className={inputCls} value={form.gst_percent} onChange={(e) => setForm({ ...form, gst_percent: e.target.value })}>
              <option value={0}>No GST (0%)</option><option value={5}>GST 5%</option><option value={12}>GST 12%</option><option value={18}>GST 18% (CGST + SGST)</option>
            </select></Field>
            <div className="flex items-end justify-end gap-2 sm:col-span-2">
              <Btn variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Btn>
              <Btn variant="orange" type="submit"><ReceiptText size={15} /> Generate Invoice</Btn>
            </div>
          </form>
        </Modal>
      )}

      {view && (
        <Modal title={`Invoice ${view.invoice_no}`} onClose={() => setView(null)} wide>
          <div className="rounded-xl border border-slate-200"><InvoiceDocument inv={view} settings={settings} /></div>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <a href={whatsappLink(view.customer?.phone || view.booking?.customer_phone || "", `Hello, sharing invoice ${view.invoice_no} for booking ${view.booking_id}. Total: ${inr(view.total_amount)}, Balance due: ${inr(view.balance_due)}. – SRI ROSHITH TRANSPORT`)} target="_blank" rel="noreferrer">
              <Btn variant="success"><MessageCircle size={15} /> Share on WhatsApp</Btn>
            </a>
            <Btn variant="orange" onClick={() => window.print()}><Printer size={15} /> Print / Save as PDF</Btn>
          </div>
        </Modal>
      )}

      {confirmDel && <Confirm message={`Delete invoice ${confirmDel.invoice_no}? The booking and payments remain; you can regenerate a fresh invoice.`} onClose={() => setConfirmDel(null)} onConfirm={async () => { try { await api.del(`/api/invoices/${confirmDel.id}`); toast("Invoice deleted."); setConfirmDel(null); load(); } catch (e: any) { toast(e.message, "error"); } }} />}
    </div>
  );
}
