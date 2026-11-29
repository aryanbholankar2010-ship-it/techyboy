import React from 'react';
import { Droplets, Eye, EyeOff, Layers, Trees, X, Zap } from 'lucide-react';
import {
  ElectricalConnectionOption,
  InfrastructureComponent,
  InfrastructureLayerKey,
  LayerVisibility,
  TownshipViewMode,
  WaterSystemOption,
} from '../types/township';

interface InfrastructureDrawerProps {
  viewMode: TownshipViewMode;
  layers: LayerVisibility;
  undergroundXRay: boolean;
  interiorCutawayAll: boolean;
  waterSystemOption: WaterSystemOption;
  electricalConnectionOption: ElectricalConnectionOption;
  infrastructure: InfrastructureComponent[];
  selectedInfraId: string | null;
  onToggleLayer: (key: InfrastructureLayerKey) => void;
  onToggleUndergroundXRay: () => void;
  onToggleInteriorCutawayAll: () => void;
  onChangeWaterOption: (opt: WaterSystemOption) => void;
  onChangeElectricalOption: (opt: ElectricalConnectionOption) => void;
  onSelectInfra: (comp: InfrastructureComponent) => void;
  onClose: () => void;
}

const LAYER_ITEMS: { key: InfrastructureLayerKey; label: string; group: 'surface' | 'subsurface' }[] = [
  { key: 'plots', label: '1. Residential Plots', group: 'surface' },
  { key: 'mainSpineRoad', label: '2. Main Spine Road (9m Prelim.)', group: 'surface' },
  { key: 'internalRoads', label: '3. Internal Lanes & Loop (7.5m)', group: 'surface' },
  { key: 'parks', label: '4. Parks & Playground', group: 'surface' },
  { key: 'stormwaterDrainage', label: '5. Stormwater Channels', group: 'surface' },
  { key: 'undergroundDrainage', label: '6. Underground Drainage', group: 'subsurface' },
  { key: 'water', label: '7. Water Supply & Ring Main', group: 'subsurface' },
  { key: 'electricity', label: '8. Electricity Poles & Substation', group: 'surface' },
  { key: 'streetLighting', label: '9. Street Lighting Poles', group: 'surface' },
  { key: 'entrance', label: '10. Samrudhi Nagar Gate (Unverified)', group: 'surface' },
  { key: 'facilities', label: '11. Common Facilities & Mandir', group: 'surface' },
  { key: 'undergroundPipelines', label: '12. Underground Utility Conduits', group: 'subsurface' },
  { key: 'otherInfra', label: '13. Rainwater Pits & Markers', group: 'surface' },
  { key: 'boundaries', label: '14. Conceptual Site Boundary', group: 'surface' },
];

const WATER_OPTIONS: { id: WaterSystemOption; title: string; spec: string }[] = [
  {
    id: 'overhead_tank_borewell',
    title: 'Borewell + 1.5 Lakh L Elevated OHT',
    spec: 'HDPE 110–160mm pressurized ring + individual plot tap risers (₹14L est.)',
  },
  {
    id: 'municipal_tie_in',
    title: 'Municipal Bulk Tie-In + Sump',
    spec: 'Sub-surface sump, dual booster pumps & metered manifold (₹12L est.)',
  },
  {
    id: 'dual_hybrid',
    title: 'Dual Hybrid (OHT + Municipal + RWH)',
    spec: 'Overhead storage + rainwater recharge + dual pipeline loop (₹17L est.)',
  },
];

const ELECTRICAL_OPTIONS: { id: ElectricalConnectionOption; title: string; spec: string }[] = [
  {
    id: 'overhead_poles_250kva',
    title: 'Overhead 3-Phase Pole Line (250 kVA)',
    spec: '9m RCC poles along road shoulders + 250 kVA substation (₹15L est.)',
  },
  {
    id: 'underground_armoured_250kva',
    title: 'Underground Armoured Cable Network',
    spec: 'Buried HT/LT XLPE armoured ducts + feeder pillars (₹24L est.)',
  },
  {
    id: 'solar_hybrid_500kva',
    title: 'Solar Hybrid Substation (500 kVA)',
    spec: 'Overhead/ducted feeder + solar roof canopy for street lights & pumps (₹28L est.)',
  },
];

export const InfrastructureDrawer: React.FC<InfrastructureDrawerProps> = ({
  viewMode,
  layers,
  undergroundXRay,
  interiorCutawayAll,
  waterSystemOption,
  electricalConnectionOption,
  infrastructure,
  selectedInfraId,
  onToggleLayer,
  onToggleUndergroundXRay,
  onToggleInteriorCutawayAll,
  onChangeWaterOption,
  onChangeElectricalOption,
  onSelectInfra,
  onClose,
}) => {
  const selectedComp = infrastructure.find((c) => c.id === selectedInfraId) || null;
  const parkComp = infrastructure.find((c) => c.id === 'infra-central-park');
  const waterComp = infrastructure.find((c) => c.id === 'infra-water');
  const elecComp = infrastructure.find((c) => c.id === 'infra-electricity');

  return (
    <aside
      aria-label="Infrastructure & Layers Panel"
      className="fixed left-3 top-36 bottom-24 z-20 w-[min(375px,calc(100vw-24px))] bg-[#081026]/95 border border-cyan-500/30 rounded-xl shadow-2xl flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#0b1736]">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">Infrastructure, Utilities & Parks</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close layers drawer"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Quick Focus Chips: Water, Electrical, Park & Playground */}
        <div className="grid grid-cols-3 gap-1.5">
          {waterComp && (
            <button
              type="button"
              onClick={() => onSelectInfra(waterComp)}
              className="flex flex-col items-center gap-1 p-2 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/30 text-[11px] font-medium text-cyan-200 transition-colors"
            >
              <Droplets className="w-3.5 h-3.5 text-cyan-400" />
              <span>Water Plant</span>
            </button>
          )}
          {elecComp && (
            <button
              type="button"
              onClick={() => onSelectInfra(elecComp)}
              className="flex flex-col items-center gap-1 p-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/30 text-[11px] font-medium text-amber-200 transition-colors"
            >
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>Electrical</span>
            </button>
          )}
          {parkComp && (
            <button
              type="button"
              onClick={() => onSelectInfra(parkComp)}
              className="flex flex-col items-center gap-1 p-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-400/30 text-[11px] font-medium text-emerald-200 transition-colors"
            >
              <Trees className="w-3.5 h-3.5 text-emerald-400" />
              <span>Playground</span>
            </button>
          )}
        </div>

        {/* Water Pipeline System Options */}
        <div className="p-3 rounded-lg bg-slate-900/80 border border-cyan-500/25 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
            <Droplets className="w-3.5 h-3.5" />
            <span>Water Pipeline System Options</span>
          </div>
          <div className="space-y-1.5">
            {WATER_OPTIONS.map((opt) => {
              const active = waterSystemOption === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeWaterOption(opt.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-md border transition-colors ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400/60 text-white'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-medium">{opt.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{opt.spec}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Electrical Connection Options */}
        <div className="p-3 rounded-lg bg-slate-900/80 border border-amber-500/25 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <Zap className="w-3.5 h-3.5" />
            <span>Electrical Connection Options</span>
          </div>
          <div className="space-y-1.5">
            {ELECTRICAL_OPTIONS.map((opt) => {
              const active = electricalConnectionOption === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeElectricalOption(opt.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-md border transition-colors ${
                    active
                      ? 'bg-amber-500/20 border-amber-400/60 text-white'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-medium">{opt.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{opt.spec}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inspection Controls */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={onToggleUndergroundXRay}
            className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
              undergroundXRay
                ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <span>Underground X-Ray (Pipes & Conduits)</span>
            <span className="font-mono-tabular text-[11px]">
              {undergroundXRay ? 'ON' : 'OFF'}
            </span>
          </button>

          {viewMode === 'future_vision' && (
            <button
              type="button"
              onClick={onToggleInteriorCutawayAll}
              className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                interiorCutawayAll
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <span>Cutaway All Concept Building Interiors</span>
              <span className="font-mono-tabular text-[11px]">
                {interiorCutawayAll ? 'ON' : 'OFF'}
              </span>
            </button>
          )}
        </div>

        {/* 14 Layer Toggles */}
        <div>
          <h3 className="text-xs font-semibold text-slate-400 mb-2">
            Visibility Switcher (14 Layers)
          </h3>
          <div className="space-y-1">
            {LAYER_ITEMS.map((item) => {
              const visible = layers[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onToggleLayer(item.key)}
                  className={`w-full flex items-center justify-between px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                    visible
                      ? 'bg-slate-900/90 border-slate-700/80 text-slate-100'
                      : 'bg-slate-950/60 border-slate-800/60 text-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="truncate">{item.label}</span>
                    {item.group === 'subsurface' && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300 shrink-0">
                        Sub
                      </span>
                    )}
                  </div>
                  {visible ? (
                    <Eye className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Infrastructure Component Details */}
        {selectedComp && (
          <div className="p-3.5 rounded-lg bg-[#0b1736] border border-cyan-400/35 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] text-cyan-300 font-medium">Selected Infrastructure</div>
                <div className="text-sm font-semibold text-white mt-0.5">{selectedComp.name}</div>
              </div>
              <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-amber-500/15 border border-amber-400/40 text-amber-300 shrink-0">
                {selectedComp.verificationStatus}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded bg-slate-900/80">
                <div className="text-slate-400">Length / Area</div>
                <div className="text-slate-100 font-medium mt-0.5">{selectedComp.lengthOrArea}</div>
              </div>
              <div className="p-2 rounded bg-slate-900/80">
                <div className="text-slate-400">Est. Cost</div>
                <div className="text-cyan-300 font-mono-tabular font-semibold mt-0.5">
                  ₹{selectedComp.estimatedCostLakhs} Lakh
                </div>
              </div>
            </div>
            <div className="text-[11px] text-slate-300 bg-slate-900/60 px-2.5 py-1.5 rounded">
              <span className="text-slate-400">Proposed Spec: </span>
              {selectedComp.proposedDimensions}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{selectedComp.maintenanceNotes}</p>

            {selectedComp.hasInterior && (
              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <div className="text-xs font-medium text-cyan-300">
                  Rough Interior Cutaway Active
                </div>
                <p className="text-[11px] text-slate-400">{selectedComp.interiorSummary}</p>
                {selectedComp.interiorRooms && (
                  <div className="space-y-1 pt-1">
                    {selectedComp.interiorRooms.map((r) => (
                      <div
                        key={r.name}
                        className="flex items-center justify-between text-[11px] text-slate-200 bg-slate-900/70 px-2 py-1 rounded"
                      >
                        <span>{r.name}</span>
                        <span className="font-mono-tabular text-slate-400">
                          {r.dimensionsFt} ({r.areaSqFt} sq.ft.)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Clickable Infrastructure Directory */}
        <div>
          <h3 className="text-xs font-semibold text-slate-400 mb-2">
            Inspect Components in 3D ({infrastructure.length})
          </h3>
          <div className="space-y-1.5">
            {infrastructure.map((comp) => {
              const active = comp.id === selectedInfraId;
              return (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => onSelectInfra(comp)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-white'
                      : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{comp.name}</span>
                    <span className="font-mono-tabular text-cyan-300 shrink-0">
                      ₹{comp.estimatedCostLakhs}L
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 mt-0.5">
                    <span className="truncate">{comp.lengthOrArea}</span>
                    <span className="text-[10px] text-amber-300 shrink-0">
                      {comp.verificationStatus}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
