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
              Preliminary Planning, Legal & Financial Disclaimers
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
          <p className="text-slate-200 font-medium">
            JALGAON RESIDENTIAL PLOTTED DEVELOPMENT (7 Acres / 304,920 sq. ft. near KBCNMU Main Gate, Jalgaon, Maharashtra) is strictly a preliminary planning and financial visualization tool.
          </p>

          <div className="p-3.5 rounded-lg bg-slate-900/90 border border-slate-800 space-y-2">
            <h3 className="text-xs font-semibold text-cyan-300">
              Verified Baseline vs. Hypothetical Planning Assumptions
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-xs text-slate-300">
              <li>
                <strong>Owner-Provided Baseline:</strong> 7-acre total land area (304,920 sq. ft.), personally owned, located near KBCNMU Main Gate, Jalgaon, with currently no verified public road access nearby.
              </li>
              <li>
                <strong>Unverified Conceptual Model:</strong> The 3D trapezoidal township layout, preliminary plot grid, internal road geometry, and rough building interiors are conceptual planning models — not an approved layout or surveyed property boundary.
              </li>
              <li>
                <strong>Hypothetical Financials:</strong> Plot pricing scenarios (₹800–₹1,500/sq.ft.), indicative development budget, and demo plot sales statuses are editable planning assumptions, not verified market prices or guaranteed sales/profits.
              </li>
            </ul>
          </div>

          <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-400/30 space-y-1.5">
            <h3 className="text-xs font-semibold text-amber-300">
              This Application Does Not Claim or Grant:
            </h3>
            <p className="text-xs text-amber-100/90">
              Layout sanction, legal right-of-way / road access, Non-Agricultural (NA) conversion, Town Planning / competent authority permissions, RERA registration, confirmed residential development rights, verified market valuations, or guaranteed plot sales and profit.
            </p>
          </div>

          <p className="text-xs text-slate-400">
            All road widths, open space/amenity percentages, setback rules, and infrastructure specifications must be verified against applicable Maharashtra UDCPR regulations, competent planning authority approvals, and licensed ETS/DGPS land survey records.
          </p>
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
