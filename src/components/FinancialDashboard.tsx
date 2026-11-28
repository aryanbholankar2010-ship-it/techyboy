import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BudgetCategory, TownshipState } from '../types/township';
import {
  computeFinancialSummary,
  formatINRCompact,
  formatINRFull,
} from '../utils/financials';

interface FinancialDashboardProps {
  state: TownshipState;
  onApplyPriceAll: (pricePerSqFt: number, onlyUnsold: boolean) => void;
  onUpdateBudgetItem: (id: string, patch: Partial<BudgetCategory>) => void;
  onAddBudgetItem: (item: Omit<BudgetCategory, 'id'>) => void;
  onDeleteBudgetItem: (id: string) => void;
}

const SCENARIOS = [
  { id: 'conservative', name: 'Conservative', rate: 800 },
  { id: 'moderate', name: 'Moderate', rate: 1000 },
  { id: 'optimistic', name: 'Optimistic', rate: 1200 },
  { id: 'premium', name: 'Premium', rate: 1500 },
];

export const FinancialDashboard: React.FC<FinancialDashboardProps> = ({
  state,
  onApplyPriceAll,
  onUpdateBudgetItem,
  onAddBudgetItem,
  onDeleteBudgetItem,
}) => {
  const fin = useMemo(() => computeFinancialSummary(state), [state]);
  const [simRate, setSimRate] = useState<number>(Math.round(fin.avgPricePerSqFt) || 1000);
  const [newCatName, setNewCatName] = useState('');
  const [newCatEst, setNewCatEst] = useState('5');
  const [newCatSpent, setNewCatSpent] = useState('0');
  const [newCatNotes, setNewCatNotes] = useState('');

  // Scenario simulation dataset (recalculates live when budget or plot areas change)
  const scenarioChartData = useMemo(() => {
    const activeSaleableSqFt =
      fin.soldAreaSqFt + fin.reservedAreaSqFt + fin.availableAreaSqFt;
    const budgetCr = fin.totalEstimatedBudget / 10000000;
    return SCENARIOS.map((sc) => {
      const potentialRevCr = (activeSaleableSqFt * sc.rate) / 10000000;
      const netProfitCr = potentialRevCr - budgetCr;
      const roi =
        fin.totalEstimatedBudget > 0
          ? ((activeSaleableSqFt * sc.rate - fin.totalEstimatedBudget) /
              fin.totalEstimatedBudget) *
            100
          : 0;
      return {
        name: `${sc.name} (₹${sc.rate})`,
        rate: sc.rate,
        PotentialRevenueCr: Number(potentialRevCr.toFixed(2)),
        BudgetCr: Number(budgetCr.toFixed(2)),
        NetProfitCr: Number(netProfitCr.toFixed(2)),
        roi: Number(roi.toFixed(1)),
      };
    });
  }, [fin]);

  const budgetChartData = useMemo(
    () =>
      state.budget.map((b) => ({
        name: b.name.length > 16 ? `${b.name.slice(0, 15)}…` : b.name,
        Estimated: b.estimatedLakhs,
        ActualSpent: b.actualSpentLakhs,
      })),
    [state.budget],
  );

  // Instant hypothetical preview at simRate
  const simActiveSqFt = fin.soldAreaSqFt + fin.reservedAreaSqFt + fin.availableAreaSqFt;
  const simGrossPotential = simActiveSqFt * simRate;
  const simNetProfit = simGrossPotential - fin.totalEstimatedBudget;
  const simRoi =
    fin.totalEstimatedBudget > 0 ? (simNetProfit / fin.totalEstimatedBudget) * 100 : 0;

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    onAddBudgetItem({
      name: newCatName.trim(),
      estimatedLakhs: Math.max(0, Number(newCatEst) || 0),
      actualSpentLakhs: Math.max(0, Number(newCatSpent) || 0),
      notes: newCatNotes.trim() || 'Custom expense category',
      isCustom: true,
    });
    setNewCatName('');
    setNewCatEst('5');
    setNewCatSpent('0');
    setNewCatNotes('');
  };

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 space-y-6 bg-[#050a18]">
      <div className="max-w-7xl mx-auto space-y-6 pb-12">
        {/* Top Disclaimer Strip */}
        <div className="px-4 py-2.5 rounded-lg bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            Preliminary Financial Model: Unsold & reserved plots are never counted in Actual Collected Revenue. All rates and budgets are editable planning assumptions.
          </span>
          <span className="font-mono-tabular text-amber-300">
            Land: {state.metadata.totalAcres} Acres ({fin.totalLandSqFt.toLocaleString('en-IN')} sq.ft.)
          </span>
        </div>

        {/* Land & Inventory KPI Row */}
        <section aria-label="Land and plot inventory summary" className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <KpiCard
            label="Total Land Area"
            value={`${state.metadata.totalAcres} Acres`}
            sub={`${fin.totalLandSqFt.toLocaleString('en-IN')} sq.ft.`}
          />
          <KpiCard
            label="Saleable / Non-Saleable"
            value={`${fin.saleablePct.toFixed(1)}%`}
            sub={`${fin.saleableAreaSqFt.toLocaleString('en-IN')} / ${fin.nonSaleableAreaSqFt.toLocaleString('en-IN')} sq.ft.`}
          />
          <KpiCard
            label="Plot Inventory"
            value={`${fin.totalPlots} Plots`}
            sub={`Avail ${fin.availableCount} · Sold ${fin.soldCount} · Res ${fin.reservedCount} · Blk ${fin.blockedCount}`}
          />
          <KpiCard
            label="Remaining Saleable Area"
            value={`${fin.remainingSaleableAreaSqFt.toLocaleString('en-IN')} sq.ft.`}
            sub={`Avg rate ₹${Math.round(fin.avgPricePerSqFt)}/sq.ft.`}
          />
          <KpiCard
            label="Development Cost / Plot"
            value={formatINRCompact(fin.costPerPlot)}
            sub={`₹${Math.round(fin.costPerSaleableSqFt)} / saleable sq.ft.`}
          />
        </section>

        {/* Revenue vs Expense vs Profit Separation */}
        <section aria-label="Revenue and profit separation" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#0a132c] border border-emerald-500/35">
            <div className="text-xs text-emerald-300 font-medium">Actual Collected Revenue (Sold Plots Only)</div>
            <div className="text-2xl font-bold font-mono-tabular text-white mt-1">
              {formatINRCompact(fin.actualCollectedRevenue)}
            </div>
            <div className="text-xs text-slate-400 mt-1 font-mono-tabular">
              {fin.soldCount} sold plots · {fin.soldAreaSqFt.toLocaleString('en-IN')} sq.ft.
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0a132c] border border-cyan-500/30">
            <div className="text-xs text-cyan-300 font-medium">Total Potential Revenue (Excl. Blocked)</div>
            <div className="text-2xl font-bold font-mono-tabular text-white mt-1">
              {formatINRCompact(fin.totalPotentialRevenue)}
            </div>
            <div className="text-xs text-slate-400 mt-1 font-mono-tabular">
              Remaining inventory: {formatINRCompact(fin.remainingInventoryValue)} · Reserved: {formatINRCompact(fin.reservedPipelineRevenue)}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0a132c] border border-slate-700">
            <div className="text-xs text-slate-300 font-medium">Estimated Budget vs Actual Spent</div>
            <div className="text-2xl font-bold font-mono-tabular text-white mt-1">
              {formatINRCompact(fin.totalEstimatedBudget)}
            </div>
            <div className="text-xs text-slate-400 mt-1 font-mono-tabular">
              Spent: {formatINRCompact(fin.totalActualSpent)} · Remaining: {formatINRCompact(fin.remainingBudget)}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0a132c] border border-blue-500/35">
            <div className="text-xs text-blue-300 font-medium">Estimated Net Profit & ROI</div>
            <div className={`text-2xl font-bold font-mono-tabular mt-1 ${fin.estimatedNetProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {formatINRCompact(fin.estimatedNetProfit)}
            </div>
            <div className="text-xs text-slate-400 mt-1 font-mono-tabular">
              Est. ROI: {fin.estimatedRoiPct.toFixed(1)}% · Realized Net: {formatINRCompact(fin.realizedNetProfit)}
            </div>
          </div>
        </section>

        {/* Selling Price & Profit Simulator */}
        <section className="p-5 rounded-xl bg-[#0a132c] border border-cyan-500/25 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Selling Price & Profit Simulator
              </h2>
              <p className="text-xs text-slate-400">
                Hypothetical price assumptions (not verified Jalgaon market prices). Adjust rate to preview or apply to plots.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setSimRate(sc.rate)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    simRate === sc.rate
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {sc.name} (₹{sc.rate})
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Simulated Rate (₹ / sq. ft.)</span>
                <input
                  type="number"
                  min={200}
                  max={10000}
                  step={50}
                  value={simRate}
                  onChange={(e) => setSimRate(Math.max(200, Number(e.target.value) || 200))}
                  className="w-28 px-2.5 py-1 text-right font-mono-tabular bg-slate-950 border border-slate-700 rounded text-cyan-300"
                />
              </div>
              <input
                type="range"
                min={500}
                max={2500}
                step={25}
                value={simRate}
                onChange={(e) => setSimRate(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onApplyPriceAll(simRate, true)}
                  className="px-3 py-1.5 text-xs font-medium bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-lg transition-colors"
                >
                  Apply ₹{simRate}/sq.ft. to Unsold Plots
                </button>
                <button
                  type="button"
                  onClick={() => onApplyPriceAll(simRate, false)}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg transition-colors"
                >
                  Apply to All Plots
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
                <div className="text-[11px] text-slate-400">Simulated Potential</div>
                <div className="text-sm font-semibold font-mono-tabular text-white mt-0.5">
                  {formatINRCompact(simGrossPotential)}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
                <div className="text-[11px] text-slate-400">Simulated Net Profit</div>
                <div className={`text-sm font-semibold font-mono-tabular mt-0.5 ${simNetProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {formatINRCompact(simNetProfit)}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
                <div className="text-[11px] text-slate-400">Simulated ROI</div>
                <div className="text-sm font-semibold font-mono-tabular text-cyan-300 mt-0.5">
                  {simRoi.toFixed(1)}%
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
                <div className="text-[11px] text-slate-400">Avg Profit / Plot</div>
                <div className="text-sm font-semibold font-mono-tabular text-white mt-0.5">
                  {formatINRCompact(
                    fin.totalPlots - fin.blockedCount > 0
                      ? simNetProfit / (fin.totalPlots - fin.blockedCount)
                      : 0,
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Recharts Financial Visualizations */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-[#0a132c] border border-slate-800">
            <h3 className="text-sm font-semibold text-white mb-1">
              Scenario Revenue, Budget & Net Profit (₹ Crore)
            </h3>
            <p className="text-xs text-slate-400 mb-3">
              Compares hypothetical ₹800–₹1,500/sq.ft. pricing against current editable budget.
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scenarioChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#070f24',
                      borderColor: '#334155',
                      color: '#f1f5f9',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="PotentialRevenueCr" name="Potential Rev (Cr)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="BudgetCr" name="Budget (Cr)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="NetProfitCr" name="Net Profit (Cr)" fill="#22c55e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0a132c] border border-slate-800">
            <h3 className="text-sm font-semibold text-white mb-1">
              Development Budget Breakdown (₹ Lakhs)
            </h3>
            <p className="text-xs text-slate-400 mb-3">
              Estimated planning allowance vs actual expenditure recorded per category.
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={budgetChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 10 }} interval={0} angle={-22} textAnchor="end" height={54} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#070f24',
                      borderColor: '#334155',
                      color: '#f1f5f9',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Estimated" name="Estimated (₹L)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="ActualSpent" name="Actual Spent (₹L)" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Editable Budget Management Table */}
        <section className="p-5 rounded-xl bg-[#0a132c] border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Editable Project Budget Management
              </h2>
              <p className="text-xs text-slate-400">
                Planning allowances in ₹ Lakhs (1 Lakh = ₹1,00,000). Edit, add, or remove categories; totals & ROI update immediately.
              </p>
            </div>
            <div className="text-xs font-mono-tabular text-cyan-300">
              Total: {formatINRFull(fin.totalEstimatedBudget)} ({(fin.totalEstimatedBudget / 100000).toFixed(2)} Lakhs)
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 px-2 font-medium">Expense Category</th>
                  <th className="py-2.5 px-2 font-medium">Estimated (₹ Lakhs)</th>
                  <th className="py-2.5 px-2 font-medium">Actual Spent (₹ Lakhs)</th>
                  <th className="py-2.5 px-2 font-medium">Remaining (₹ Lakhs)</th>
                  <th className="py-2.5 px-2 font-medium">Notes</th>
                  <th className="py-2.5 px-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {state.budget.map((item) => {
                  const rem = Math.max(0, item.estimatedLakhs - item.actualSpentLakhs);
                  return (
                    <tr key={item.id} className="hover:bg-slate-900/40">
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => onUpdateBudgetItem(item.id, { name: e.target.value })}
                          className="w-44 px-2 py-1 bg-slate-950/70 border border-slate-800 rounded text-slate-100 focus:outline-none focus:border-cyan-400"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={item.estimatedLakhs}
                          onChange={(e) =>
                            onUpdateBudgetItem(item.id, {
                              estimatedLakhs: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-24 px-2 py-1 text-right font-mono-tabular bg-slate-950/70 border border-slate-800 rounded text-cyan-300 focus:outline-none focus:border-cyan-400"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={item.actualSpentLakhs}
                          onChange={(e) =>
                            onUpdateBudgetItem(item.id, {
                              actualSpentLakhs: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-24 px-2 py-1 text-right font-mono-tabular bg-slate-950/70 border border-slate-800 rounded text-emerald-300 focus:outline-none focus:border-cyan-400"
                        />
                      </td>
                      <td className="py-2 px-2 font-mono-tabular text-slate-300">
                        ₹{rem.toFixed(2)} L
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={item.notes}
                          onChange={(e) => onUpdateBudgetItem(item.id, { notes: e.target.value })}
                          className="w-full min-w-[180px] px-2 py-1 bg-slate-950/70 border border-slate-800 rounded text-slate-300 focus:outline-none focus:border-cyan-400"
                        />
                      </td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteBudgetItem(item.id)}
                          title="Delete budget category"
                          className="p-1.5 text-slate-400 hover:text-rose-400 rounded hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Add New Expense Category */}
          <form onSubmit={handleAddCategory} className="pt-3 border-t border-slate-800 flex flex-wrap items-end gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">New Category</label>
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g. Rainwater Harvesting"
                className="w-48 px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Est. (₹ Lakhs)</label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={newCatEst}
                onChange={(e) => setNewCatEst(e.target.value)}
                className="w-24 px-2.5 py-1.5 text-xs font-mono-tabular bg-slate-950 border border-slate-700 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Spent (₹ Lakhs)</label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={newCatSpent}
                onChange={(e) => setNewCatSpent(e.target.value)}
                className="w-24 px-2.5 py-1.5 text-xs font-mono-tabular bg-slate-950 border border-slate-700 rounded-lg text-white"
              />
            </div>
            <div className="flex-1 min-w-[180px]">
              <label className="block text-[11px] text-slate-400 mb-1">Notes</label>
              <input
                type="text"
                value={newCatNotes}
                onChange={(e) => setNewCatNotes(e.target.value)}
                placeholder="Scope or remarks"
                className="w-full px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 rounded-lg text-white"
              />
            </div>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Category</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};

const KpiCard: React.FC<{ label: string; value: string; sub: string }> = ({
  label,
  value,
  sub,
}) => (
  <div className="p-3.5 rounded-xl bg-[#0a132c] border border-slate-800">
    <div className="text-[11px] text-slate-400">{label}</div>
    <div className="text-lg font-bold font-mono-tabular text-white mt-0.5">{value}</div>
    <div className="text-[11px] text-slate-400 mt-0.5 truncate">{sub}</div>
  </div>
);
