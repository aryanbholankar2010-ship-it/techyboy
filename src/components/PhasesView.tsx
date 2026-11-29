import React from 'react';
import { Calendar, FileText } from 'lucide-react';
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
            <h1 className="text-lg font-semibold text-white">
              Development Phases & Milestone Management (5 Phases)
            </h1>
            <p className="text-xs text-slate-400">
              Track planned vs. actual dates, phase budgets, expenses, completion percentages, and regulatory documents. Does not authorize plot sales prior to statutory approvals.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
                    className="px-2.5 py-1 text-xs bg-slate-900 border border-slate-700 rounded-lg text-cyan-200 shrink-0"
                  >
                    <option value="Not Started">Not Started</option>
                    <option value="Preliminary Planning">Preliminary Planning</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>

                {/* Planned & Actual Dates */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div>
                    <label className="flex items-center gap-1 text-slate-400 mb-1">
                      <Calendar className="w-3 h-3" /> Planned Start
                    </label>
                    <input
                      type="date"
                      value={ph.plannedStartDate}
                      onChange={(e) =>
                        onUpdatePhase(ph.id, { plannedStartDate: e.target.value })
                      }
                      className="w-full px-2 py-1 font-mono-tabular bg-slate-950 border border-slate-800 rounded text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Planned End</label>
                    <input
                      type="date"
                      value={ph.plannedCompletionDate}
                      onChange={(e) =>
                        onUpdatePhase(ph.id, { plannedCompletionDate: e.target.value })
                      }
                      className="w-full px-2 py-1 font-mono-tabular bg-slate-950 border border-slate-800 rounded text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Actual Start</label>
                    <input
                      type="date"
                      value={ph.actualStartDate}
                      onChange={(e) =>
                        onUpdatePhase(ph.id, { actualStartDate: e.target.value })
                      }
                      className="w-full px-2 py-1 font-mono-tabular bg-slate-950 border border-slate-800 rounded text-cyan-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Actual End</label>
                    <input
                      type="date"
                      value={ph.actualCompletionDate}
                      onChange={(e) =>
                        onUpdatePhase(ph.id, { actualCompletionDate: e.target.value })
                      }
                      className="w-full px-2 py-1 font-mono-tabular bg-slate-950 border border-slate-800 rounded text-emerald-300"
                    />
                  </div>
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

                {/* Supporting Documents & Notes */}
                <div className="space-y-2 text-xs">
                  <div>
                    <label className="flex items-center gap-1.5 text-slate-400 mb-1">
                      <FileText className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Supporting Documents & Status</span>
                    </label>
                    <input
                      type="text"
                      value={ph.documents}
                      onChange={(e) => onUpdatePhase(ph.id, { documents: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Phase Notes</label>
                    <textarea
                      rows={2}
                      value={ph.notes}
                      onChange={(e) => onUpdatePhase(ph.id, { notes: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded text-slate-300 resize-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-400">Assigned Plots</span>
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
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
