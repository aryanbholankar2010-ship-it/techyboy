import React from 'react';
import { Building2, Crosshair, Download, Layers, X } from 'lucide-react';
import { BUILDING_TYPE_LABELS } from '../data/initialTownshipData';
import { PlotBuildingType, PlotRecord, PlotStatus } from '../types/township';
import { formatINRCompact, formatINRFull } from '../utils/financials';

interface PlotInspectorDrawerProps {
  plot: PlotRecord;
  onUpdatePlot: (plotId: string, patch: Partial<PlotRecord>) => void;
  onFocusPlot: (plot: PlotRecord) => void;
  onExportPlot: (plot: PlotRecord) => void;
  onClose: () => void;
}

const STATUS_OPTIONS: { value: PlotStatus; label: string; colorClass: string }[] = [
  { value: 'available', label: 'Available', colorClass: 'border-blue-500/60 bg-blue-500/20 text-blue-200' },
  { value: 'sold', label: 'Sold', colorClass: 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200' },
  { value: 'reserved', label: 'Reserved', colorClass: 'border-amber-500/60 bg-amber-500/20 text-amber-200' },
  { value: 'blocked', label: 'Blocked', colorClass: 'border-rose-500/60 bg-rose-500/20 text-rose-200' },
];

const UNIT_OPTIONS: { value: PlotBuildingType; short: string; floors: 1 | 2 | 3 }[] = [
  { value: 'commercial-store', short: 'Store', floors: 1 },
  { value: '2bhk-1floor', short: '2 BHK (1F)', floors: 1 },
  { value: '3bhk-1floor', short: '3 BHK (1F)', floors: 1 },
  { value: '2bhk-2floor', short: '2 BHK (2F)', floors: 2 },
  { value: '3bhk-3floor', short: '3 BHK (3F)', floors: 3 },
];

export const PlotInspectorDrawer: React.FC<PlotInspectorDrawerProps> = ({
  plot,
  onUpdatePlot,
  onFocusPlot,
  onExportPlot,
  onClose,
}) => {
  const totalAskingPrice = plot.areaSqFt * plot.pricePerSqFt;
  const realizedContribution = plot.status === 'sold' ? totalAskingPrice : 0;

  const handleDimChange = (field: 'widthFt' | 'depthFt', raw: string) => {
    const val = Math.max(10, Number(raw) || 0);
    const nextW = field === 'widthFt' ? val : plot.widthFt;
    const nextD = field === 'depthFt' ? val : plot.depthFt;
    onUpdatePlot(plot.id, {
      [field]: val,
      areaSqFt: Math.round(nextW * nextD),
    });
  };

  const builtUpEstimateSqFt =
    plot.buildingType === 'commercial-store'
      ? 680
      : plot.buildingType === '3bhk-3floor'
        ? 2850
        : plot.buildingType === '2bhk-2floor'
          ? 1860
          : plot.buildingType === '3bhk-1floor'
            ? 1180
            : 960;

  return (
    <aside
      aria-label="Selected Plot Inspector"
      className="fixed right-3 top-16 bottom-20 z-20 w-[min(380px,calc(100vw-24px))] bg-[#081026]/95 border border-cyan-500/30 rounded-xl shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#0b1736]">
        <div>
          <h2 className="text-base font-semibold text-white">{plot.label}</h2>
          <p className="text-xs text-slate-400">
            Block {plot.block} · {plot.facing} Facing · {plot.roadAccessLabel}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onFocusPlot(plot)}
            title="Focus 3D camera on this plot"
            className="p-2 rounded-lg text-cyan-300 hover:bg-cyan-500/15 transition-colors"
          >
            <Crosshair className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plot inspector"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        {/* Status Switcher */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">
            Plot Status (updates financials live)
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {STATUS_OPTIONS.map((opt) => {
              const active = plot.status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdatePlot(plot.id, { status: opt.value })}
                  className={`px-2 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    active
                      ? opt.colorClass
                      : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Building / Unit Configuration */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-1.5">
            <Building2 className="w-3.5 h-3.5 text-cyan-400" />
            <span>3D Building Type ({BUILDING_TYPE_LABELS[plot.buildingType]})</span>
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {UNIT_OPTIONS.map((opt) => {
              const active = plot.buildingType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    onUpdatePlot(plot.id, {
                      buildingType: opt.value,
                      floors: opt.floors,
                    })
                  }
                  className={`px-2 py-1.5 text-[11px] font-medium rounded-lg border transition-colors ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                      : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.short}
                </button>
              );
            })}
          </div>
        </div>

        {/* Dimensions & Area */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Width (ft)</label>
            <input
              type="number"
              min={15}
              max={120}
              step={1}
              value={plot.widthFt}
              onChange={(e) => handleDimChange('widthFt', e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Depth (ft)</label>
            <input
              type="number"
              min={15}
              max={120}
              step={0.5}
              value={plot.depthFt}
              onChange={(e) => handleDimChange('depthFt', e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Area (sq.ft.)</label>
            <input
              type="number"
              min={300}
              step={50}
              value={plot.areaSqFt}
              onChange={(e) =>
                onUpdatePlot(plot.id, { areaSqFt: Math.max(300, Number(e.target.value) || 0) })
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-slate-900 border border-slate-700 rounded-lg text-cyan-300 focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        {/* Pricing */}
        <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <label className="text-xs text-slate-300">Asking Rate (₹ / sq. ft.)</label>
            <input
              type="number"
              min={100}
              step={50}
              value={plot.pricePerSqFt}
              onChange={(e) =>
                onUpdatePlot(plot.id, {
                  pricePerSqFt: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-28 px-2.5 py-1 text-right text-xs font-mono-tabular bg-slate-950 border border-slate-700 rounded-md text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <span className="text-xs text-slate-400">Total Asking Price</span>
            <span className="text-sm font-semibold font-mono-tabular text-white">
              {formatINRFull(totalAskingPrice)} ({formatINRCompact(totalAskingPrice)})
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Realized Revenue</span>
            <span
              className={`text-xs font-semibold font-mono-tabular ${
                realizedContribution > 0 ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              {realizedContribution > 0
                ? formatINRFull(realizedContribution)
                : '₹0 (counted only when Sold)'}
            </span>
          </div>
        </div>

        {/* Rough Interior Cutaway Schematic (Synced with 3D lifted roof & staggered floors!) */}
        <div className="p-3 rounded-lg bg-slate-900/70 border border-cyan-500/25 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-medium text-cyan-300">
              <Layers className="w-3.5 h-3.5" />
              <span>Rough Interior ({plot.floors}F Cutaway in 3D)</span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono-tabular">
              ~{builtUpEstimateSqFt.toLocaleString('en-IN')} sq.ft.
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            {plot.buildingType === 'commercial-store'
              ? 'Roof lifted in 3D to reveal retail display racks, billing counter, and rear store room.'
              : plot.floors > 1
                ? `Roof & ${plot.floors} floor slabs staggered open in 3D to show ground living/stairs plus upper bedrooms.`
                : 'Roof lifted in 3D to expose conceptual ground floor room partitions and furniture layout.'}
          </p>

          {/* Dynamic Architectural SVG Floorplan */}
          {plot.buildingType === 'commercial-store' ? (
            <svg viewBox="0 0 240 140" className="w-full h-32 rounded border border-slate-800 bg-[#050d20]">
              <rect x="18" y="12" width="204" height="116" fill="#0b1838" stroke="#f97316" strokeWidth="2" />
              <line x1="18" y1="54" x2="222" y2="54" stroke="#94a3b8" strokeWidth="1.5" />
              <rect x="34" y="96" width="84" height="14" fill="#b45309" opacity="0.8" rx="2" />
              <rect x="42" y="66" width="14" height="22" fill="#22d3ee" opacity="0.7" rx="1" />
              <rect x="112" y="66" width="14" height="22" fill="#22d3ee" opacity="0.7" rx="1" />
              <rect x="182" y="66" width="14" height="22" fill="#22d3ee" opacity="0.7" rx="1" />
              <rect x="30" y="20" width="44" height="24" fill="#b45309" opacity="0.6" rx="2" />
              <text x="120" y="36" fill="#cbd5e1" fontSize="9" fontFamily="Plus Jakarta Sans">Stockroom / Inventory</text>
              <text x="135" y="106" fill="#fdba74" fontSize="9" fontFamily="Plus Jakarta Sans">Sales Counter</text>
              <text x="120" y="135" fill="#38bdf8" fontSize="8" fontFamily="Plus Jakarta Sans">Glazed Shopfront</text>
            </svg>
          ) : plot.buildingType === '3bhk-1floor' || plot.buildingType === '3bhk-3floor' ? (
            <svg viewBox="0 0 240 150" className="w-full h-32 rounded border border-slate-800 bg-[#050d20]">
              <rect x="14" y="12" width="212" height="126" fill="#0b1838" stroke="#38bdf8" strokeWidth="2" />
              <line x1="14" y1="74" x2="226" y2="74" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="86" y1="12" x2="86" y2="74" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="156" y1="12" x2="156" y2="74" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="142" y1="74" x2="142" y2="138" stroke="#94a3b8" strokeWidth="1.5" />
              <rect x="24" y="22" width="32" height="36" fill="#fef3c7" opacity="0.55" rx="2" />
              <rect x="96" y="22" width="32" height="36" fill="#fef3c7" opacity="0.55" rx="2" />
              <rect x="166" y="22" width="32" height="36" fill="#fef3c7" opacity="0.55" rx="2" />
              <rect x="24" y="90" width="44" height="16" fill="#0284c7" opacity="0.65" rx="2" />
              <rect x="158" y="86" width="52" height="14" fill="#475569" opacity="0.85" rx="1" />
              <text x="24" y="68" fill="#cbd5e1" fontSize="8" fontFamily="Plus Jakarta Sans">Master Bed</text>
              <text x="98" y="68" fill="#cbd5e1" fontSize="8" fontFamily="Plus Jakarta Sans">Bed 2</text>
              <text x="170" y="68" fill="#cbd5e1" fontSize="8" fontFamily="Plus Jakarta Sans">Bed 3</text>
              <text x="26" y="126" fill="#7dd3fc" fontSize="8" fontFamily="Plus Jakarta Sans">
                {plot.floors === 3 ? '3-Floor Living + Stairs' : 'Living Hall'}
              </text>
              <text x="155" y="126" fill="#cbd5e1" fontSize="8" fontFamily="Plus Jakarta Sans">Kitchen/Dining</text>
            </svg>
          ) : (
            <svg viewBox="0 0 240 150" className="w-full h-32 rounded border border-slate-800 bg-[#050d20]">
              <rect x="16" y="12" width="208" height="126" fill="#0b1838" stroke="#38bdf8" strokeWidth="2" />
              <line x1="16" y1="74" x2="224" y2="74" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="120" y1="12" x2="120" y2="74" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="142" y1="74" x2="142" y2="138" stroke="#94a3b8" strokeWidth="1.5" />
              <rect x="26" y="88" width="44" height="18" fill="#0284c7" opacity="0.6" rx="2" />
              <rect x="38" y="112" width="22" height="12" fill="#b45309" opacity="0.7" rx="1" />
              <rect x="156" y="84" width="52" height="14" fill="#475569" opacity="0.8" rx="1" />
              <rect x="164" y="108" width="34" height="20" fill="#b45309" opacity="0.65" rx="2" />
              <rect x="28" y="22" width="38" height="40" fill="#fef3c7" opacity="0.55" rx="2" />
              <rect x="134" y="22" width="34" height="38" fill="#fef3c7" opacity="0.55" rx="2" />
              <text x="68" y="28" fill="#cbd5e1" fontSize="8" fontFamily="Plus Jakarta Sans">Master Bed</text>
              <text x="174" y="28" fill="#cbd5e1" fontSize="8" fontFamily="Plus Jakarta Sans">Bedroom 2</text>
              <text x="34" y="133" fill="#7dd3fc" fontSize="8" fontFamily="Plus Jakarta Sans">
                {plot.floors === 2 ? 'G+1 Living & Stairs' : 'Living Hall'}
              </text>
              <text x="155" y="133" fill="#cbd5e1" fontSize="8" fontFamily="Plus Jakarta Sans">Kitchen/Dining</text>
            </svg>
          )}
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs text-slate-400 mb-1">Plot Notes</label>
          <textarea
            rows={3}
            value={plot.notes}
            onChange={(e) => onUpdatePlot(plot.id, { notes: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-400 resize-none"
          />
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-3 border-t border-slate-800 bg-[#0b1736] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onFocusPlot(plot)}
          className="flex-1 py-2 px-3 text-xs font-medium bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/40 rounded-lg transition-colors"
        >
          Zoom to Plot
        </button>
        <button
          type="button"
          onClick={() => onExportPlot(plot)}
          className="flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export PDF</span>
        </button>
      </div>
    </aside>
  );
};
