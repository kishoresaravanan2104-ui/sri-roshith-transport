import React, { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { Btn, Card, Empty, PageHead, Spinner, inputCls, useToast } from "../components/ui";
import { downloadCSV, downloadExcel, inr } from "../utils";
import { BarChart3, FileSpreadsheet, FileText, Printer } from "lucide-react";

const TYPES: { id: string; label: string; desc: string }[] = [
  { id: "vehicle-performance", label: "Vehicle Performance", desc: "Trips, KM and expenses per vehicle" },
  { id: "driver-performance", label: "Driver Performance", desc: "Trips, deliveries and KM per driver" },
  { id: "bookings", label: "Booking History", desc: "All bookings in period" },
  { id: "trips", label: "Trip History", desc: "All trips with route & status" },
  { id: "income", label: "Monthly Income", desc: "Payments received" },
  { id: "expenses", label: "Monthly Expenses", desc: "Diesel, toll, allowances, repairs…" },
  { id: "profit-loss", label: "Profit & Loss", desc: "Monthly income − expenses" },
  { id: "pending-payments", label: "Pending Payments", desc: "Bookings with balance due" },
  { id: "maintenance-costs", label: "Maintenance Costs", desc: "Service & repair spend" },
];

const LABELS: Record<string, string> = {
  id: "ID", reg_no: "Reg No", name: "Name", phone: "Phone", type: "Type", status: "Status", trips: "Trips", km: "KM", expenses: "Expenses",
  licence_expiry: "Licence Expiry", delivered: "Delivered", date: "Date", customer_name: "Customer", customer_phone: "Phone", pickup: "Pickup",
  delivery: "Delivery", goods_desc: "Goods", charge: "Charge", balance_amount: "Balance Due", paid_amount: "Paid", category: "Category",
  amount: "Amount (₹)", mode: "Mode", invoice_no: "Invoice", month: "Month", income: "Income (₹)", profit: "Profit (₹)",
  service_date: "Service Date", next_service_date: "Next Service", vehicle_id: "Vehicle", driver_name: "Driver", vehicle_reg_no: "Vehicle No",
  vehicle_name: "Vehicle", destination: "Destination", start_at: "Start", expected_delivery: "Expected", actual_delivery: "Actual Delivery",
  cost: "Cost (₹)", details: "Details", trip_id: "Trip", booking_id: "Booking",
};
const label = (k: string) => LABELS[k] || k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function ReportsPage() {
  const toast = useToast();
  const [type, setType] = useState("profit-loss");
  const [from, setFrom] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 180); return d.toISOString().slice(0, 10); });
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await api.get(`/api/reports?type=${type}&from=${from}&to=${to}`)); }
    catch (e: any) { toast(e.message, "error"); setRows([]); }
    finally { setLoading(false); }
  }, [type, from, to]);
  useEffect(() => { load(); }, [load]);

  const columns = useMemo(() => {
    if (!rows.length) return [];
    const skip = new Set(["created_at", "updated_at", "customer_id", "vehicle_id", "driver_id", "user_id", "advance", "source", "notes", "driver_lat", "driver_lng", "driver_loc_at", "gstin"]);
    return Object.keys(rows[0]).filter((k) => !skip.has(k) && typeof rows[0][k] !== "object").slice(0, 10);
  }, [rows]);

  const flatRows = () => rows.map((r) => columns.map((c) => {
    let v = r[c];
    if (c === "amount" || c === "cost" || c === "charge" || c === "balance_amount" || c === "paid_amount" || c === "income" || c === "profit" || c === "expenses") v = Number(v || 0);
    return v ?? "";
  }));
  const headers = columns.map(label);
  const baseName = `SRI-ROSHITH-${type}`;

  return (
    <div className="anim-fade">
      <PageHead title="Reports & Analytics" sub="Generated live from database records for the selected period."
        actions={
          <>
            <Btn variant="outline" disabled={!rows.length} onClick={() => downloadCSV(`${baseName}.csv`, headers, flatRows())}><FileText size={15} /> CSV</Btn>
            <Btn variant="outline" disabled={!rows.length} onClick={() => downloadExcel(`${baseName}.xls`, headers, flatRows())}><FileSpreadsheet size={15} /> Excel</Btn>
            <Btn variant="orange" disabled={!rows.length} onClick={() => window.print()}><Printer size={15} /> Print / PDF</Btn>
          </>
        } />

      <Card className="mb-5 flex flex-wrap items-end gap-3 p-4">
        <label className="block"><span className="mb-1 block text-xs font-bold text-slate-500">Report</span>
          <select className={inputCls + " w-60"} value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select></label>
        <label className="block"><span className="mb-1 block text-xs font-bold text-slate-500">From</span><input className={inputCls} type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="block"><span className="mb-1 block text-xs font-bold text-slate-500">To</span><input className={inputCls} type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <p className="pb-1 text-sm text-slate-400">{TYPES.find(t => t.id === type)?.desc}</p>
      </Card>

      {loading ? <Spinner label="Generating report…" /> : rows.length === 0 ? (
        <Empty icon={BarChart3} title="No data for this report in the selected period" sub="Widen the date range or choose another report. Demo data covers roughly the last 5 months." />
      ) : (
        <Card className="print-area overflow-x-auto">
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="font-extrabold text-[#0A1F44]">SRI ROSHITH TRANSPORT — {TYPES.find(t => t.id === type)?.label}</p>
            <p className="text-xs text-slate-400">Period: {from} to {to} • {rows.length} record(s) • Generated {new Date().toLocaleString("en-IN")}</p>
          </div>
          <table className="w-full min-w-[720px]">
            <thead><tr className="border-b border-slate-100 bg-slate-50/70">{headers.map((h) => <th key={h} className="px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => (
              <tr key={i} className="border-b border-slate-50 hover:bg-slate-50/80">
                {columns.map((c) => {
                  const v = r[c];
                  const money = ["amount", "cost", "charge", "balance_amount", "paid_amount", "income", "profit", "expenses"].includes(c);
                  return <td key={c} className="px-3 py-2 text-sm text-slate-700">{money ? inr(v) : String(v ?? "—")}</td>;
                })}
              </tr>))}</tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
