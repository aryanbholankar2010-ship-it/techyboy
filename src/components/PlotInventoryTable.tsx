import React, { useMemo, useState } from 'react';
import { Eye, Search } from 'lucide-react';
import { PlotBuildingType, PlotRecord, PlotStatus } from '../types/township';
import { formatINRFull } from '../utils/financials';

interface PlotInventoryTableProps {
  plots: PlotRecord[];
  onUpdatePlot: (plotId: string, patch: Partial<PlotRecord>) => void;
  onInspectIn3D: (plotId: string) => void;
}

export const PlotInventoryTable: React.FC<PlotInventoryTableProps> = ({
  plots,
  onUpdatePlot,
  onInspectIn3D,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PlotStatus>('all');
  const [blockFilter, setBlockFilter] = useState<'all' | 'A' | 'B' | 'C' | 'D'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | PlotBuildingType>('all');

  const filteredPlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plots.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (blockFilter !== 'all' && p.block !== blockFilter) return false;
      if (typeFilter !== 'all' && p.buildingType !== typeFilter) return false;
      if (q && !p.plotNumber.toLowerCase().includes(q) && !p.label.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [plots, search, statusFilter, blockFilter, typeFilter]);

  const handleTypeChange = (plotId: string, bt: PlotBuildingType) => {
    const floors: 1 | 2 | 3 = bt === '3bhk-3floor' ? 3 : bt === '2bhk-2floor' ? 2 : 1;
    onUpdatePlot(plotId, { buildingType: bt, floors });
  };

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 bg-[#050a18]">
      <div className="max-w-7xl mx-auto space-y-4 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-white">
              Plot Inventory Table ({filteredPlots.length} of {plots.length} units)
            </h1>
            <p className="text-xs text-slate-400">
              Switch between Commercial Store, 2 BHK, 3 BHK, 2-Floor, and 3-Floor concepts or edit prices inline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Plot 024..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | PlotBuildingType)}
              className="px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-200"
            >
              <option value="all">All Unit Types</option>
              <option value="commercial-store">Commercial Store</option>
              <option value="2bhk-1floor">2 BHK (1 Floor)</option>
              <option value="3bhk-1floor">3 BHK (1 Floor)</option>
              <option value="2bhk-2floor">2 BHK (2 Floors)</option>
              <option value="3bhk-3floor">3 BHK (3 Floors)</option>
            </select>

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
          </div>
        </div>

        <div className="rounded-xl bg-[#0a132c] border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0d193a] text-slate-400">
                  <th className="py-2.5 px-3 font-medium">Plot</th>
                  <th className="py-2.5 px-3 font-medium">Unit Type</th>
                  <th className="py-2.5 px-3 font-medium">Block & Facing</th>
                  <th className="py-2.5 px-3 font-medium">Area (sq.ft.)</th>
                  <th className="py-2.5 px-3 font-medium">Rate (₹/sq.ft.)</th>
                  <th className="py-2.5 px-3 font-medium">Asking Price</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium text-right">3D View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredPlots.map((p) => {
                  const total = p.areaSqFt * p.pricePerSqFt;
                  return (
                    <tr key={p.id} className="hover:bg-slate-900/50">
                      <td className="py-2 px-3 font-semibold font-mono-tabular text-cyan-300">
                        {p.label}
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={p.buildingType}
                          onChange={(e) =>
                            handleTypeChange(p.id, e.target.value as PlotBuildingType)
                          }
                          className="px-2 py-1 rounded border border-slate-700 bg-slate-950 text-xs text-slate-200"
                        >
                          <option value="commercial-store">Commercial Store</option>
                          <option value="2bhk-1floor">2 BHK (1 Floor)</option>
                          <option value="3bhk-1floor">3 BHK (1 Floor)</option>
                          <option value="2bhk-2floor">2 BHK (2 Floors)</option>
                          <option value="3bhk-3floor">3 BHK (3 Floors)</option>
                        </select>
                      </td>
                      <td className="py-2 px-3 text-slate-300">
                        Block {p.block} · {p.facing}
                      </td>
                      <td className="py-2 px-3 font-mono-tabular text-slate-200">
                        {p.areaSqFt.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={100}
                          step={50}
                          value={p.pricePerSqFt}
                          onChange={(e) =>
                            onUpdatePlot(p.id, {
                              pricePerSqFt: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-24 px-2 py-1 text-right font-mono-tabular bg-slate-950 border border-slate-800 rounded text-white focus:outline-none focus:border-cyan-400"
                        />
                      </td>
                      <td className="py-2 px-3 font-mono-tabular text-white">
                        {formatINRFull(total)}
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={p.status}
                          onChange={(e) =>
                            onUpdatePlot(p.id, { status: e.target.value as PlotStatus })
                          }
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
