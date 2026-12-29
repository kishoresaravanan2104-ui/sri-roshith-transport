export default function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg width="46" height="46" viewBox="0 0 64 64" fill="none" aria-hidden="true" className="shrink-0 drop-shadow">
        <rect x="2" y="2" width="60" height="60" rx="14" fill="#0A1F44" />
        <rect x="2" y="2" width="60" height="60" rx="14" fill="url(#srtg)" opacity=".35" />
        <defs>
          <linearGradient id="srtg" x1="0" y1="0" x2="64" y2="64">
            <stop stopColor="#F97316" /><stop offset="1" stopColor="#0A1F44" />
          </linearGradient>
        </defs>
        {/* cargo box */}
        <rect x="10" y="18" width="26" height="18" rx="2.5" fill="#FFFFFF" />
        <rect x="10" y="18" width="26" height="18" rx="2.5" fill="none" stroke="#F97316" strokeWidth="1.6" />
        {/* cab */}
        <path d="M36 24h8l7 7v5H36z" fill="#F97316" />
        <path d="M39 26.5h4.2l4.4 4.5H39z" fill="#BFE3FF" />
        {/* wheels */}
        <circle cx="20" cy="40" r="4.6" fill="#0A1F44" stroke="#fff" strokeWidth="1.8" />
        <circle cx="43" cy="40" r="4.6" fill="#0A1F44" stroke="#fff" strokeWidth="1.8" />
        {/* road */}
        <path d="M8 48h48" stroke="#F97316" strokeWidth="3" strokeLinecap="round" strokeDasharray="7 5" />
        <path d="M14 54h36" stroke="#5B7DB1" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {!compact && (
        <span className="leading-none">
          <span className={`block font-extrabold tracking-wide text-[15px] ${light ? "text-white" : "text-[#0A1F44]"}`}>
            SRI ROSHITH <span className="text-orange-500">TRANSPORT</span>
          </span>
          <span className={`block text-[10px] tracking-[0.22em] mt-1 ${light ? "text-slate-300" : "text-slate-500"}`}>
            FLEET • FREIGHT • LOGISTICS
          </span>
        </span>
      )}
    </span>
  );
}
