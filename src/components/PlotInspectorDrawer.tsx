import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  Crosshair,
  Download,
  GitCompare,
  History,
  IndianRupee,
  Layers,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { BUILDING_TYPE_LABELS } from '../data/initialTownshipData';
import {
  PaymentReceipt,
  PlotBuildingType,
  PlotRecord,
  PlotStatus,
  TownshipViewMode,
} from '../types/township';
import {
  formatINRCompact,
  formatINRFull,
  getPlotPaymentSummary,
} from '../utils/financials';

export interface PlotAuditMeta {
  description: string;
  previousValue?: string;
  newValue?: string;
  entityType?: 'Plot' | 'Payment';
}

interface PlotInspectorDrawerProps {
  plot: PlotRecord;
  allPlots: PlotRecord[];
  viewMode: TownshipViewMode;
  showConceptBuildings: boolean;
  outsideCustomBoundary?: boolean;
  onUpdatePlot: (plotId: string, patch: Partial<PlotRecord>, auditMeta?: PlotAuditMeta) => void;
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
  allPlots,
  viewMode,
  showConceptBuildings,
  outsideCustomBoundary = false,
  onUpdatePlot,
  onFocusPlot,
  onExportPlot,
  onClose,
}) => {
  const pay = useMemo(() => getPlotPaymentSummary(plot), [plot]);

  const [pendingStatus, setPendingStatus] = useState<PlotStatus | null>(null);
  const [rateDraft, setRateDraft] = useState<string>(String(plot.pricePerSqFt));
  const [rateNote, setRateNote] = useState<string>('Rate revision');
  const [showPriceHistory, setShowPriceHistory] = useState(false);

  // Payment receipt form state
  const [receiptAmount, setReceiptAmount] = useState('');
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().slice(0, 10));
  const [receiptMode, setReceiptMode] = useState('Bank Transfer (NEFT/RTGS)');
  const [receiptNote, setReceiptNote] = useState('');

  // Side-by-side comparison state
  const [comparePlotId, setComparePlotId] = useState<string>('');

  useEffect(() => {
    setPendingStatus(null);
    setRateDraft(String(plot.pricePerSqFt));
  }, [plot.id, plot.pricePerSqFt]);

  const comparePlot = useMemo(
    () => allPlots.find((p) => p.id === comparePlotId) || null,
    [allPlots, comparePlotId],
  );
  const comparePay = useMemo(
    () => (comparePlot ? getPlotPaymentSummary(comparePlot) : null),
    [comparePlot],
  );

  const calcAreaSqFt = Math.round(plot.widthFt * plot.depthFt);
  const areaMismatch = !plot.irregularSurveyedArea && Math.abs(calcAreaSqFt - plot.areaSqFt) > 15;

  const handleDimChange = (field: 'widthFt' | 'depthFt', raw: string) => {
    const val = Math.max(10, Number(raw) || 10);
    const nextW = field === 'widthFt' ? val : plot.widthFt;
    const nextD = field === 'depthFt' ? val : plot.depthFt;
    const nextArea = plot.irregularSurveyedArea ? plot.areaSqFt : Math.round(nextW * nextD);
    onUpdatePlot(
      plot.id,
      {
        [field]: val,
        areaSqFt: nextArea,
        areaSqM: Number((nextArea * 0.09290304).toFixed(2)),
        lastUpdated: new Date().toISOString().slice(0, 10),
      },
      {
        entityType: 'Plot',
        previousValue: `${plot.widthFt}×${plot.depthFt} ft (${plot.areaSqFt} sq.ft.)`,
        newValue: `${nextW}×${nextD} ft (${nextArea} sq.ft.)`,
        description: `Updated dimensions for ${plot.label}.`,
      },
    );
  };

  const handleAreaChange = (raw: string) => {
    const nextArea = Math.max(200, Math.round(Number(raw) || 0));
    onUpdatePlot(
      plot.id,
      {
        areaSqFt: nextArea,
        areaSqM: Number((nextArea * 0.09290304).toFixed(2)),
        lastUpdated: new Date().toISOString().slice(0, 10),
      },
      {
        entityType: 'Plot',
        previousValue: `${plot.areaSqFt} sq.ft.`,
        newValue: `${nextArea} sq.ft.`,
        description: `Updated area for ${plot.label}.`,
      },
    );
  };

  const handleConfirmStatusChange = () => {
    if (!pendingStatus || pendingStatus === plot.status) {
      setPendingStatus(null);
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const nextAgreed =
      pendingStatus === 'sold'
        ? plot.agreedSaleValue ?? Math.round(plot.areaSqFt * plot.pricePerSqFt)
        : pendingStatus === 'available' || pendingStatus === 'blocked'
          ? null
          : plot.agreedSaleValue;

    onUpdatePlot(
      plot.id,
      {
        status: pendingStatus,
        agreedSaleValue: nextAgreed,
        lastUpdated: today,
      },
      {
        entityType: 'Plot',
        previousValue: plot.status.toUpperCase(),
        newValue: pendingStatus.toUpperCase(),
        description: `Status updated for ${plot.label} (payment receipts remain independent).`,
      },
    );
    setPendingStatus(null);
  };

  const handleApplyRate = () => {
    const nextRate = Math.max(100, Math.round(Number(rateDraft) || 0));
    if (nextRate === plot.pricePerSqFt) return;
    const today = new Date().toISOString().slice(0, 10);
    const nextHistory = [
      {
        date: today,
        oldRate: plot.pricePerSqFt,
        newRate: nextRate,
        note: rateNote.trim() || 'Manual rate revision',
      },
      ...(plot.priceHistory || []),
    ];
    onUpdatePlot(
      plot.id,
      {
        pricePerSqFt: nextRate,
        priceHistory: nextHistory,
        lastUpdated: today,
      },
      {
        entityType: 'Plot',
        previousValue: `₹${plot.pricePerSqFt}/sq.ft.`,
        newValue: `₹${nextRate}/sq.ft.`,
        description: `Updated asking rate for ${plot.label}.`,
      },
    );
  };

  const handleAddReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(receiptAmount) || 0);
    if (amt <= 0) return;
    const nextReceipt: PaymentReceipt = {
      id: `rcpt-${Date.now()}`,
      amount: amt,
      date: receiptDate || new Date().toISOString().slice(0, 10),
      mode: receiptMode,
      note: receiptNote.trim() || 'Recorded installment',
    };
    const nextReceipts = [nextReceipt, ...plot.paymentReceipts];
    const nextTotal = nextReceipts.reduce((s, r) => s + r.amount, 0);
    onUpdatePlot(
      plot.id,
      {
        paymentReceipts: nextReceipts,
        lastUpdated: new Date().toISOString().slice(0, 10),
      },
      {
        entityType: 'Payment',
        previousValue: formatINRFull(pay.amountReceived),
        newValue: formatINRFull(nextTotal),
        description: `Recorded payment receipt of ${formatINRFull(amt)} (${receiptMode}) on ${plot.label}.`,
      },
    );
    setReceiptAmount('');
    setReceiptNote('');
  };

  const handleDeleteReceipt = (receipt: PaymentReceipt) => {
    const nextReceipts = plot.paymentReceipts.filter((r) => r.id !== receipt.id);
    const nextTotal = nextReceipts.reduce((s, r) => s + r.amount, 0);
    onUpdatePlot(
      plot.id,
      {
        paymentReceipts: nextReceipts,
        lastUpdated: new Date().toISOString().slice(0, 10),
      },
      {
        entityType: 'Payment',
        previousValue: formatINRFull(pay.amountReceived),
        newValue: formatINRFull(nextTotal),
        description: `Removed payment receipt of ${formatINRFull(receipt.amount)} from ${plot.label}.`,
      },
    );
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
      className="fixed right-3 top-16 bottom-20 z-20 w-[min(410px,calc(100vw-24px))] bg-[#081026]/95 border border-cyan-500/30 rounded-xl shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#0b1736]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="text-base font-semibold text-white">{plot.label}</h2>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-cyan-300 border border-cyan-500/30">
              {plot.plotType}
            </span>
            {outsideCustomBoundary && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/20 text-amber-300 border border-amber-400/40">
                Outside KML
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 truncate">
            Block {plot.block} · {plot.facing} Facing · {plot.roadAccessLabel}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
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
        {/* Plot Status Switcher + Explicit Confirmation */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-400">
              Plot Status (independent of cash receipts)
            </label>
            <span className="text-[10px] text-slate-500 font-mono-tabular">
              Updated {plot.lastUpdated}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {STATUS_OPTIONS.map((opt) => {
              const active = (pendingStatus ?? plot.status) === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    if (opt.value !== plot.status) {
                      setPendingStatus(opt.value);
                    } else {
                      setPendingStatus(null);
                    }
                  }}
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

          {pendingStatus && pendingStatus !== plot.status && (
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-400/40 text-xs flex items-center justify-between gap-2">
              <span className="text-amber-200">
                Confirm change to <strong className="uppercase">{pendingStatus}</strong>?
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleConfirmStatusChange}
                  className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setPendingStatus(null)}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Dimensions & Area Validation */}
        <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Width (ft)</label>
              <input
                type="number"
                min={10}
                max={150}
                step={0.5}
                value={plot.widthFt}
                onChange={(e) => handleDimChange('widthFt', e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-slate-950 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Depth (ft)</label>
              <input
                type="number"
                min={10}
                max={150}
                step={0.5}
                value={plot.depthFt}
                onChange={(e) => handleDimChange('depthFt', e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-slate-950 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Area (sq.ft.)</label>
              <input
                type="number"
                min={200}
                step={25}
                value={plot.areaSqFt}
                onChange={(e) => handleAreaChange(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-slate-950 border border-slate-700 rounded-lg text-cyan-300 focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span className="font-mono-tabular">
              Calc: {calcAreaSqFt.toLocaleString('en-IN')} sq.ft. · {plot.areaSqM} sq.m.
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={plot.irregularSurveyedArea}
                onChange={(e) =>
                  onUpdatePlot(plot.id, { irregularSurveyedArea: e.target.checked })
                }
                className="accent-cyan-400"
              />
              <span>Irregular / Surveyed Area</span>
            </label>
          </div>

          {areaMismatch && (
            <div className="p-2 rounded bg-amber-500/10 border border-amber-400/40 text-[11px] text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
              <span>
                Width × Depth ({calcAreaSqFt} sq.ft.) differs from Area ({plot.areaSqFt} sq.ft.). Update dimensions or check &ldquo;Irregular / Surveyed Area&rdquo;.
              </span>
            </div>
          )}
        </div>

        {/* Pricing, Agreed Sale Value & Independent Payment Receipts */}
        <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
              <IndianRupee className="w-3.5 h-3.5" />
              <span>Pricing & Payment Tracking</span>
            </span>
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
              Payment: {pay.paymentStatus}
            </span>
          </div>

          {/* Asking Rate Editor with Price History */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs text-slate-300">Asking Rate (₹ / sq.ft.)</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={100}
                  step={50}
                  value={rateDraft}
                  onChange={(e) => setRateDraft(e.target.value)}
                  className="w-24 px-2 py-1 text-right text-xs font-mono-tabular bg-slate-950 border border-slate-700 rounded-md text-white focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={handleApplyRate}
                  disabled={Math.round(Number(rateDraft) || 0) === plot.pricePerSqFt}
                  className="px-2 py-1 text-[11px] font-medium rounded bg-cyan-500/20 hover:bg-cyan-500/35 disabled:opacity-40 text-cyan-200 border border-cyan-400/40"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {Math.round(Number(rateDraft) || 0) !== plot.pricePerSqFt && (
              <input
                type="text"
                value={rateNote}
                onChange={(e) => setRateNote(e.target.value)}
                placeholder="Reason for rate update..."
                className="w-full px-2 py-1 text-[11px] bg-slate-950 border border-slate-700 rounded text-slate-200"
              />
            )}
          </div>

          {plot.status === 'sold' && (
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs text-slate-300">Agreed Sale Value (₹)</label>
              <input
                type="number"
                min={0}
                step={10000}
                value={plot.agreedSaleValue ?? pay.askingTotal}
                onChange={(e) => {
                  const val = Math.max(0, Math.round(Number(e.target.value) || 0));
                  onUpdatePlot(plot.id, { agreedSaleValue: val });
                }}
                className="w-32 px-2 py-1 text-right text-xs font-mono-tabular bg-slate-950 border border-slate-700 rounded-md text-emerald-300 focus:outline-none focus:border-cyan-400"
              />
            </div>
          )}

          <div className="pt-2 border-t border-slate-800 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Asking Total</span>
              <span className="font-semibold font-mono-tabular text-white">
                {formatINRFull(pay.askingTotal)} ({formatINRCompact(pay.askingTotal)})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Actual Cash Collected (Receipts)</span>
              <span className="font-semibold font-mono-tabular text-emerald-400">
                {formatINRFull(pay.amountReceived)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Outstanding Receivable</span>
              <span className="font-mono-tabular text-amber-300">
                {formatINRFull(pay.outstandingAmount)}
              </span>
            </div>
          </div>

          {/* Record Payment Receipt Form */}
          <form onSubmit={handleAddReceipt} className="pt-2 border-t border-slate-800 space-y-2">
            <div className="text-[11px] font-medium text-slate-300">
              Record Payment Receipt
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                min={1000}
                step={5000}
                value={receiptAmount}
                onChange={(e) => setReceiptAmount(e.target.value)}
                placeholder="Amount (₹)"
                className="px-2 py-1 text-xs font-mono-tabular bg-slate-950 border border-slate-700 rounded text-white"
              />
              <input
                type="date"
                value={receiptDate}
                onChange={(e) => setReceiptDate(e.target.value)}
                className="px-2 py-1 text-xs font-mono-tabular bg-slate-950 border border-slate-700 rounded text-slate-200"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={receiptMode}
                onChange={(e) => setReceiptMode(e.target.value)}
                className="px-2 py-1 text-[11px] bg-slate-950 border border-slate-700 rounded text-slate-200"
              >
                <option value="Bank Transfer (NEFT/RTGS)">Bank Transfer</option>
                <option value="Cheque">Cheque</option>
                <option value="UPI / IMPS">UPI / IMPS</option>
                <option value="Demand Draft">Demand Draft</option>
              </select>
              <input
                type="text"
                value={receiptNote}
                onChange={(e) => setReceiptNote(e.target.value)}
                placeholder="Receipt / Ref note"
                className="px-2 py-1 text-[11px] bg-slate-950 border border-slate-700 rounded text-slate-200"
              />
            </div>
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Payment Receipt</span>
            </button>
          </form>

          {plot.paymentReceipts.length > 0 && (
            <div className="pt-2 border-t border-slate-800 space-y-1.5">
              <div className="text-[11px] text-slate-400">
                Recorded Receipts ({plot.paymentReceipts.length})
              </div>
              {plot.paymentReceipts.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-slate-950/70 border border-slate-800 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="font-mono-tabular text-emerald-300 font-semibold">
                      {formatINRFull(r.amount)} · {r.date}
                    </div>
                    <div className="text-slate-400 truncate">
                      {r.mode} — {r.note}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteReceipt(r)}
                    title="Delete receipt"
                    className="p-1 text-slate-500 hover:text-rose-400 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Collapsible Price History */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowPriceHistory((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300"
            >
              <History className="w-3 h-3" />
              <span>
                {showPriceHistory ? 'Hide' : 'Show'} Price History ({plot.priceHistory?.length || 0})
              </span>
            </button>
            {showPriceHistory && plot.priceHistory && (
              <div className="mt-1.5 space-y-1 max-h-28 overflow-y-auto">
                {plot.priceHistory.map((ph, i) => (
                  <div
                    key={`${ph.date}-${i}`}
                    className="flex items-center justify-between text-[11px] bg-slate-950/70 px-2 py-1 rounded text-slate-300"
                  >
                    <span className="font-mono-tabular">
                      {ph.date}: ₹{ph.oldRate} → ₹{ph.newRate}
                    </span>
                    <span className="text-slate-400 truncate max-w-[140px]">{ph.note}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Survey, Legal Metadata & Notes */}
        <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2 text-xs">
          <div className="font-medium text-slate-300">Survey & Layout References</div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-0.5">Survey Reference</label>
            <input
              type="text"
              value={plot.surveyReference}
              onChange={(e) => onUpdatePlot(plot.id, { surveyReference: e.target.value })}
              className="w-full px-2.5 py-1 bg-slate-950 border border-slate-700 rounded text-amber-200"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-0.5">Adjacent Plots</label>
            <input
              type="text"
              value={plot.adjacentPlots}
              onChange={(e) => onUpdatePlot(plot.id, { adjacentPlots: e.target.value })}
              className="w-full px-2.5 py-1 bg-slate-950 border border-slate-700 rounded text-slate-200"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-0.5">Restrictions / Remarks</label>
            <input
              type="text"
              value={plot.restrictions}
              onChange={(e) => onUpdatePlot(plot.id, { restrictions: e.target.value })}
              className="w-full px-2.5 py-1 bg-slate-950 border border-slate-700 rounded text-slate-200"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-0.5">Plot Notes</label>
            <textarea
              rows={2}
              value={plot.notes}
              onChange={(e) => onUpdatePlot(plot.id, { notes: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-slate-200 resize-none"
            />
          </div>
        </div>

        {/* Side-by-Side Plot Comparison */}
        <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-cyan-300 flex items-center gap-1.5">
              <GitCompare className="w-3.5 h-3.5" />
              <span>Compare With Plot</span>
            </span>
            <select
              value={comparePlotId}
              onChange={(e) => setComparePlotId(e.target.value)}
              className="px-2 py-1 bg-slate-950 border border-slate-700 rounded text-xs text-slate-200"
            >
              <option value="">Select plot...</option>
              {allPlots
                .filter((p) => p.id !== plot.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} (Block {p.block}, {p.areaSqFt} sf)
                  </option>
                ))}
            </select>
          </div>

          {comparePlot && comparePay && (
            <div className="overflow-x-auto pt-1">
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-1 text-left">Metric</th>
                    <th className="py-1 text-right text-cyan-300">{plot.label}</th>
                    <th className="py-1 text-right text-amber-300">{comparePlot.label}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono-tabular text-slate-200">
                  <tr>
                    <td className="py-1 font-sans text-slate-400">Dimensions</td>
                    <td className="py-1 text-right">{plot.widthFt}×{plot.depthFt} ft</td>
                    <td className="py-1 text-right">{comparePlot.widthFt}×{comparePlot.depthFt} ft</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-sans text-slate-400">Area</td>
                    <td className="py-1 text-right">{plot.areaSqFt.toLocaleString('en-IN')} sf</td>
                    <td className="py-1 text-right">{comparePlot.areaSqFt.toLocaleString('en-IN')} sf</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-sans text-slate-400">Facing / Block</td>
                    <td className="py-1 text-right">{plot.facing} / {plot.block}</td>
                    <td className="py-1 text-right">{comparePlot.facing} / {comparePlot.block}</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-sans text-slate-400">Rate</td>
                    <td className="py-1 text-right">₹{plot.pricePerSqFt}</td>
                    <td className="py-1 text-right">₹{comparePlot.pricePerSqFt}</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-sans text-slate-400">Asking Total</td>
                    <td className="py-1 text-right">{formatINRCompact(pay.askingTotal)}</td>
                    <td className="py-1 text-right">{formatINRCompact(comparePay.askingTotal)}</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-sans text-slate-400">Status</td>
                    <td className="py-1 text-right uppercase">{plot.status}</td>
                    <td className="py-1 text-right uppercase">{comparePlot.status}</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-sans text-slate-400">Cash Collected</td>
                    <td className="py-1 text-right text-emerald-300">{formatINRCompact(pay.amountReceived)}</td>
                    <td className="py-1 text-right text-emerald-300">{formatINRCompact(comparePay.amountReceived)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Future Vision Conceptual Unit & Rough Interior Schematic */}
        <div className="p-3 rounded-lg bg-slate-900/70 border border-cyan-500/25 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-cyan-300">
              <Building2 className="w-3.5 h-3.5" />
              <span>Future Vision Concept ({BUILDING_TYPE_LABELS[plot.buildingType]})</span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono-tabular">
              ~{builtUpEstimateSqFt.toLocaleString('en-IN')} sq.ft.
            </span>
          </div>

          {viewMode !== 'future_vision' || !showConceptBuildings ? (
            <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-400/25 rounded px-2 py-1.5">
              Conceptual preview only: Master Plan and Plot Explorer show empty land plots by default. Switch to Future Township Vision mode to render 3D concept buildings.
            </p>
          ) : (
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>
                {plot.buildingType === 'commercial-store'
                  ? '3D roof lifted to reveal conceptual retail display racks & counter.'
                  : plot.floors > 1
                    ? `3D roof & ${plot.floors} floor slabs staggered open to show conceptual interior.`
                    : '3D roof lifted to expose conceptual ground floor room partitions.'}
              </span>
            </p>
          )}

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
                      : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.short}
                </button>
              );
            })}
          </div>

          {/* Conceptual SVG Floorplan */}
          {plot.buildingType === 'commercial-store' ? (
            <svg viewBox="0 0 240 140" className="w-full h-28 rounded border border-slate-800 bg-[#050d20]">
              <rect x="18" y="12" width="204" height="116" fill="#0b1838" stroke="#f97316" strokeWidth="2" />
              <line x1="18" y1="54" x2="222" y2="54" stroke="#94a3b8" strokeWidth="1.5" />
              <rect x="34" y="96" width="84" height="14" fill="#b45309" opacity="0.8" rx="2" />
              <rect x="42" y="66" width="14" height="22" fill="#22d3ee" opacity="0.7" rx="1" />
              <rect x="112" y="66" width="14" height="22" fill="#22d3ee" opacity="0.7" rx="1" />
              <rect x="182" y="66" width="14" height="22" fill="#22d3ee" opacity="0.7" rx="1" />
              <rect x="30" y="20" width="44" height="24" fill="#b45309" opacity="0.6" rx="2" />
              <text x="115" y="36" fill="#cbd5e1" fontSize="9">Stockroom (Concept)</text>
              <text x="135" y="106" fill="#fdba74" fontSize="9">Sales Counter</text>
              <text x="112" y="135" fill="#38bdf8" fontSize="8">Glazed Shopfront</text>
            </svg>
          ) : plot.buildingType === '3bhk-1floor' || plot.buildingType === '3bhk-3floor' ? (
            <svg viewBox="0 0 240 150" className="w-full h-28 rounded border border-slate-800 bg-[#050d20]">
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
              <text x="24" y="68" fill="#cbd5e1" fontSize="8">Master Bed</text>
              <text x="98" y="68" fill="#cbd5e1" fontSize="8">Bed 2</text>
              <text x="170" y="68" fill="#cbd5e1" fontSize="8">Bed 3</text>
              <text x="24" y="126" fill="#7dd3fc" fontSize="8">
                {plot.floors === 3 ? '3F Living + Stairs' : 'Living Hall'}
              </text>
              <text x="155" y="126" fill="#cbd5e1" fontSize="8">Kitchen/Dining</text>
            </svg>
          ) : (
            <svg viewBox="0 0 240 150" className="w-full h-28 rounded border border-slate-800 bg-[#050d20]">
              <rect x="16" y="12" width="208" height="126" fill="#0b1838" stroke="#38bdf8" strokeWidth="2" />
              <line x1="16" y1="74" x2="224" y2="74" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="120" y1="12" x2="120" y2="74" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="142" y1="74" x2="142" y2="138" stroke="#94a3b8" strokeWidth="1.5" />
              <rect x="26" y="88" width="44" height="18" fill="#0284c7" opacity="0.6" rx="2" />
              <rect x="156" y="84" width="52" height="14" fill="#475569" opacity="0.8" rx="1" />
              <rect x="28" y="22" width="38" height="40" fill="#fef3c7" opacity="0.55" rx="2" />
              <rect x="134" y="22" width="34" height="38" fill="#fef3c7" opacity="0.55" rx="2" />
              <text x="68" y="28" fill="#cbd5e1" fontSize="8">Master Bed</text>
              <text x="174" y="28" fill="#cbd5e1" fontSize="8">Bedroom 2</text>
              <text x="34" y="133" fill="#7dd3fc" fontSize="8">
                {plot.floors === 2 ? 'G+1 Living & Stairs' : 'Living Hall'}
              </text>
              <text x="155" y="133" fill="#cbd5e1" fontSize="8">Kitchen/Dining</text>
            </svg>
          )}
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
