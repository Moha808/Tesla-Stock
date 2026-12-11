export default function StatCard({ title, value, subtitle, icon: Icon, badge, accent = false }) {
  return (
    <div className="bg-white rounded-xl border border-neutral-200 p-5 shadow-xs hover:border-neutral-300 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#111111] tabular-nums">{value}</p>
        </div>
        {Icon && (
          <div
            className={`p-2.5 rounded-lg ${
              accent ? 'bg-[#E82127]/10 text-[#E82127]' : 'bg-neutral-100 text-[#111111]'
            }`}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
      {(subtitle || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-neutral-500">
          <span>{subtitle}</span>
          {badge}
        </div>
      )}
    </div>
  );
}
