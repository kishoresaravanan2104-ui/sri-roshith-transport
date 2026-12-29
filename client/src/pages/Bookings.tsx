import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { Badge, Btn, Card, Confirm, Empty, Field, Modal, PageHead, Spinner, inputCls, useToast } from "../components/ui";
import Logo from "../components/Logo";
import { fmtDate, fmtDateTime, inr, todayInput, whatsappLink } from "../utils";
import { ClipboardList, Download, FileText, MessageCircle, Pencil, Plus, Route as RouteIcon, Search, Trash2, Eye } from "lucide-react";

function bookingDocTotals(b: any, trip: any) {
  const additional = Number(b.additional_charges || 0);
  const discount = Number(b.discount || 0);
  const gstPct = Number(b.gst_percent || 0);
  const base = Number(b.charge || 0);
  const tax = Math.round(Math.max(0, base + additional - discount) * gstPct) / 100;
  const total = Math.max(0, base + additional - discount + tax);
  const paid = Number(b.paid_amount || 0);
  const balance = Math.max(0, total - paid);
  const dist = Number(trip?.distance_km || b.distance_km || 0);
  const rate = Number(b.rate_per_km) > 0 ? Number(b.rate_per_km) : (dist > 0 && base > 0 ? Math.round((base / dist) * 100) / 100 : 0);
  const payStatus = total > 0 && balance <= 0 ? "Paid" : paid > 0 ? "Partially Paid" : total > 0 ? "Unpaid" : "Quote Pending";
  return { additional, discount, gstPct, base, tax, total, paid, balance, dist, rate, payStatus };
}

function BookingConfirmationDoc({ b, trip, cust, settings }: any) {
  const t = bookingDocTotals(b, trip);
  const pickupAt = trip?.start_at || b.start_at || b.date;
  const dropAt = trip?.actual_delivery || trip?.expected_delivery || b.end_at || "";
  const Sec = ({ title }: any) => <p className="mb-2 mt-6 border-b border-slate-300 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#0A1F44]">{title}</p>;
  const Row = ({ k, v }: any) => (
    <div className="flex justify-between gap-4 py-1"><span className="text-slate-400">{k}</span><span className="text-right font-semibold text-slate-800">{v}</span></div>
  );
  return (
    <div className="print-area bg-white p-7 text-sm text-slate-800 sm:p-9" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-[3px] border-[#0A1F44] pb-4">
        <div>
          <Logo />
          <div className="mt-3 text-xs leading-relaxed text-slate-600">
            <p className="text-sm font-bold text-[#0A1F44]">{settings.company_name || "SRI ROSHITH TRANSPORT"}</p>
            <p>{settings.address || ""}</p>
            <p>{settings.phone || ""} • {settings.email || ""}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[22px] font-black tracking-wide text-[#0A1F44]">BOOKING<br />CONFIRMATION</p>
          <table className="mt-2 text-xs">
            <tbody>
              <tr><td className="py-0.5 pr-3 text-left text-slate-400">Confirmation No</td><td className="rounded bg-orange-50 px-2 py-0.5 text-right font-extrabold text-orange-700 ring-1 ring-orange-200">BC-{b.id}</td></tr>
              <tr><td className="py-0.5 pr-3 text-left text-slate-400">Booking ID</td><td className="py-0.5 text-right font-bold text-[#0A1F44]">{b.id}</td></tr>
              <tr><td className="py-0.5 pr-3 text-left text-slate-400">Booking Date</td><td className="py-0.5 text-right font-semibold">{fmtDate(b.date)}</td></tr>
              <tr><td className="py-0.5 pr-3 text-left text-slate-400">Booking Status</td><td className="py-0.5 text-right"><Badge value={b.status} /></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <Sec title="Customer Information" />
      <div className="grid gap-x-8 sm:grid-cols-2">
        <Row k="Customer Name" v={b.customer_name} />
        <Row k="Mobile Number" v={b.customer_phone} />
        <Row k="Email Address" v={cust?.email || "—"} />
        <Row k="Customer Address" v={cust?.address || "—"} />
      </div>

      <Sec title="Vehicle Information" />
      <div className="grid gap-x-8 sm:grid-cols-2">
        <Row k="Vehicle Name / Model" v={b.vehicle_reg_no ? `${b.vehicle_name || "—"}` : "To be assigned"} />
        <Row k="Vehicle Registration Number" v={b.vehicle_reg_no || "To be assigned"} />
        <Row k="Vehicle Type" v={b.vehicle_type || "—"} />
        <Row k="Driver Name" v={b.driver_name || "To be assigned"} />
        <Row k="Driver Contact Number" v={b.driver_phone || "—"} />
      </div>

      <Sec title="Journey Details" />
      <div className="grid gap-x-8 sm:grid-cols-2">
        <Row k="Pickup Location" v={b.pickup} />
        <Row k="Drop Location" v={b.delivery} />
        <Row k="Pickup Date and Time" v={fmtDateTime(pickupAt)} />
        <Row k="Drop Date and Time" v={dropAt ? fmtDateTime(dropAt) : "To be scheduled"} />
        <Row k="Total Distance" v={t.dist > 0 ? `${t.dist} km` : "—"} />
        <Row k="Goods / Service Details" v={`${b.goods_desc || "—"}${b.goods_weight ? ` • ${b.goods_weight}` : ""}`} />
      </div>

      <Sec title="Booking Payment Details" />
      <table className="w-full max-w-md text-sm" style={{ marginLeft: "auto" }}>
        <tbody>
          <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-500">Base Fare</td><td className="py-1.5 text-right">{inr(t.base)}</td></tr>
          <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-500">Rate Per KM</td><td className="py-1.5 text-right">{t.rate > 0 ? `${inr(t.rate)} / km` : "—"}</td></tr>
          <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-500">Additional Charges</td><td className="py-1.5 text-right">{inr(t.additional)}</td></tr>
          <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-500">Discount</td><td className="py-1.5 text-right">− {inr(t.discount)}</td></tr>
          <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-500">GST / Tax{t.gstPct ? ` (${t.gstPct}%)` : ""}</td><td className="py-1.5 text-right">{inr(t.tax)}</td></tr>
          <tr className="bg-[#0A1F44] text-white"><td className="px-2 py-2 font-extrabold">Total Booking Amount</td><td className="px-2 py-2 text-right font-extrabold">{inr(t.total)}</td></tr>
          <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-500">Advance Payment</td><td className="py-1.5 text-right text-emerald-700 font-semibold">− {inr(t.paid)}</td></tr>
          <tr className="bg-orange-50 font-extrabold text-[#0A1F44]"><td className="px-2 py-2">Remaining Balance</td><td className="px-2 py-2 text-right">{inr(t.balance)}</td></tr>
          <tr><td className="py-1.5 text-slate-500">Payment Status</td><td className="py-1.5 text-right font-extrabold">{t.payStatus}</td></tr>
        </tbody>
      </table>

      <Sec title="Special Instructions" />
      <p className="text-slate-600">{b.goods_desc ? `${b.goods_desc}${b.goods_weight ? ` (${b.goods_weight})` : ""}. Please keep the goods ready at the pickup location.` : "Please keep the goods ready at the pickup location and share the contact person’s number with our driver."}</p>

      <Sec title="Terms and Conditions" />
      <p className="text-xs leading-relaxed text-slate-500">This confirmation is issued by {settings.company_name || "SRI ROSHITH TRANSPORT"} based on the booking details above. Pickup and delivery timings are estimates based on road conditions. Please quote Booking ID {b.id} in all communications. Balance amount is payable on delivery unless otherwise agreed. Goods are carried at the owner’s risk unless insured separately.</p>

      <div className="mt-10 flex items-end justify-between gap-6">
        <p className="max-w-xs text-xs leading-relaxed text-slate-400">Generated from the SRI ROSHITH TRANSPORT booking system. Please verify all details above and contact us immediately for any correction.</p>
        <div className="text-center">
          <p className="mb-10 text-xs text-slate-400">For {settings.company_name || "SRI ROSHITH TRANSPORT"}</p>
          <p className="border-t border-slate-300 pt-2 text-xs font-bold text-slate-600">Authorized Signature</p>
        </div>
      </div>

      <div className="mt-8 border-t border-slate-200 pt-3 text-center text-[11px] text-slate-400">
        {settings.company_name || "SRI ROSHITH TRANSPORT"} • {settings.address || ""} • {settings.phone || ""} • {settings.email || ""} • Confirmation BC-{b.id}
      </div>
    </div>
  );
}

const STATUSES = ["Pending", "Confirmed", "Vehicle Assigned", "In Transit", "Delivered", "Cancelled"];
const VTypes = ["Lorry", "Container", "LCV", "Tipper", "Open Body", "Tanker"];

export default function BookingsPage({ user, go }: any) {
  const toast = useToast();
  const isAdmin = user.role === "admin";
  const isCustomer = user.role === "customer";
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(""); const [status, setStatus] = useState("");
  const [customers, setCustomers] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const [newCustomer, setNewCustomer] = useState(false);
  const [confirmDel, setConfirmDel] = useState<any>(null);
  const [view, setView] = useState<any>(null);
  const [viewData, setViewData] = useState<any>(null);
  const [confRow, setConfRow] = useState<any>(null);
  const [confTrip, setConfTrip] = useState<any>(null);
  const [settings, setSettings] = useState<any>({});
  const [tripFor, setTripFor] = useState<any>(null);
  const [tripForm, setTripForm] = useState<any>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q); if (status) params.set("status", status);
      setBookings(await api.get(`/api/bookings?${params}`));
    } catch (e: any) { toast(e.message, "error"); } finally { setLoading(false); }
  }, [q, status]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    api.get("/api/customers").then(setCustomers).catch(() => {});
    if (!isCustomer) {
      api.get("/api/vehicles").then(setVehicles).catch(() => {});
      api.get("/api/drivers").then(setDrivers).catch(() => {});
    }
    api.get("/api/settings").then(setSettings).catch(() => {});
  }, [isAdmin, isCustomer]);

  async function openConfirmation(b: any) {
    setConfRow(b); setConfTrip(null);
    try {
      const trips = await api.get(`/api/trips?booking_id=${b.id}`);
      setConfTrip(trips?.[0] || null);
    } catch { /* document still renders from booking data */ }
  }
  async function downloadConfirmationPdf(b: any) {
    try {
      const link = await api.post(`/api/bookings/${b.id}/confirmation-link`, {});
      const res = await fetch(`${link.url}/pdf`);
      if (!res.ok) throw new Error("Could not generate the PDF. Please try again.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `Booking-Confirmation-${b.id}.pdf`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      toast(`Booking Confirmation PDF downloaded (BC-${b.id}).`);
    } catch (err: any) { toast(err.message, "error"); }
  }
  async function shareConfirmationWhatsApp(b: any, trip: any) {
    try {
      const t = bookingDocTotals(b, trip);
      const link = await api.post(`/api/bookings/${b.id}/confirmation-link`, {});
      const text = `Hello ${b.customer_name}, your Booking Confirmation (BC-${b.id}) is generated. Booking ID: ${b.id} | Status: ${b.status}. Journey: ${b.pickup} → ${b.delivery}. Total Booking Amount: ${inr(t.total)}. Advance Paid: ${inr(t.paid)}. Remaining Balance: ${inr(t.balance)} (${t.payStatus}). Download your Booking Confirmation PDF: ${link.url}/pdf — SRI ROSHITH TRANSPORT`;
      window.open(whatsappLink(b.customer_phone, text), "_blank");
    } catch (err: any) { toast(err.message, "error"); }
  }

  const hasTrip = (bk: any) => bk.status === "In Transit" || bk.status === "Delivered" || bk.vehicle_id;

  function openCreate() {
    setEditing(null); setNewCustomer(false);
    setForm({ date: todayInput(), customer_id: isCustomer ? user.ref_id : (customers[0]?.id || ""), pickup: "", delivery: "", goods_desc: "", goods_weight: "", vehicle_type: "Lorry", vehicle_id: "", driver_id: "", charge: 0, advance: 0, status: "Pending", nc_name: "", nc_phone: "", nc_company: "" });
    setFormOpen(true);
  }
  function openEdit(b: any) {
    setEditing(b);
    setForm({ ...b, vehicle_id: b.vehicle_id || "", driver_id: b.driver_id || "" });
    setFormOpen(true);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      const payload: any = { ...form };
      if (!editing && newCustomer && isAdmin) {
        const c = await api.post("/api/customers", { name: form.nc_name, phone: form.nc_phone, company: form.nc_company || "", email: "", address: "", gstin: "" });
        payload.customer_id = c.id; setCustomers((p) => [...p, c]);
      }
      delete payload.nc_name; delete payload.nc_phone; delete payload.nc_company;
      if (editing) { await api.put(`/api/bookings/${editing.id}`, payload); toast("Booking updated."); }
      else { const b = await api.post("/api/bookings", payload); toast(`Booking ${b.id} created.`); }
      setFormOpen(false); load();
    } catch (err: any) { toast(err.message, "error"); } finally { setSaving(false); }
  }
  async function openView(b: any) {
    setView(b); setViewData(null);
    try {
      const [payments, trips] = await Promise.all([
        api.get(`/api/payments?booking_id=${b.id}`).catch(() => []),
        api.get(`/api/trips?booking_id=${b.id}`).catch(() => []),
      ]);
      setViewData({ payments, trips });
    } catch { setViewData({ payments: [], trips: [] }); }
  }
  function openTrip(b: any) {
    setTripFor(b);
    setTripForm({ booking_id: b.id, vehicle_id: b.vehicle_id || "", driver_id: b.driver_id || "", pickup: b.pickup, destination: b.delivery, start_at: "", expected_delivery: "", start_km: "", status: "Scheduled", notes: "" });
  }
  async function createTrip(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      const t = await api.post("/api/trips", tripForm);
      toast(`Trip ${t.id} created from booking ${bId(tripFor)}.`);
      setTripFor(null); load();
    } catch (err: any) { toast(err.message, "error"); } finally { setSaving(false); }
  }
  const bId = (b: any) => b?.id || "";

  return (
    <div className="anim-fade">
      <PageHead title={isCustomer ? "My Bookings" : "Bookings"} sub={isCustomer ? "Raise a transport request — our office confirms the rate and vehicle." : "Booking → trip → invoice workflow. Booking IDs are auto-generated."}
        actions={
          <>
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className={inputCls + " w-52 pl-9"} placeholder="Search ID, customer, route…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <select className={inputCls + " w-44"} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
            {(isAdmin || isCustomer) && <Btn variant="orange" onClick={openCreate}><Plus size={16} /> {isCustomer ? "New Booking Request" : "New Booking"}</Btn>}
          </>
        } />

      {loading ? <Spinner label="Loading bookings…" /> : bookings.length === 0 ? (
        <Empty icon={ClipboardList} title="No bookings found" sub="Try a different search/filter, or create a new booking." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead><tr className="border-b border-slate-100 bg-slate-50/70">
              {["Booking ID", "Date", "Customer", "Route", "Vehicle / Driver", "Charge", "Balance", "Status", "Actions"].map((h) => <th key={h} className="px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">{h}</th>)}
            </tr></thead>
            <tbody>
              {bookings.map((b: any) => (
                <tr key={b.id} className="border-b border-slate-50 hover:bg-slate-50/80">
                  <td className="px-3 py-2.5 text-sm font-extrabold text-[#0A1F44]">{b.id}<br /><span className="text-[11px] font-medium text-slate-400">{b.source || ""}</span></td>
                  <td className="px-3 py-2.5 text-sm">{fmtDate(b.date)}</td>
                  <td className="px-3 py-2.5 text-sm"><b>{b.customer_name}</b><br /><span className="text-xs text-slate-500">{b.customer_phone}</span></td>
                  <td className="px-3 py-2.5 text-sm">{b.pickup}<br /><span className="text-orange-500 font-bold">↓</span> {b.delivery}<br /><span className="text-xs text-slate-400">{b.goods_desc} {b.goods_weight ? `• ${b.goods_weight}` : ""}</span></td>
                  <td className="px-3 py-2.5 text-sm">{b.vehicle_reg_no ? <span><b>{b.vehicle_reg_no}</b><br /><span className="text-xs text-slate-500">{b.driver_name || ""}</span></span> : <span className="text-slate-400">{b.vehicle_type} • Not assigned</span>}</td>
                  <td className="px-3 py-2.5 text-sm font-bold">{b.charge ? inr(b.charge) : <span className="font-medium text-amber-600">Quote pending</span>}</td>
                  <td className="px-3 py-2.5 text-sm">{b.charge ? <span className={b.balance_amount > 0 ? "font-bold text-amber-700" : "text-emerald-700"}>{inr(b.balance_amount)}</span> : "—"}</td>
                  <td className="px-3 py-2.5"><Badge value={b.status} /></td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      <Btn variant="ghost" size="sm" title="View details & payments" onClick={() => openView(b)}><Eye size={15} /></Btn>
                      {(isAdmin || (isCustomer && b.status === "Pending")) && <Btn variant="ghost" size="sm" title="Edit booking" onClick={() => openEdit(b)}><Pencil size={15} /></Btn>}
                      {isAdmin && !hasTrip(b) && (b.status === "Confirmed" || b.status === "Vehicle Assigned") && <Btn variant="ghost" size="sm" title="Create trip from this booking" onClick={() => openTrip(b)}><RouteIcon size={15} className="text-blue-600" /></Btn>}
                      <Btn variant="ghost" size="sm" title="Generate Booking Confirmation" onClick={() => openConfirmation(b)}><FileText size={15} className="text-[#0A1F44]" /></Btn>
                      <a href={whatsappLink(b.customer_phone, `Hello ${b.customer_name}, regarding your booking ${b.id} (${b.pickup} → ${b.delivery}) – Status: ${b.status}. – SRI ROSHITH TRANSPORT`)} target="_blank" rel="noreferrer">
                        <Btn variant="ghost" size="sm" title="WhatsApp customer"><MessageCircle size={15} className="text-emerald-600" /></Btn>
                      </a>
                      {isAdmin && <Btn variant="ghost" size="sm" title="Delete booking" onClick={() => setConfirmDel(b)}><Trash2 size={15} className="text-red-500" /></Btn>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {formOpen && (
        <Modal title={editing ? `Edit Booking ${editing.id}` : isCustomer ? "New Booking Request" : "New Booking"} onClose={() => setFormOpen(false)} wide>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <Field label="Booking Date"><input className={inputCls} type="date" value={form.date || ""} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            {!isCustomer && (
              <Field label="Status">
                <select className={inputCls} value={form.status || "Pending"} onChange={(e) => setForm({ ...form, status: e.target.value })}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
              </Field>
            )}
            {!isCustomer && !editing && (
              <div className="sm:col-span-2">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
                  <input type="checkbox" checked={newCustomer} onChange={(e) => setNewCustomer(e.target.checked)} className="h-4 w-4 accent-orange-500" />
                  Create a new customer for this booking
                </label>
              </div>
            )}
            {!isCustomer && (newCustomer && !editing ? (
              <>
                <Field label="New Customer Name" required><input className={inputCls} required={newCustomer} value={form.nc_name || ""} onChange={(e) => setForm({ ...form, nc_name: e.target.value })} /></Field>
                <Field label="Customer Phone" required><input className={inputCls} required={newCustomer} value={form.nc_phone || ""} onChange={(e) => setForm({ ...form, nc_phone: e.target.value })} /></Field>
                <Field label="Company"><input className={inputCls} value={form.nc_company || ""} onChange={(e) => setForm({ ...form, nc_company: e.target.value })} /></Field>
              </>
            ) : (
              <Field label="Customer" required className={isCustomer ? "sm:col-span-2" : ""}>
                {isCustomer ? <input className={inputCls + " bg-slate-50"} value={customers.find(c => c.id === user.ref_id)?.name || user.name} disabled /> :
                  <select className={inputCls} required value={form.customer_id || ""} onChange={(e) => setForm({ ...form, customer_id: e.target.value })}>
                    <option value="">— Select customer —</option>
                    {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` (${c.company})` : ""} • {c.phone}</option>)}
                  </select>}
              </Field>
            ))}
            <Field label="Pickup Location" required><input className={inputCls} required value={form.pickup || ""} onChange={(e) => setForm({ ...form, pickup: e.target.value })} placeholder="Erode" /></Field>
            <Field label="Delivery Location" required><input className={inputCls} required value={form.delivery || ""} onChange={(e) => setForm({ ...form, delivery: e.target.value })} placeholder="Chennai" /></Field>
            <Field label="Goods Description"><input className={inputCls} value={form.goods_desc || ""} onChange={(e) => setForm({ ...form, goods_desc: e.target.value })} placeholder="Textiles - 400 bales" /></Field>
            <Field label="Goods Weight"><input className={inputCls} value={form.goods_weight || ""} onChange={(e) => setForm({ ...form, goods_weight: e.target.value })} placeholder="12 Tonne" /></Field>
            <Field label="Vehicle Type">
              <select className={inputCls} value={form.vehicle_type || "Lorry"} onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}>{VTypes.map(v => <option key={v}>{v}</option>)}</select>
            </Field>
            {!isCustomer && <>
              <Field label="Assigned Vehicle">
                <select className={inputCls} value={form.vehicle_id || ""} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })}>
                  <option value="">— Not assigned —</option>
                  {vehicles.map((v: any) => <option key={v.id} value={v.id}>{v.reg_no} — {v.name} ({v.status})</option>)}
                </select>
              </Field>
              <Field label="Assigned Driver">
                <select className={inputCls} value={form.driver_id || ""} onChange={(e) => setForm({ ...form, driver_id: e.target.value })}>
                  <option value="">— Not assigned —</option>
                  {drivers.map((d: any) => <option key={d.id} value={d.id}>{d.name} ({d.status})</option>)}
                </select>
              </Field>
              <Field label="Transport Charge (₹)"><input className={inputCls} type="number" min="0" value={form.charge ?? 0} onChange={(e) => setForm({ ...form, charge: Number(e.target.value) })} /></Field>
              <Field label="Advance Amount (₹)"><input className={inputCls} type="number" min="0" value={form.advance ?? 0} onChange={(e) => setForm({ ...form, advance: Number(e.target.value) })} />{!editing && <span className="mt-1 block text-[11px] text-slate-400">Recorded as an advance payment on creation. Balance = Charge − Paid.</span>}</Field>
            </>}
            {isCustomer && <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 sm:col-span-2">Your request is saved as <b>Pending</b>. Our office will confirm the transport charge and vehicle, then update this booking.</p>}
            <div className="flex justify-end gap-2 pt-1 sm:col-span-2">
              <Btn variant="outline" onClick={() => setFormOpen(false)}>Cancel</Btn>
              <Btn variant="orange" type="submit" disabled={saving}>{saving ? "Saving…" : editing ? "Save Changes" : "Create Booking"}</Btn>
            </div>
          </form>
        </Modal>
      )}

      {view && (
        <Modal title={`Booking ${view.id}`} onClose={() => setView(null)} wide>
          {!viewData ? <Spinner label="Loading booking details…" /> : (
            <div className="space-y-5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge value={view.status} />
                <span className="text-slate-400">{fmtDate(view.date)} • Source: {view.source || "Admin"}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[["Customer", `${view.customer_name} (${view.customer_phone})`], ["Route", `${view.pickup} → ${view.delivery}`], ["Goods", `${view.goods_desc || "—"} ${view.goods_weight ? `• ${view.goods_weight}` : ""}`], ["Vehicle Type", view.vehicle_type || "—"], ["Vehicle", view.vehicle_reg_no ? `${view.vehicle_reg_no} — ${view.vehicle_name}` : "Not assigned"], ["Driver", view.driver_name ? `${view.driver_name} (${view.driver_phone})` : "Not assigned"], ["Transport Charge", inr(view.charge)], ["Paid So Far", inr(view.paid_amount)], ["Balance Due", inr(view.balance_amount)]].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-slate-50 px-3 py-2"><p className="text-[11px] font-bold uppercase text-slate-400">{k}</p><p className="font-semibold text-slate-800">{v}</p></div>
                ))}
              </div>
              <section><h4 className="mb-2 font-extrabold text-[#0A1F44]">Payments for this booking</h4>
                {viewData.payments.length === 0 ? <p className="text-slate-400">No payments recorded yet. Add advance/balance from Accounts.</p> :
                  <ul className="divide-y divide-slate-100">{viewData.payments.map((p: any) => <li key={p.id} className="flex justify-between py-2"><span>{p.type} • {p.mode} • {fmtDate(p.date)}</span><b>{inr(p.amount)}</b></li>)}</ul>}
              </section>
              <section><h4 className="mb-2 font-extrabold text-[#0A1F44]">Trip</h4>
                {viewData.trips.length === 0 ? <p className="text-slate-400">No trip created yet. {isAdmin && "Use the route icon in the bookings list to create one from a Confirmed booking."}</p> :
                  viewData.trips.map((t: any) => <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2"><span><b>{t.id}</b> • {t.pickup} → {t.destination}</span><span className="flex items-center gap-2"><Badge value={t.status} /><button className="font-bold text-orange-600 hover:underline" onClick={() => { setView(null); go("trips"); }}>Open Trips</button></span></div>)}
              </section>
            </div>
          )}
        </Modal>
      )}

      {tripFor && (
        <Modal title={`Create Trip — Booking ${tripFor.id}`} onClose={() => setTripFor(null)} wide>
          <form onSubmit={createTrip} className="grid gap-4 sm:grid-cols-2">
            <Field label="Pickup"><input className={inputCls} value={tripForm.pickup || ""} onChange={(e) => setTripForm({ ...tripForm, pickup: e.target.value })} /></Field>
            <Field label="Destination"><input className={inputCls} value={tripForm.destination || ""} onChange={(e) => setTripForm({ ...tripForm, destination: e.target.value })} /></Field>
            <Field label="Vehicle">
              <select className={inputCls} value={tripForm.vehicle_id || ""} onChange={(e) => setTripForm({ ...tripForm, vehicle_id: e.target.value })}>
                <option value="">— Select vehicle —</option>
                {vehicles.map((v: any) => <option key={v.id} value={v.id}>{v.reg_no} — {v.name} ({v.status})</option>)}
              </select>
            </Field>
            <Field label="Driver">
              <select className={inputCls} value={tripForm.driver_id || ""} onChange={(e) => setTripForm({ ...tripForm, driver_id: e.target.value })}>
                <option value="">— Select driver —</option>
                {drivers.map((d: any) => <option key={d.id} value={d.id}>{d.name} ({d.status})</option>)}
              </select>
            </Field>
            <Field label="Start Date & Time"><input className={inputCls} type="datetime-local" value={tripForm.start_at || ""} onChange={(e) => setTripForm({ ...tripForm, start_at: e.target.value })} /></Field>
            <Field label="Expected Delivery"><input className={inputCls} type="date" value={tripForm.expected_delivery || ""} onChange={(e) => setTripForm({ ...tripForm, expected_delivery: e.target.value })} /></Field>
            <Field label="Starting Kilometre"><input className={inputCls} type="number" value={tripForm.start_km ?? ""} onChange={(e) => setTripForm({ ...tripForm, start_km: e.target.value })} placeholder="45200" /></Field>
            <Field label="Notes"><input className={inputCls} value={tripForm.notes || ""} onChange={(e) => setTripForm({ ...tripForm, notes: e.target.value })} /></Field>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Btn variant="outline" onClick={() => setTripFor(null)}>Cancel</Btn>
              <Btn variant="orange" type="submit" disabled={saving}>{saving ? "Creating…" : "Create Trip"}</Btn>
            </div>
          </form>
        </Modal>
      )}

      {confRow && (
        <Modal title={`Booking Confirmation — BC-${confRow.id}`} onClose={() => setConfRow(null)} wide>
          <div className="rounded-xl border border-slate-200">
            <BookingConfirmationDoc b={confRow} trip={confTrip} cust={customers.find((c: any) => String(c.id) === String(confRow.customer_id))} settings={settings} />
          </div>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Btn variant="outline" onClick={() => setConfRow(null)}>Close</Btn>
            <Btn variant="success" onClick={() => shareConfirmationWhatsApp(confRow, confTrip)}><MessageCircle size={15} /> Share via WhatsApp</Btn>
            <Btn variant="orange" onClick={() => downloadConfirmationPdf(confRow)}><Download size={15} /> Download PDF</Btn>
          </div>
          <p className="mt-2 text-right text-[11px] text-slate-400">WhatsApp sends the customer a secure, time-limited PDF download link (7 days) — ready for WhatsApp Business Cloud API integration.</p>
        </Modal>
      )}

      {confirmDel && <Confirm message={`Delete booking ${confirmDel.id} (${confirmDel.pickup} → ${confirmDel.delivery})? Its trip, payments and invoice links will be removed.`} onClose={() => setConfirmDel(null)} onConfirm={async () => { try { await api.del(`/api/bookings/${confirmDel.id}`); toast("Booking deleted."); setConfirmDel(null); load(); } catch (e: any) { toast(e.message, "error"); } }} />}
    </div>
  );
}
