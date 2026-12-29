import React, { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { Badge, Btn, Card, Confirm, Empty, Field, Modal, PageHead, Spinner, StatCard, inputCls, useToast } from "../components/ui";
import { fmtDate, inr, todayInput } from "../utils";
import { ArrowDownCircle, ArrowUpCircle, Plus, ReceiptText, Trash2, TrendingUp, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const EXP_CATS = ["Diesel", "Driver Allowance", "Toll Charges", "Food Expenses", "Vehicle Maintenance", "Repair Charges", "Other Expenses"];

function periodFrom(p: string): string {
  const d = new Date();
  if (p === "today") return d.toISOString().slice(0, 10);
  if (p === "week") { d.setDate(d.getDate() - 7); return d.toISOString().slice(0, 10); }
  if (p === "month") return d.toISOString().slice(0, 7) + "-01";
  return "1900-01-01";
}

export default function AccountsPage({ user }: any) {
  const toast = useToast();
  const isAdmin = user.role === "admin";
  const [tab, setTab] = useState<"payments" | "expenses">(isAdmin ? "payments" : "payments");
  const [period, setPeriod] = useState("month");
  const [payments, setPayments] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [payOpen, setPayOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);
  const [payForm, setPayForm] = useState<any>({ booking_id: "", customer_id: "", amount: "", mode: "UPI", type: "Advance", date: todayInput(), notes: "" });
  const [expForm, setExpForm] = useState<any>({ trip_id: "", vehicle_id: "", category: "Diesel", amount: "", date: todayInput(), notes: "" });
  const [confirmDel, setConfirmDel] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const from = periodFrom(period);
    try {
      const [pays, exps] = await Promise.all([
        api.get(`/api/payments?from=${from}`), isAdmin ? api.get(`/api/expenses?from=${from}`) : Promise.resolve([]),
      ]);
      setPayments(pays); setExpenses(exps);
      if (isAdmin) setBookings(await api.get("/api/bookings"));
      if (isAdmin) { setCustomers(await api.get("/api/customers").catch(() => [])); setTrips(await api.get("/api/trips").catch(() => [])); setVehicles(await api.get("/api/vehicles").catch(() => [])); }
    } catch (e: any) { toast(e.message, "error"); } finally { setLoading(false); }
  }, [period, isAdmin]);
  useEffect(() => { load(); }, [load]);

  const income = payments.reduce((a, p) => a + Number(p.amount || 0), 0);
  const expenseTotal = expenses.reduce((a, e) => a + Number(e.amount || 0), 0);
  const pending = bookings.reduce((a, b) => a + Math.max(0, Number(b.balance_amount || 0)), 0);
  const chartData = useMemo(() => {
    const map: Record<string, any> = {};
    payments.forEach((p) => { const m = String(p.date).slice(0, 7); map[m] = map[m] || { month: m, Income: 0, Expenses: 0 }; map[m].Income += Number(p.amount || 0); });
    expenses.forEach((e) => { const m = String(e.date).slice(0, 7); map[m] = map[m] || { month: m, Income: 0, Expenses: 0 }; map[m].Expenses += Number(e.amount || 0); });
    return Object.values(map).sort((a: any, b: any) => a.month.localeCompare(b.month)).slice(-8);
  }, [payments, expenses]);

  function onBookingPick(id: string) {
    const b = bookings.find((x) => x.id === id);
    setPayForm((f: any) => ({ ...f, booking_id: id, customer_id: b?.customer_id || f.customer_id, type: b && b.balance_amount > 0 && (b.paid_amount || 0) > 0 ? "Balance" : f.type }));
  }
  async function savePayment(e: React.FormEvent) {
    e.preventDefault();
    try { await api.post("/api/payments", { ...payForm, amount: Number(payForm.amount), booking_id: payForm.booking_id || null, customer_id: payForm.customer_id ? Number(payForm.customer_id) : null }); toast("Payment recorded."); setPayOpen(false); setPayForm({ booking_id: "", customer_id: "", amount: "", mode: "UPI", type: "Advance", date: todayInput(), notes: "" }); load(); }
    catch (err: any) { toast(err.message, "error"); }
  }
  async function saveExpense(e: React.FormEvent) {
    e.preventDefault();
    try { await api.post("/api/expenses", { ...expForm, amount: Number(expForm.amount), trip_id: expForm.trip_id || null, vehicle_id: expForm.vehicle_id ? Number(expForm.vehicle_id) : null }); toast("Expense recorded."); setExpOpen(false); load(); }
    catch (err: any) { toast(err.message, "error"); }
  }
  async function doDelete() {
    try {
      if (confirmDel.kind === "payments") await api.del(`/api/payments/${confirmDel.row.id}`); else await api.del(`/api/expenses/${confirmDel.row.id}`);
      toast("Deleted."); setConfirmDel(null); load();
    } catch (e: any) { toast(e.message, "error"); }
  }

  return (
    <div className="anim-fade">
      <PageHead title={isAdmin ? "Accounts & Finance" : "My Payments"} sub={isAdmin ? "Income, expenses, pending payments and profit — calculated live from database records." : "Payments received against your bookings."}
        actions={
          <>
            <select className={inputCls + " w-44"} value={period} onChange={(e) => setPeriod(e.target.value)}>
              <option value="today">Today</option><option value="week">Last 7 days</option><option value="month">This month</option><option value="all">All time</option>
            </select>
            {isAdmin && <><Btn variant="outline" onClick={() => setExpOpen(true)}><ArrowDownCircle size={15} className="text-red-500" /> Add Expense</Btn>
              <Btn variant="orange" onClick={() => setPayOpen(true)}><Plus size={15} /> Record Payment</Btn></>}
          </>
        } />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={ArrowUpCircle} label={isAdmin ? "Income (period)" : "Paid by You (period)"} value={inr(income)} tone="green" />
        {isAdmin && <StatCard icon={ArrowDownCircle} label="Expenses (period)" value={inr(expenseTotal)} tone="red" />}
        {isAdmin && <StatCard icon={TrendingUp} label="Net Profit (period)" value={inr(income - expenseTotal)} tone="navy" />}
        {isAdmin && <StatCard icon={Wallet} label="Pending from Customers" value={inr(pending)} sub="Sum of booking balances" tone="amber" />}
        {!isAdmin && <StatCard icon={ReceiptText} label="Payments Count" value={payments.length} tone="navy" />}
      </div>

      {isAdmin && (
        <Card className="mt-6 p-5">
          <h3 className="font-extrabold text-[#0A1F44]">Income vs Expenses</h3>
          <p className="mb-3 text-xs text-slate-400">For the selected period, grouped by month (₹)</p>
          <div className="h-64">
            {chartData.length === 0 ? <p className="flex h-full items-center justify-center text-sm text-slate-400">No income/expense records in this period yet.</p> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => String(v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
                  <Tooltip formatter={(v: any) => inr(v)} /><Legend />
                  <Bar dataKey="Income" fill="#059669" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Expenses" fill="#DC2626" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      )}

      {isAdmin && (
        <div className="mt-6 flex gap-2">
          {(["payments", "expenses"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-lg px-4 py-2 text-sm font-bold transition ${tab === t ? "bg-[#0A1F44] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
              {t === "payments" ? "Income / Payments" : "Expenses"}
            </button>
          ))}
        </div>
      )}

      {loading ? <Spinner /> : tab === "payments" || !isAdmin ? (
        payments.length === 0 ? <div className="mt-6"><Empty icon={ReceiptText} title="No payments in this period" sub="Payments appear here automatically from booking advances and recorded receipts." /></div> : (
          <Card className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead><tr className="border-b border-slate-100 bg-slate-50/70">{["Date", "Customer", "Booking", "Type", "Mode", "Amount", isAdmin ? "Actions" : ""].filter(Boolean).map(h => <th key={h} className="px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">{h}</th>)}</tr></thead>
              <tbody>{payments.map((p: any) => (
                <tr key={p.id} className="border-b border-slate-50 hover:bg-slate-50/80">
                  <td className="px-3 py-2.5 text-sm">{fmtDate(p.date)}</td>
                  <td className="px-3 py-2.5 text-sm"><b>{p.customer?.name || "—"}</b>{p.customer?.company && <span className="block text-xs text-slate-400">{p.customer.company}</span>}</td>
                  <td className="px-3 py-2.5 text-sm">{p.booking_id || "—"}</td>
                  <td className="px-3 py-2.5"><Badge value={p.type === "Other Income" ? "Confirmed" : p.type === "Advance" ? "Vehicle Assigned" : "Delivered"} /> <span className="text-xs text-slate-500">{p.type}</span></td>
                  <td className="px-3 py-2.5 text-sm">{p.mode}</td>
                  <td className="px-3 py-2.5 text-sm font-extrabold text-emerald-700">{inr(p.amount)}</td>
                  {isAdmin && <td className="px-3 py-2.5"><Btn variant="ghost" size="sm" onClick={() => setConfirmDel({ kind: "payments", row: p })}><Trash2 size={15} className="text-red-500" /></Btn></td>}
                </tr>))}</tbody>
            </table>
          </Card>
        )
      ) : (
        expenses.length === 0 ? <div className="mt-6"><Empty icon={ArrowDownCircle} title="No expenses in this period" sub="Diesel, toll, allowances and repairs recorded in Accounts or Trips appear here." /></div> : (
          <Card className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead><tr className="border-b border-slate-100 bg-slate-50/70">{["Date", "Category", "Trip / Vehicle", "Notes", "Amount", "Actions"].map(h => <th key={h} className="px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">{h}</th>)}</tr></thead>
              <tbody>{expenses.map((e: any) => (
                <tr key={e.id} className="border-b border-slate-50 hover:bg-slate-50/80">
                  <td className="px-3 py-2.5 text-sm">{fmtDate(e.date)}</td>
                  <td className="px-3 py-2.5 text-sm font-bold">{e.category}</td>
                  <td className="px-3 py-2.5 text-sm">{e.trip_id || "—"}<br /><span className="text-xs text-slate-400">{e.vehicle?.reg_no || ""}</span></td>
                  <td className="px-3 py-2.5 text-sm text-slate-500">{e.notes || "—"}</td>
                  <td className="px-3 py-2.5 text-sm font-extrabold text-red-600">{inr(e.amount)}</td>
                  <td className="px-3 py-2.5"><Btn variant="ghost" size="sm" onClick={() => setConfirmDel({ kind: "expenses", row: e })}><Trash2 size={15} className="text-red-500" /></Btn></td>
                </tr>))}</tbody>
            </table>
          </Card>
        )
      )}

      {payOpen && (
        <Modal title="Record Payment (Income)" onClose={() => setPayOpen(false)}>
          <form onSubmit={savePayment} className="grid gap-4 sm:grid-cols-2">
            <Field label="Booking (optional)" className="sm:col-span-2"><select className={inputCls} value={payForm.booking_id} onChange={(e) => onBookingPick(e.target.value)}>
              <option value="">— Standalone income —</option>
              {bookings.map((b: any) => <option key={b.id} value={b.id}>{b.id} • {b.customer_name} • Balance {inr(b.balance_amount)}</option>)}
            </select></Field>
            <Field label="Customer"><select className={inputCls} value={payForm.customer_id} onChange={(e) => setPayForm({ ...payForm, customer_id: e.target.value })}>
              <option value="">— Select —</option>
              {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name} • {c.phone}</option>)}
            </select></Field>
            <Field label="Type"><select className={inputCls} value={payForm.type} onChange={(e) => setPayForm({ ...payForm, type: e.target.value })}><option>Advance</option><option>Balance</option><option>Other Income</option></select></Field>
            <Field label="Amount (₹)" required><input className={inputCls} type="number" min="1" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} /></Field>
            <Field label="Mode"><select className={inputCls} value={payForm.mode} onChange={(e) => setPayForm({ ...payForm, mode: e.target.value })}><option>Cash</option><option>UPI</option><option>Bank</option><option>Card</option></select></Field>
            <Field label="Date"><input className={inputCls} type="date" value={payForm.date} onChange={(e) => setPayForm({ ...payForm, date: e.target.value })} /></Field>
            <Field label="Notes"><input className={inputCls} value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} placeholder="e.g. NEFT ref…" /></Field>
            <div className="flex justify-end gap-2 sm:col-span-2"><Btn variant="outline" onClick={() => setPayOpen(false)}>Cancel</Btn><Btn variant="success" type="submit">Record Payment</Btn></div>
          </form>
        </Modal>
      )}
      {expOpen && (
        <Modal title="Add Expense" onClose={() => setExpOpen(false)}>
          <form onSubmit={saveExpense} className="grid gap-4 sm:grid-cols-2">
            <Field label="Category"><select className={inputCls} value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}>{EXP_CATS.map(c => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Amount (₹)" required><input className={inputCls} type="number" min="1" required value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} /></Field>
            <Field label="Trip (optional)"><select className={inputCls} value={expForm.trip_id} onChange={(e) => setExpForm({ ...expForm, trip_id: e.target.value })}>
              <option value="">— No trip —</option>{trips.map((t: any) => <option key={t.id} value={t.id}>{t.id} • {t.pickup} → {t.destination}</option>)}
            </select></Field>
            <Field label="Vehicle (optional)"><select className={inputCls} value={expForm.vehicle_id} onChange={(e) => setExpForm({ ...expForm, vehicle_id: e.target.value })}>
              <option value="">— None —</option>{vehicles.map((v: any) => <option key={v.id} value={v.id}>{v.reg_no} — {v.name}</option>)}
            </select></Field>
            <Field label="Date"><input className={inputCls} type="date" value={expForm.date} onChange={(e) => setExpForm({ ...expForm, date: e.target.value })} /></Field>
            <Field label="Notes"><input className={inputCls} value={expForm.notes} onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })} /></Field>
            <div className="flex justify-end gap-2 sm:col-span-2"><Btn variant="outline" onClick={() => setExpOpen(false)}>Cancel</Btn><Btn variant="danger" type="submit">Add Expense</Btn></div>
          </form>
        </Modal>
      )}
      {confirmDel && <Confirm message={`Delete this ${confirmDel.kind === "payments" ? "payment" : "expense"} of ${inr(confirmDel.row.amount)}? Totals will recalculate.`} onClose={() => setConfirmDel(null)} onConfirm={doDelete} />}
    </div>
  );
}
