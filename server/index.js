// SRI ROSHITH TRANSPORT - API server (Express + SQLite)
// Auth: scrypt password hashing + HMAC-signed tokens. Roles: admin | driver | customer.
// Production: set AUTH_SECRET, SRT_ADMIN_PASSWORD etc. via environment. Never commit secrets.
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const PDFDocument = require("pdfkit");
const { db, hashPassword, verifyPassword, getSetting, setSetting, notify, nextBookingId, nextTripId, nextInvoiceNo, seedDemo, clearAllData, ensureSeeded } = require("./db");

const app = express();
const PORT = process.env.PORT || 4000;
const SECRET = process.env.AUTH_SECRET || "dev-only-change-me-in-production";
if (!process.env.AUTH_SECRET) console.warn("[WARN] AUTH_SECRET not set - using development secret. Set it in production (.env).");
app.use(cors());
app.use(express.json({ limit: "2mb" }));

ensureSeeded();

// ---------- token helpers ----------
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function signToken(user) {
  const payload = { sub: user.id, role: user.role, ref_id: user.ref_id, email: user.email, exp: Math.floor(Date.now() / 1000) + 7 * 86400 };
  const data = b64({ alg: "HS256", typ: "JWT" }) + "." + b64(payload);
  const sig = crypto.createHmac("sha256", SECRET).update(data).digest("base64url");
  return data + "." + sig;
}
function verifyToken(token) {
  try {
    const [h, p, s] = String(token || "").split(".");
    const exp = crypto.createHmac("sha256", SECRET).update(h + "." + p).digest("base64url");
    if (!crypto.timingSafeEqual(Buffer.from(s), Buffer.from(exp)) || !h || !p) return null;
    const payload = JSON.parse(Buffer.from(p, "base64url").toString());
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}
function signPayload(obj) {
  const data = b64(obj);
  return data + "." + crypto.createHmac("sha256", SECRET).update(data).digest("base64url");
}
function verifyPayload(token) {
  try {
    const [p, s] = String(token || "").split(".");
    const exp = crypto.createHmac("sha256", SECRET).update(p).digest("base64url");
    if (!p || !s || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(exp))) return null;
    const payload = JSON.parse(Buffer.from(p, "base64url").toString());
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}
function auth(req, res, next) {
  const t = verifyToken((req.headers.authorization || "").replace("Bearer ", ""));
  if (!t) return res.status(401).json({ error: "Session expired. Please login again." });
  req.user = t; next();
}
const adminOnly = (req, res, next) => (req.user.role === "admin" ? next() : res.status(403).json({ error: "Admin access only." }));
const publicUser = (u) => u && ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, ref_id: u.ref_id });
const err = (res, code, msg) => res.status(code).json({ error: msg });
const rows = (sql, ...a) => db.prepare(sql).all(...a);
const one = (sql, ...a) => db.prepare(sql).get(...a);
const paidForBooking = (bid) => one("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE booking_id=?", bid)?.s || 0;
const tripExpenses = (tid) => one("SELECT COALESCE(SUM(amount),0) s FROM expenses WHERE trip_id=?", tid)?.s || 0;

function enrichBooking(b) {
  if (!b) return b;
  const paid = paidForBooking(b.id);
  const veh = b.vehicle_id ? one("SELECT reg_no,name FROM vehicles WHERE id=?", b.vehicle_id) : null;
  const drv = b.driver_id ? one("SELECT name,phone FROM drivers WHERE id=?", b.driver_id) : null;
  return { ...b, paid_amount: paid, balance_amount: Math.max(0, (b.charge || 0) - paid), vehicle_reg_no: veh?.reg_no || "", vehicle_name: veh?.name || "", driver_name: drv?.name || "", driver_phone: drv?.phone || "" };
}
function enrichTrip(t) {
  if (!t) return t;
  const veh = t.vehicle_id ? one("SELECT reg_no,name FROM vehicles WHERE id=?", t.vehicle_id) : null;
  const drv = t.driver_id ? one("SELECT name,phone FROM drivers WHERE id=?", t.driver_id) : null;
  const bk = t.booking_id ? enrichBooking(one("SELECT * FROM bookings WHERE id=?", t.booking_id)) : null;
  return { ...t, vehicle_reg_no: veh?.reg_no || "", vehicle_name: veh?.name || "", driver_name: drv?.name || "", driver_phone: drv?.phone || "", booking: bk, expense_total: tripExpenses(t.id), distance_km: (t.end_km && t.start_km) ? t.end_km - t.start_km : null };
}
function enrichInvoice(iv) {
  if (!iv) return iv;
  const bk = iv.booking_id ? one("SELECT * FROM bookings WHERE id=?", iv.booking_id) : null;
  const cust = iv.customer_id ? one("SELECT * FROM customers WHERE id=?", iv.customer_id) : null;
  const base = (iv.transport_charge || 0) + (iv.additional_charges || 0);
  const gst = Math.round(base * (iv.gst_percent || 0)) / 100;
  const total = base + gst;
  const paid = bk ? paidForBooking(bk.id) : 0;
  return { ...iv, gst_amount: gst, total_amount: total, advance_paid: paid, balance_due: Math.max(0, total - paid), payment_status: total - paid <= 0 ? "Paid" : paid > 0 ? "Partially Paid" : "Unpaid", booking: bk ? enrichBooking(bk) : null, customer: cust };
}
function enrichCustomer(c) {
  if (!c) return c;
  const bks = rows("SELECT * FROM bookings WHERE customer_id=?", c.id);
  let outstanding = 0;
  for (const b of bks) outstanding += Math.max(0, b.charge - paidForBooking(b.id));
  return { ...c, total_bookings: bks.length, outstanding_balance: outstanding };
}

// ---------- health / public ----------
app.get("/api/health", (_req, res) => res.json({ ok: true, app: "SRI ROSHITH TRANSPORT", time: new Date().toISOString() }));

const PUBLIC_SETTING_KEYS = ["company_name", "tagline", "phone", "email", "whatsapp", "address", "gstin", "is_demo"];
app.get("/api/public/site", (_req, res) => {
  const settings = {}; for (const k of PUBLIC_SETTING_KEYS) settings[k] = getSetting(k, "");
  const vehicles = rows("SELECT reg_no,name,type,model,capacity,fuel_type,status FROM vehicles ORDER BY name");
  res.json({ settings, vehicles, counts: { vehicles: vehicles.length, drivers: one("SELECT COUNT(*) c FROM drivers")?.c || 0, customers: one("SELECT COUNT(*) c FROM customers")?.c || 0, trips_done: one("SELECT COUNT(*) c FROM trips WHERE status='Delivered'")?.c || 0 } });
});

app.post("/api/public/bookings", (req, res) => {
  const b = req.body || {};
  if (!b.name?.trim() || !b.phone?.trim() || !b.pickup?.trim() || !b.delivery?.trim())
    return err(res, 400, "Name, phone, pickup and delivery are required.");
  let cust = one("SELECT * FROM customers WHERE phone=?", b.phone.trim());
  if (!cust) {
    const id = db.prepare("INSERT INTO customers(name,company,phone,email,address,gstin) VALUES(?,?,?,?,?,?)")
      .run(b.name.trim(), b.company || "", b.phone.trim(), b.email || "", b.address || "", b.gstin || "").lastInsertRowid;
    cust = one("SELECT * FROM customers WHERE id=?", id);
  }
  const id = nextBookingId();
  db.prepare(`INSERT INTO bookings(id,date,customer_id,customer_name,customer_phone,pickup,delivery,goods_desc,goods_weight,vehicle_type,charge,advance,status,source)
    VALUES(?,?,?,?,?,?,?,?,?,?,0,0,'Pending','Website')`)
    .run(id, b.date || new Date().toISOString().slice(0, 10), cust.id, cust.name, cust.phone, b.pickup, b.delivery, b.goods_desc || "", b.goods_weight || "", b.vehicle_type || "Lorry");
  notify("New website booking", `Booking ${id} from ${cust.name} (${b.pickup} → ${b.delivery}). Please confirm and assign.`, "booking", id, "admin");
  db.prepare("INSERT INTO notifications(title,message,type,ref_id,for_role) VALUES(?,?,?,?,?)")
    .run("Booking received", `Your booking ${id} is received. We will call ${cust.phone} to confirm shortly.`, "booking", id, "admin");
  res.status(201).json({ booking_id: id, message: "Booking request received successfully." });
});

app.post("/api/public/track", (req, res) => {
  const { booking_id, phone } = req.body || {};
  const bk = booking_id && one("SELECT * FROM bookings WHERE id=?", String(booking_id).trim());
  if (!bk) return err(res, 404, "Booking not found. Check the Booking ID (e.g. SRT-2026-0001).");
  if (String(phone || "").replace(/\D/g, "").slice(-10) !== String(bk.customer_phone || "").replace(/\D/g, "").slice(-10))
    return err(res, 403, "Phone number does not match this booking.");
  const trip = bk.id ? one("SELECT * FROM trips WHERE booking_id=?", bk.id) : null;
  res.json({ booking: enrichBooking(bk), trip: trip ? enrichTrip(trip) : null });
});

// ---------- auth ----------
// Admin-only login: Driver/Customer separate logins were removed.
// Staff (drivers) and customers are managed by the Admin from the admin console.
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  const u = one("SELECT * FROM users WHERE email=?", String(email || "").toLowerCase().trim());
  if (!u || !u.active || !verifyPassword(password || "", u.password_hash)) return err(res, 401, "Invalid email or password.");
  if (u.role !== "admin") return err(res, 403, "Separate Driver/Customer login has been removed. Please login with the Admin account.");
  res.json({ token: signToken(u), user: publicUser(u) });
});
app.post("/api/auth/forgot", async (req, res) => {
  const email = String(req.body?.email || "").toLowerCase().trim();
  const u = one("SELECT * FROM users WHERE email=?", email);
  if (!u || u.role !== "admin" || !u.active) return err(res, 404, "No admin account found for this email.");
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const exp = new Date(Date.now() + 15 * 60000).toISOString();
  db.prepare("INSERT INTO password_resets(email,code,expires_at) VALUES(?,?,?) ON CONFLICT(email) DO UPDATE SET code=excluded.code, expires_at=excluded.expires_at").run(email, code, exp);
  const webhook = getSetting("webhook_url", "");
  const isDemo = getSetting("is_demo", "") === "1" || process.env.NODE_ENV !== "production";
  if (webhook) { try { await fetch(webhook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, code, type: "password_reset" }) }); } catch { /* logged in settings */ } }
  res.json({ message: "Reset code generated. It is valid for 15 minutes.", ...(isDemo ? { demo_code: code, demo_note: "Demo/development mode: code shown here because no email/SMS provider is configured. Configure one in Settings." } : {}) });
});
app.post("/api/auth/reset", (req, res) => {
  const { email, code, newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 6) return err(res, 400, "New password must be at least 6 characters.");
  const r = one("SELECT * FROM password_resets WHERE email=?", String(email || "").toLowerCase().trim());
  if (!r || r.code !== String(code) || new Date(r.expires_at) < new Date()) return err(res, 400, "Invalid or expired reset code.");
  db.prepare("UPDATE users SET password_hash=? WHERE email=?").run(hashPassword(newPassword), String(email).toLowerCase().trim());
  db.prepare("DELETE FROM password_resets WHERE email=?").run(String(email).toLowerCase().trim());
  res.json({ message: "Password updated. Please login with your new password." });
});
app.post("/api/auth/change-password", auth, (req, res) => {
  const u = one("SELECT * FROM users WHERE id=?", req.user.sub);
  if (!u || !verifyPassword(req.body?.current || "", u.password_hash)) return err(res, 401, "Current password is incorrect.");
  if (!req.body?.newPassword || req.body.newPassword.length < 6) return err(res, 400, "New password must be at least 6 characters.");
  db.prepare("UPDATE users SET password_hash=? WHERE id=?").run(hashPassword(req.body.newPassword), u.id);
  res.json({ message: "Password changed successfully." });
});
app.get("/api/auth/me", auth, (req, res) => {
  const u = one("SELECT * FROM users WHERE id=?", req.user.sub);
  if (!u || !u.active) return err(res, 401, "User not found.");
  if (u.role !== "admin") return err(res, 403, "Admin-only access. Please login with the Admin account.");
  res.json({ user: publicUser(u) });
});

// ---------- generic CRUD helper ----------
function crud(resource, table, fields, opts = {}) {
  const enrich = opts.enrich || ((r) => r);
  app.get(`/api/${resource}`, auth, (req, res) => {
    let sql = `SELECT * FROM ${table}`, conds = [], args = [];
    if (opts.scope) { const s = opts.scope(req); if (s) { conds.push(s.sql); args.push(...s.args); } }
    if (req.query.q) { conds.push("(" + opts.searchFields.map(f => `${f} LIKE ?`).join(" OR ") + ")"); args.push(...opts.searchFields.map(() => `%${req.query.q}%`)); }
    if (req.query.status && opts.statusField) { conds.push(`${opts.statusField}=?`); args.push(req.query.status); }
    if (req.query.vehicle_id) { conds.push(`${opts.vehicleField || "vehicle_id"}=?`); args.push(req.query.vehicle_id); }
    if (req.query.customer_id) { conds.push(`customer_id=?`); args.push(req.query.customer_id); }
    if (req.query.driver_id) { conds.push(`driver_id=?`); args.push(req.query.driver_id); }
    if (req.query.trip_id) { conds.push(`trip_id=?`); args.push(req.query.trip_id); }
    if (req.query.booking_id) { conds.push(`booking_id=?`); args.push(req.query.booking_id); }
    if (req.query.from || req.query.to) {
      const df = opts.dateField || "date";
      if (req.query.from) { conds.push(`${df}>=?`); args.push(req.query.from); }
      if (req.query.to) { conds.push(`${df}<=?`); args.push(req.query.to); }
    }
    if (conds.length) sql += " WHERE " + conds.join(" AND ");
    sql += opts.order ? ` ORDER BY ${opts.order}` : " ORDER BY id DESC";
    res.json(rows(sql, ...args).map(enrich));
  });
  app.get(`/api/${resource}/:id`, auth, (req, res) => {
    const r = one(`SELECT * FROM ${table} WHERE id=?`, req.params.id);
    if (!r) return err(res, 404, "Record not found.");
    if (opts.ownCheck && !opts.ownCheck(req, r)) return err(res, 403, "Access denied.");
    res.json(enrich(r));
  });
  app.post(`/api/${resource}`, auth, (req, res) => {
    if (opts.readOnly && !opts.allowCreate) return err(res, 404, "This endpoint has been removed.");
    if (opts.writeRoles && !opts.writeRoles.includes(req.user.role)) return err(res, 403, "You do not have permission to create this record.");
    const b = req.body || {};
    if (opts.validate) { const m = opts.validate(b, req); if (m) return err(res, 400, m); }
    if (opts.beforeCreate) { const m = opts.beforeCreate(b, req); if (m) return err(res, 400, m); }
    // Omit fields the client did not send (or left empty) so column DEFAULTs apply (e.g. fuel_type, cost, status).
    const cols = fields.filter(f => b[f] !== undefined && b[f] !== "");
    const vals = cols.map(f => b[f]);
    try {
      const info = db.prepare(`INSERT INTO ${table}(${cols.join(",")}) VALUES(${cols.map(() => "?").join(",")})`).run(...vals);
      const r = one(`SELECT * FROM ${table} WHERE id=?`, info.lastInsertRowid);
      if (opts.afterCreate) opts.afterCreate(r, req, b);
      res.status(201).json(enrich(r));
    } catch (e) { handleDbErr(res, e); }
  });
  app.put(`/api/${resource}/:id`, auth, (req, res) => {
    if (opts.readOnly) return err(res, 404, "This endpoint has been removed.");
    if (opts.writeRoles && !opts.writeRoles.includes(req.user.role) && !(opts.writeRoles.includes("driver") && req.user.role === "driver")) return err(res, 403, "You do not have permission to edit this record.");
    const existing = one(`SELECT * FROM ${table} WHERE id=?`, req.params.id);
    if (!existing) return err(res, 404, "Record not found.");
    if (opts.ownCheck && !opts.ownCheck(req, existing)) return err(res, 403, "Access denied.");
    const b = { ...existing, ...(req.body || {}) };
    if (opts.validate) { const m = opts.validate(b, req); if (m) return err(res, 400, m); }
    const vals = fields.map(f => (b[f] === "" || b[f] === undefined ? null : b[f]));
    try {
      db.prepare(`UPDATE ${table} SET ${fields.map(f => f + "=?").join(",")} WHERE id=?`).run(...vals, req.params.id);
      const r = one(`SELECT * FROM ${table} WHERE id=?`, req.params.id);
      if (opts.afterUpdate) opts.afterUpdate(r, req, b);
      res.json(enrich(r));
    } catch (e) { handleDbErr(res, e); }
  });
  app.delete(`/api/${resource}/:id`, auth, adminOnly, (req, res) => {
    if (opts.readOnly) return err(res, 404, "This endpoint has been removed.");
    const existing = one(`SELECT * FROM ${table} WHERE id=?`, req.params.id);
    if (!existing) return err(res, 404, "Record not found.");
    if (opts.beforeDelete) { const m = opts.beforeDelete(existing); if (m) return err(res, 400, m); }
    try { db.prepare(`DELETE FROM ${table} WHERE id=?`).run(req.params.id); res.json({ message: "Deleted successfully." }); }
    catch (e) { handleDbErr(res, e); }
  });
}
function handleDbErr(res, e) {
  if (/UNIQUE/i.test(e.message)) return err(res, 409, "A record with this unique value already exists (e.g. registration / email / licence number).");
  if (/NOT NULL/i.test(e.message)) return err(res, 400, "A required field is missing. Please fill all required fields.");
  if (/FOREIGN KEY/i.test(e.message)) return err(res, 400, "This record is linked to other records and cannot be deleted or changed. Remove or reassign the linked records first.");
  console.error(e); return err(res, 500, "Database error: " + e.message);
}

const need = (b, f, label) => (!b[f] || !String(b[f]).trim()) ? `${label} is required.` : null;

// Vehicles/Drivers/Customers management modules removed (readOnly): their GET
// list/detail endpoints are retained because Bookings, Trips, Accounts, Reports
// and the public site share this data. Write endpoints return 404.
crud("vehicles", "vehicles",
  ["reg_no","name","type","model","capacity","fuel_type","insurance_expiry","fc_expiry","permit_expiry","status","notes"],
  { searchFields: ["reg_no","name","type","model"], statusField: "status", order: "reg_no",
    scope: (req) => req.user.role === "driver" ? { sql: "id IN (SELECT vehicle_id FROM drivers WHERE id=?)", args: [req.user.ref_id] } : req.user.role === "customer" ? { sql: "1=0", args: [] } : null,
    ownCheck: (req, r) => req.user.role !== "driver" || one("SELECT id FROM drivers WHERE id=? AND vehicle_id=?", req.user.ref_id, r.id),
    writeRoles: ["admin"], readOnly: true,
    validate: (b) => need(b, "reg_no", "Registration number") || need(b, "name", "Vehicle name") });

crud("drivers", "drivers",
  ["name","phone","address","licence_no","licence_expiry","vehicle_id","status","emergency_contact"],
  { searchFields: ["name","phone","licence_no"], statusField: "status", order: "name",
    scope: (req) => req.user.role === "driver" ? { sql: "id=?", args: [req.user.ref_id] } : req.user.role === "customer" ? { sql: "1=0", args: [] } : null,
    ownCheck: (req, r) => req.user.role !== "driver" || r.id === req.user.ref_id,
    writeRoles: ["admin"], readOnly: true,
    validate: (b) => need(b, "name", "Driver name") || need(b, "phone", "Mobile number") });

crud("customers", "customers",
  ["name","company","phone","email","address","gstin"],
  { searchFields: ["name","company","phone","email"], order: "name", enrich: enrichCustomer,
    scope: (req) => req.user.role === "customer" ? { sql: "id=?", args: [req.user.ref_id] } : req.user.role === "driver" ? { sql: "1=0", args: [] } : null,
    ownCheck: (req, r) => req.user.role !== "customer" || r.id === req.user.ref_id,
    // Customers module removed, but CREATE is retained: the Booking form's
    // quick-create customer (shared by the Bookings module) needs it.
    // PUT/DELETE remain removed.
    writeRoles: ["admin"], readOnly: true, allowCreate: true,
    validate: (b) => need(b, "name", "Customer name") || need(b, "phone", "Phone number") });

// Maintenance module removed. The maintenance table remains (shared seed/alert
// code in db.js still reads it); its CRUD API endpoints were exclusive to the
// removed Maintenance page, so they are no longer registered.

crud("payments", "payments",
  ["booking_id","customer_id","amount","mode","type","date","notes"],
  { searchFields: ["notes","mode","type"], order: "date DESC",
    scope: (req) => req.user.role === "customer" ? { sql: "customer_id=?", args: [req.user.ref_id] } : req.user.role === "driver" ? { sql: "1=0", args: [] } : null,
    ownCheck: (req, r) => req.user.role !== "customer" || r.customer_id === req.user.ref_id,
    writeRoles: ["admin"],
    validate: (b) => (!b.amount || Number(b.amount) <= 0) ? "Amount must be greater than 0." : need(b, "date", "Date"),
    afterCreate: (r) => { if (r.booking_id) { const bk = one("SELECT * FROM bookings WHERE id=?", r.booking_id); if (bk) notify("Payment received", `₹${Number(r.amount).toLocaleString("en-IN")} received for booking ${r.booking_id} (${r.mode}).`, "payment", r.booking_id, "admin"); } },
    enrich: (p) => ({ ...p, customer: p.customer_id ? one("SELECT name,company FROM customers WHERE id=?", p.customer_id) : null, booking: p.booking_id ? enrichBooking(one("SELECT * FROM bookings WHERE id=?", p.booking_id)) : null }) });

crud("expenses", "expenses",
  ["trip_id","vehicle_id","category","amount","date","notes"],
  { searchFields: ["notes","category"], order: "date DESC",
    scope: (req) => req.user.role === "driver" ? { sql: "trip_id IN (SELECT id FROM trips WHERE driver_id=?)", args: [req.user.ref_id] } : req.user.role === "customer" ? { sql: "1=0", args: [] } : null,
    ownCheck: (req, r) => req.user.role !== "driver" || (r.trip_id && one("SELECT id FROM trips WHERE id=? AND driver_id=?", r.trip_id, req.user.ref_id)),
    writeRoles: ["admin", "driver"],
    validate: (b) => (!b.amount || Number(b.amount) <= 0) ? "Amount must be greater than 0." : need(b, "date", "Date"),
    beforeCreate: (b, req) => req.user.role === "driver" && b.trip_id && !one("SELECT id FROM trips WHERE id=? AND driver_id=?", b.trip_id, req.user.ref_id) ? "Drivers can add expenses only to their own trips." : null,
    enrich: (e) => ({ ...e, vehicle: e.vehicle_id ? one("SELECT reg_no,name FROM vehicles WHERE id=?", e.vehicle_id) : null, trip: e.trip_id ? one("SELECT pickup,destination,status FROM trips WHERE id=?", e.trip_id) : null }) });

// ---------- bookings ----------
function bookingScope(req) {
  if (req.user.role === "driver") return { sql: "driver_id=?", args: [req.user.ref_id] };
  if (req.user.role === "customer") return { sql: "customer_id=?", args: [req.user.ref_id] };
  return null;
}
app.get("/api/bookings", auth, (req, res) => {
  let conds = [], args = [];
  const s = bookingScope(req); if (s) { conds.push(s.sql); args.push(...s.args); }
  if (req.query.q) { conds.push("(id LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ? OR pickup LIKE ? OR delivery LIKE ?)"); args.push(...Array(5).fill(`%${req.query.q}%`)); }
  if (req.query.status) { conds.push("status=?"); args.push(req.query.status); }
  if (req.query.customer_id) { conds.push("customer_id=?"); args.push(req.query.customer_id); }
  if (req.query.driver_id) { conds.push("driver_id=?"); args.push(req.query.driver_id); }
  if (req.query.from) { conds.push("date>=?"); args.push(req.query.from); }
  if (req.query.to) { conds.push("date<=?"); args.push(req.query.to); }
  res.json(rows(`SELECT * FROM bookings ${conds.length ? "WHERE " + conds.join(" AND ") : ""} ORDER BY date DESC, created_at DESC`, ...args).map(enrichBooking));
});
app.get("/api/bookings/:id", auth, (req, res) => {
  const b = one("SELECT * FROM bookings WHERE id=?", req.params.id);
  if (!b) return err(res, 404, "Booking not found.");
  if (req.user.role === "driver" && b.driver_id !== req.user.ref_id) return err(res, 403, "Access denied.");
  if (req.user.role === "customer" && b.customer_id !== req.user.ref_id) return err(res, 403, "Access denied.");
  res.json(enrichBooking(b));
});
app.post("/api/bookings", auth, (req, res) => {
  if (!["admin", "customer"].includes(req.user.role)) return err(res, 403, "Drivers cannot create bookings.");
  const b = req.body || {};
  const isCust = req.user.role === "customer";
  const customer_id = isCust ? req.user.ref_id : b.customer_id;
  if (!customer_id) return err(res, 400, "Customer is required.");
  const cust = one("SELECT * FROM customers WHERE id=?", customer_id);
  if (!cust) return err(res, 400, "Customer not found.");
  if (!b.pickup?.trim() || !b.delivery?.trim()) return err(res, 400, "Pickup and delivery locations are required.");
  const id = nextBookingId();
  const charge = isCust ? 0 : Number(b.charge || 0);
  const advance = isCust ? 0 : Number(b.advance || 0);
  db.prepare(`INSERT INTO bookings(id,date,customer_id,customer_name,customer_phone,pickup,delivery,goods_desc,goods_weight,vehicle_type,vehicle_id,driver_id,charge,advance,status,source)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, b.date || new Date().toISOString().slice(0, 10), cust.id, cust.name, cust.phone,
    b.pickup, b.delivery, b.goods_desc || "", b.goods_weight || "", b.vehicle_type || "Lorry",
    isCust ? null : (b.vehicle_id || null), isCust ? null : (b.driver_id || null), charge, advance,
    isCust ? "Pending" : (b.status || "Pending"), isCust ? "Customer Portal" : "Admin");
  if (!isCust && advance > 0)
    db.prepare("INSERT INTO payments(booking_id,customer_id,amount,mode,type,date,notes,created_by) VALUES(?,?,?,'Cash','Advance',?,?,?)")
      .run(id, cust.id, advance, b.date || new Date().toISOString().slice(0, 10), "Advance at booking", req.user.sub);
  if (!isCust) notify("New booking created", `Booking ${id} for ${cust.name}: ${b.pickup} → ${b.delivery}.`, "booking", id, "admin");
  else notify("New customer booking request", `Booking ${id} requested by ${cust.name}: ${b.pickup} → ${b.delivery}. Please confirm price.`, "booking", id, "admin");
  res.status(201).json(enrichBooking(one("SELECT * FROM bookings WHERE id=?", id)));
});
app.put("/api/bookings/:id", auth, (req, res) => {
  const existing = one("SELECT * FROM bookings WHERE id=?", req.params.id);
  if (!existing) return err(res, 404, "Booking not found.");
  if (req.user.role === "driver") return err(res, 403, "Drivers cannot edit bookings.");
  if (req.user.role === "customer") {
    if (existing.customer_id !== req.user.ref_id) return err(res, 403, "Access denied.");
    if (existing.status !== "Pending") return err(res, 400, "Only pending bookings can be edited.");
  }
  const b = { ...existing, ...(req.body || {}) };
  const isCust = req.user.role === "customer";
  const cust = one("SELECT * FROM customers WHERE id=?", b.customer_id || existing.customer_id);
  db.prepare(`UPDATE bookings SET date=?,customer_id=?,customer_name=?,customer_phone=?,pickup=?,delivery=?,goods_desc=?,goods_weight=?,vehicle_type=?,vehicle_id=?,driver_id=?,charge=?,advance=?,status=?,updated_at=datetime('now') WHERE id=?`)
    .run(b.date, b.customer_id || existing.customer_id, cust ? cust.name : existing.customer_name, cust ? cust.phone : existing.customer_phone,
      b.pickup, b.delivery, b.goods_desc || "", b.goods_weight || "", b.vehicle_type || "Lorry",
      isCust ? existing.vehicle_id : (b.vehicle_id || null), isCust ? existing.driver_id : (b.driver_id || null),
      isCust ? existing.charge : Number(b.charge || 0), isCust ? existing.advance : Number(b.advance || 0),
      isCust ? existing.status : (b.status || existing.status), req.params.id);
  res.json(enrichBooking(one("SELECT * FROM bookings WHERE id=?", req.params.id)));
});
app.delete("/api/bookings/:id", auth, adminOnly, (req, res) => {
  if (!one("SELECT id FROM bookings WHERE id=?", req.params.id)) return err(res, 404, "Booking not found.");
  db.prepare("DELETE FROM bookings WHERE id=?").run(req.params.id);
  res.json({ message: "Booking deleted." });
});

// ---------- booking confirmation share link (Booking Module only) ----------
app.post("/api/bookings/:id/confirmation-link", auth, (req, res) => {
  const bk = one("SELECT * FROM bookings WHERE id=?", req.params.id);
  if (!bk) return err(res, 404, "Booking not found.");
  if (req.user.role === "customer" && bk.customer_id !== req.user.ref_id) return err(res, 403, "Access denied.");
  if (req.user.role === "driver" && bk.driver_id !== req.user.ref_id) return err(res, 403, "Access denied.");
  const token = signPayload({ bk: bk.id, exp: Math.floor(Date.now() / 1000) + 7 * 86400 });
  res.json({ url: `${req.protocol}://${req.get("host")}/api/public/booking-confirmation/${token}`, expires_days: 7 });
});
const escHtml = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
app.get("/api/public/booking-confirmation/:token", (req, res) => {
  const payload = verifyPayload(req.params.token);
  if (!payload?.bk) return res.status(403).send("<h2>Link expired or invalid</h2><p>Please contact SRI ROSHITH TRANSPORT for a fresh confirmation link.</p>");
  const raw = one("SELECT * FROM bookings WHERE id=?", payload.bk);
  if (!raw) return res.status(404).send("<h2>Booking not found</h2>");
  const b = enrichBooking(raw);
  const trip = one("SELECT * FROM trips WHERE booking_id=?", b.id);
  const cust = b.customer_id ? one("SELECT * FROM customers WHERE id=?", b.customer_id) : null;
  const fmtD = (d) => { if (!d) return "—"; const dt = new Date(d.length <= 10 ? d + "T00:00:00" : d); return isNaN(dt.getTime()) ? String(d) : dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); };
  const fmtDT = (d) => { if (!d) return "—"; const dt = new Date(d); return isNaN(dt.getTime()) ? String(d) : dt.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
  const additional = Number(b.additional_charges || 0), discount = Number(b.discount || 0), gstPct = Number(b.gst_percent || 0);
  const base = Number(b.charge || 0);
  const tax = Math.round(Math.max(0, base + additional - discount) * gstPct) / 100;
  const total = Math.max(0, base + additional - discount + tax);
  const paid = Number(b.paid_amount || 0), balance = Math.max(0, total - paid);
  const dist = trip?.end_km && trip?.start_km ? trip.end_km - trip.start_km : Number(b.distance_km || 0);
  const rate = Number(b.rate_per_km || 0) > 0 ? Number(b.rate_per_km) : (dist > 0 && base > 0 ? Math.round((base / dist) * 100) / 100 : 0);
  const payStatus = total > 0 && balance <= 0 ? "Paid" : paid > 0 ? "Partially Paid" : total > 0 ? "Unpaid" : "Quote Pending";
  const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
  const company = getSetting("company_name", "SRI ROSHITH TRANSPORT");
  const sec = (t) => `<div style="border-bottom:1px solid #cbd5e1;font-weight:700;font-size:11px;letter-spacing:1px;color:#0A1F44;text-transform:uppercase;margin:20px 0 8px;padding-bottom:4px">${t}</div>`;
  const row = (k, v) => `<tr><td style="padding:4px 0;color:#64748b;width:45%">${k}</td><td style="padding:4px 0;font-weight:600;text-align:right">${v}</td></tr>`;
  const grid = (pairs) => `<table style="width:100%;font-size:13px;border-collapse:collapse">${pairs}</table>`;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Booking Confirmation BC-${escHtml(b.id)} — ${escHtml(company)}</title>
<style>body{font-family:Arial,sans-serif;background:#eef2f7;margin:0;padding:20px}.sheet{max-width:820px;margin:0 auto;background:#fff;padding:36px;border-radius:10px;box-shadow:0 8px 30px rgba(10,31,68,.12)}@media print{body{background:#fff;padding:0}.sheet{box-shadow:none}button{display:none}@page{margin:12mm}}</style></head>
<body><div class="sheet">
<div style="display:flex;justify-content:space-between;border-bottom:3px solid #0A1F44;padding-bottom:14px">
<div><div style="font-size:22px;font-weight:800;color:#0A1F44">${escHtml(company)}</div><div style="font-size:12px;color:#64748b">${escHtml(getSetting("address"))}<br>${escHtml(getSetting("phone"))} • ${escHtml(getSetting("email"))}</div></div>
<div style="text-align:right"><div style="font-size:24px;font-weight:800;color:#0A1F44">BOOKING CONFIRMATION</div><div style="font-size:13px;color:#334155;margin-top:6px">Confirmation No: <b style="background:#fff3e6;color:#c2410c;padding:2px 8px;border-radius:6px">BC-${escHtml(b.id)}</b><br>Booking ID: <b>${escHtml(b.id)}</b><br>Booking Date: ${fmtD(b.date)}<br>Booking Status: <b>${escHtml(b.status)}</b></div></div></div>
${sec("Customer Information")}
${grid(row("Customer Name", escHtml(b.customer_name)) + row("Mobile Number", escHtml(b.customer_phone)) + row("Email Address", escHtml(cust?.email || "—")) + row("Customer Address", escHtml(cust?.address || "—")))}
${sec("Vehicle Information")}
${grid(row("Vehicle Name / Model", escHtml(b.vehicle_name || "To be assigned")) + row("Vehicle Registration Number", escHtml(b.vehicle_reg_no || "To be assigned")) + row("Vehicle Type", escHtml(b.vehicle_type || "—")) + row("Driver Name", escHtml(b.driver_name || "To be assigned")) + row("Driver Contact Number", escHtml(b.driver_phone || "—")))}
${sec("Journey Details")}
${grid(row("Pickup Location", escHtml(b.pickup)) + row("Drop Location", escHtml(b.delivery)) + row("Pickup Date and Time", fmtDT(trip?.start_at || b.start_at || b.date)) + row("Drop Date and Time", escHtml(trip?.actual_delivery || trip?.expected_delivery || b.end_at) ? fmtDT(trip?.actual_delivery || trip?.expected_delivery || b.end_at) : "To be scheduled") + row("Total Distance", dist > 0 ? `${dist} km` : "—"))}
${sec("Booking Payment Details")}
<table style="width:360px;margin-left:auto;font-size:13px;border-collapse:collapse">
${row("Base Fare", inr(base))}${row("Rate Per KM", rate > 0 ? `${inr(rate)} / km` : "—")}${row("Additional Charges", inr(additional))}${row("Discount", "− " + inr(discount))}${row(`GST / Tax${gstPct ? ` (${gstPct}%)` : ""}`, inr(tax))}
<tr><td style="background:#0A1F44;color:#fff;padding:9px;font-weight:800">Total Booking Amount</td><td style="background:#0A1F44;color:#fff;padding:9px;text-align:right;font-weight:800">${inr(total)}</td></tr>
${row("Advance Payment", inr(paid))}<tr><td style="background:#fff7ed;padding:9px;font-weight:800;color:#0A1F44">Remaining Balance</td><td style="background:#fff7ed;padding:9px;text-align:right;font-weight:800">${inr(balance)}</td></tr>
${row("Payment Status", payStatus)}</table>
${sec("Special Instructions")}
<div style="font-size:13px;color:#475569">${escHtml(b.goods_desc ? `${b.goods_desc}${b.goods_weight ? ` (${b.goods_weight})` : ""}. Please keep the goods ready at the pickup location.` : "Please keep the goods ready at the pickup location and share the contact person's number with our driver.")}</div>
${sec("Terms and Conditions")}
<div style="font-size:12px;color:#64748b;line-height:1.7">This confirmation is issued by ${escHtml(company)} based on the booking details above. Timings are estimates based on road conditions. Please quote Booking ID ${escHtml(b.id)} in all communications. Balance amount is payable on delivery unless otherwise agreed. Goods are carried at the owner's risk unless insured separately.</div>
<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:36px;gap:16px"><div style="font-size:12px;color:#94a3b8;max-width:340px">Generated from the ${escHtml(company)} booking system.</div><div style="text-align:center;font-size:12px;color:#475569">For ${escHtml(company)}<br><br><br><span style="border-top:1px solid #94a3b8;padding-top:6px;font-weight:700">Authorized Signature</span></div></div>
<div style="border-top:1px solid #e2e8f0;margin-top:26px;padding-top:10px;text-align:center;font-size:11px;color:#94a3b8">${escHtml(company)} • ${escHtml(getSetting("address"))} • ${escHtml(getSetting("phone"))} • ${escHtml(getSetting("email"))} • Confirmation BC-${escHtml(b.id)}</div>
</div><div style="text-align:center;margin-top:16px"><a href="/api/public/booking-confirmation/${escHtml(req.params.token)}/pdf" download style="display:inline-block;background:#F97316;color:#fff;padding:11px 22px;border-radius:8px;font-weight:700;text-decoration:none">Download PDF</a></div></body></html>`);
});

// Downloadable Booking Confirmation PDF (A4) for the share-link token above.
app.get("/api/public/booking-confirmation/:token/pdf", (req, res) => {
  const payload = verifyPayload(req.params.token);
  if (!payload?.bk) return res.status(403).json({ error: "Link expired or invalid." });
  const raw = one("SELECT * FROM bookings WHERE id=?", payload.bk);
  if (!raw) return res.status(404).json({ error: "Booking not found." });
  const b = enrichBooking(raw);
  const trip = one("SELECT * FROM trips WHERE booking_id=?", b.id);
  const cust = b.customer_id ? one("SELECT * FROM customers WHERE id=?", b.customer_id) : null;
  const fmtD = (d) => { if (!d) return "—"; const dt = new Date(d.length <= 10 ? d + "T00:00:00" : d); return isNaN(dt.getTime()) ? String(d) : dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); };
  const fmtDT = (d) => { if (!d) return "—"; const dt = new Date(d); return isNaN(dt.getTime()) ? String(d) : dt.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
  const additional = Number(b.additional_charges || 0), discount = Number(b.discount || 0), gstPct = Number(b.gst_percent || 0);
  const base = Number(b.charge || 0);
  const tax = Math.round(Math.max(0, base + additional - discount) * gstPct) / 100;
  const total = Math.max(0, base + additional - discount + tax);
  const paid = Number(b.paid_amount || 0), balance = Math.max(0, total - paid);
  const dist = trip?.end_km && trip?.start_km ? trip.end_km - trip.start_km : Number(b.distance_km || 0);
  const rate = Number(b.rate_per_km || 0) > 0 ? Number(b.rate_per_km) : (dist > 0 && base > 0 ? Math.round((base / dist) * 100) / 100 : 0);
  const payStatus = total > 0 && balance <= 0 ? "Paid" : paid > 0 ? "Partially Paid" : total > 0 ? "Unpaid" : "Quote Pending";
  const inr = (n) => "Rs. " + Number(n || 0).toLocaleString("en-IN");
  const company = getSetting("company_name", "SRI ROSHITH TRANSPORT");
  const NAVY = "#0A1F44", GREY = "#64748B", DARK = "#1e293b";

  const doc = new PDFDocument({ size: "A4", margin: 40, bufferPages: true });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="Booking-Confirmation-${b.id}.pdf"`);
  doc.pipe(res);

  doc.font("Helvetica-Bold").fontSize(16).fillColor(NAVY).text(company, 40, 40);
  doc.font("Helvetica").fontSize(9).fillColor(GREY)
    .text(getSetting("address"), 40, doc.y + 2, { width: 280 })
    .text(`${getSetting("phone")}  •  ${getSetting("email")}`, 40, doc.y + 1, { width: 280 });
  doc.font("Helvetica-Bold").fontSize(15).fillColor(NAVY).text("BOOKING CONFIRMATION", 300, 40, { width: 255, align: "right" });
  doc.font("Helvetica").fontSize(9.5).fillColor(DARK)
    .text(`Confirmation No: BC-${b.id}`, 300, doc.y + 4, { width: 255, align: "right" })
    .text(`Booking ID: ${b.id}`, 300, doc.y + 1, { width: 255, align: "right" })
    .text(`Booking Date: ${fmtD(b.date)}`, 300, doc.y + 1, { width: 255, align: "right" })
    .text(`Booking Status: ${b.status}`, 300, doc.y + 1, { width: 255, align: "right" });
  doc.moveTo(40, Math.max(doc.y + 10, 108)).lineTo(555, Math.max(doc.y + 10, 108)).lineWidth(2).strokeColor(NAVY).stroke();
  doc.y = Math.max(doc.y + 10, 108) + 4;

  const sec = (t) => {
    doc.moveDown(0.55);
    doc.font("Helvetica-Bold").fontSize(10.5).fillColor(NAVY).text(t.toUpperCase(), 40, doc.y);
    const y = doc.y + 3;
    doc.moveTo(40, y).lineTo(555, y).lineWidth(0.7).strokeColor("#CBD5E1").stroke();
    doc.y = y + 5;
  };
  const row = (k, v) => {
    const y = doc.y;
    doc.font("Helvetica").fontSize(9.5).fillColor(GREY).text(k, 40, y, { width: 230 });
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(DARK).text(String(v ?? "—"), 270, y, { width: 285, align: "right" });
    doc.y = y + 15;
  };

  sec("Customer Information");
  row("Customer Name", b.customer_name); row("Mobile Number", b.customer_phone);
  row("Email Address", cust?.email || "—"); row("Customer Address", cust?.address || "—");

  sec("Vehicle Information");
  row("Vehicle Name / Model", b.vehicle_name || "To be assigned"); row("Vehicle Registration Number", b.vehicle_reg_no || "To be assigned");
  row("Vehicle Type", b.vehicle_type || "—"); row("Driver Name", b.driver_name || "To be assigned"); row("Driver Contact Number", b.driver_phone || "—");

  sec("Journey Details");
  row("Pickup Location", b.pickup); row("Drop Location", b.delivery);
  row("Pickup Date and Time", fmtDT(trip?.start_at || b.start_at || b.date));
  row("Drop Date and Time", (trip?.actual_delivery || trip?.expected_delivery || b.end_at) ? fmtDT(trip?.actual_delivery || trip?.expected_delivery || b.end_at) : "To be scheduled");
  row("Total Distance", dist > 0 ? `${dist} km` : "—");

  sec("Booking Payment Details");
  row("Base Fare", inr(base));
  row("Rate Per KM", rate > 0 ? `${inr(rate)} / km` : "—");
  row("Additional Charges", inr(additional));
  row("Discount", "- " + inr(discount));
  row(`GST / Tax${gstPct ? ` (${gstPct}%)` : ""}`, inr(tax));
  { // highlighted total row
    const y = doc.y + 2;
    doc.rect(40, y, 515, 20).fill(NAVY);
    doc.font("Helvetica-Bold").fontSize(10).fillColor("#ffffff").text("Total Booking Amount", 48, y + 6);
    doc.text(inr(total), 300, y + 6, { width: 247, align: "right" });
    doc.y = y + 24;
  }
  row("Advance Payment", inr(paid));
  { const y = doc.y; doc.rect(40, y, 515, 20).fill("#FFF7ED");
    doc.font("Helvetica-Bold").fontSize(10).fillColor(NAVY).text("Remaining Balance", 48, y + 6);
    doc.text(inr(balance), 300, y + 6, { width: 247, align: "right" }); doc.y = y + 24; }
  row("Payment Status", payStatus);

  sec("Special Instructions");
  doc.font("Helvetica").fontSize(9.5).fillColor("#334155")
    .text(b.goods_desc ? `${b.goods_desc}${b.goods_weight ? ` (${b.goods_weight})` : ""}. Please keep the goods ready at the pickup location.` : "Please keep the goods ready at the pickup location and share the contact person's number with our driver.", 40, doc.y, { width: 515 });

  sec("Terms and Conditions");
  doc.font("Helvetica").fontSize(8.5).fillColor(GREY)
    .text(`This confirmation is issued by ${company} based on the booking details above. Timings are estimates based on road conditions. Please quote Booking ID ${b.id} in all communications. Balance amount is payable on delivery unless otherwise agreed. Goods are carried at the owner's risk unless insured separately.`, 40, doc.y, { width: 515 });

  doc.moveDown(1.6);
  doc.font("Helvetica").fontSize(9.5).fillColor(GREY).text(`For ${company}`, 300, doc.y, { width: 255, align: "right" });
  doc.moveDown(2.2);
  const sigY = doc.y;
  doc.moveTo(375, sigY).lineTo(555, sigY).lineWidth(0.7).strokeColor("#94A3B8").stroke();
  doc.font("Helvetica-Bold").fontSize(9).fillColor("#475569").text("Authorized Signature", 300, sigY + 5, { width: 255, align: "right" });

  const footerY = doc.page.height - 52;
  doc.font("Helvetica").fontSize(8).fillColor("#94A3B8")
    .text(`${company}  •  ${getSetting("address")}  •  ${getSetting("phone")}  •  ${getSetting("email")}  •  Confirmation BC-${b.id}`, 40, footerY, { width: 515, align: "center" });
  doc.end();
});

// ---------- trips ----------
app.get("/api/trips", auth, (req, res) => {
  let conds = [], args = [];
  if (req.user.role === "driver") { conds.push("driver_id=?"); args.push(req.user.ref_id); }
  if (req.user.role === "customer") { conds.push("booking_id IN (SELECT id FROM bookings WHERE customer_id=?)"); args.push(req.user.ref_id); }
  if (req.query.q) { conds.push("(id LIKE ? OR pickup LIKE ? OR destination LIKE ?)"); args.push(...Array(3).fill(`%${req.query.q}%`)); }
  if (req.query.status) { conds.push("status=?"); args.push(req.query.status); }
  if (req.query.driver_id) { conds.push("driver_id=?"); args.push(req.query.driver_id); }
  if (req.query.vehicle_id) { conds.push("vehicle_id=?"); args.push(req.query.vehicle_id); }
  if (req.query.booking_id) { conds.push("booking_id=?"); args.push(req.query.booking_id); }
  res.json(rows(`SELECT * FROM trips ${conds.length ? "WHERE " + conds.join(" AND ") : ""} ORDER BY start_at DESC, created_at DESC`, ...args).map(enrichTrip));
});
app.get("/api/trips/:id", auth, (req, res) => {
  const t = one("SELECT * FROM trips WHERE id=?", req.params.id);
  if (!t) return err(res, 404, "Trip not found.");
  if (req.user.role === "driver" && t.driver_id !== req.user.ref_id) return err(res, 403, "Access denied.");
  const e = enrichTrip(t);
  if (req.user.role === "customer" && e.booking?.customer_id !== req.user.ref_id) return err(res, 403, "Access denied.");
  res.json(e);
});
function syncStatusSideEffects(trip) {
  if (!trip) return;
  if (trip.vehicle_id) db.prepare("UPDATE vehicles SET status=? WHERE id=?").run(trip.status === "Delivered" || trip.status === "Cancelled" ? "Available" : trip.status === "Scheduled" ? "Available" : "On Trip", trip.vehicle_id);
  if (trip.driver_id) db.prepare("UPDATE drivers SET status=? WHERE id=?").run(trip.status === "Delivered" || trip.status === "Cancelled" ? "Available" : trip.status === "Scheduled" ? "Available" : "On Trip", trip.driver_id);
  const statusMap = { "Scheduled": "Vehicle Assigned", "Picked Up": "In Transit", "In Transit": "In Transit", "Delivered": "Delivered", "Cancelled": "Cancelled" };
  if (trip.booking_id && statusMap[trip.status])
    db.prepare("UPDATE bookings SET status=?, vehicle_id=COALESCE(?,vehicle_id), driver_id=COALESCE(?,driver_id), updated_at=datetime('now') WHERE id=?")
      .run(statusMap[trip.status], trip.vehicle_id || null, trip.driver_id || null, trip.booking_id);
}
app.post("/api/trips", auth, adminOnly, (req, res) => {
  const b = req.body || {};
  const bk = b.booking_id && one("SELECT * FROM bookings WHERE id=?", b.booking_id);
  if (!bk) return err(res, 400, "A valid booking is required to create a trip.");
  if (one("SELECT id FROM trips WHERE booking_id=?", bk.id)) return err(res, 409, "A trip already exists for this booking.");
  const id = nextTripId();
  db.prepare(`INSERT INTO trips(id,booking_id,vehicle_id,driver_id,pickup,destination,start_at,expected_delivery,start_km,status,notes)
    VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(id, bk.id, b.vehicle_id || bk.vehicle_id || null, b.driver_id || bk.driver_id || null,
    b.pickup || bk.pickup, b.destination || bk.delivery, b.start_at || "", b.expected_delivery || "", b.start_km || null, b.status || "Scheduled", b.notes || "");
  const t = one("SELECT * FROM trips WHERE id=?", id);
  syncStatusSideEffects(t);
  notify("Trip created", `Trip ${id} created for booking ${bk.id} (${t.pickup} → ${t.destination}).`, "trip", id, "admin");
  res.status(201).json(enrichTrip(t));
});
app.put("/api/trips/:id", auth, (req, res) => {
  const existing = one("SELECT * FROM trips WHERE id=?", req.params.id);
  if (!existing) return err(res, 404, "Trip not found.");
  if (req.user.role === "driver" && existing.driver_id !== req.user.ref_id) return err(res, 403, "Access denied.");
  if (req.user.role === "customer") return err(res, 403, "Customers cannot edit trips.");
  const b = { ...existing, ...(req.body || {}) };
  if (req.user.role === "driver") { // drivers: status/km/delivery only
    db.prepare("UPDATE trips SET status=?, start_km=?, end_km=?, actual_delivery=?, notes=?, updated_at=datetime('now') WHERE id=?")
      .run(b.status, existing.start_km ?? b.start_km ?? null, b.end_km ?? null, b.actual_delivery || existing.actual_delivery || "", b.notes || existing.notes || "", req.params.id);
  } else {
    db.prepare(`UPDATE trips SET vehicle_id=?,driver_id=?,pickup=?,destination=?,start_at=?,expected_delivery=?,actual_delivery=?,start_km=?,end_km=?,status=?,notes=?,updated_at=datetime('now') WHERE id=?`)
      .run(b.vehicle_id || null, b.driver_id || null, b.pickup, b.destination, b.start_at || "", b.expected_delivery || "", b.actual_delivery || "", b.start_km ?? null, b.end_km ?? null, b.status, b.notes || "", req.params.id);
  }
  const t = one("SELECT * FROM trips WHERE id=?", req.params.id);
  syncStatusSideEffects(t);
  if (b.status === "Delivered") notify("Trip delivered", `Trip ${t.id} marked delivered.`, "trip", t.id, "admin");
  res.json(enrichTrip(t));
});
app.delete("/api/trips/:id", auth, adminOnly, (req, res) => {
  const t = one("SELECT * FROM trips WHERE id=?", req.params.id);
  if (!t) return err(res, 404, "Trip not found.");
  db.prepare("DELETE FROM trips WHERE id=?").run(req.params.id);
  syncStatusSideEffects({ ...t, status: "Cancelled" });
  res.json({ message: "Trip deleted." });
});
app.post("/api/trips/:id/location", auth, (req, res) => {
  const t = one("SELECT * FROM trips WHERE id=?", req.params.id);
  if (!t) return err(res, 404, "Trip not found.");
  if (req.user.role !== "admin" && !(req.user.role === "driver" && t.driver_id === req.user.ref_id)) return err(res, 403, "Only the assigned driver can share location for this trip.");
  const { lat, lng } = req.body || {};
  if (lat === undefined || lng === undefined) return err(res, 400, "lat and lng are required.");
  db.prepare("UPDATE trips SET driver_lat=?, driver_lng=?, driver_loc_at=datetime('now') WHERE id=?").run(Number(lat), Number(lng), t.id);
  res.json({ message: "Location updated.", at: new Date().toISOString() });
});

// ---------- invoices ----------
app.get("/api/invoices", auth, (req, res) => {
  let conds = [], args = [];
  if (req.user.role === "customer") { conds.push("customer_id=?"); args.push(req.user.ref_id); }
  if (req.user.role === "driver") { conds.push("1=0"); }
  if (req.query.q) { conds.push("(invoice_no LIKE ? OR booking_id LIKE ?)"); args.push(`%${req.query.q}%`, `%${req.query.q}%`); }
  if (req.query.customer_id) { conds.push("customer_id=?"); args.push(req.query.customer_id); }
  res.json(rows(`SELECT * FROM invoices ${conds.length ? "WHERE " + conds.join(" AND ") : ""} ORDER BY date DESC, id DESC`, ...args).map(enrichInvoice));
});
app.get("/api/invoices/:id", auth, (req, res) => {
  const iv = one("SELECT * FROM invoices WHERE id=?", req.params.id);
  if (!iv) return err(res, 404, "Invoice not found.");
  if (req.user.role === "customer" && iv.customer_id !== req.user.ref_id) return err(res, 403, "Access denied.");
  if (req.user.role === "driver") return err(res, 403, "Access denied.");
  res.json(enrichInvoice(iv));
});
app.post("/api/invoices", auth, adminOnly, (req, res) => {
  const b = req.body || {};
  const bk = b.booking_id && one("SELECT * FROM bookings WHERE id=?", b.booking_id);
  if (!bk) return err(res, 400, "A valid booking is required for an invoice.");
  if (one("SELECT id FROM invoices WHERE booking_id=?", bk.id)) return err(res, 409, "Invoice already exists for this booking.");
  const no = nextInvoiceNo();
  const id = db.prepare("INSERT INTO invoices(invoice_no,date,booking_id,customer_id,transport_charge,additional_charges,gst_percent) VALUES(?,?,?,?,?,?,?)")
    .run(no, b.date || new Date().toISOString().slice(0, 10), bk.id, bk.customer_id, Number(b.transport_charge ?? bk.charge ?? 0), Number(b.additional_charges || 0), Number(b.gst_percent || 0)).lastInsertRowid;
  res.status(201).json(enrichInvoice(one("SELECT * FROM invoices WHERE id=?", id)));
});
app.delete("/api/invoices/:id", auth, adminOnly, (req, res) => {
  if (!one("SELECT id FROM invoices WHERE id=?", req.params.id)) return err(res, 404, "Invoice not found.");
  db.prepare("DELETE FROM invoices WHERE id=?").run(req.params.id);
  res.json({ message: "Invoice deleted." });
});

// (Vehicle/Driver/Customer history endpoints removed with their modules.)

// ---------- dashboard ----------
app.get("/api/dashboard", auth, (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = today.slice(0, 7) + "-01";
  const sum = (sql, ...a) => one(sql, ...a)?.v || 0;
  if (req.user.role === "driver") {
    const myTrips = rows("SELECT * FROM trips WHERE driver_id=?", req.user.ref_id).map(enrichTrip);
    const drv = one("SELECT * FROM drivers WHERE id=?", req.user.ref_id);
    return res.json({ role: "driver", driver: drv, vehicle: drv?.vehicle_id ? one("SELECT * FROM vehicles WHERE id=?", drv.vehicle_id) : null,
      active_trips: myTrips.filter(t => ["Scheduled","Picked Up","In Transit"].includes(t.status)).length,
      completed_trips: myTrips.filter(t => t.status === "Delivered").length, trips: myTrips, recent_bookings: [] });
  }
  if (req.user.role === "customer") {
    const my = rows("SELECT * FROM bookings WHERE customer_id=? ORDER BY date DESC", req.user.ref_id).map(enrichBooking);
    const cust = enrichCustomer(one("SELECT * FROM customers WHERE id=?", req.user.ref_id));
    return res.json({ role: "customer", customer: cust, total_bookings: my.length, outstanding: cust?.outstanding_balance || 0, recent_bookings: my.slice(0, 8),
      active_trips: rows("SELECT * FROM trips WHERE booking_id IN (SELECT id FROM bookings WHERE customer_id=?) AND status NOT IN ('Delivered','Cancelled')", req.user.ref_id).map(enrichTrip) });
  }
  const revenueByMonth = rows(`SELECT substr(date,1,7) m, SUM(amount) v FROM payments WHERE date >= date('now','-5 months') GROUP BY m ORDER BY m`).map(r => ({ month: r.m, revenue: r.v }));
  const tripsByMonth = rows(`SELECT substr(start_at,1,7) m, COUNT(*) v FROM trips WHERE start_at != '' AND start_at >= date('now','-5 months') GROUP BY m ORDER BY m`).map(r => ({ month: r.m, trips: r.v }));
  const months = [...new Set([...revenueByMonth.map(r => r.month), ...tripsByMonth.map(r => r.month)])].sort();
  const in30 = `date('now','+30 days')`;
  res.json({
    role: "admin",
    total_vehicles: sum("SELECT COUNT(*) v FROM vehicles"),
    available_vehicles: sum("SELECT COUNT(*) v FROM vehicles WHERE status='Available'"),
    vehicles_on_trip: sum("SELECT COUNT(*) v FROM vehicles WHERE status='On Trip'"),
    total_drivers: sum("SELECT COUNT(*) v FROM drivers"),
    total_customers: sum("SELECT COUNT(*) v FROM customers"),
    todays_bookings: sum("SELECT COUNT(*) v FROM bookings WHERE date=?", today),
    active_trips: sum("SELECT COUNT(*) v FROM trips WHERE status IN ('Scheduled','Picked Up','In Transit')"),
    completed_trips: sum("SELECT COUNT(*) v FROM trips WHERE status='Delivered'"),
    monthly_revenue: sum("SELECT COALESCE(SUM(amount),0) v FROM payments WHERE date>=?", monthStart),
    pending_payments: rows("SELECT * FROM bookings").reduce((a, b) => a + Math.max(0, b.charge - paidForBooking(b.id)), 0),
    monthly_expenses: sum("SELECT COALESCE(SUM(amount),0) v FROM expenses WHERE date>=?", monthStart),
    total_income: sum("SELECT COALESCE(SUM(amount),0) v FROM payments"),
    total_expenses: sum("SELECT COALESCE(SUM(amount),0) v FROM expenses"),
    estimated_profit: sum("SELECT COALESCE(SUM(amount),0) v FROM payments") - sum("SELECT COALESCE(SUM(amount),0) v FROM expenses"),
    monthly_profit: sum("SELECT COALESCE(SUM(amount),0) v FROM payments WHERE date>=?", monthStart) - sum("SELECT COALESCE(SUM(amount),0) v FROM expenses WHERE date>=?", monthStart),
    revenue_by_month: months.map(m => ({ month: m, revenue: revenueByMonth.find(r => r.month === m)?.revenue || 0, trips: tripsByMonth.find(r => r.month === m)?.trips || 0 })),
    vehicle_status: rows("SELECT status name, COUNT(*) value FROM vehicles GROUP BY status"),
    recent_bookings: rows("SELECT * FROM bookings ORDER BY date DESC, created_at DESC LIMIT 8").map(enrichBooking),
    recent_activity: rows("SELECT title,message,type,created_at FROM notifications WHERE for_role='admin' ORDER BY created_at DESC, id DESC LIMIT 10"),
    upcoming_expiries: [
      ...rows(`SELECT id, reg_no, name, insurance_expiry d, 'Insurance' kind FROM vehicles WHERE insurance_expiry != '' AND date(insurance_expiry) <= ${in30}`).map(r => ({ ...r, label: "Vehicle Insurance", ref: r.reg_no + " · " + r.name })),
      ...rows(`SELECT id, reg_no, name, fc_expiry d, 'FC' kind FROM vehicles WHERE fc_expiry != '' AND date(fc_expiry) <= ${in30}`).map(r => ({ ...r, label: "Vehicle FC", ref: r.reg_no + " · " + r.name })),
      ...rows(`SELECT id, reg_no, name, permit_expiry d, 'Permit' kind FROM vehicles WHERE permit_expiry != '' AND date(permit_expiry) <= ${in30}`).map(r => ({ ...r, label: "Vehicle Permit", ref: r.reg_no + " · " + r.name })),
      ...rows(`SELECT id, name, licence_no, licence_expiry d FROM drivers WHERE licence_expiry != '' AND date(licence_expiry) <= ${in30}`).map(r => ({ ...r, label: "Driver Licence", ref: r.name + " · " + r.licence_no })),
      ...rows(`SELECT m.id, v.reg_no, v.name, m.next_service_date d FROM maintenance m JOIN vehicles v ON v.id=m.vehicle_id WHERE m.next_service_date != '' AND date(m.next_service_date) <= date('now','+15 days') AND m.id=(SELECT id FROM maintenance WHERE vehicle_id=m.vehicle_id ORDER BY service_date DESC LIMIT 1)`).map(r => ({ ...r, label: "Service Due", ref: r.reg_no + " · " + r.name })),
    ].sort((a, b) => String(a.d).localeCompare(String(b.d))),
  });
});

// ---------- reports ----------
app.get("/api/reports", auth, adminOnly, (req, res) => {
  const type = req.query.type || "bookings";
  const from = req.query.from || "1900-01-01", to = req.query.to || "2999-12-31";
  if (type === "vehicle-performance")
    return res.json(rows(`SELECT v.id, v.reg_no, v.name, v.type, v.status, COUNT(DISTINCT t.id) trips,
      COALESCE(SUM(t.end_km - t.start_km),0) km, COALESCE((SELECT SUM(e.amount) FROM expenses e WHERE e.vehicle_id=v.id AND e.date BETWEEN ? AND ?),0) expenses
      FROM vehicles v LEFT JOIN trips t ON t.vehicle_id=v.id AND t.start_at BETWEEN ? AND ? GROUP BY v.id ORDER BY trips DESC`, from, to, from + "T00", to + "T23:59").map(r => ({ ...r, trips: Number(r.trips), km: Number(r.km) })));
  if (type === "driver-performance")
    return res.json(rows(`SELECT d.id, d.name, d.phone, d.licence_expiry, d.status, COUNT(t.id) trips,
      SUM(CASE WHEN t.status='Delivered' THEN 1 ELSE 0 END) delivered,
      COALESCE(SUM(t.end_km - t.start_km),0) km,
      COALESCE((SELECT SUM(e.amount) FROM expenses e JOIN trips t2 ON t2.id=e.trip_id WHERE t2.driver_id=d.id AND e.date BETWEEN ? AND ?),0) expenses
      FROM drivers d LEFT JOIN trips t ON t.driver_id=d.id AND t.start_at BETWEEN ? AND ? GROUP BY d.id ORDER BY trips DESC`, from, to, from + "T00", to + "T23:59"));
  if (type === "bookings")
    return res.json(rows("SELECT * FROM bookings WHERE date BETWEEN ? AND ? ORDER BY date DESC", from, to).map(enrichBooking));
  if (type === "trips")
    return res.json(rows("SELECT * FROM trips WHERE start_at BETWEEN ? AND ? ORDER BY start_at DESC", from + "T00", to + "T23:59").map(enrichTrip));
  if (type === "income")
    return res.json(rows("SELECT * FROM payments WHERE date BETWEEN ? AND ? ORDER BY date DESC", from, to));
  if (type === "expenses")
    return res.json(rows("SELECT * FROM expenses WHERE date BETWEEN ? AND ? ORDER BY date DESC", from, to));
  if (type === "maintenance-costs")
    return res.json(rows("SELECT m.*, v.reg_no, v.name vehicle_name FROM maintenance m JOIN vehicles v ON v.id=m.vehicle_id WHERE m.service_date BETWEEN ? AND ? ORDER BY m.service_date DESC", from, to));
  if (type === "pending-payments")
    return res.json(rows("SELECT * FROM bookings ORDER BY date DESC").map(enrichBooking).filter(b => b.balance_amount > 0));
  if (type === "profit-loss") {
    const inc = rows("SELECT substr(date,1,7) m, SUM(amount) v FROM payments WHERE date BETWEEN ? AND ? GROUP BY m", from, to);
    const exp = rows("SELECT substr(date,1,7) m, SUM(amount) v FROM expenses WHERE date BETWEEN ? AND ? GROUP BY m", from, to);
    const months = [...new Set([...inc.map(r => r.m), ...exp.map(r => r.m)])].sort();
    return res.json(months.map(m => { const i = inc.find(r => r.m === m)?.v || 0, e = exp.find(r => r.m === m)?.v || 0; return { month: m, income: i, expenses: e, profit: i - e }; }));
  }
  return err(res, 400, "Unknown report type.");
});

// ---------- notifications ----------
app.get("/api/notifications", auth, (req, res) => {
  let rowsOut;
  if (req.user.role === "admin") rowsOut = rows("SELECT * FROM notifications WHERE for_role IN ('admin','all') OR user_id IS NULL ORDER BY created_at DESC, id DESC LIMIT 200");
  else rowsOut = rows("SELECT * FROM notifications WHERE user_id=? OR for_role=? OR for_role='all' ORDER BY created_at DESC, id DESC LIMIT 200", req.user.sub, req.user.role);
  res.json(rowsOut.map(n => ({ ...n, is_read: !!n.is_read })));
});
app.put("/api/notifications/read-all", auth, (req, res) => {
  if (req.user.role === "admin") db.exec("UPDATE notifications SET is_read=1 WHERE for_role IN ('admin','all') OR user_id IS NULL");
  else db.prepare("UPDATE notifications SET is_read=1 WHERE user_id=? OR for_role=?").run(req.user.sub, req.user.role);
  res.json({ message: "All notifications marked as read." });
});
app.put("/api/notifications/:id/read", auth, (req, res) => {
  db.prepare("UPDATE notifications SET is_read=1 WHERE id=?").run(req.params.id);
  res.json({ message: "Marked as read." });
});

// ---------- settings ----------
const SECRET_KEYS = ["supabase_url", "supabase_anon_key", "google_maps_key", "webhook_url"];
app.get("/api/settings", auth, (req, res) => {
  const all = {}; for (const r of rows("SELECT * FROM settings")) all[r.key] = r.value;
  if (req.user.role !== "admin") { const pub = {}; for (const k of PUBLIC_SETTING_KEYS) pub[k] = all[k] || ""; return res.json(pub); }
  const masked = {};
  for (const [k, v] of Object.entries(all)) masked[k] = SECRET_KEYS.includes(k) ? (v ? "••••••••" : "") : v;
  masked._configured = Object.fromEntries(SECRET_KEYS.map(k => [k, !!all[k]]));
  res.json(masked);
});
app.put("/api/settings", auth, adminOnly, (req, res) => {
  const b = req.body || {};
  const allowed = ["company_name","tagline","phone","email","whatsapp","address","gstin","supabase_url","supabase_anon_key","google_maps_key","webhook_url","maps_embed_key"];
  for (const k of allowed) {
    if (b[k] === undefined) continue;
    if (SECRET_KEYS.includes(k) && (b[k] === "••••••••" || b[k] === "")) continue; // keep existing masked secret
    setSetting(k, b[k]);
  }
  res.json({ message: "Settings saved." });
});

// ---------- admin data controls ----------
app.post("/api/admin/reseed", auth, adminOnly, (req, res) => {
  clearAllData(); seedDemo();
  res.json({ message: "Demo data reloaded. Default demo logins are active (see README)." });
});
app.post("/api/admin/clear", auth, adminOnly, (req, res) => {
  clearAllData();
  setSetting("is_demo", "0");
  const email = (process.env.SRT_ADMIN_EMAIL || "admin@sriroshith.in").toLowerCase();
  const pw = process.env.SRT_ADMIN_PASSWORD || "Admin@123";
  db.prepare("INSERT INTO users(name,email,phone,password_hash,role) VALUES(?,?,?,?, 'admin')").run("Administrator", email, "", hashPassword(pw));
  notify("Data cleared", "All business data was cleared by Administrator. A fresh admin account was created.", "info", "", "admin");
  res.json({ message: `All data cleared. New admin login: ${email} (password from SRT_ADMIN_PASSWORD env, default Admin@123 - change it immediately).` });
});

// ---------- serve built client in production ----------
const dist = require("path").join(__dirname, "..", "client", "dist");
const fs = require("fs");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get("*", (req, res, next) => { if (req.path.startsWith("/api/")) return next(); res.sendFile(require("path").join(dist, "index.html")); });
}

app.use((e, _req, res, _next) => { console.error(e); res.status(500).json({ error: "Server error: " + e.message }); });
app.listen(PORT, () => console.log(`SRI ROSHITH TRANSPORT API listening on http://localhost:${PORT} (SQLite: server/data/srt.db)`));
