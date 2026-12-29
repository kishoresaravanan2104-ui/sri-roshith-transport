import React, { useEffect, useState } from "react";
import Logo from "../components/Logo";
import { Btn, Field, inputCls, useToast } from "../components/ui";
import { api } from "../api";
import { fmtDate, mapsLink, whatsappLink } from "../utils";
import {
  Truck, ShieldCheck, Clock, IndianRupee, MapPin, Phone, Mail, MessageCircle, Menu, X,
  Package, Container, Forklift, Route, BadgeCheck, Star, ChevronRight, Search, Calculator,
} from "lucide-react";

type Page = "home" | "about" | "services" | "vehicles" | "book" | "track" | "contact";

function AnimatedTruckScene() {
  const wheel = (cx: number, cy: number, r: number, key: string) => (
    <g key={key} className="anim-wheel">
      <circle cx={cx} cy={cy} r={r} fill="#101f38" stroke="#e8eef7" strokeWidth={r * 0.28} />
      {[0, 60, 120].map((a) => (
        <line key={a} x1={cx - r * 0.72} y1={cy} x2={cx + r * 0.72} y2={cy} stroke="#c7d3e6" strokeWidth={r * 0.18} strokeLinecap="round" transform={`rotate(${a} ${cx} ${cy})`} />
      ))}
      <circle cx={cx} cy={cy} r={r * 0.34} fill="#F97316" stroke="#ffffff" strokeWidth={r * 0.12} />
    </g>
  );
  const cloud = (top: string, width: number, dur: string, delay: string, opacity = 0.95) => (
    <svg key={`${top}-${width}-${dur}`} className="anim-cloud absolute left-0" style={{ top, width, animationDuration: dur, animationDelay: delay, opacity }} viewBox="0 0 200 60" aria-hidden="true">
      <g fill="#ffffff">
        <ellipse cx="60" cy="42" rx="52" ry="17" />
        <ellipse cx="105" cy="30" rx="42" ry="22" />
        <ellipse cx="145" cy="44" rx="46" ry="15" />
      </g>
    </svg>
  );
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* blue sky */}
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, #1e6fd9 0%, #3a9be8 34%, #7cc4f5 62%, #cdeffd 100%)" }} />

      {/* shining sun with rotating rays + glow */}
      <div className="absolute right-[5%] top-[7%] h-44 w-44 sm:h-64 sm:w-64">
        <div className="sun-glow absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle, rgba(255,214,90,.9) 0%, rgba(255,190,60,.35) 42%, transparent 70%)" }} />
        <svg className="sun-rays absolute inset-0 h-full w-full" viewBox="0 0 200 200">
          {Array.from({ length: 12 }).map((_, i) => (
            <polygon key={i} points="100,2 109,40 91,40" fill="#FFD95E" opacity={i % 2 ? 0.55 : 0.9} transform={`rotate(${i * 30} 100 100)`} />
          ))}
        </svg>
        <div className="absolute left-1/2 top-1/2 h-[36%] w-[36%] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: "radial-gradient(circle at 35% 35%, #fff3b0, #ffd23f 55%, #ff9e2c)" }} />
      </div>

      {/* drifting clouds */}
      {cloud("9%", 190, "75s", "-28s", 0.95)}
      {cloud("20%", 130, "105s", "-60s", 0.8)}
      {cloud("5%", 100, "60s", "-45s", 0.7)}

      {/* green landscape beside the road */}
      <svg className="absolute bottom-[64px] left-0 h-[36%] w-full sm:bottom-[76px]" viewBox="0 0 1440 240" preserveAspectRatio="none">
        <path d="M0 150 Q240 60 520 130 T1440 110 V240 H0Z" fill="#7cc79a" opacity=".85" />
        <path d="M0 188 Q320 112 700 166 T1440 156 V240 H0Z" fill="#2f9e63" />
        <g>
          <rect x="118" y="150" width="10" height="42" rx="3" fill="#6b4423" />
          <circle cx="123" cy="132" r="30" fill="#15803d" /><circle cx="102" cy="148" r="20" fill="#16a34a" /><circle cx="145" cy="148" r="20" fill="#16a34a" />
        </g>
        <g>
          <rect x="1268" y="138" width="12" height="50" rx="3" fill="#6b4423" />
          <circle cx="1274" cy="116" r="36" fill="#15803d" /><circle cx="1248" cy="136" r="24" fill="#16a34a" /><circle cx="1300" cy="136" r="24" fill="#16a34a" />
        </g>
      </svg>

      {/* road with moving dashes */}
      <div className="absolute bottom-0 left-0 h-[68px] w-full bg-[#2f3b52] sm:h-[80px]">
        <div className="absolute left-0 top-0 h-[5px] w-full bg-white/85" />
        <div className="road-dashes absolute left-0 top-1/2 h-[6px] w-full -translate-y-1/2" />
        <div className="absolute bottom-0 left-0 h-[5px] w-full bg-[#F97316]" />
      </div>

      {/* running closed-body truck: enclosed cargo box, drives left -> right, wheels rotating */}
      <div className="anim-truck-drive absolute bottom-[52px] left-0 w-[min(400px,50vw)] sm:bottom-[64px]">
        <div className="anim-truck-bobble">
          <svg viewBox="0 0 400 185" className="h-auto w-full" role="img" aria-label="Sri Roshith Transport closed-body truck driving along the road">
            <ellipse cx="200" cy="170" rx="172" ry="9" fill="#000000" opacity=".18" />
            {/* closed cargo body */}
            <rect x="14" y="26" width="238" height="104" rx="10" fill="#ffffff" stroke="#cbd8ea" strokeWidth="2" />
            <g stroke="#e3ebf5" strokeWidth="5">
              {[42, 74, 106, 138, 170, 202, 226].map((x) => <line key={x} x1={x} y1="34" x2={x} y2="122" />)}
            </g>
            <rect x="14" y="26" width="238" height="10" rx="5" fill="#0A1F44" />
            <text x="133" y="80" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="27" fontWeight="800" fill="#0A1F44">SRI ROSHITH</text>
            <text x="133" y="104" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="15" fontWeight="700" letterSpacing="5" fill="#F97316">TRANSPORT</text>
            <rect x="28" y="114" width="210" height="7" rx="3.5" fill="#0A1F44" opacity=".9" />
            <rect x="14" y="124" width="238" height="6" rx="3" fill="#F97316" />
            {/* cab */}
            <path d="M252 54 h56 l44 44 v32 h-100Z" fill="#F97316" />
            <path d="M268 66 h34 l28 28 h-62Z" fill="#bfe3ff" />
            <rect x="252" y="112" width="100" height="6" fill="#0A1F44" opacity=".85" />
            <rect x="346" y="104" width="12" height="10" rx="3" fill="#FFE9A8" />
            <rect x="338" y="118" width="16" height="12" rx="3" fill="#7c2d12" />
            <rect x="288" y="98" width="24" height="5" rx="2.5" fill="#fff7ed" opacity=".9" />
            {/* chassis, fuel tank, bumper, mudflaps */}
            <rect x="16" y="132" width="336" height="10" rx="4" fill="#22365a" />
            <rect x="188" y="138" width="46" height="17" rx="8" fill="#64748b" />
            <rect x="346" y="126" width="26" height="11" rx="4" fill="#0A1F44" />
            <rect x="40" y="140" width="7" height="22" rx="2" fill="#111827" />
            <rect x="196" y="140" width="7" height="22" rx="2" fill="#111827" />
            {wheel(80, 144, 25, "w1")}
            {wheel(160, 144, 25, "w2")}
            {wheel(302, 144, 25, "w3")}
          </svg>
        </div>
      </div>

      {/* soft left gradient so hero text stays readable over the sky */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#060f24]/55 via-[#060f24]/15 to-transparent" />
    </div>
  );
}

export default function PublicSite({ onLogin }: { onLogin: () => void }) {
  const toast = useToast();
  const [page, setPage] = useState<Page>("home");
  const [menu, setMenu] = useState(false);
  const [settings, setSettings] = useState<any>({});
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [counts, setCounts] = useState<any>({});
  const [form, setForm] = useState<any>({ name: "", phone: "", email: "", company: "", pickup: "", delivery: "", goods_desc: "", goods_weight: "", vehicle_type: "Lorry", date: new Date().toISOString().slice(0, 10) });
  const [bookingId, setBookingId] = useState("");
  const [trackForm, setTrackForm] = useState({ booking_id: "", phone: "" });
  const [tracked, setTracked] = useState<any>(null);

  useEffect(() => {
    api.get("/api/public/site").then((d) => { setSettings(d.settings || {}); setVehicles(d.vehicles || []); setCounts(d.counts || {}); }).catch(() => {});
  }, []);

  const goto = (p: Page) => { setPage(p); setMenu(false); window.scrollTo({ top: 0 }); };
  const navItems: [Page, string][] = [["home","Home"],["about","About Us"],["services","Our Services"],["vehicles","Our Vehicles"],["book","Book Transport"],["track","Track Shipment"],["contact","Contact Us"]];

  async function submitBooking(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await api.post("/api/public/bookings", form);
      setBookingId(r.booking_id);
      toast(`Booking request submitted: ${r.booking_id}`);
    } catch (err: any) { toast(err.message, "error"); }
  }
  async function track(e: React.FormEvent) {
    e.preventDefault();
    try { setTracked(await api.post("/api/public/track", trackForm)); }
    catch (err: any) { setTracked(null); toast(err.message, "error"); }
  }

  const wa = settings.whatsapp || "919843000001";
  const sections = {
    services: [
      { icon: Truck, t: "Full Truck Load", d: "Dedicated lorries and containers for factory, warehouse and project cargo across Tamil Nadu and South India." },
      { icon: Package, t: "Part Load & LCV", d: "Pickup vans and light commercial vehicles for smaller consignments with same-day dispatch options." },
      { icon: Container, t: "Container Movement", d: "Multi-axle container trucks for port, depot and long-distance highway movements with proper permits." },
      { icon: Forklift, t: "Loading Support", d: "Co-ordinated loading and unloading support at pickup and delivery points on request." },
      { icon: Route, t: "Route Planning", d: "Route and timing planned per load — avoiding delays, toll surprises and restricted hours." },
      { icon: Calculator, t: "Transparent Pricing", d: "Written quotation before dispatch. Advance + balance billing with GST invoice for every trip." },
    ],
    why: [
      { icon: ShieldCheck, t: "Own Fleet, Own Responsibility", d: "Vehicles are company-owned and maintained in-house, so service quality is in our hands." },
      { icon: Clock, t: "On-Time Delivery Culture", d: "Trip plans with expected delivery dates, and proactive updates at every stage." },
      { icon: IndianRupee, t: "Fair, Written Rates", d: "Transport charge is confirmed before loading. No hidden charges at delivery." },
      { icon: BadgeCheck, t: "Proper GST Billing", d: "Professional invoices with vehicle number, route and goods details for your accounts." },
    ],
  };

  return (
    <div className="min-h-screen bg-white text-slate-800">
      {/* top bar */}
      <div className="bg-[#060f24] text-xs text-slate-300">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <span className="hidden sm:inline">Fleet • Freight • Logistics — serving Tamil Nadu & South India</span>
          <span className="inline-flex flex-wrap gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1"><Phone size={12} className="text-orange-400" />{settings.phone || "+91 98430 00001"}</span>
            <span className="inline-flex items-center gap-1"><Mail size={12} className="text-orange-400" />{settings.email || "admin@sriroshith.in"}</span>
          </span>
        </div>
      </div>

      {/* header */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <button onClick={() => goto("home")}><Logo /></button>
          <nav className="hidden items-center gap-1 lg:flex">
            {navItems.map(([p, label]) => (
              <button key={p} onClick={() => goto(p)} className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${page === p ? "bg-[#0A1F44] text-white" : "text-slate-600 hover:bg-slate-100 hover:text-[#0A1F44]"}`}>{label}</button>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            <Btn variant="orange" onClick={onLogin}>Admin Login</Btn>
          </div>
          <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMenu(!menu)} aria-label="Menu">{menu ? <X /> : <Menu />}</button>
        </div>
        {menu && (
          <nav className="border-t border-slate-100 px-4 py-3 lg:hidden">
            <div className="grid gap-1">
              {navItems.map(([p, label]) => (
                <button key={p} onClick={() => goto(p)} className={`rounded-lg px-3 py-2.5 text-left text-sm font-semibold ${page === p ? "bg-[#0A1F44] text-white" : "text-slate-600 hover:bg-slate-50"}`}>{label}</button>
              ))}
              <div className="mt-2 flex">
                <Btn variant="orange" className="flex-1 justify-center" onClick={onLogin}>Admin Login</Btn>
              </div>
            </div>
          </nav>
        )}
      </header>

      {page === "home" && (
        <>
          {/* hero */}
          <section className="relative overflow-hidden bg-[#060f24]">
            <AnimatedTruckScene />
            <div className="relative mx-auto grid max-w-7xl gap-8 px-4 py-16 lg:grid-cols-2 lg:py-24">
              <div className="anim-fade">
                <span className="inline-flex items-center gap-2 rounded-full bg-orange-500/15 px-3 py-1 text-xs font-bold text-orange-300 ring-1 ring-orange-400/40"><Truck size={14} /> SRI ROSHITH TRANSPORT</span>
                <h1 className="mt-5 text-4xl font-black leading-tight text-white sm:text-5xl">Your Goods.<br />Our Road.<br /><span className="text-orange-400">Delivered on Time.</span></h1>
                <p className="mt-4 max-w-lg rounded-2xl bg-[#060f24]/60 px-4 py-3 text-[15px] font-medium leading-relaxed text-white ring-1 ring-white/20 backdrop-blur-sm">Own-fleet transport across Tamil Nadu and South India — lorries, containers and LCVs with written rates, GST billing and trip updates at every stage.</p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Btn variant="orange" size="lg" onClick={() => goto("book")}>Book Transport <ChevronRight size={17} /></Btn>
                  <Btn size="lg" className="bg-white/10 text-white ring-1 ring-white/30 hover:bg-white/20" onClick={() => goto("track")}><Search size={17} /> Track Shipment</Btn>
                </div>
                <div className="mt-10 grid max-w-lg grid-cols-3 gap-4 text-center">
                  {[[counts.vehicles ?? "—", "Vehicles in Fleet"], [counts.drivers ?? "—", "Expert Drivers"], [counts.trips_done ?? "—", "Trips Delivered"]].map(([v, l]) => (
                    <div key={l as string} className="rounded-2xl bg-white/[.07] px-3 py-3 ring-1 ring-white/10">
                      <p className="text-2xl font-black text-white">{v}</p><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">{l}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="hidden lg:block" />
            </div>
          </section>

          {/* route strip */}
          <div className="overflow-hidden bg-orange-500 py-2.5 text-white">
            <div className="anim-marquee flex w-max gap-10 whitespace-nowrap text-sm font-bold">
              {[...Array(2)].map((_, i) => (
                <span key={i} className="flex gap-10">
                  {["Coimbatore → Chennai", "Erode → Bengaluru", "Tiruppur → Hyderabad", "Salem → Madurai", "Pollachi → Kochi", "Own Fleet • GST Billing • On-Time"].map((r) => <span key={r} className="inline-flex items-center gap-2"><MapPin size={14} />{r}</span>)}
                </span>
              ))}
            </div>
          </div>

          {/* services preview */}
          <section className="mx-auto max-w-7xl px-4 py-16">
            <SectionHead eyebrow="What we do" title="Transport services built for your business" sub="From a single pickup van to multi-axle container movements — one call, one written rate, one responsible fleet." />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {sections.services.map((s) => (
                <div key={s.t} className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-orange-200 hover:shadow-[0_16px_40px_rgba(10,31,68,.10)]">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0A1F44] text-orange-400 transition group-hover:bg-orange-500 group-hover:text-white"><s.icon size={22} /></div>
                  <h3 className="font-extrabold text-[#0A1F44]">{s.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.d}</p>
                </div>
              ))}
            </div>
          </section>

          {/* why choose us */}
          <section className="bg-[#0A1F44] py-16 text-white">
            <div className="mx-auto max-w-7xl px-4">
              <SectionHead light eyebrow="Why choose us" title="Why businesses choose Sri Roshith" />
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {sections.why.map((s) => (
                  <div key={s.t} className="rounded-2xl bg-white/[.06] p-6 ring-1 ring-white/10 transition hover:bg-white/[.09]">
                    <s.icon className="text-orange-400" size={26} />
                    <h3 className="mt-4 font-extrabold">{s.t}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">{s.d}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* showcase + testimonials */}
          <section className="mx-auto max-w-7xl px-4 py-16">
            <SectionHead eyebrow="Our fleet" title="Vehicles ready to roll" sub="A maintained, own fleet — lorries, containers, tippers and LCVs matched to your load." />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {vehicles.slice(0, 6).map((v: any) => (
                <div key={v.reg_no} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0A1F44] text-orange-400"><Truck size={26} /></div>
                  <div className="min-w-0">
                    <p className="truncate font-extrabold text-[#0A1F44]">{v.name}</p>
                    <p className="text-sm text-slate-500">{v.type} • {v.capacity} • {v.fuel_type}</p>
                    <p className="text-xs font-bold text-orange-600">{v.reg_no}</p>
                  </div>
                </div>
              ))}
              {vehicles.length === 0 && <p className="text-sm text-slate-400">Fleet details will appear here once vehicles are added by the transport office.</p>}
            </div>
            <button onClick={() => goto("vehicles")} className="mt-5 text-sm font-bold text-orange-600 hover:underline">View full fleet →</button>

            <h3 className="mb-6 mt-16 text-center text-2xl font-extrabold text-[#0A1F44]">What our customers say</h3>
            <div className="grid gap-5 md:grid-cols-3">
              {[
                ["Arun Textiles (Demo)", "We move textile bales Erode–Chennai every week. Rates are confirmed in writing and billing is always clean GST invoice.", 5],
                ["Kongu Steel Mart (Demo)", "Steel coils need the right vehicle and timing. Sri Roshith has never kept our loading bay waiting.", 5],
                ["Fresh Agro Foods (Demo)", "For perishables, timing is everything. Their LCV pickups from Pollachi are dependable and quick.", 5],
              ].map(([name, text, stars]: any) => (
                <figure key={name} className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-6">
                  <div className="flex gap-0.5 text-amber-400">{[...Array(stars)].map((_, i) => <Star key={i} size={16} fill="currentColor" />)}</div>
                  <blockquote className="mt-3 text-sm leading-relaxed text-slate-600">“{text}”</blockquote>
                  <figcaption className="mt-4 text-sm font-bold text-[#0A1F44]">{name} <span className="font-normal text-slate-400">• Verified customer</span></figcaption>
                </figure>
              ))}
            </div>
          </section>

          {/* CTA */}
          <section className="mx-auto max-w-7xl px-4 pb-16">
            <div className="flex flex-col items-center gap-5 rounded-3xl bg-gradient-to-r from-[#0A1F44] to-[#143a7d] px-8 py-10 text-center text-white sm:flex-row sm:text-left">
              <div className="flex-1">
                <h3 className="text-2xl font-black">Need a vehicle today?</h3>
                <p className="mt-1 text-slate-300">Send a booking request online or WhatsApp us — we confirm rate and vehicle quickly.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Btn variant="orange" size="lg" onClick={() => goto("book")}>Book Transport</Btn>
                <a href={whatsappLink(wa, "Hello Sri Roshith Transport, I need a vehicle. Please share the rate.")} target="_blank" rel="noreferrer"><Btn size="lg" className="bg-emerald-500 text-white hover:bg-emerald-600"><MessageCircle size={18} /> WhatsApp Us</Btn></a>
              </div>
            </div>
          </section>
        </>
      )}

      {page === "about" && (
        <InfoPage title="About Us" eyebrow="Sri Roshith Transport">
          <p>SRI ROSHITH TRANSPORT is an own-fleet transport company based in Coimbatore, Tamil Nadu. We move industrial, textile, agricultural and packaged goods across Tamil Nadu and to Bengaluru, Hyderabad and Kochi.</p>
          <p>Because the fleet is ours — and maintained by us — we take complete responsibility for vehicle fitness, permits, insurance and driver discipline on every trip. That is why our regular customers in textiles, steel, garments and agro processing keep coming back.</p>
          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {[[counts.vehicles ?? "—", "Vehicles in own fleet"], [counts.drivers ?? "—", "Trained drivers"], [counts.trips_done ?? "—", "Trips delivered"]].map(([v, l]) => (
              <div key={l as string} className="rounded-2xl bg-[#0A1F44] p-6 text-center text-white"><p className="text-3xl font-black text-orange-400">{v}</p><p className="mt-1 text-sm text-slate-300">{l}</p></div>
            ))}
          </div>
          <h3 className="mt-10 font-extrabold text-[#0A1F44]">How we work</h3>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-slate-600">
            <li>You send a booking request (online, phone or WhatsApp) with pickup, delivery and goods details.</li>
            <li>We confirm the vehicle type and transport charge in writing before dispatch.</li>
            <li>Vehicle is assigned, loaded, and the trip starts with recorded start kilometre.</li>
            <li>You can track status with your Booking ID; delivery is confirmed with end kilometre and date.</li>
            <li>GST invoice is issued for the agreed charge; advance is adjusted and balance collected as agreed.</li>
          </ol>
        </InfoPage>
      )}

      {page === "services" && (
        <InfoPage title="Our Services" eyebrow="Transport services">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {sections.services.map((s) => (
              <div key={s.t} className="rounded-2xl border border-slate-200 bg-white p-6">
                <s.icon className="text-orange-500" size={26} />
                <h3 className="mt-3 font-extrabold text-[#0A1F44]">{s.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.d}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 text-sm text-slate-500">Routes served regularly: Coimbatore, Erode, Tiruppur, Salem, Pollachi, Madurai, Chennai, Bengaluru, Hyderabad and Kochi. Other routes on request.</p>
        </InfoPage>
      )}

      {page === "vehicles" && (
        <InfoPage title="Our Vehicles" eyebrow="Fleet showcase">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((v: any) => (
              <div key={v.reg_no} className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0A1F44] text-orange-400"><Truck size={32} /></div>
                <h3 className="font-extrabold text-[#0A1F44]">{v.name}</h3>
                <p className="text-sm text-slate-500">{v.model || v.type}</p>
                <dl className="mt-4 space-y-1.5 text-sm">
                  <Row k="Registration" v={v.reg_no} /><Row k="Type" v={v.type} /><Row k="Capacity" v={v.capacity || "—"} /><Row k="Fuel" v={v.fuel_type} />
                </dl>
              </div>
            ))}
            {vehicles.length === 0 && <p className="text-slate-500">Fleet list coming soon. Call us for vehicle availability.</p>}
          </div>
        </InfoPage>
      )}

      {page === "book" && (
        <InfoPage title="Book Transport" eyebrow="Goods transport enquiry">
          {bookingId ? (
            <div className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
              <BadgeCheck className="mx-auto text-emerald-600" size={44} />
              <h3 className="mt-3 text-xl font-extrabold text-emerald-900">Booking request received!</h3>
              <p className="mt-2 text-sm text-emerald-800">Your Booking ID is <b className="text-lg">{bookingId}</b>. Save it — you can track your shipment with this ID and your phone number. Our office will call you to confirm the rate and vehicle.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Btn variant="outline" onClick={() => { setBookingId(""); setTrackForm({ booking_id: bookingId, phone: form.phone }); goto("track"); }}>Track this booking</Btn>
                <Btn variant="orange" onClick={() => setBookingId("")}>New booking</Btn>
              </div>
            </div>
          ) : (
            <form onSubmit={submitBooking} className="mx-auto grid max-w-3xl gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:grid-cols-2">
              <Field label="Your name" required><input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Arun Textiles" /></Field>
              <Field label="Mobile number" required><input className={inputCls} required type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="10-digit mobile" /></Field>
              <Field label="Company (optional)"><input className={inputCls} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></Field>
              <Field label="Email (optional)"><input className={inputCls} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
              <Field label="Pickup location" required><input className={inputCls} required value={form.pickup} onChange={(e) => setForm({ ...form, pickup: e.target.value })} placeholder="City / place" /></Field>
              <Field label="Delivery location" required><input className={inputCls} required value={form.delivery} onChange={(e) => setForm({ ...form, delivery: e.target.value })} placeholder="City / place" /></Field>
              <Field label="Goods description"><input className={inputCls} value={form.goods_desc} onChange={(e) => setForm({ ...form, goods_desc: e.target.value })} placeholder="e.g. Textiles, steel coils…" /></Field>
              <Field label="Approx. weight"><input className={inputCls} value={form.goods_weight} onChange={(e) => setForm({ ...form, goods_weight: e.target.value })} placeholder="e.g. 12 Tonne" /></Field>
              <Field label="Vehicle type needed">
                <select className={inputCls} value={form.vehicle_type} onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}>
                  <option>Lorry</option><option>Container</option><option>LCV</option><option>Tipper</option><option>Open Body</option>
                </select>
              </Field>
              <Field label="Preferred date"><input className={inputCls} type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
              <p className="text-xs text-slate-400 sm:col-span-2">This sends a booking <b>request</b>. Transport charge is confirmed by our office before dispatch — you will not be charged online.</p>
              <div className="sm:col-span-2"><Btn variant="orange" type="submit" size="lg" className="w-full sm:w-auto">Submit Booking Request</Btn></div>
            </form>
          )}
        </InfoPage>
      )}

      {page === "track" && (
        <InfoPage title="Track Shipment" eyebrow="Live booking status">
          <form onSubmit={track} className="mx-auto flex max-w-xl flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-end">
            <Field label="Booking ID" className="flex-1"><input className={inputCls} required value={trackForm.booking_id} onChange={(e) => setTrackForm({ ...trackForm, booking_id: e.target.value })} placeholder="SRT-2026-0001" /></Field>
            <Field label="Mobile number" className="flex-1"><input className={inputCls} required type="tel" value={trackForm.phone} onChange={(e) => setTrackForm({ ...trackForm, phone: e.target.value })} placeholder="Phone used for booking" /></Field>
            <Btn variant="orange" type="submit"><Search size={16} /> Track</Btn>
          </form>
          {tracked && (
            <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><p className="font-extrabold text-[#0A1F44]">{tracked.booking.id}</p><p className="text-sm text-slate-500">{tracked.booking.pickup} → {tracked.booking.delivery}</p></div>
                <span className="rounded-full bg-[#0A1F44] px-3 py-1 text-xs font-bold text-white">{tracked.booking.status}</span>
              </div>
              <ol className="mt-6 space-y-0">
                {["Pending", "Confirmed", "Vehicle Assigned", "In Transit", "Delivered"].map((s, i, arr) => {
                  const order = ["Pending", "Confirmed", "Vehicle Assigned", "In Transit", "Delivered"];
                  const cur = order.indexOf(tracked.booking.status);
                  const cancelled = tracked.booking.status === "Cancelled";
                  const done = !cancelled && i <= cur;
                  return (
                    <li key={s} className="flex gap-3">
                      <div className="flex flex-col items-center"><span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-orange-500 text-white" : "bg-slate-100 text-slate-400"}`}>{i + 1}</span>{i < arr.length - 1 && <span className={`h-8 w-0.5 ${done && i < cur ? "bg-orange-500" : "bg-slate-200"}`} />}</div>
                      <p className={`pt-1 text-sm font-semibold ${done ? "text-[#0A1F44]" : "text-slate-400"}`}>{s}</p>
                    </li>
                  );
                })}
              </ol>
              {tracked.booking.status === "Cancelled" && <p className="mt-3 text-sm font-semibold text-red-600">This booking was cancelled. Please contact our office.</p>}
              {tracked.trip && (
                <div className="mt-6 grid gap-2 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                  <Row k="Trip" v={tracked.trip.id} /><Row k="Vehicle" v={tracked.trip.vehicle_reg_no || "—"} />
                  <Row k="Start" v={fmtDate(tracked.trip.start_at)} /><Row k="Expected delivery" v={fmtDate(tracked.trip.expected_delivery)} />
                  <Row k="Actual delivery" v={fmtDate(tracked.trip.actual_delivery)} /><Row k="Status" v={tracked.trip.status} />
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={mapsLink(tracked.booking.pickup)} target="_blank" rel="noreferrer" className="text-sm font-bold text-orange-600 hover:underline">View pickup location →</a>
                <a href={mapsLink(tracked.booking.delivery)} target="_blank" rel="noreferrer" className="text-sm font-bold text-orange-600 hover:underline">View delivery location →</a>
              </div>
              <p className="mt-3 text-xs text-slate-400">Live GPS is shown only when the trip driver shares location from the driver app. Status above is updated by our office / driver at each stage.</p>
            </div>
          )}
          <p className="mx-auto mt-6 max-w-xl text-center text-xs text-slate-400">Demo tip: use a Booking ID from the admin demo data (e.g. the In-Transit booking) with that customer's phone number after logging in, or create a booking above first.</p>
        </InfoPage>
      )}

      {page === "contact" && (
        <InfoPage title="Contact Us" eyebrow="Get in touch">
          <div className="mx-auto grid max-w-4xl gap-5 sm:grid-cols-3">
            {[
              { icon: MapPin, t: "Office", d: settings.address || "Transport Nagar, Coimbatore, Tamil Nadu 641035" },
              { icon: Phone, t: "Call / Booking", d: settings.phone || "+91 98430 00001" },
              { icon: Mail, t: "Email", d: settings.email || "admin@sriroshith.in" },
            ].map((c) => (
              <div key={c.t} className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
                <c.icon className="mx-auto text-orange-500" size={28} />
                <h3 className="mt-3 font-extrabold text-[#0A1F44]">{c.t}</h3>
                <p className="mt-1 text-sm text-slate-500">{c.d}</p>
              </div>
            ))}
          </div>
          <div className="mx-auto mt-6 max-w-4xl overflow-hidden rounded-2xl border border-slate-200">
            <iframe title="Sri Roshith Transport location map" src={`https://www.google.com/maps?q=${encodeURIComponent(settings.address || "Transport Nagar Coimbatore")}&output=embed`} className="h-64 w-full" loading="lazy" />
          </div>
          <div className="mt-6 text-center">
            <a href={whatsappLink(wa, "Hello Sri Roshith Transport, I have a transport enquiry.")} target="_blank" rel="noreferrer"><Btn variant="success" size="lg"><MessageCircle size={18} /> Chat on WhatsApp</Btn></a>
          </div>
        </InfoPage>
      )}

      {/* footer */}
      <footer className="bg-[#060f24] text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo light />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">Own-fleet goods transport from Coimbatore across Tamil Nadu and South India. Written rates, GST billing and trip updates on every load.</p>
          </div>
          <div>
            <h4 className="font-bold text-white">Quick links</h4>
            <ul className="mt-3 space-y-2 text-sm">{navItems.map(([p, l]) => <li key={p}><button className="hover:text-orange-400" onClick={() => goto(p)}>{l}</button></li>)}</ul>
          </div>
          <div>
            <h4 className="font-bold text-white">Contact</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex gap-2"><MapPin size={15} className="mt-0.5 shrink-0 text-orange-400" />{settings.address || "Transport Nagar, Coimbatore, TN 641035"}</li>
              <li className="flex gap-2"><Phone size={15} className="mt-0.5 shrink-0 text-orange-400" />{settings.phone || "+91 98430 00001"}</li>
              <li className="flex gap-2"><Mail size={15} className="mt-0.5 shrink-0 text-orange-400" />{settings.email || "admin@sriroshith.in"}</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-slate-500">© {new Date().getFullYear()} SRI ROSHITH TRANSPORT. All rights reserved. GSTIN: {settings.gstin || "—"}</div>
      </footer>

      {/* WhatsApp float */}
      <a href={whatsappLink(wa, "Hello Sri Roshith Transport, I need transport for my goods.")} target="_blank" rel="noreferrer"
        className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl transition hover:scale-105" aria-label="Chat on WhatsApp">
        <MessageCircle size={26} />
      </a>
    </div>
  );
}

function SectionHead({ eyebrow, title, sub, light }: any) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      <p className="text-xs font-black uppercase tracking-[0.2em] text-orange-500">{eyebrow}</p>
      <h2 className={`mt-2 text-3xl font-black ${light ? "text-white" : "text-[#0A1F44]"}`}>{title}</h2>
      {sub && <p className={`mt-3 text-sm ${light ? "text-slate-300" : "text-slate-500"}`}>{sub}</p>}
    </div>
  );
}
function InfoPage({ title, eyebrow, children }: any) {
  return (
    <main className="anim-fade bg-[#f8fafc] py-12">
      <div className="mx-auto max-w-7xl px-4">
        <div className="mb-8 text-center">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-orange-500">{eyebrow}</p>
          <h1 className="mt-2 text-3xl font-black text-[#0A1F44]">{title}</h1>
        </div>
        <div className="text-[15px] leading-relaxed text-slate-600">{children}</div>
      </div>
    </main>
  );
}
function Row({ k, v }: any) {
  return <div className="flex justify-between gap-4"><dt className="text-slate-400">{k}</dt><dd className="font-semibold text-slate-700">{v}</dd></div>;
}
