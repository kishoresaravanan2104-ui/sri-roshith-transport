import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { Badge, Btn, Card, Confirm, Empty, Field, Modal, PageHead, Spinner, inputCls, useToast } from "../components/ui";
import { fmtDate, fmtDateTime, inr, mapsEmbed, mapsLink, todayInput } from "../utils";
import { CheckCircle2, Eye, LocateFixed, MapPin, Pencil, Play, Plus, Route as RouteIcon, Search, Trash2, Truck } from "lucide-react";

const STATUSES = ["Scheduled", "Picked Up", "In Transit", "Delivered", "Cancelled"];
const EXP_CATS = ["Diesel", "Driver Allowance", "Toll Charges", "Food Expenses", "Vehicle Maintenance", "Repair Charges", "Other Expenses"];

export default function TripsPage({ user }: any) {
  const toast = useToast();
  const isAdmin = user.role === "admin";
  const isDriver = user.role === "driver";
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(""); const [status, setStatus] = useState("");
  const [bookings, setBookings] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const [detail, setDetail] = useState<any>(null);
  const [detailExpenses, setDetailExpenses] = useState<any[]>([]);
  const [expForm, setExpForm] = useState<any>({ category: "Diesel", amount: "", date: todayInput(), notes: "" });
  const [deliverFor, setDeliverFor] = useState<any>(null);
  const [deliverForm, setDeliverForm] = useState<any>({ end_km: "", actual_delivery: todayInput() });
  const [confirmDel, setConfirmDel] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (q) p.set("q", q); if (status) p.set("status", status);
      setTrips(await api.get(`/api/trips?${p}`));
    } catch (e: any) { toast(e.message, "error"); } finally { setLoading(false); }
  }, [q, status]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (isAdmin) {
      api.get("/api/bookings").then(setBookings).catch(() => {});
      api.get("/api/vehicles").then(setVehicles).catch(() => {});
      api.get("/api/drivers").then(setDrivers).catch(() => {});
    }
  }, [isAdmin]);

  function openCreate() {
    setEditing(null);
    setForm({ booking_id: bookings[0]?.id || "", vehicle_id: "", driver_id: "", pickup: bookings[0]?.pickup || "", destination: bookings[0]?.delivery || "", start_at: "", expected_delivery: "", start_km: "", status: "Scheduled", notes: "" });
    setFormOpen(true);
  }
  function onBookingChange(id: string) {
    const b = bookings.find((x) => x.id === id);
    setForm((f: any) => ({ ...f, booking_id: id, pickup: b?.pickup || f.pickup, destination: b?.delivery || f.destination, vehicle_id: b?.vehicle_id || f.vehicle_id || "", driver_id: b?.driver_id || f.driver_id || "" }));
  }
  function openEdit(t: any) {
    setEditing(t);
    setForm({ ...t, start_at: t.start_at ? String(t.start_at).slice(0, 16) : "", vehicle_id: t.vehicle_id || "", driver_id: t.driver_id || "" });
    setFormOpen(true);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      if (editing) { await api.put(`/api/trips/${editing.id}`, form); toast("Trip updated."); }
      else { const t = await api.post("/api/trips", form); toast(`Trip ${t.id} created.`); }
      setFormOpen(false); load();
    } catch (err: any) { toast(err.message, "error"); } finally { setSaving(false); }
  }
  const nextStatus = (t: any) => t.status === "Scheduled" ? "Picked Up" : t.status === "Picked Up" ? "In Transit" : t.status === "In Transit" ? "DELIVER" : null;

  async function advance(t: any) {
    const n = nextStatus(t);
    if (!n) return;
    if (n === "DELIVER") { setDeliverFor(t); setDeliverForm({ end_km: "", actual_delivery: todayInput() }); return; }
    try { await api.put(`/api/trips/${t.id}`, { status: n }); toast(`Trip ${t.id} → ${n}`); load(); }
    catch (e: any) { toast(e.message, "error"); }
  }
  async function doDeliver(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      await api.put(`/api/trips/${deliverFor.id}`, { status: "Delivered", end_km: Number(deliverForm.end_km) || null, actual_delivery: deliverForm.actual_delivery });
      toast(`Trip ${deliverFor.id} delivered. Booking marked Delivered.`); setDeliverFor(null); load();
    } catch (err: any) { toast(err.message, "error"); } finally { setSaving(false); }
  }
  async function shareLocation(tripId: string) {
    if (!navigator.geolocation) { toast("Geolocation is not supported on this device/browser.", "error"); return; }
    toast("Requesting location permission…");
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        await api.post(`/api/trips/${tripId}/location`, { lat: pos.coords.latitude, lng: pos.coords.longitude });
        toast("Your location was shared with the office for this trip.");
        load();
        if (detail?.id === tripId) openDetail({ ...detail, driver_lat: pos.coords.latitude, driver_lng: pos.coords.longitude, driver_loc_at: new Date().toISOString() });
      } catch (e: any) { toast(e.message, "error"); }
    }, (e) => toast(`Location not shared: ${e.message}. Please allow location permission in your browser.`, "error"), { enableHighAccuracy: true, timeout: 15000 });
  }
  async function openDetail(t: any) {
    setDetail(t); setDetailExpenses([]);
    try { setDetailExpenses(await api.get(`/api/expenses?trip_id=${t.id}`)); } catch { /* admin/driver scoped */ }
  }
  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post("/api/expenses", { ...expForm, amount: Number(expForm.amount), trip_id: detail.id, vehicle_id: detail.vehicle_id });
      toast("Trip expense added.");
      setDetailExpenses(await api.get(`/api/expenses?trip_id=${detail.id}`));
      setExpForm({ category: "Diesel", amount: "", date: todayInput(), notes: "" });
      load();
    } catch (err: any) { toast(err.message, "error"); }
  }

  return (
    <div className="anim-fade">
      <PageHead title={isDriver ? "My Trips" : "Trips"} sub={isDriver ? "Update statuses as you go: Scheduled → Picked Up → In Transit → Delivered." : "Create trips from confirmed bookings, track expenses and delivery."}
        actions={
          <>
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className={inputCls + " w-52 pl-9"} placeholder="Search trip, route…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <select className={inputCls + " w-44"} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All trip statuses</option>
              {STATUSES.map(s => <option key={s}>{s}</option>)}
            </select>
            {isAdmin && <Btn variant="orange" onClick={openCreate}><Plus size={16} /> Create Trip</Btn>}
          </>
        } />

      {loading ? <Spinner label="Loading trips…" /> : trips.length === 0 ? (
        <Empty icon={RouteIcon} title="No trips found" sub={isDriver ? "Trips assigned to you will appear here." : "Create a trip from a booking (Bookings → route icon, or Create Trip above)."} />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[920px]">
            <thead><tr className="border-b border-slate-100 bg-slate-50/70">
              {["Trip ID", "Booking", "Route", "Vehicle / Driver", "Dates", "KM", "Expenses", "Status", "Actions"].map(h => <th key={h} className="px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">{h}</th>)}
            </tr></thead>
            <tbody>
              {trips.map((t: any) => {
                const n = nextStatus(t);
                const locFresh = t.driver_loc_at && (Date.now() - new Date(t.driver_loc_at).getTime() < 3 * 3600 * 1000);
                return (
                  <tr key={t.id} className="border-b border-slate-50 hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 text-sm font-extrabold text-[#0A1F44]">{t.id}{locFresh && <span className="ml-1.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">GPS LIVE</span>}</td>
                    <td className="px-3 py-2.5 text-sm">{t.booking_id || "—"}{t.booking?.customer_name && <><br /><span className="text-xs text-slate-500">{t.booking.customer_name}</span></>}</td>
                    <td className="px-3 py-2.5 text-sm">{t.pickup}<br /><span className="font-bold text-orange-500">↓</span> {t.destination}</td>
                    <td className="px-3 py-2.5 text-sm">{t.vehicle_reg_no ? <span><b>{t.vehicle_reg_no}</b><br /><span className="text-xs text-slate-500">{t.driver_name}</span></span> : "Not assigned"}</td>
                    <td className="px-3 py-2.5 text-sm">Start: {fmtDate(t.start_at)}<br /><span className="text-xs text-slate-500">Expected: {fmtDate(t.expected_delivery)}{t.actual_delivery ? ` • Delivered: ${fmtDate(t.actual_delivery)}` : ""}</span></td>
                    <td className="px-3 py-2.5 text-sm">{t.start_km ?? "—"}{t.end_km ? ` → ${t.end_km}` : ""}{t.distance_km ? <><br /><b>{t.distance_km} km</b></> : null}</td>
                    <td className="px-3 py-2.5 text-sm font-semibold">{inr(t.expense_total)}</td>
                    <td className="px-3 py-2.5"><Badge value={t.status} /></td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1">
                        <Btn variant="ghost" size="sm" title="Trip details, expenses & maps" onClick={() => openDetail(t)}><Eye size={15} /></Btn>
                        {(isAdmin || isDriver) && <Btn variant="ghost" size="sm" title="Edit trip" onClick={() => openEdit(t)}><Pencil size={15} /></Btn>}
                        {n && (isAdmin || isDriver) && (
                          <Btn size="sm" variant={n === "DELIVER" ? "success" : "primary"} title={n === "DELIVER" ? "Mark delivered" : `Mark ${n}`} onClick={() => advance(t)}>
                            {n === "DELIVER" ? <><CheckCircle2 size={14} /> Deliver</> : <><Play size={14} /> {n}</>}
                          </Btn>
                        )}
                        {isDriver && n && <Btn variant="outline" size="sm" title="Share my current location (with your permission)" onClick={() => shareLocation(t.id)}><LocateFixed size={14} className="text-orange-600" /> Share location</Btn>}
                        {isAdmin && <Btn variant="ghost" size="sm" title="Delete trip" onClick={() => setConfirmDel(t)}><Trash2 size={15} className="text-red-500" /></Btn>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {formOpen && (
        <Modal title={editing ? `Edit Trip ${editing.id}` : "Create Trip from Booking"} onClose={() => setFormOpen(false)} wide>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            {!isDriver && <>
              <Field label="Booking"><select className={inputCls} required={!editing} value={form.booking_id || ""} onChange={(e) => onBookingChange(e.target.value)} disabled={!!editing}>
                <option value="">— Select booking —</option>
                {bookings.map((b: any) => <option key={b.id} value={b.id}>{b.id} • {b.customer_name} • {b.pickup} → {b.delivery} ({b.status})</option>)}
              </select></Field>
              <Field label="Vehicle"><select className={inputCls} value={form.vehicle_id || ""} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })}>
                <option value="">— Select vehicle —</option>
                {vehicles.map((v: any) => <option key={v.id} value={v.id}>{v.reg_no} — {v.name} ({v.status})</option>)}
              </select></Field>
              <Field label="Driver"><select className={inputCls} value={form.driver_id || ""} onChange={(e) => setForm({ ...form, driver_id: e.target.value })}>
                <option value="">— Select driver —</option>
                {drivers.map((d: any) => <option key={d.id} value={d.id}>{d.name} ({d.status})</option>)}
              </select></Field>
              <Field label="Pickup"><input className={inputCls} value={form.pickup || ""} onChange={(e) => setForm({ ...form, pickup: e.target.value })} /></Field>
              <Field label="Destination"><input className={inputCls} value={form.destination || ""} onChange={(e) => setForm({ ...form, destination: e.target.value })} /></Field>
            </>}
            <Field label="Start Date & Time"><input className={inputCls} type="datetime-local" value={form.start_at || ""} onChange={(e) => setForm({ ...form, start_at: e.target.value })} /></Field>
            {!isDriver && <Field label="Expected Delivery"><input className={inputCls} type="date" value={form.expected_delivery || ""} onChange={(e) => setForm({ ...form, expected_delivery: e.target.value })} /></Field>}
            <Field label="Trip Status"><select className={inputCls} value={form.status || "Scheduled"} onChange={(e) => setForm({ ...form, status: e.target.value })}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Starting KM"><input className={inputCls} type="number" value={form.start_km ?? ""} onChange={(e) => setForm({ ...form, start_km: e.target.value })} /></Field>
            <Field label="Ending KM"><input className={inputCls} type="number" value={form.end_km ?? ""} onChange={(e) => setForm({ ...form, end_km: e.target.value })} /></Field>
            {!isDriver && <Field label="Actual Delivery Date"><input className={inputCls} type="date" value={form.actual_delivery || ""} onChange={(e) => setForm({ ...form, actual_delivery: e.target.value })} /></Field>}
            <Field label="Notes" className="sm:col-span-2"><input className={inputCls} value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Btn variant="outline" onClick={() => setFormOpen(false)}>Cancel</Btn>
              <Btn variant="orange" type="submit" disabled={saving}>{saving ? "Saving…" : editing ? "Save Trip" : "Create Trip"}</Btn>
            </div>
          </form>
        </Modal>
      )}

      {detail && (
        <Modal title={`Trip ${detail.id}`} onClose={() => setDetail(null)} wide>
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-slate-500"><MapPin size={15} className="text-orange-500" /> {detail.pickup} → {detail.destination}</span>
              <Badge value={detail.status} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[["Booking", detail.booking_id], ["Customer", detail.booking?.customer_name || "—"], ["Vehicle", detail.vehicle_reg_no ? `${detail.vehicle_reg_no} — ${detail.vehicle_name}` : "—"], ["Driver", detail.driver_name || "—"], ["Start", fmtDateTime(detail.start_at)], ["Expected Delivery", fmtDate(detail.expected_delivery)], ["Actual Delivery", fmtDate(detail.actual_delivery)], ["Distance", detail.distance_km ? `${detail.distance_km} km (${detail.start_km} → ${detail.end_km})` : (detail.start_km ? `From ${detail.start_km} km` : "—")], ["Trip Expenses Total", inr(detail.expense_total)]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 px-3 py-2"><p className="text-[11px] font-bold uppercase text-slate-400">{k}</p><p className="font-semibold text-slate-800">{v || "—"}</p></div>
              ))}
            </div>

            <section>
              <h4 className="mb-2 font-extrabold text-[#0A1F44]">Locations on map</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><p className="mb-1 text-xs font-bold text-slate-500">Pickup — {detail.pickup} <a className="text-orange-600 hover:underline" href={mapsLink(detail.pickup)} target="_blank" rel="noreferrer">Open in Google Maps</a></p>
                  <iframe title="Pickup location" src={mapsEmbed(detail.pickup)} className="h-44 w-full rounded-xl border border-slate-200" loading="lazy" /></div>
                <div><p className="mb-1 text-xs font-bold text-slate-500">Delivery — {detail.destination} <a className="text-orange-600 hover:underline" href={mapsLink(detail.destination)} target="_blank" rel="noreferrer">Open in Google Maps</a></p>
                  <iframe title="Delivery location" src={mapsEmbed(detail.destination)} className="h-44 w-full rounded-xl border border-slate-200" loading="lazy" /></div>
              </div>
              {detail.driver_lat ? (
                <div className="mt-3 rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-100">
                  <p className="text-xs font-bold text-emerald-800">Driver-shared location {detail.driver_loc_at ? `(shared ${fmtDateTime(detail.driver_loc_at)})` : ""} — from the driver's device/browser with permission. This is real shared GPS, not simulated tracking.</p>
                  <iframe title="Driver shared location" src={`https://www.google.com/maps?q=${detail.driver_lat},${detail.driver_lng}&output=embed`} className="mt-2 h-44 w-full rounded-xl border border-emerald-200" loading="lazy" />
                </div>
              ) : <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">Live GPS: <b>not connected for this trip</b>. Location appears here only after the assigned driver taps “Share location” (browser permission) or a GPS device is connected in Settings.</p>}
              {isDriver && <Btn variant="outline" className="mt-3" onClick={() => shareLocation(detail.id)}><LocateFixed size={15} className="text-orange-600" /> Share my location now</Btn>}
            </section>

            <section>
              <h4 className="mb-2 font-extrabold text-[#0A1F44]">Trip expenses</h4>
              {detailExpenses.length === 0 ? <p className="text-slate-400">No expenses recorded for this trip yet.</p> :
                <ul className="divide-y divide-slate-100">{detailExpenses.map((e: any) => <li key={e.id} className="flex justify-between py-2"><span>{e.category} • {fmtDate(e.date)} {e.notes ? `— ${e.notes}` : ""}</span><b>{inr(e.amount)}</b></li>)}</ul>}
              {(isAdmin || isDriver) && (
                <form onSubmit={addExpense} className="mt-3 grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[1fr_120px_140px_1fr_auto]">
                  <select className={inputCls} value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}>{EXP_CATS.map(c => <option key={c}>{c}</option>)}</select>
                  <input className={inputCls} type="number" min="0" required placeholder="₹ Amount" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} />
                  <input className={inputCls} type="date" value={expForm.date} onChange={(e) => setExpForm({ ...expForm, date: e.target.value })} />
                  <input className={inputCls} placeholder="Notes (diesel bunk, toll plaza…)" value={expForm.notes} onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })} />
                  <Btn variant="orange" type="submit"><Plus size={15} /> Add</Btn>
                </form>
              )}
            </section>
          </div>
        </Modal>
      )}

      {deliverFor && (
        <Modal title={`Deliver Trip ${deliverFor.id}`} onClose={() => setDeliverFor(null)}>
          <form onSubmit={doDeliver} className="space-y-4">
            <p className="text-sm text-slate-500">Confirm delivery of goods at <b>{deliverFor.destination}</b>. Ending KM is recorded against start KM ({deliverFor.start_km ?? "—"}) to compute trip distance.</p>
            <Field label="Ending Kilometre"><input className={inputCls} type="number" min="0" required value={deliverForm.end_km} onChange={(e) => setDeliverForm({ ...deliverForm, end_km: e.target.value })} placeholder="e.g. 45820" /></Field>
            <Field label="Actual Delivery Date"><input className={inputCls} type="date" required value={deliverForm.actual_delivery} onChange={(e) => setDeliverForm({ ...deliverForm, actual_delivery: e.target.value })} /></Field>
            <div className="flex justify-end gap-2">
              <Btn variant="outline" onClick={() => setDeliverFor(null)}>Cancel</Btn>
              <Btn variant="success" type="submit" disabled={saving}><CheckCircle2 size={15} /> {saving ? "Saving…" : "Confirm Delivered"}</Btn>
            </div>
          </form>
        </Modal>
      )}

      {confirmDel && <Confirm message={`Delete trip ${confirmDel.id}? Booking ${confirmDel.booking_id} will remain, but vehicle/driver will be freed.`} onClose={() => setConfirmDel(null)} onConfirm={async () => { try { await api.del(`/api/trips/${confirmDel.id}`); toast("Trip deleted."); setConfirmDel(null); load(); } catch (e: any) { toast(e.message, "error"); } }} />}
    </div>
  );
}

export function tripTruckIcon() { return <Truck size={14} />; }
