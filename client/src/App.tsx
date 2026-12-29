import React, { useCallback, useEffect, useState } from "react";
import PublicSite from "./pages/PublicSite";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import BookingsPage from "./pages/Bookings";
import TripsPage from "./pages/Trips";
import TrackingPage from "./pages/Tracking";
import AccountsPage from "./pages/Accounts";
import InvoicesPage from "./pages/Invoices";
import ReportsPage from "./pages/Reports";
import NotificationsPage from "./pages/Notifications";
import SettingsPage from "./pages/SettingsPage";
import Logo from "./components/Logo";
import { ToastCtx } from "./components/ui";
import { api, getToken, setToken } from "./api";
import {
  BarChart3, Bell, ClipboardList, LayoutDashboard, LogOut, Menu, ReceiptText, Route as RouteIcon,
  Satellite, Settings as SettingsIcon, Wallet, X, Globe, CheckCircle2, AlertCircle,
} from "lucide-react";

interface NavItem { key: string; label: string; icon: any }
const ADMIN_NAV: NavItem[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "bookings", label: "Bookings", icon: ClipboardList },
  { key: "trips", label: "Trips", icon: RouteIcon },
  { key: "tracking", label: "Tracking", icon: Satellite },
  { key: "accounts", label: "Accounts", icon: Wallet },
  { key: "invoices", label: "Invoices", icon: ReceiptText },
  { key: "reports", label: "Reports", icon: BarChart3 },
  { key: "notifications", label: "Notifications", icon: Bell },
  { key: "settings", label: "Settings", icon: SettingsIcon },
];
// Admin-only access. Vehicles/Drivers/Customers/Maintenance management modules
// were removed; remaining modules (Bookings, Trips, Tracking, Accounts, Invoices,
// Reports, Notifications, Settings) are unchanged.

export default function App() {
  const [view, setView] = useState<"site" | "auth" | "app">("site");
  const [user, setUser] = useState<any>(null);
  const [booting, setBooting] = useState(true);
  const [page, setPage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [invoicePreset, setInvoicePreset] = useState<any>(null);
  const [toasts, setToasts] = useState<{ id: number; msg: string; type: string }[]>([]);

  const toast = useCallback((msg: string, type: "success" | "error" = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  useEffect(() => {
    (async () => {
      if (getToken()) {
        try { const r = await api.get("/api/auth/me"); setUser(r.user); setView("app"); }
        catch { setToken(""); }
      }
      setBooting(false);
    })();
  }, []);

  const nav = ADMIN_NAV;

  useEffect(() => {
    if (user && !nav.some((n) => n.key === page)) setPage("dashboard");
  }, [user, nav, page]);

  const loadUnread = useCallback(async () => {
    if (!user) return;
    try { const n = await api.get("/api/notifications"); setUnread(n.filter((x: any) => !x.is_read).length); } catch { /* keep */ }
  }, [user]);
  useEffect(() => {
    if (view !== "app") return;
    loadUnread();
    const t = setInterval(loadUnread, 30000);
    return () => clearInterval(t);
  }, [view, loadUnread, page]);

  function onLoggedIn(u: any) { setUser(u); setPage("dashboard"); setView("app"); }
  function logout() { setToken(""); setUser(null); setView("site"); }
  function go(p: string) { setPage(p); setSidebarOpen(false); window.scrollTo({ top: 0 }); }
  function onInvoice(booking: any) { setInvoicePreset(booking); go("invoices"); }

  const toastUI = (
    <div className="fixed bottom-4 right-4 z-[100] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2">
      {toasts.map((t) => (
        <button key={t.id} onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}
          className={`anim-slide flex items-start gap-2.5 rounded-xl px-4 py-3 text-left text-sm font-semibold shadow-xl ${t.type === "error" ? "bg-red-600 text-white" : "bg-[#0A1F44] text-white"}`}>
          {t.type === "error" ? <AlertCircle size={18} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-400" />}
          <span>{t.msg}</span>
        </button>
      ))}
    </div>
  );

  if (booting) {
    return (
      <ToastCtx.Provider value={toast}>
        <div className="flex min-h-screen items-center justify-center bg-[#060f24]">
          <div className="text-center"><Logo light /><p className="mt-4 text-sm text-slate-300">Loading SRI ROSHITH TRANSPORT…</p></div>
        </div>
        {toastUI}
      </ToastCtx.Provider>
    );
  }

  return (
    <ToastCtx.Provider value={toast}>
      {view === "site" && <PublicSite onLogin={() => setView("auth")} />}
      {view === "auth" && <AuthPage onLoggedIn={onLoggedIn} onBack={() => setView("site")} />}

      {view === "app" && user && (
        <div className="min-h-screen bg-[#f3f5fa]">
          {/* mobile sidebar backdrop */}
          {sidebarOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />}

          {/* sidebar */}
          <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-gradient-to-b from-[#0A1F44] via-[#0e2a5c] to-[#060f24] text-white transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
            <div className="flex items-center justify-between px-4 pb-2 pt-5">
              <Logo light />
              <button className="rounded-lg p-1.5 hover:bg-white/10 lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={18} /></button>
            </div>
            <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
              {nav.map((n) => {
                const active = page === n.key;
                return (
                  <button key={n.key} onClick={() => go(n.key)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-orange-500 text-white shadow-lg shadow-orange-900/40" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}>
                    <n.icon size={18} className={active ? "text-white" : "text-orange-400"} />
                    <span className="flex-1 text-left">{n.label}</span>
                    {n.key === "notifications" && unread > 0 && <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-black text-white">{unread}</span>}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-white/10 p-4">
              <div className="mb-3 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-500 text-sm font-black text-white">{(user.name || "U").trim().split(" ").map((w: string) => w[0]).slice(0, 2).join("")}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{user.name}</span>
                  <span className="block truncate text-[11px] capitalize text-slate-400">{user.role} • {user.email}</span>
                </span>
              </div>
              <button onClick={() => setView("site")} className="mb-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"><Globe size={16} className="text-orange-400" /> Public Website</button>
              <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold transition hover:bg-red-500/80"><LogOut size={16} /> Logout</button>
            </div>
          </aside>

          {/* main */}
          <div className="lg:pl-64">
            <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200/70 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
              <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-[#0A1F44]">{nav.find((n) => n.key === page)?.label || "Dashboard"}</p>
                <p className="truncate text-xs text-slate-400">SRI ROSHITH TRANSPORT • Administrator console</p>
              </div>
              <button onClick={() => go("notifications")} className="relative rounded-xl p-2.5 text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50" aria-label="Notifications">
                <Bell size={19} />
                {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-black text-white">{unread}</span>}
              </button>
              <div className="hidden items-center gap-2.5 rounded-xl bg-slate-50 py-1.5 pl-1.5 pr-3 ring-1 ring-slate-200 sm:flex">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0A1F44] text-xs font-black text-orange-400">{(user.name || "U").trim().split(" ").map((w: string) => w[0]).slice(0, 2).join("")}</span>
                <span className="leading-tight"><span className="block max-w-[140px] truncate text-xs font-extrabold text-[#0A1F44]">{user.name}</span><span className="block text-[10px] capitalize text-slate-400">{user.role}</span></span>
              </div>
            </header>

            <main className="mx-auto max-w-[1400px] p-4 sm:p-6">
              {page === "dashboard" && <Dashboard user={user} go={go} />}
              {page === "bookings" && <BookingsPage user={user} go={go} onInvoice={onInvoice} />}
              {page === "trips" && <TripsPage user={user} />}
              {page === "tracking" && <TrackingPage user={user} go={go} />}
              {page === "accounts" && <AccountsPage user={user} />}
              {page === "invoices" && <InvoicesPage user={user} presetBooking={invoicePreset} clearPreset={() => setInvoicePreset(null)} />}
              {page === "reports" && user.role === "admin" && <ReportsPage />}
              {page === "notifications" && <NotificationsPage />}
              {page === "settings" && <SettingsPage user={user} />}
            </main>
            <footer className="px-6 pb-6 text-center text-xs text-slate-400">SRI ROSHITH TRANSPORT — Transport & Fleet Management • Data source: {import.meta.env.PROD ? "built-in API + SQLite database" : "API (localhost:4000) + SQLite database"}</footer>
          </div>
        </div>
      )}
      {toastUI}
    </ToastCtx.Provider>
  );
}
