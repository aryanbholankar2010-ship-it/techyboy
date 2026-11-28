import React from 'react';
import { Eye, EyeOff, Layers, X } from 'lucide-react';
import {
  InfrastructureComponent,
  InfrastructureLayerKey,
  LayerVisibility,
} from '../types/township';

interface InfrastructureDrawerProps {
  layers: LayerVisibility;
  undergroundXRay: boolean;
  interiorCutawayAll: boolean;
  infrastructure: InfrastructureComponent[];
  selectedInfraId: string | null;
  onToggleLayer: (key: InfrastructureLayerKey) => void;
  onToggleUndergroundXRay: () => void;
  onToggleInteriorCutawayAll: () => void;
  onSelectInfra: (comp: InfrastructureComponent) => void;
  onClose: () => void;
}

const LAYER_LABELS: { key: InfrastructureLayerKey; label: string; group: 'surface' | 'subsurface' }[] = [
  { key: 'plots', label: '1. Residential Plots', group: 'surface' },
  { key: 'roads', label: '2. Internal Roads', group: 'surface' },
  { key: 'parks', label: '3. Parks & Green Spaces', group: 'surface' },
  { key: 'drainage', label: '4. Drainage System', group: 'subsurface' },
  { key: 'water', label: '5. Water Supply Network', group: 'subsurface' },
  { key: 'electricity', label: '6. Electricity Network', group: 'subsurface' },
  { key: 'entrance', label: '7. Entrance Gate', group: 'surface' },
  { key: 'facilities', label: '8. Common Facilities', group: 'surface' },
  { key: 'underground', label: '9. Underground Utilities', group: 'subsurface' },
  { key: 'boundaries', label: '10. Land Boundaries', group: 'surface' },
];

export const InfrastructureDrawer: React.FC<InfrastructureDrawerProps> = ({
  layers,
  undergroundXRay,
  interiorCutawayAll,
  infrastructure,
  selectedInfraId,
  onToggleLayer,
  onToggleUndergroundXRay,
  onToggleInteriorCutawayAll,
  onSelectInfra,
  onClose,
}) => {
  const selectedComp = infrastructure.find((c) => c.id === selectedInfraId) || null;

  return (
    <aside
      aria-label="Infrastructure & Layers Panel"
      className="fixed left-3 top-16 bottom-20 z-20 w-[min(360px,calc(100vw-24px))] bg-[#081026]/95 border border-cyan-500/30 rounded-xl shadow-2xl flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#0b1736]">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">Layers & Infrastructure</h2>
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
        {/* Special View Modes */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={onToggleUndergroundXRay}
            className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg border transition-colors ${
              undergroundXRay
                ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <span>View Underground Utilities Separately</span>
            <span className="font-mono-tabular text-[11px]">
              {undergroundXRay ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleInteriorCutawayAll}
            className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg border transition-colors ${
              interiorCutawayAll
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <span>Cutaway All Building Interiors</span>
            <span className="font-mono-tabular text-[11px]">
              {interiorCutawayAll ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* 10 Layer Toggles */}
        <div>
          <h3 className="text-xs font-semibold text-slate-400 mb-2">
            Visibility Switcher (10 Layers)
          </h3>
          <div className="space-y-1">
            {LAYER_LABELS.map((item) => {
              const visible = layers[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onToggleLayer(item.key)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg border transition-colors ${
                    visible
                      ? 'bg-slate-900/90 border-slate-700/80 text-slate-100'
                      : 'bg-slate-950/60 border-slate-800/60 text-slate-500'
                  }`}
                >
                  <span>{item.label}</span>
                  {visible ? (
                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Infrastructure Component Details */}
        {selectedComp && (
          <div className="p-3.5 rounded-lg bg-[#0b1736] border border-cyan-400/35 space-y-2.5">
            <div>
              <div className="text-xs text-cyan-300 font-medium">Selected Infrastructure</div>
              <div className="text-sm font-semibold text-white mt-0.5">{selectedComp.name}</div>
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
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Status</span>
              <span className="text-amber-300 font-medium">{selectedComp.status}</span>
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
            Inspect Components in 3D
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
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {comp.lengthOrArea} {comp.hasInterior ? '· Interior Cutaway' : ''}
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
