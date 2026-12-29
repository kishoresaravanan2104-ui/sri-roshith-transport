import React, { useEffect, useState } from "react";
import { api } from "../api";
import { Btn, Card, Confirm, Field, PageHead, Spinner, SuccessNote, inputCls, useToast } from "../components/ui";
import { Database, KeyRound, MapPin, MessageCircle, Satellite, ShieldCheck, TriangleAlert } from "lucide-react";

export default function SettingsPage({ user }: any) {
  const toast = useToast();
  const isAdmin = user.role === "admin";
  const [loading, setLoading] = useState(true);
  const [s, setS] = useState<any>({});
  const [configured, setConfigured] = useState<any>({});
  const [pw, setPw] = useState({ current: "", newPassword: "" });
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReseed, setConfirmReseed] = useState(false);

  async function load() {
    setLoading(true);
    try { const r = await api.get("/api/settings"); setS(r); setConfigured(r._configured || {}); }
    catch (e: any) { toast(e.message, "error"); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function saveCompany(e: React.FormEvent) {
    e.preventDefault();
    try { await api.put("/api/settings", s); toast("Company settings saved."); load(); }
    catch (err: any) { toast(err.message, "error"); }
  }
  async function saveIntegrations(e: React.FormEvent) {
    e.preventDefault();
    try { await api.put("/api/settings", s); toast("Integration settings saved. Secrets are masked on screen and never sent to non-admin users."); load(); }
    catch (err: any) { toast(err.message, "error"); }
  }
  async function changePw(e: React.FormEvent) {
    e.preventDefault();
    try { const r = await api.post("/api/auth/change-password", pw); toast(r.message); setPw({ current: "", newPassword: "" }); }
    catch (err: any) { toast(err.message, "error"); }
  }

  if (loading) return <Spinner label="Loading settings…" />;

  const ConfigBadge = ({ k }: any) => configured[k]
    ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">Configured</span>
    : <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">Not configured</span>;

  return (
    <div className="anim-fade">
      <PageHead title="Settings" sub="Company details, integrations, security and data controls." />
      {s.is_demo === "1" && isAdmin && (
        <div className="mb-5 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          <TriangleAlert size={18} className="mt-0.5 shrink-0" />
          <span><b>Demo mode is ON.</b> Records labelled “(Demo)” are sample data for evaluation. Before go-live: change all passwords (Settings → Security), then clear demo data below and enter your real fleet, drivers and customers.</span>
        </div>
      )}

      {isAdmin && (
        <>
          <form onSubmit={saveCompany}>
            <Card className="mb-6 p-5">
              <h3 className="mb-4 font-extrabold text-[#0A1F44]">Company Information <span className="text-xs font-medium text-slate-400">(shown on invoices, website & booking prints)</span></h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Company Name"><input className={inputCls} value={s.company_name || ""} onChange={(e) => setS({ ...s, company_name: e.target.value })} /></Field>
                <Field label="Tagline"><input className={inputCls} value={s.tagline || ""} onChange={(e) => setS({ ...s, tagline: e.target.value })} /></Field>
                <Field label="Phone"><input className={inputCls} value={s.phone || ""} onChange={(e) => setS({ ...s, phone: e.target.value })} /></Field>
                <Field label="Email"><input className={inputCls} value={s.email || ""} onChange={(e) => setS({ ...s, email: e.target.value })} /></Field>
                <Field label="WhatsApp Number (country code, digits only)"><input className={inputCls} value={s.whatsapp || ""} onChange={(e) => setS({ ...s, whatsapp: e.target.value })} placeholder="919843000001" /></Field>
                <Field label="Company GSTIN"><input className={inputCls} value={s.gstin || ""} onChange={(e) => setS({ ...s, gstin: e.target.value })} placeholder="33XXXXX0000X1Z5" /></Field>
                <Field label="Office Address" className="sm:col-span-2"><input className={inputCls} value={s.address || ""} onChange={(e) => setS({ ...s, address: e.target.value })} /></Field>
              </div>
              <div className="mt-4 flex justify-end"><Btn variant="orange" type="submit">Save Company Details</Btn></div>
            </Card>
          </form>

          <form onSubmit={saveIntegrations}>
            <Card className="mb-6 p-5">
              <h3 className="mb-1 flex items-center gap-2 font-extrabold text-[#0A1F44]"><KeyRound size={18} className="text-orange-500" /> Integrations & API Configuration</h3>
              <p className="mb-4 text-xs text-slate-400">Keys are stored server-side only, masked in this screen, and never exposed to driver/customer accounts. Leave a masked field unchanged to keep the saved secret. In production hosting, prefer environment variables (.env.example) over typing keys here.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={<span>Supabase Project URL <ConfigBadge k="supabase_url" /></span>}><input className={inputCls} value={s.supabase_url || ""} onChange={(e) => setS({ ...s, supabase_url: e.target.value })} placeholder="https://xxxx.supabase.co" /></Field>
                <Field label={<span>Supabase Anon Key <ConfigBadge k="supabase_anon_key" /></span>}><input className={inputCls} value={s.supabase_anon_key || ""} onChange={(e) => setS({ ...s, supabase_anon_key: e.target.value })} placeholder="Paste anon/public key (RLS protects data)" /></Field>
                <Field label={<span>Google Maps API Key <ConfigBadge k="google_maps_key" /></span>}><input className={inputCls} value={s.google_maps_key || ""} onChange={(e) => setS({ ...s, google_maps_key: e.target.value })} placeholder="Optional — map embeds work without a key" /></Field>
                <Field label={<span>Notification Webhook URL (Email/SMS/WhatsApp bridge) <ConfigBadge k="webhook_url" /></span>}><input className={inputCls} value={s.webhook_url || ""} onChange={(e) => setS({ ...s, webhook_url: e.target.value })} placeholder="https://your-provider/webhook" /></Field>
              </div>
              <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <p className="font-bold text-[#0A1F44]">How to connect (production)</p>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5">
                  <li><b>Database (Supabase/PostgreSQL):</b> create a project at supabase.com → SQL Editor → run <code className="rounded bg-white px-1 ring-1 ring-slate-200">database/schema.sql</code> from this repo → copy Project URL + anon key here (and set env vars on the server). Row-Level Security policies in that file enforce admin/driver/customer isolation.</li>
                  <li><b>Google Maps:</b> pickup/delivery embeds and links already work without a key. Add a Maps JavaScript API key here only if you later enable advanced map features.</li>
                  <li><b>WhatsApp sharing:</b> invoice/booking share buttons use <code className="rounded bg-white px-1 ring-1 ring-slate-200">wa.me</code> deep links with your company number above — works immediately. For automated notifications, point the webhook to WhatsApp Business / your SMS-email provider.</li>
                  <li><b>Password-reset codes:</b> in demo/development the code is shown on screen; in production it is POSTed to your webhook provider for email/SMS delivery.</li>
                </ol>
              </div>
              <div className="mt-4 flex justify-end"><Btn variant="orange" type="submit">Save Integration Settings</Btn></div>
            </Card>
          </form>

          <Card className="mb-6 p-5">
            <h3 className="flex items-center gap-2 font-extrabold text-[#0A1F44]"><Satellite size={18} className="text-orange-500" /> Live GPS Tracking</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              <b>Current mode: Driver-shared location (real, permission-based).</b> When a driver opens <b>My Trips → Share location</b> (or Tracking), their browser/device location is posted to <code className="rounded bg-slate-100 px-1">POST /api/trips/:id/location</code> and shown on the Tracking page with its timestamp. No fake/simulated GPS is ever displayed.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              <b>To connect a GPS device/telematics provider:</b> configure the provider to call the same endpoint with <code className="rounded bg-slate-100 px-1">{`{ lat, lng }`}</code> and a Bearer token for that trip's driver (or a service token on your backend), and the live map updates automatically. Enter the provider webhook/credentials via server environment variables — never in browser code.
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 ring-1 ring-emerald-200"><MapPin size={12} /> Google Maps embeds: active</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 font-bold text-sky-700 ring-1 ring-sky-200"><Database size={12} /> Database: SQLite (local) — Supabase schema ready in /database</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 ring-1 ring-emerald-200"><MessageCircle size={12} /> WhatsApp deep-links: active</span>
            </div>
          </Card>

          <Card className="mb-6 border-red-200 p-5">
            <h3 className="font-extrabold text-red-700">Demo Data Controls (Admin only)</h3>
            <p className="mt-1 text-sm text-slate-500">Reseeding reloads the labelled demo dataset. Clearing permanently deletes <b>all</b> business data and recreates a single admin account from the server environment (<code className="rounded bg-slate-100 px-1">SRT_ADMIN_EMAIL / SRT_ADMIN_PASSWORD</code>, default admin@sriroshith.in / Admin@123).</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Btn variant="outline" onClick={() => setConfirmReseed(true)}><Database size={15} /> Reload Demo Data</Btn>
              <Btn variant="danger" onClick={() => setConfirmClear(true)}><TriangleAlert size={15} /> Clear All Data & Start Fresh</Btn>
            </div>
          </Card>
        </>
      )}

      <Card className="p-5">
        <h3 className="flex items-center gap-2 font-extrabold text-[#0A1F44]"><ShieldCheck size={18} className="text-orange-500" /> Security — Change My Password</h3>
        <form onSubmit={changePw} className="mt-4 grid max-w-xl gap-4 sm:grid-cols-2">
          <Field label="Current Password"><input className={inputCls} type="password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
          <Field label="New Password"><input className={inputCls} type="password" required value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} placeholder="Min. 6 characters" /></Field>
          <div className="sm:col-span-2"><Btn variant="orange" type="submit">Update Password</Btn></div>
        </form>
        <SuccessNote><span>Accounts: <b>{user.name}</b> ({user.email}) • Role: <b>{user.role}</b>. Passwords are stored as scrypt hashes; sessions use signed tokens with 7-day expiry.</span></SuccessNote>
      </Card>

      {confirmReseed && <Confirm confirmLabel="Reload Demo Data" message="Delete current records and reload the labelled demo dataset?" onClose={() => setConfirmReseed(false)} onConfirm={async () => { try { const r = await api.post("/api/admin/reseed", {}); toast(r.message); setConfirmReseed(false); load(); } catch (e: any) { toast(e.message, "error"); } }} />}
      {confirmClear && <Confirm confirmLabel="Clear Everything" message="PERMANENTLY delete all vehicles, drivers, customers, bookings, trips, payments, expenses, invoices and notifications? A fresh admin account will be recreated. This cannot be undone." onClose={() => setConfirmClear(false)} onConfirm={async () => { try { const r = await api.post("/api/admin/clear", {}); toast(r.message); setConfirmClear(false); load(); } catch (e: any) { toast(e.message, "error"); } }} />}
    </div>
  );
}
