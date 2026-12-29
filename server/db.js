// SRI ROSHITH TRANSPORT - database layer (SQLite via node:sqlite)
// Mirrors database/schema.sql (PostgreSQL/Supabase) table-for-table.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const DATA_DIR = process.env.SRT_DATA_DIR || path.join(__dirname, "data");
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, "srt.db");
const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(pw), salt, 64).toString("hex");
  return salt + ":" + hash;
}
function verifyPassword(pw, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, hash] = stored.split(":");
  const h = crypto.scryptSync(String(pw), salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(h, "hex"), Buffer.from(hash, "hex"));
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
  phone TEXT DEFAULT '', password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'customer',
  ref_id INTEGER, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS vehicles(
  id INTEGER PRIMARY KEY AUTOINCREMENT, reg_no TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Lorry', model TEXT DEFAULT '', capacity TEXT DEFAULT '',
  fuel_type TEXT NOT NULL DEFAULT 'Diesel', insurance_expiry TEXT DEFAULT '', fc_expiry TEXT DEFAULT '',
  permit_expiry TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'Available', notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS drivers(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
  address TEXT DEFAULT '', licence_no TEXT DEFAULT '', licence_expiry TEXT DEFAULT '',
  vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL, status TEXT NOT NULL DEFAULT 'Available',
  emergency_contact TEXT DEFAULT '', user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS customers(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, company TEXT DEFAULT '',
  phone TEXT NOT NULL DEFAULT '', email TEXT DEFAULT '', address TEXT DEFAULT '', gstin TEXT DEFAULT '',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS bookings(
  id TEXT PRIMARY KEY, date TEXT NOT NULL, customer_id INTEGER REFERENCES customers(id),
  customer_name TEXT NOT NULL DEFAULT '', customer_phone TEXT NOT NULL DEFAULT '',
  pickup TEXT NOT NULL DEFAULT '', delivery TEXT NOT NULL DEFAULT '',
  goods_desc TEXT DEFAULT '', goods_weight TEXT DEFAULT '', vehicle_type TEXT DEFAULT 'Lorry',
  vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
  driver_id INTEGER REFERENCES drivers(id) ON DELETE SET NULL,
  charge REAL NOT NULL DEFAULT 0, advance REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Pending', source TEXT NOT NULL DEFAULT 'Admin',
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS trips(
  id TEXT PRIMARY KEY, booking_id TEXT UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
  driver_id INTEGER REFERENCES drivers(id) ON DELETE SET NULL,
  pickup TEXT DEFAULT '', destination TEXT DEFAULT '', start_at TEXT DEFAULT '',
  expected_delivery TEXT DEFAULT '', actual_delivery TEXT DEFAULT '',
  start_km REAL, end_km REAL, status TEXT NOT NULL DEFAULT 'Scheduled',
  driver_lat REAL, driver_lng REAL, driver_loc_at TEXT, notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS payments(
  id INTEGER PRIMARY KEY AUTOINCREMENT, booking_id TEXT REFERENCES bookings(id) ON DELETE SET NULL,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  amount REAL NOT NULL DEFAULT 0, mode TEXT NOT NULL DEFAULT 'Cash', type TEXT NOT NULL DEFAULT 'Advance',
  date TEXT NOT NULL, notes TEXT DEFAULT '', created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS expenses(
  id INTEGER PRIMARY KEY AUTOINCREMENT, trip_id TEXT REFERENCES trips(id) ON DELETE SET NULL,
  vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
  category TEXT NOT NULL DEFAULT 'Other', amount REAL NOT NULL DEFAULT 0, date TEXT NOT NULL,
  notes TEXT DEFAULT '', entered_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS invoices(
  id INTEGER PRIMARY KEY AUTOINCREMENT, invoice_no TEXT UNIQUE NOT NULL, date TEXT NOT NULL,
  booking_id TEXT REFERENCES bookings(id) ON DELETE SET NULL,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  transport_charge REAL NOT NULL DEFAULT 0, additional_charges REAL NOT NULL DEFAULT 0,
  gst_percent REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS maintenance(
  id INTEGER PRIMARY KEY AUTOINCREMENT, vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  service_date TEXT DEFAULT '', next_service_date TEXT DEFAULT '', type TEXT NOT NULL DEFAULT 'Service',
  details TEXT DEFAULT '', cost REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS notifications(
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info', ref_id TEXT DEFAULT '', for_role TEXT NOT NULL DEFAULT 'admin',
  user_id INTEGER, is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS password_resets(
  email TEXT PRIMARY KEY, code TEXT NOT NULL, expires_at TEXT NOT NULL);
`;
db.exec(SCHEMA);

const getSetting = (k, d = "") => {
  const r = db.prepare("SELECT value FROM settings WHERE key=?").get(k);
  return r ? r.value : d;
};
const setSetting = (k, v) =>
  db.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k, String(v ?? ""));

function notify(title, message, type = "info", ref_id = "", for_role = "admin", user_id = null) {
  db.prepare("INSERT INTO notifications(title,message,type,ref_id,for_role,user_id) VALUES(?,?,?,?,?,?)")
    .run(title, message, type, String(ref_id), for_role, user_id);
}

function nextBookingId() {
  const y = new Date().getFullYear();
  const r = db.prepare("SELECT COUNT(*) c FROM bookings WHERE id LIKE ?").get(`SRT-${y}-%`);
  return `SRT-${y}-${String((r?.c || 0) + 1).padStart(4, "0")}`;
}
function nextTripId() {
  const y = new Date().getFullYear();
  const r = db.prepare("SELECT COUNT(*) c FROM trips WHERE id LIKE ?").get(`TRP-${y}-%`);
  return `TRP-${y}-${String((r?.c || 0) + 1).padStart(4, "0")}`;
}
function nextInvoiceNo() {
  const y = new Date().getFullYear();
  const r = db.prepare("SELECT COUNT(*) c FROM invoices WHERE invoice_no LIKE ?").get(`INV-${y}-%`);
  return `INV-${y}-${String((r?.c || 0) + 1).padStart(4, "0")}`;
}

// ---------- seed (clearly-labelled demo data, relative to today) ----------
const dstr = (offsetDays) => {
  const d = new Date(); d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};
function seedDemo() {
  const tables = ["notifications","invoices","expenses","payments","trips","bookings","maintenance","drivers","customers","vehicles","users"];
  for (const t of tables) db.exec(`DELETE FROM ${t}`);
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('users','vehicles','drivers','customers','payments','expenses','invoices','maintenance','notifications')");

  const insUser = db.prepare("INSERT INTO users(name,email,phone,password_hash,role,ref_id) VALUES(?,?,?,?,?,?)");
  const adminPw = process.env.SRT_ADMIN_PASSWORD || "Admin@123";
  const admin = insUser.run("System Administrator", "admin@sriroshith.in", "9843000001", hashPassword(adminPw), "admin", null).lastInsertRowid;

  const veh = [
    ["TN 38 AB 4521","Ashok Leyland 3518","Lorry","Ashok Leyland 3518","16 Tonne","Diesel",210,340,300,"Available"],
    ["TN 39 CD 7810","Tata Signa 5530","Container","Tata Signa 5530 S","25 Tonne","Diesel",95,18,150,"Available"], // FC in 18d -> alert
    ["TN 52 EF 2290","Eicher Pro 6048","Lorry","Eicher Pro 6048","12 Tonne","Diesel",320,400,12,"Available"], // permit 12d -> alert
    ["TN 38 GH 6642","BharatBenz 3528C","Tipper","BharatBenz 3528C","16 Tonne","Diesel",150,200,250,"On Trip"],
    ["TN 28 JK 1198","Mahindra Bolero Pickup","LCV","Mahindra Bolero MaxiTruck","1.5 Tonne","Diesel",60,120,90,"Available"],
    ["TN 38 LM 9034","Tata LPT 1618","Lorry","Tata LPT 1618","9 Tonne","Diesel",-20,80,200,"Maintenance"], // insurance expired -> alert
  ].map(v => db.prepare("INSERT INTO vehicles(reg_no,name,type,model,capacity,fuel_type,insurance_expiry,fc_expiry,permit_expiry,status,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
    .run(v[0],v[1],v[2],v[3],v[4],v[5],dstr(v[6]),dstr(v[7]),dstr(v[8]),v[9],"Demo fleet record").lastInsertRowid);

  const drv = [
    ["Ramesh Kumar","9843011111","12, Gandhi Nagar, Coimbatore","TN38 2019 0045123",420,veh[3],"On Trip","9843099001"],
    ["Suresh Babu","9843022222","45, Nehru Street, Erode","TN52 2018 0098771",150,veh[0],"Available","9843099002"],
    ["Karthik Raja","9843033333","78, Salem Main Road","TN39 2020 0033445",22,veh[1],"Available","9843099003"], // licence 22d -> alert
    ["Imran Sheikh","9843044444","9, Trichy Road, Coimbatore","TN38 2021 0077665",500,null,"Available","9843099004"],
    ["Manoj Prakash","9843055555","3, Pollachi Road","TN28 2019 0011223",280,veh[4],"Available","9843099005"],
  ].map(d => db.prepare("INSERT INTO drivers(name,phone,address,licence_no,licence_expiry,vehicle_id,status,emergency_contact) VALUES(?,?,?,?,?,?,?,?)")
    .run(d[0],d[1],d[2],d[3],dstr(d[4]),d[5],d[6],d[7]).lastInsertRowid);

  const cust = [
    ["Arun Textiles (Demo)","Arun Textiles Pvt Ltd","9843111111","arun@demo.in","SIDCO Industrial Estate, Erode","33AAECA1234F1Z5"],
    ["Sri Lakshmi Traders (Demo)","","9843222222","lakshmi@demo.in","Gandhipuram, Coimbatore",""],
    ["Kongu Steel Mart (Demo)","Kongu Steel Mart","9843333333","kongu@demo.in","Avinashi Road, Tiruppur","33AAKCS5678G1Z2"],
    ["Fresh Agro Foods (Demo)","","9843444444","fresh@demo.in","Market Yard, Pollachi",""],
    ["VCR Logistics Partner (Demo)","VCR Logistics","9843555555","vcr@demo.in","Transport Nagar, Salem","33AAFCV9012H1Z9"],
    ["Meera Ceramics (Demo)","","9843666666","meera@demo.in","Peelamedu, Coimbatore",""],
  ].map(c => db.prepare("INSERT INTO customers(name,company,phone,email,address,gstin) VALUES(?,?,?,?,?,?)")
    .run(c[0],c[1],c[2],c[3],c[4],c[5]).lastInsertRowid);

  // Admin-only login: no separate Driver/Customer login accounts are created.
  // Drivers (staff) and customers exist as managed records only (see Drivers/Customers modules).

  const routes = [
    [0,"Erode","Coimbatore","Textiles - 400 bales",18,veh[0],drv[1],65000],
    [1,"Coimbatore","Chennai","Steel coils",22,veh[1],drv[2],98000],
    [2,"Tiruppur","Bengaluru","Garments - 900 cartons",9,veh[0],drv[1],72000],
    [0,"Erode","Madurai","Textiles - 250 bales",12,veh[2],drv[2],54000],
    [3,"Pollachi","Coimbatore","Agricultural produce",14,veh[4],drv[4],22000],
    [2,"Tiruppur","Hyderabad","Steel sheets",25,veh[3],drv[0],115000],
    [4,"Salem","Chennai","Spare parts",7,veh[2],drv[3],48000],
    [5,"Coimbatore","Kochi","Ceramic tiles",16,veh[0],drv[1],86000],
    [1,"Coimbatore","Erode","Machinery parts",6,veh[1],drv[2],34000],
    [0,"Erode","Chennai","Textiles - 600 bales",26,veh[3],drv[0],92000],
    [3,"Pollachi","Salem","Vegetables & fruits",11,veh[4],drv[4],26000],
    [2,"Tiruppur","Chennai","Knitwear rolls",15,veh[1],drv[3],78000],
  ];
  const insB = db.prepare(`INSERT INTO bookings(id,date,customer_id,customer_name,customer_phone,pickup,delivery,goods_desc,goods_weight,vehicle_type,vehicle_id,driver_id,charge,advance,status,source)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insP = db.prepare("INSERT INTO payments(booking_id,customer_id,amount,mode,type,date,notes,created_by) VALUES(?,?,?,?,?,?,?,?)");
  const insT = db.prepare(`INSERT INTO trips(id,booking_id,vehicle_id,driver_id,pickup,destination,start_at,expected_delivery,actual_delivery,start_km,end_km,status)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insE = db.prepare("INSERT INTO expenses(trip_id,vehicle_id,category,amount,date,notes,entered_by) VALUES(?,?,?,?,?,?,?)");
  const insI = db.prepare("INSERT INTO invoices(invoice_no,date,booking_id,customer_id,transport_charge,additional_charges,gst_percent) VALUES(?,?,?,?,?,?,?)");

  routes.forEach((r, i) => {
    const daysAgo = 140 - i * 11;               // spread over ~5 months
    const delivered = i < 9;
    const inTransit = i === 9;
    const id = nextBookingId(), tripId = `TRP-${new Date().getFullYear()}-${String(i + 1).padStart(4, "0")}`;
    const charge = r[7], advance = Math.round(charge * 0.4);
    insB.run(id, dstr(-daysAgo), cust[r[0]], db.prepare("SELECT name FROM customers WHERE id=?").get(cust[r[0]]).name,
      db.prepare("SELECT phone FROM customers WHERE id=?").get(cust[r[0]]).phone,
      r[1], r[2], r[3], r[4] + " Tonne", r[5] === veh[4] ? "LCV" : (r[5] === veh[1] ? "Container" : "Lorry"),
      inTransit || delivered ? r[5] : null, inTransit || delivered ? r[6] : null, charge, advance,
      delivered ? "Delivered" : inTransit ? "In Transit" : (i === 10 ? "Confirmed" : "Pending"), "Admin");
    insP.run(id, cust[r[0]], advance, i % 2 ? "UPI" : "Bank", "Advance", dstr(-daysAgo), "Demo advance", admin);
    if (delivered) insP.run(id, cust[r[0]], charge - advance, "Bank", "Balance", dstr(-daysAgo + 4), "Demo balance", admin);
    if (delivered || inTransit) {
      insT.run(tripId, id, r[5], r[6], r[1], r[2], dstr(-daysAgo + 1) + " 08:00", dstr(-daysAgo + 3),
        delivered ? dstr(-daysAgo + 3) : "", 45200 + i * 1370,
        delivered ? 45200 + i * 1370 + (310 + (i * 37) % 420) : null,
        delivered ? "Delivered" : "In Transit");
      const km = delivered ? (310 + (i * 37) % 420) : 120;
      insE.run(tripId, r[5], "Diesel", Math.round(km * 9.5), dstr(-daysAgo + 2), "Demo diesel", admin);
      insE.run(tripId, r[5], "Toll Charges", 850 + (i % 4) * 300, dstr(-daysAgo + 2), "Demo toll", admin);
      insE.run(tripId, r[5], "Driver Allowance", 600, dstr(-daysAgo + 2), "Demo allowance", admin);
    }
    if (delivered || inTransit) insI.run(nextInvoiceNo(), dstr(-daysAgo + 3), id, cust[r[0]], charge, 0, cust[r[0]] === cust[0] || cust[r[0]] === cust[2] ? 18 : 0);
  });

  // near-term bookings (today / in transit demo)
  const todayId = nextBookingId();
  insB.run(todayId, dstr(0), cust[1], "Sri Lakshmi Traders (Demo)", "9843222222", "Coimbatore", "Madurai", "Consumer goods - 180 cartons", "5 Tonne", "Lorry", null, null, 38000, 15000, "Confirmed", "Admin");
  insP.run(todayId, cust[1], 15000, "UPI", "Advance", dstr(0), "Demo advance", admin);
  const transitTrip = db.prepare("SELECT id FROM trips WHERE status='In Transit'").get();
  if (transitTrip) insE.run(transitTrip.id, veh[3], "Food Expenses", 450, dstr(-1), "Demo food", admin);

  db.prepare("INSERT INTO maintenance(vehicle_id,service_date,next_service_date,type,details,cost) VALUES(?,?,?,?,?,?)")
    .run(veh[5], dstr(-25), dstr(60), "Repair", "Demo: clutch overhaul, brake pads replaced", 48500);
  db.prepare("INSERT INTO maintenance(vehicle_id,service_date,next_service_date,type,details,cost) VALUES(?,?,?,?,?,?)")
    .run(veh[0], dstr(-40), dstr(8), "Service", "Demo: oil, filters, wheel alignment", 12500);
  db.prepare("INSERT INTO maintenance(vehicle_id,service_date,next_service_date,type,details,cost) VALUES(?,?,?,?,?,?)")
    .run(veh[3], dstr(-70), dstr(-5), "Service", "Demo: full service (OVERDUE for demo alert)", 18900);

  setSetting("company_name", "SRI ROSHITH TRANSPORT");
  setSetting("tagline", "Transport & Fleet Management System");
  setSetting("phone", "+91 98430 00001");
  setSetting("email", "admin@sriroshith.in");
  setSetting("whatsapp", "919843000001");
  setSetting("address", "Transport Nagar, Coimbatore, Tamil Nadu 641035");
  setSetting("gstin", "33AAOCS1234F1Z5");
  setSetting("is_demo", "1");
  notify("Welcome to SRI ROSHITH TRANSPORT", "Demo data is loaded and clearly labelled (Demo). Change passwords and clear demo data before go-live in Settings.", "info", "", "admin");
  generateAlerts(true);
}

// ---------- expiry / service alerts ----------
function inDays(dateStr, days) {
  if (!dateStr) return false;
  const d = (new Date(dateStr + "T23:59:59") - new Date()) / 86400000;
  return d <= days;
}
function generateAlerts(force = false) {
  const exists = (title, ref) => db.prepare("SELECT id FROM notifications WHERE title=? AND ref_id=? AND created_at > datetime('now','-7 days')").get(title, String(ref));
  const add = (title, msg, type, ref, role = "admin", user_id = null) => {
    if (!exists(title, ref)) notify(title, msg, type, ref, role, user_id);
  };
  for (const v of db.prepare("SELECT * FROM vehicles").all()) {
    if (inDays(v.insurance_expiry, 30)) add("Vehicle insurance expiry", `${v.reg_no} (${v.name}) insurance expires on ${v.insurance_expiry || "-"}.`, "expiry", "veh-ins-" + v.id);
    if (inDays(v.fc_expiry, 30)) add("Vehicle FC expiry", `${v.reg_no} (${v.name}) FC expires on ${v.fc_expiry || "-"}.`, "expiry", "veh-fc-" + v.id);
    if (inDays(v.permit_expiry, 30)) add("Vehicle permit expiry", `${v.reg_no} (${v.name}) permit expires on ${v.permit_expiry || "-"}.`, "expiry", "veh-permit-" + v.id);
  }
  for (const d of db.prepare("SELECT * FROM drivers").all()) {
    if (inDays(d.licence_expiry, 30)) add("Driver licence expiry", `Licence of ${d.name} (${d.licence_no}) expires on ${d.licence_expiry || "-"}.`, "expiry", "drv-lic-" + d.id, "admin", null);
    if (d.user_id && inDays(d.licence_expiry, 30)) add("Your licence is expiring soon", `Your driving licence expires on ${d.licence_expiry}. Please renew it.`, "expiry", "drv-lic-u-" + d.id, "driver", d.user_id);
  }
  for (const m of db.prepare("SELECT m.*, v.reg_no, v.name vname FROM maintenance m JOIN vehicles v ON v.id=m.vehicle_id ORDER BY m.id DESC").all()) {
    const last = db.prepare("SELECT id FROM maintenance WHERE vehicle_id=? ORDER BY service_date DESC LIMIT 1").get(m.vehicle_id);
    if (m.id === last?.id && inDays(m.next_service_date, 15))
      add("Service due soon", `${m.reg_no} (${m.vname}) next service is due on ${m.next_service_date}.`, "maintenance", "svc-" + m.vehicle_id);
  }
}

function clearAllData() {
  const tables = ["notifications","invoices","expenses","payments","trips","bookings","maintenance","drivers","customers","vehicles","users","password_resets"];
  for (const t of tables) db.exec(`DELETE FROM ${t}`);
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('users','vehicles','drivers','customers','payments','expenses','invoices','maintenance','notifications')");
}

function ensureSeeded() {
  const n = db.prepare("SELECT COUNT(*) c FROM users").get()?.c || 0;
  if (n === 0) { seedDemo(); return; }
  // Migration for existing databases: Admin-only login — deactivate any legacy
  // Driver/Customer login accounts (their driver/customer records are kept intact).
  db.exec("UPDATE users SET active=0 WHERE role != 'admin'");
  generateAlerts();
}

module.exports = { db, hashPassword, verifyPassword, getSetting, setSetting, notify, nextBookingId, nextTripId, nextInvoiceNo, seedDemo, clearAllData, ensureSeeded, generateAlerts, dstr };
