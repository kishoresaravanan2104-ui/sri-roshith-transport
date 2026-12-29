import React, { useState } from "react";
import Logo from "../components/Logo";
import { Btn, Field, inputCls, useToast } from "../components/ui";
import { api, setToken } from "../api";
import { ArrowLeft, Lock, Mail, ShieldCheck } from "lucide-react";

// Admin-only login. Separate Driver and Customer logins were removed —
// the Admin manages all Staff (driver) and Customer operations from this account.
const DEMO_ADMIN = { email: "admin@sriroshith.in", password: "Admin@123" };

export default function AuthPage({ onLoggedIn, onBack }: { onLoggedIn: (user: any) => void; onBack: () => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [busy, setBusy] = useState(false);
  const [login, setLogin] = useState({ email: "", password: "" });
  const [forgot, setForgot] = useState({ email: "", code: "", newPassword: "" });
  const [forgotStep, setForgotStep] = useState(1);
  const [demoCode, setDemoCode] = useState("");

  async function doLogin(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const r = await api.post("/api/auth/login", login);
      setToken(r.token);
      toast(`Welcome, ${r.user.name}`);
      onLoggedIn(r.user);
    } catch (err: any) { toast(err.message, "error"); } finally { setBusy(false); }
  }
  async function requestCode(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const r = await api.post("/api/auth/forgot", { email: forgot.email });
      if (r.demo_code) setDemoCode(r.demo_code);
      else toast(r.message);
      setForgotStep(2);
    } catch (err: any) { toast(err.message, "error"); } finally { setBusy(false); }
  }
  async function doReset(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const r = await api.post("/api/auth/reset", forgot);
      toast(r.message);
      setMode("login"); setForgotStep(1);
    } catch (err: any) { toast(err.message, "error"); } finally { setBusy(false); }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#060f24]">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-orange-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-8">
        <div className="flex items-center justify-between">
          <Logo light />
          <button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-300 hover:text-white"><ArrowLeft size={16} /> Back to website</button>
        </div>

        <div className="flex flex-1 items-center justify-center py-8">
          <div className="anim-pop w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl">
            {mode === "login" ? (
              <>
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0A1F44] text-orange-400"><ShieldCheck size={24} /></span>
                  <div>
                    <h1 className="text-xl font-black text-[#0A1F44]">Admin Login</h1>
                    <p className="text-sm text-slate-500">Sign in securely to manage the complete transport system.</p>
                  </div>
                </div>
                <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  Full control in one account: fleet, staff (drivers), customers, bookings, trips, accounts, invoices and reports.
                </p>

                <form onSubmit={doLogin} className="mt-5 space-y-4">
                  <Field label="Admin Email">
                    <div className="relative"><Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input className={inputCls + " pl-9"} type="email" required value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} placeholder="admin@sriroshith.in" autoComplete="username" /></div>
                  </Field>
                  <Field label="Password">
                    <div className="relative"><Lock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input className={inputCls + " pl-9"} type="password" required value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} placeholder="••••••••" autoComplete="current-password" /></div>
                  </Field>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Passwords are hashed & never stored in plain text.</span>
                    <button type="button" onClick={() => setMode("forgot")} className="text-sm font-bold text-orange-600 hover:underline">Forgot password?</button>
                  </div>
                  <Btn variant="orange" type="submit" size="lg" className="w-full justify-center" disabled={busy}>{busy ? "Signing in…" : "Login as Admin"}</Btn>
                </form>

                <div className="mt-5 rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3">
                  <p className="text-xs font-bold text-amber-800">DEMO ADMIN ACCOUNT (labelled demo data — change password before go-live)</p>
                  <button
                    onClick={() => setLogin(DEMO_ADMIN)}
                    className="mt-1.5 w-full rounded-lg bg-white px-3 py-2 text-left text-xs text-slate-600 ring-1 ring-amber-200 transition hover:ring-amber-400">
                    Tap to autofill admin demo login:<br /><b>{DEMO_ADMIN.email}</b> / <b>{DEMO_ADMIN.password}</b>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0A1F44] text-orange-400"><ShieldCheck size={24} /></span>
                  <div>
                    <h1 className="text-xl font-black text-[#0A1F44]">Reset Admin Password</h1>
                    <p className="text-sm text-slate-500">{forgotStep === 1 ? "Enter the admin email. We will generate a 6-digit reset code (valid 15 minutes)." : "Enter the code and your new password."}</p>
                  </div>
                </div>
                {forgotStep === 1 ? (
                  <form onSubmit={requestCode} className="mt-5 space-y-4">
                    <Field label="Admin Email"><input className={inputCls} type="email" required value={forgot.email} onChange={(e) => setForgot({ ...forgot, email: e.target.value })} /></Field>
                    <Btn variant="orange" type="submit" size="lg" className="w-full justify-center" disabled={busy}>{busy ? "Generating…" : "Generate reset code"}</Btn>
                  </form>
                ) : (
                  <form onSubmit={doReset} className="mt-5 space-y-4">
                    {demoCode && <div className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800 ring-1 ring-amber-200">Demo mode (no email/SMS provider configured): your code is <b className="text-lg">{demoCode}</b>. In production, configure a provider in Settings.</div>}
                    <Field label="Reset code"><input className={inputCls} required value={forgot.code} onChange={(e) => setForgot({ ...forgot, code: e.target.value })} placeholder="6-digit code" /></Field>
                    <Field label="New password"><input className={inputCls} type="password" required value={forgot.newPassword} onChange={(e) => setForgot({ ...forgot, newPassword: e.target.value })} placeholder="Min. 6 characters" /></Field>
                    <Btn variant="orange" type="submit" size="lg" className="w-full justify-center" disabled={busy}>{busy ? "Updating…" : "Set new password"}</Btn>
                  </form>
                )}
                <p className="mt-4 text-center text-sm text-slate-500"><button className="font-bold text-orange-600 hover:underline" onClick={() => { setMode("login"); setForgotStep(1); }}>Back to Admin Login</button></p>
              </>
            )}
          </div>
        </div>
        <p className="pb-2 text-center text-xs text-slate-500">SRI ROSHITH TRANSPORT • Admin-only access — staff and customer operations are managed from this account.</p>
      </div>
    </div>
  );
}
