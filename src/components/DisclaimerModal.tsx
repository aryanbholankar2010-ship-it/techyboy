import React from 'react';
import { ShieldAlert, X } from 'lucide-react';

interface DisclaimerModalProps {
  open: boolean;
  onClose: () => void;
}

export const DisclaimerModal: React.FC<DisclaimerModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="disclaimer-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
    >
      <div className="w-full max-w-2xl bg-[#0a132c] border border-amber-400/40 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0d193a]">
          <div className="flex items-center gap-2.5 text-amber-300">
            <ShieldAlert className="w-5 h-5" />
            <h2 id="disclaimer-title" className="text-base font-semibold">
              Legal, Boundary, Access & Financial Planning Notice
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close disclaimer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed max-h-[70vh] overflow-y-auto">
          <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-400/35 text-xs text-amber-100 leading-relaxed space-y-2">
            <div className="font-semibold text-amber-300 uppercase tracking-wide text-[11px]">
              Mandatory Preliminary Planning & Legal Disclaimer
            </div>
            <p>
              HoloPlan Jalgaon is a preliminary spatial planning and visualization application. All boundaries, plot layouts, road alignments, access assumptions, infrastructure layouts, financial projections, and conceptual future buildings shown in this application are preliminary and conceptual in nature. They do not represent legally verified survey boundaries, confirmed right-of-way access, approved residential zoning, Non-Agricultural (NA) permission, Town Planning sanction, or guaranteed financial returns. All data must be independently verified through licensed surveyors, legal counsel, and competent government authorities before any sale, construction, or investment decision.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-900/90 border border-slate-800 space-y-2">
            <h3 className="text-xs font-semibold text-cyan-300">
              Verified Baseline vs. Conceptual & Boundary Discrepancy Rules
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-300">
              <li>
                <strong>Official Baseline vs. KML Discrepancy:</strong> Official planning input is <strong>7.00 Acres</strong> (3,04,920 sq. ft. / ~28,328 sq. m.) near KBCNMU Main Gate, Jalgaon, Maharashtra, while the preliminary Google Earth KML polygon measures approximately <strong>7.43 Acres</strong> (+0.43 acre discrepancy). Imported KML/GeoJSON polygons are retained without scaling or distortion until reconciled by licensed ETS/DGPS survey.
              </li>
              <li>
                <strong>Master Plan vs. Future Vision:</strong> In <em>Master Plan</em> and <em>Plot Explorer</em> modes, plots represent empty land parcels. Optional houses/stores in <em>Future Township Vision</em> are strictly illustrative concepts and are not evidence of building permission.
              </li>
              <li>
                <strong>Financial & Payment Separation:</strong> Demo plot statuses do not represent collected cash. Actual cash collected reflects only explicitly recorded payment receipts, and Net Profit/ROI includes editable Land Opportunity Value, development costs, financing, taxes, and sales costs.
              </li>
            </ul>
          </div>

          <div className="p-3.5 rounded-lg bg-cyan-950/35 border border-cyan-500/30 space-y-1 text-xs text-cyan-100">
            <div className="font-semibold text-cyan-300">
              Single-Device Local Persistence Notice (Browser localStorage)
            </div>
            <p className="text-slate-300">
              All plot edits, payment receipts, budget updates, uploaded KML/GeoJSON boundaries, and audit logs are stored locally in this browser&apos;s <code className="text-cyan-300">localStorage</code> on this device only (there is no multi-device cloud database sync). Clearing browser site data will erase unsaved local changes — please export regular PDF, Excel (.xlsx), or CSV backups from Reports &amp; Audit.
            </p>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-[#0d193a] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-lg transition-colors"
          >
            Acknowledge & Continue
          </button>
        </div>
      </div>
    </div>
  );
};
