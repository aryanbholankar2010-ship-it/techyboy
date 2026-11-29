import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, History } from 'lucide-react';
import { AuditLogEntry, PlotRecord, TownshipState } from '../types/township';
import { ExportFormat, exportTownshipReport, ReportKind } from '../utils/exports';

interface ReportsViewProps {
  state: TownshipState;
  selectedPlot: PlotRecord | null;
}

const REPORT_CARDS: { kind: ReportKind; title: string; description: string }[] = [
  {
    kind: 'master_plan',
    title: '1. Overall Master Plan Summary',
    description: 'Land reconciliation (7 acres / 3,04,920 sq.ft.), plot allocation, revenue vs cash collected, costs, and access status.',
  },
  {
    kind: 'plot_inventory',
    title: '2. Complete Plot Inventory Report',
    description: 'All plots with blocks, dimensions, areas, rates, asking prices, statuses, payment receipts, and adjacent roads.',
  },
  {
    kind: 'individual_plot',
    title: '3. Individual Plot Dossier',
    description: 'Detailed record for the chosen plot including agreed sale value, cash collected, receivables, survey ref & notes.',
  },
  {
    kind: 'available_plots',
    title: '4. Available Plots Report',
    description: 'Filtered schedule of unsold available plots with asking rates and dimensions.',
  },
  {
    kind: 'sold_plots',
    title: '5. Sold Plots & Payment Status Report',
    description: 'All Sold plots showing agreed sale values, actual payment receipts recorded, and outstanding receivables.',
  },
  {
    kind: 'reserved_plots',
    title: '6. Reserved Plots Report',
    description: 'Preliminary hold/reserved inventory and pipeline valuation (excluded from realized sales).',
  },
  {
    kind: 'financial_summary',
    title: '7. Financial Summary & Profit Analysis',
    description: 'Separated Potential Revenue, Realized Sales, Actual Cash Collected, Land Opportunity Value, Total Costs & ROI.',
  },
  {
    kind: 'expense_report',
    title: '8. Project Expense & Budget Report',
    description: 'All 17+ itemized budget allowances (Development, Financing & Taxes, Marketing, Contingency) and actual spent.',
  },
  {
    kind: 'infrastructure_report',
    title: '9. Infrastructure Engineering Report',
    description: 'Roads, stormwater & underground drainage, water, electricity, street lighting, Samrudhi Nagar gate, Mandir & costs.',
  },
  {
    kind: 'access_report',
    title: '10. Location & Legal Access Report',
    description: 'Road access verification status, route comparisons, required legal documentation, and KML/survey status.',
  },
  {
    kind: 'development_phase',
    title: '11. Development Phases & Milestones',
    description: 'All 5 project phases with planned vs actual dates, allocated budgets, completion %, and required documents.',
  },
];

export const ReportsView: React.FC<ReportsViewProps> = ({ state, selectedPlot }) => {
  const [chosenPlotId, setChosenPlotId] = useState<string>(
    selectedPlot?.id || state.plots[0]?.id || '',
  );
  const [lastExported, setLastExported] = useState<string | null>(null);
  const [auditFilter, setAuditFilter] = useState<'all' | AuditLogEntry['entityType']>('all');

  const targetPlot =
    state.plots.find((p) => p.id === chosenPlotId) || selectedPlot || state.plots[0];

  const filteredAudit = useMemo(() => {
    if (auditFilter === 'all') return state.auditLog;
    return state.auditLog.filter((a) => a.entityType === auditFilter);
  }, [state.auditLog, auditFilter]);

  const handleExport = (kind: ReportKind, format: ExportFormat) => {
    exportTownshipReport(kind, format, state, targetPlot);
    setLastExported(`${kind.replace(/_/g, ' ')} (${format.toUpperCase()})`);
  };

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 bg-[#050a18]">
      <div className="max-w-7xl mx-auto space-y-6 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-white">
              Reports, Exports & Audit History — {state.metadata.projectName}
            </h1>
            <p className="text-xs text-slate-400">
              All 11 reports export cleanly to PDF, Excel (.xlsx), and CSV with dates, assumptions, and preliminary disclaimers.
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

        {/* 11 Exportable Report Cards */}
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

        {/* Audit & Change History Log */}
        <section className="p-5 rounded-xl bg-[#0a132c] border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-cyan-400" />
              <h2 className="text-base font-semibold text-white">
                Audit & Change History ({filteredAudit.length})
              </h2>
            </div>
            <select
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value as 'all' | AuditLogEntry['entityType'])}
              className="px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-200"
            >
              <option value="all">All Change Types</option>
              <option value="Plot">Plot Edits</option>
              <option value="Payment">Payment Receipts</option>
              <option value="Budget">Budget & Land Value</option>
              <option value="Infrastructure">Infrastructure Options</option>
              <option value="Phase">Phase Milestones</option>
              <option value="Access">Access & Boundary</option>
            </select>
          </div>

          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 px-2 font-medium">Timestamp</th>
                  <th className="py-2 px-2 font-medium">Type</th>
                  <th className="py-2 px-2 font-medium">Target</th>
                  <th className="py-2 px-2 font-medium">Previous → New</th>
                  <th className="py-2 px-2 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredAudit.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-900/40">
                    <td className="py-2 px-2 font-mono-tabular text-slate-400 whitespace-nowrap">
                      {entry.timestamp}
                    </td>
                    <td className="py-2 px-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-cyan-500/15 text-cyan-300">
                        {entry.entityType}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-slate-200 font-medium">{entry.entityLabel}</td>
                    <td className="py-2 px-2 font-mono-tabular text-amber-200">
                      {entry.previousValue} → {entry.newValue}
                    </td>
                    <td className="py-2 px-2 text-slate-300">{entry.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
