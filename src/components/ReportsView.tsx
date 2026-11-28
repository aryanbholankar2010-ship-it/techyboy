import React, { useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { PlotRecord, TownshipState } from '../types/township';
import { ExportFormat, exportTownshipReport, ReportKind } from '../utils/exports';

interface ReportsViewProps {
  state: TownshipState;
  selectedPlot: PlotRecord | null;
}

const REPORT_CARDS: { kind: ReportKind; title: string; description: string }[] = [
  {
    kind: 'master_plan',
    title: 'Complete Project Master Plan',
    description: 'Land metrics (7 acres / 304,920 sq.ft.), saleable ratio, inventory summary, revenue, budget, and road access status.',
  },
  {
    kind: 'plot_inventory',
    title: 'Plot Inventory Report',
    description: 'Complete plot & commercial unit schedule with unit types, dimensions, areas, rates, asking prices, statuses, and phases.',
  },
  {
    kind: 'individual_plot',
    title: 'Individual Plot Information',
    description: 'Detailed dossier for the currently selected plot (or Plot 001 if none selected) including realized status.',
  },
  {
    kind: 'project_budget',
    title: 'Project Budget Report',
    description: 'Itemized development budget allowances, actual expenses incurred, remaining balance, and cost per sq.ft.',
  },
  {
    kind: 'revenue_profit',
    title: 'Revenue & Profit Report',
    description: 'Separated Actual Collected Revenue (Sold only), Reserved Pipeline, Remaining Inventory, Net Profit, and ROI.',
  },
  {
    kind: 'infrastructure_cost',
    title: 'Infrastructure Cost Report',
    description: 'Roads, Entrance Gate, Central Park, Clubhouse, Hindu Mandir, Drainage, Water, Electricity, and Boundary costs.',
  },
  {
    kind: 'development_progress',
    title: 'Development Progress Report',
    description: 'Phase-by-phase completion percentages, allocated budgets, expenses, and plot assignments.',
  },
];

export const ReportsView: React.FC<ReportsViewProps> = ({ state, selectedPlot }) => {
  const [chosenPlotId, setChosenPlotId] = useState<string>(
    selectedPlot?.id || state.plots[0]?.id || '',
  );
  const [lastExported, setLastExported] = useState<string | null>(null);

  const targetPlot =
    state.plots.find((p) => p.id === chosenPlotId) || selectedPlot || state.plots[0];

  const handleExport = (kind: ReportKind, format: ExportFormat) => {
    exportTownshipReport(kind, format, state, targetPlot);
    setLastExported(`${kind.replace(/_/g, ' ')} (${format.toUpperCase()})`);
  };

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 bg-[#050a18]">
      <div className="max-w-6xl mx-auto space-y-5 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-white">
              Reports & Exports — {state.metadata.projectName}
            </h1>
            <p className="text-xs text-slate-400">
              All exports stamp the project title and preliminary planning disclaimer automatically.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Individual Plot Dossier:</span>
            <select
              value={chosenPlotId}
              onChange={(e) => setChosenPlotId(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-cyan-300 font-mono-tabular"
            >
              {state.plots.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        {lastExported && (
          <div className="px-4 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
            Downloaded {lastExported}.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {REPORT_CARDS.map((card) => (
            <div
              key={card.kind}
              className="p-4 rounded-xl bg-[#0a132c] border border-slate-800 flex flex-col justify-between space-y-4"
            >
              <div>
                <h2 className="text-sm font-semibold text-white">{card.title}</h2>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  {card.description}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => handleExport(card.kind, 'pdf')}
                  className="flex items-center justify-center gap-1 py-2 px-2 text-xs font-medium bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/30 rounded-lg transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport(card.kind, 'xlsx')}
                  className="flex items-center justify-center gap-1 py-2 px-2 text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-400/30 rounded-lg transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport(card.kind, 'csv')}
                  className="flex items-center justify-center gap-1 py-2 px-2 text-xs font-medium bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/30 rounded-lg transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
