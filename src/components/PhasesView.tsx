import React from 'react';
import { DevelopmentPhase, PlotRecord } from '../types/township';
import { formatINRCompact } from '../utils/financials';

interface PhasesViewProps {
  phases: DevelopmentPhase[];
  plots: PlotRecord[];
  onUpdatePhase: (id: string, patch: Partial<DevelopmentPhase>) => void;
}

export const PhasesView: React.FC<PhasesViewProps> = ({
  phases,
  plots,
  onUpdatePhase,
}) => {
  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 bg-[#050a18]">
      <div className="max-w-6xl mx-auto space-y-5 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-white">Development Phases</h1>
            <p className="text-xs text-slate-400">
              Project-management staging for land preparation, trunk infrastructure, and plotted sectors. Does not authorize plot sales before statutory approvals.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {phases.map((ph) => {
            const phasePlots = plots.filter((p) => p.phaseId === ph.id);
            const potentialRevenue = phasePlots
              .filter((p) => p.status !== 'blocked')
              .reduce((sum, p) => sum + p.areaSqFt * p.pricePerSqFt, 0);

            return (
              <div
                key={ph.id}
                className="p-5 rounded-xl bg-[#0a132c] border border-slate-800 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-white">{ph.name}</h2>
                    <p className="text-xs text-slate-400 mt-0.5">{ph.subtitle}</p>
                  </div>
                  <select
                    value={ph.status}
                    onChange={(e) =>
                      onUpdatePhase(ph.id, {
                        status: e.target.value as DevelopmentPhase['status'],
                      })
                    }
                    className="px-2.5 py-1 text-xs bg-slate-900 border border-slate-700 rounded-lg text-cyan-200"
                  >
                    <option value="Not Started">Not Started</option>
                    <option value="Preliminary Planning">Preliminary Planning</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>

                {/* Progress Slider */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-400">Estimated Completion</span>
                    <span className="font-mono-tabular text-cyan-300 font-semibold">
                      {ph.completionPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={ph.completionPct}
                    onChange={(e) =>
                      onUpdatePhase(ph.id, { completionPct: Number(e.target.value) })
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">Allocated Budget (₹ Lakhs)</label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={ph.budgetLakhs}
                      onChange={(e) =>
                        onUpdatePhase(ph.id, {
                          budgetLakhs: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 font-mono-tabular bg-slate-950 border border-slate-800 rounded text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Expenses Incurred (₹ Lakhs)</label>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={ph.expensesLakhs}
                      onChange={(e) =>
                        onUpdatePhase(ph.id, {
                          expensesLakhs: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 font-mono-tabular bg-slate-950 border border-slate-800 rounded text-emerald-300"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-400">Plots in Phase</span>
                    <div className="text-sm font-semibold font-mono-tabular text-white">
                      {phasePlots.length} Plots
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Revenue Potential (Hypothetical)</span>
                    <div className="text-sm font-semibold font-mono-tabular text-cyan-300">
                      {formatINRCompact(potentialRevenue)}
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">{ph.notes}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
