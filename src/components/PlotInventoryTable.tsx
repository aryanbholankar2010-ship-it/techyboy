import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Search } from 'lucide-react';
import { PlotBuildingType, PlotRecord, PlotStatus } from '../types/township';
import { formatINRFull, getPlotPaymentSummary } from '../utils/financials';
import { PlotAuditMeta } from './PlotInspectorDrawer';

interface PlotInventoryTableProps {
  plots: PlotRecord[];
  onUpdatePlot: (plotId: string, patch: Partial<PlotRecord>, auditMeta?: PlotAuditMeta) => void;
  onInspectIn3D: (plotId: string) => void;
}

type AreaRangeFilter = 'all' | 'lt1200' | '1200to1600' | 'gt1600';
type PriceRangeFilter = 'all' | 'lt15L' | '15to20L' | 'gt20L';
type PaymentStatusFilter = 'all' | 'Paid' | 'Partial' | 'Unpaid' | 'Not Applicable';

export const PlotInventoryTable: React.FC<PlotInventoryTableProps> = ({
  plots,
  onUpdatePlot,
  onInspectIn3D,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PlotStatus>('all');
  const [blockFilter, setBlockFilter] = useState<'all' | 'A' | 'B' | 'C' | 'D'>('all');
  const [areaFilter, setAreaFilter] = useState<AreaRangeFilter>('all');
  const [priceFilter, setPriceFilter] = useState<PriceRangeFilter>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatusFilter>('all');
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    plotId: string;
    label: string;
    from: PlotStatus;
    to: PlotStatus;
    askingTotal: number;
    existingAgreed: number | null;
  } | null>(null);

  const filteredPlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plots.filter((p) => {
      const pay = getPlotPaymentSummary(p);
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (blockFilter !== 'all' && p.block !== blockFilter) return false;
      if (paymentFilter !== 'all' && pay.paymentStatus !== paymentFilter) return false;

      if (areaFilter === 'lt1200' && p.areaSqFt >= 1200) return false;
      if (areaFilter === '1200to1600' && (p.areaSqFt < 1200 || p.areaSqFt > 1600)) return false;
      if (areaFilter === 'gt1600' && p.areaSqFt <= 1600) return false;

      if (priceFilter === 'lt15L' && pay.askingTotal >= 1500000) return false;
      if (priceFilter === '15to20L' && (pay.askingTotal < 1500000 || pay.askingTotal > 2000000)) {
        return false;
      }
      if (priceFilter === 'gt20L' && pay.askingTotal <= 2000000) return false;

      if (
        q &&
        !p.plotNumber.toLowerCase().includes(q) &&
        !p.label.toLowerCase().includes(q) &&
        !p.roadAccessLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [plots, search, statusFilter, blockFilter, areaFilter, priceFilter, paymentFilter]);

  const handleTypeChange = (plotId: string, bt: PlotBuildingType) => {
    const floors: 1 | 2 | 3 = bt === '3bhk-3floor' ? 3 : bt === '2bhk-2floor' ? 2 : 1;
    onUpdatePlot(plotId, { buildingType: bt, floors });
  };

  const confirmTableStatusChange = () => {
    if (!pendingStatusChange) return;
    const { plotId, label, from, to, askingTotal, existingAgreed } = pendingStatusChange;
    const nextAgreed =
      to === 'sold'
        ? existingAgreed ?? askingTotal
        : to === 'available' || to === 'blocked'
          ? null
          : existingAgreed;

    onUpdatePlot(
      plotId,
      {
        status: to,
        agreedSaleValue: nextAgreed,
        lastUpdated: new Date().toISOString().slice(0, 10),
      },
      {
        entityType: 'Plot',
        previousValue: from.toUpperCase(),
        newValue: to.toUpperCase(),
        description: `Status updated for ${label} in inventory table.`,
      },
    );
    setPendingStatusChange(null);
  };

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 bg-[#050a18]">
      <div className="max-w-7xl mx-auto space-y-4 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-white">
              Plot Inventory & Explorer ({filteredPlots.length} of {plots.length} units)
            </h1>
            <p className="text-xs text-slate-400">
              Filter by status, block, area, price, or payment receipts. Changing status does not auto-credit payment receipts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Plot 024 / road..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | PlotStatus)}
              className="px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-200"
            >
              <option value="all">All Statuses</option>
              <option value="available">Available</option>
              <option value="sold">Sold</option>
              <option value="reserved">Reserved</option>
              <option value="blocked">Blocked</option>
            </select>

            <select
              value={blockFilter}
              onChange={(e) => setBlockFilter(e.target.value as 'all' | 'A' | 'B' | 'C' | 'D')}
              className="px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-200"
            >
              <option value="all">All Blocks</option>
              <option value="A">Block A (SW)</option>
              <option value="B">Block B (NW)</option>
              <option value="C">Block C (NE)</option>
              <option value="D">Block D (SE)</option>
            </select>

            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value as AreaRangeFilter)}
              className="px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-200"
            >
              <option value="all">All Areas</option>
              <option value="lt1200">&lt; 1,200 sq.ft.</option>
              <option value="1200to1600">1,200 – 1,600 sq.ft.</option>
              <option value="gt1600">&gt; 1,600 sq.ft.</option>
            </select>

            <select
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as PriceRangeFilter)}
              className="px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-200"
            >
              <option value="all">All Prices</option>
              <option value="lt15L">&lt; ₹15 Lakh</option>
              <option value="15to20L">₹15L – ₹20L</option>
              <option value="gt20L">&gt; ₹20 Lakh</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as PaymentStatusFilter)}
              className="px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-200"
            >
              <option value="all">All Payment Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Not Applicable">Not Applicable</option>
            </select>
          </div>
        </div>

        {pendingStatusChange && (
          <div className="px-4 py-2.5 rounded-lg bg-amber-500/15 border border-amber-400/50 text-xs flex flex-wrap items-center justify-between gap-2">
            <span className="text-amber-100">
              Confirm status change for <strong>{pendingStatusChange.label}</strong> from{' '}
              <span className="uppercase">{pendingStatusChange.from}</span> to{' '}
              <span className="uppercase font-semibold">{pendingStatusChange.to}</span>? (Payment receipts must still be recorded separately.)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={confirmTableStatusChange}
                className="px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold"
              >
                Confirm Change
              </button>
              <button
                type="button"
                onClick={() => setPendingStatusChange(null)}
                className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="rounded-xl bg-[#0a132c] border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0d193a] text-slate-400">
                  <th className="py-2.5 px-3 font-medium">Plot</th>
                  <th className="py-2.5 px-3 font-medium">Block & Facing</th>
                  <th className="py-2.5 px-3 font-medium">Area (sq.ft.)</th>
                  <th className="py-2.5 px-3 font-medium">Rate (₹/sq.ft.)</th>
                  <th className="py-2.5 px-3 font-medium">Asking Price</th>
                  <th className="py-2.5 px-3 font-medium">Cash Recd</th>
                  <th className="py-2.5 px-3 font-medium">Payment</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium">Unit Concept</th>
                  <th className="py-2.5 px-3 font-medium text-right">3D View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredPlots.map((p) => {
                  const pay = getPlotPaymentSummary(p);
                  return (
                    <tr key={p.id} className="hover:bg-slate-900/50">
                      <td className="py-2 px-3 font-semibold font-mono-tabular text-cyan-300">
                        <div>{p.label}</div>
                        <div className="text-[10px] font-sans text-slate-400 font-normal">
                          {p.plotType}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-slate-300">
                        <div>Block {p.block} · {p.facing}</div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[160px]">
                          {p.roadAccessLabel}
                        </div>
                      </td>
                      <td className="py-2 px-3 font-mono-tabular text-slate-200">
                        {p.areaSqFt.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 px-3">
                        <RateCellInput
                          value={p.pricePerSqFt}
                          onCommit={(nextRate) => {
                            if (nextRate === p.pricePerSqFt) return;
                            const today = new Date().toISOString().slice(0, 10);
                            onUpdatePlot(
                              p.id,
                              {
                                pricePerSqFt: nextRate,
                                priceHistory: [
                                  {
                                    date: today,
                                    oldRate: p.pricePerSqFt,
                                    newRate: nextRate,
                                    note: 'Updated in inventory table',
                                  },
                                  ...(p.priceHistory || []),
                                ],
                                lastUpdated: today,
                              },
                              {
                                entityType: 'Plot',
                                previousValue: `₹${p.pricePerSqFt}/sq.ft.`,
                                newValue: `₹${nextRate}/sq.ft.`,
                                description: `Updated asking rate for ${p.label} in inventory table.`,
                              },
                            );
                          }}
                        />
                      </td>
                      <td className="py-2 px-3 font-mono-tabular text-white">
                        {formatINRFull(pay.askingTotal)}
                      </td>
                      <td className="py-2 px-3 font-mono-tabular text-emerald-300">
                        {formatINRFull(pay.amountReceived)}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            pay.paymentStatus === 'Paid'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : pay.paymentStatus === 'Partial'
                                ? 'bg-amber-500/20 text-amber-300'
                                : pay.paymentStatus === 'Unpaid'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {pay.paymentStatus}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={p.status}
                          onChange={(e) => {
                            const next = e.target.value as PlotStatus;
                            if (next !== p.status) {
                              setPendingStatusChange({
                                plotId: p.id,
                                label: p.label,
                                from: p.status,
                                to: next,
                                askingTotal: pay.askingTotal,
                                existingAgreed: p.agreedSaleValue,
                              });
                            }
                          }}
                          className={`px-2 py-1 rounded border text-xs font-medium bg-slate-950 ${
                            p.status === 'available'
                              ? 'border-blue-500/60 text-blue-300'
                              : p.status === 'sold'
                                ? 'border-emerald-500/60 text-emerald-300'
                                : p.status === 'reserved'
                                  ? 'border-amber-500/60 text-amber-300'
                                  : 'border-rose-500/60 text-rose-300'
                          }`}
                        >
                          <option value="available">Available</option>
                          <option value="sold">Sold</option>
                          <option value="reserved">Reserved</option>
                          <option value="blocked">Blocked</option>
                        </select>
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={p.buildingType}
                          onChange={(e) =>
                            handleTypeChange(p.id, e.target.value as PlotBuildingType)
                          }
                          className="px-2 py-1 rounded border border-slate-700 bg-slate-950 text-[11px] text-slate-300"
                        >
                          <option value="commercial-store">Commercial Store</option>
                          <option value="2bhk-1floor">2 BHK (1 Floor)</option>
                          <option value="3bhk-1floor">3 BHK (1 Floor)</option>
                          <option value="2bhk-2floor">2 BHK (2 Floors)</option>
                          <option value="3bhk-3floor">3 BHK (3 Floors)</option>
                        </select>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectIn3D(p.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/35 rounded-md transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect 3D</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

const RateCellInput: React.FC<{
  value: number;
  onCommit: (nextRate: number) => void;
}> = ({ value, onCommit }) => {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const parsed = Math.round(Number(draft));
    if (!Number.isFinite(parsed) || parsed < 100) {
      setDraft(String(value));
      return;
    }
    setDraft(String(parsed));
    onCommit(parsed);
  };

  return (
    <input
      type="number"
      min={100}
      step={50}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          (e.currentTarget as HTMLInputElement).blur();
        }
      }}
      className="w-20 px-2 py-1 text-right font-mono-tabular bg-slate-950 border border-slate-800 rounded text-white focus:outline-none focus:border-cyan-400"
    />
  );
};
