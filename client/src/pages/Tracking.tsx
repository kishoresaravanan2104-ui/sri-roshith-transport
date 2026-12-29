import React, { useEffect, useState } from "react";
import { api } from "../api";
import { Badge, Btn, Card, Empty, PageHead, Spinner, useToast } from "../components/ui";
import { fmtDate, fmtDateTime, mapsEmbed, mapsLink } from "../utils";
import { LocateFixed, MapPin, Navigation, Route as RouteIcon, Satellite, Truck, UserRound } from "lucide-react";

export default function TrackingPage({ user, go }: any) {
  const toast = useToast();
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState<any>(null);

  async function load() {
    setLoading(true);
    try {
      const ts = await api.get("/api/trips");
      setTrips(ts);
      const active = ts.find((t: any) => ["In Transit", "Picked Up", "Scheduled"].includes(t.status)) || ts[0];
      if (active) { setSelectedId(active.id); setDetail(await api.get(`/api/trips/${active.id}`).catch(() => active)); }
    } catch (e: any) { toast(e.message, "error"); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function select(id: string) {
    setSelectedId(id);
    const t = trips.find((x) => x.id === id);
    setDetail(t || null);
    try { setDetail(await api.get(`/api/trips/${id}`)); } catch { /* keep list row */ }
  }
  async function shareLocation() {
    if (!navigator.geolocation) { toast("Geolocation not supported on this device.", "error"); return; }
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try { await api.post(`/api/trips/${selectedId}/location`, { lat: pos.coords.latitude, lng: pos.coords.longitude }); toast("Location shared with office & customer view."); load(); }
      catch (e: any) { toast(e.message, "error"); }
    }, (e) => toast(`Could not share location: ${e.message}`, "error"), { enableHighAccuracy: true });
  }

  const locAgeMin = detail?.driver_loc_at ? Math.round((Date.now() - new Date(detail.driver_loc_at).getTime()) / 60000) : null;
  const locLive = locAgeMin !== null && locAgeMin < 180;
  const stages = ["Scheduled", "Picked Up", "In Transit", "Delivered"];
  const curIdx = stages.indexOf(detail?.status);

  return (
    <div className="anim-fade">
      <PageHead title="Tracking" sub="Pickup & delivery maps for every trip. Live driver location appears only when the driver shares it from their device — no fake GPS is shown." />
      {loading ? <Spinner label="Loading trips for tracking…" /> : trips.length === 0 ? (
        <Empty icon={RouteIcon} title="No trips to track yet" sub="Trips you are involved in will appear here for map tracking." />
      ) : (
        <>
          <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
            {trips.map((t: any) => (
              <button key={t.id} onClick={() => select(t.id)}
                className={`shrink-0 rounded-xl border px-4 py-2.5 text-left transition ${selectedId === t.id ? "border-orange-500 bg-orange-50 ring-1 ring-orange-200" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
                <span className="block text-sm font-extrabold text-[#0A1F44]">{t.id}</span>
                <span className="block text-xs text-slate-500">{t.pickup} → {t.destination}</span>
                <span className="mt-1 block"><Badge value={t.status} /></span>
              </button>
            ))}
          </div>

          {detail && (
            <div className="grid gap-5 xl:grid-cols-3">
              <div className="space-y-5 xl:col-span-2">
                <Card className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-extrabold text-[#0A1F44]">Trip {detail.id} <span className="text-sm font-medium text-slate-400">• Booking {detail.booking_id}</span></h3>
                      <p className="text-sm text-slate-500">{detail.pickup} → {detail.destination}</p>
                    </div>
                    <Badge value={detail.status} />
                  </div>
                  <ol className="mt-6 flex flex-wrap items-start gap-0">
                    {stages.map((s, i) => (
                      <li key={s} className="flex items-center">
                        <div className="flex flex-col items-center">
                          <span className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-black ${detail.status === "Cancelled" ? "bg-red-100 text-red-500" : i <= curIdx ? "bg-orange-500 text-white" : "bg-slate-100 text-slate-400"}`}>{i + 1}</span>
                          <span className={`mt-1.5 w-16 text-center text-[11px] font-bold ${i <= curIdx && detail.status !== "Cancelled" ? "text-[#0A1F44]" : "text-slate-400"}`}>{s}</span>
                        </div>
                        {i < stages.length - 1 && <span className={`mx-1 mb-6 h-0.5 w-8 sm:w-14 ${i < curIdx ? "bg-orange-500" : "bg-slate-200"}`} />}
                      </li>
                    ))}
                  </ol>
                  {detail.status === "Cancelled" && <p className="mt-2 text-sm font-bold text-red-600">This trip was cancelled.</p>}
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3"><Truck className="text-[#0A1F44]" /><div><p className="text-[11px] font-bold uppercase text-slate-400">Vehicle</p><p className="text-sm font-bold">{detail.vehicle_reg_no ? `${detail.vehicle_reg_no} — ${detail.vehicle_name}` : "—"}</p></div></div>
                    <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3"><UserRound className="text-[#0A1F44]" /><div><p className="text-[11px] font-bold uppercase text-slate-400">Driver</p><p className="text-sm font-bold">{detail.driver_name || "—"}</p></div></div>
                    <p className="text-sm text-slate-500"><b className="text-slate-700">Start:</b> {fmtDateTime(detail.start_at)}</p>
                    <p className="text-sm text-slate-500"><b className="text-slate-700">Expected:</b> {fmtDate(detail.expected_delivery)}{detail.actual_delivery ? ` • Delivered ${fmtDate(detail.actual_delivery)}` : ""}</p>
                  </div>
                </Card>

                <div className="grid gap-5 md:grid-cols-2">
                  <Card className="overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3"><h4 className="flex items-center gap-1.5 font-extrabold text-[#0A1F44]"><MapPin size={16} className="text-emerald-600" /> Pickup: {detail.pickup}</h4>
                      <a href={mapsLink(detail.pickup)} target="_blank" rel="noreferrer" className="text-xs font-bold text-orange-600 hover:underline">Open Maps</a></div>
                    <iframe title="Pickup map" src={mapsEmbed(detail.pickup)} className="h-56 w-full border-t border-slate-100" loading="lazy" />
                  </Card>
                  <Card className="overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3"><h4 className="flex items-center gap-1.5 font-extrabold text-[#0A1F44]"><MapPin size={16} className="text-red-500" /> Delivery: {detail.destination}</h4>
                      <a href={mapsLink(detail.destination)} target="_blank" rel="noreferrer" className="text-xs font-bold text-orange-600 hover:underline">Open Maps</a></div>
                    <iframe title="Delivery map" src={mapsEmbed(detail.destination)} className="h-56 w-full border-t border-slate-100" loading="lazy" />
                  </Card>
                </div>
              </div>

              <div className="space-y-5">
                <Card className="p-5">
                  <h3 className="flex items-center gap-2 font-extrabold text-[#0A1F44]"><Satellite size={18} className="text-orange-500" /> Live GPS status</h3>
                  {detail.driver_lat ? (
                    <>
                      <div className="mt-3 flex items-center gap-2">
                        {locLive ? <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-black text-emerald-700"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> LOCATION ACTIVE</span>
                          : <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-black text-amber-800">LAST SHARED {locAgeMin} MIN AGO</span>}
                      </div>
                      <p className="mt-2 text-xs text-slate-500">Shared by the driver from their device browser at {fmtDateTime(detail.driver_loc_at)} ({detail.driver_lat.toFixed(5)}, {detail.driver_lng.toFixed(5)}). Updates each time the driver taps “Share location”.</p>
                      <iframe title="Driver location map" src={`https://www.google.com/maps?q=${detail.driver_lat},${detail.driver_lng}&output=embed`} className="mt-3 h-48 w-full rounded-xl border border-slate-200" loading="lazy" />
                      <a href={`https://www.google.com/maps/dir/?api=1&destination=${detail.driver_lat},${detail.driver_lng}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-bold text-orange-600 hover:underline"><Navigation size={14} className="inline" /> Open driver location in Google Maps</a>
                    </>
                  ) : (
                    <>
                      <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-500"><b className="text-slate-700">Live GPS not connected for this trip.</b><br />We never show simulated/fake locations. A live position appears here only when:</p>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-500">
                        <li>The assigned driver opens the Driver Portal → Tracking and taps <b>Share my location</b> (browser permission), or</li>
                        <li>A GPS tracking device / provider (e.g. fleet telematics) is connected — see Settings → Integrations.</li>
                      </ul>
                    </>
                  )}
                  {user.role === "driver" && <Btn variant="orange" className="mt-4 w-full justify-center" onClick={shareLocation}><LocateFixed size={16} /> Share my location now</Btn>}
                  {user.role === "admin" && <p className="mt-3 text-xs text-slate-400">To go live: ask the driver to share from their portal, or connect a telematics provider webhook in Settings and map its payload to POST /api/trips/:id/location.</p>}
                </Card>
                <Card className="p-5">
                  <h3 className="font-extrabold text-[#0A1F44]">Instructions</h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-500">
                    <li>Pickup and delivery pins use Google Maps search for the saved place names (no API key needed for embeds).</li>
                    <li>For door-level pin accuracy, drivers/customers may enter full addresses in bookings.</li>
                    <li>Government / customer tracking page shows the same status stages without internal expense data.</li>
                  </ul>
                  {user.role === "admin" && <Btn variant="outline" className="mt-4 w-full justify-center" onClick={() => go("trips")}>Open Trips to update status</Btn>}
                </Card>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
