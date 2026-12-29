import React, { useEffect, useState } from "react";
import { api } from "../api";
import { Badge, Card, Empty, PageHead, Spinner, StatCard } from "../components/ui";
import { inr } from "../utils";
import {
  CircleCheck, CalendarClock, PlayCircle, PackageCheck,
  IndianRupee, Wallet, ReceiptText, TrendingUp, TriangleAlert, MapPin,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function Dashboard({ go }: { user: any; go: (p: string) => void }) {
  const [d, setD] = useState<any>(null);
  const [errMsg, setErrMsg] = useState("");
  useEffect(() => { api.get("/api/dashboard").then(setD).catch((e) => setErrMsg(e.message)); }, []);
  if (errMsg) return <Empty icon={TriangleAlert} title="Could not load dashboard" sub={errMsg} />;
  if (!d) return <Spinner label="Loading live dashboard data from database…" />;

  const profit = d.estimated_profit || 0;
  const chartData = (d.revenue_by_month || []).map((r: any) => ({ month: r.month, Revenue: r.revenue, Trips: r.trips }));
  return (
    <div className="anim-fade">
      <PageHead title="Dashboard" sub="Live data from the database — updated on every booking, trip, payment and expense." actions={
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200"><CircleCheck size={14} /> Connected to database</span>
      } />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <StatCard icon={CalendarClock} label="Today's Bookings" value={d.todays_bookings} tone="orange" />
        <StatCard icon={PlayCircle} label="Active Trips" value={d.active_trips} tone="blue" />
        <StatCard icon={PackageCheck} label="Completed Trips" value={d.completed_trips} tone="green" />
        <StatCard icon={IndianRupee} label="Monthly Revenue" value={inr(d.monthly_revenue)} sub="This month (payments)" tone="green" />
        <StatCard icon={Wallet} label="Pending Payments" value={inr(d.pending_payments)} sub="Booking balance due" tone="amber" />
        <StatCard icon={ReceiptText} label="Monthly Expenses" value={inr(d.monthly_expenses)} sub="This month" tone="red" />
        <StatCard icon={TrendingUp} label="Estimated Profit" value={inr(d.monthly_profit)} sub={`All-time ${inr(profit)}`} tone={profit >= 0 ? "green" : "red"} />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <Card className="p-5">
          <h3 className="font-extrabold text-[#0A1F44]">Revenue — last 6 months</h3>
          <p className="mb-3 text-xs text-slate-400">Payments received (₹)</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} tickFormatter={(m: string) => m.slice(2)} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => String(v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
                <Tooltip formatter={(v: any) => inr(v)} />
                <Bar dataKey="Revenue" fill="#0A1F44" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-extrabold text-[#0A1F44]">Trips started — monthly</h3>
          <p className="mb-3 text-xs text-slate-400">Number of trips per month</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} tickFormatter={(m: string) => m.slice(2)} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="Trips" stroke="#F97316" strokeWidth={3} dot={{ r: 4, fill: "#F97316" }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-extrabold text-[#0A1F44]">Recent bookings</h3>
            <button className="text-sm font-bold text-orange-600 hover:underline" onClick={() => go("bookings")}>View all →</button>
          </div>
          <div className="overflow-x-auto"><table className="w-full min-w-[600px]">
            <thead><tr className="border-b border-slate-100">{["Booking ID", "Customer", "Route", "Charge", "Status"].map(h => <th key={h} className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">{h}</th>)}</tr></thead>
            <tbody>{(d.recent_bookings || []).map((b: any) => (
              <tr key={b.id} className="cursor-pointer border-b border-slate-50 hover:bg-slate-50" onClick={() => go("bookings")}>
                <td className="px-3 py-2.5 text-sm font-bold text-[#0A1F44]">{b.id}</td>
                <td className="px-3 py-2.5 text-sm">{b.customer_name}</td>
                <td className="px-3 py-2.5 text-sm"><span className="inline-flex items-center gap-1"><MapPin size={13} className="text-orange-500" />{b.pickup} → {b.delivery}</span></td>
                <td className="px-3 py-2.5 text-sm font-semibold">{inr(b.charge)}</td>
                <td className="px-3 py-2.5"><Badge value={b.status} /></td>
              </tr>))}</tbody>
          </table></div>
          {(d.recent_bookings || []).length === 0 && <p className="py-6 text-center text-sm text-slate-400">No bookings yet. Create your first booking from the Bookings page.</p>}
        </Card>

        <Card className="p-5">
          <h3 className="mb-3 font-extrabold text-[#0A1F44]">Recent activity</h3>
          {(d.recent_activity || []).length === 0 ? <p className="text-sm text-slate-400">No activity recorded yet.</p> : (
            <ul className="max-h-72 space-y-3 overflow-y-auto pr-1">
              {(d.recent_activity || []).map((a: any, i: number) => (
                <li key={i} className="flex gap-2.5 text-sm">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-orange-500" />
                  <span><b className="text-slate-700">{a.title}.</b> <span className="text-slate-500">{a.message}</span></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
