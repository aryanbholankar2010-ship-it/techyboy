import React, { useMemo } from 'react';
import { Compass, Crosshair, Filter, RotateCcw, Search, X } from 'lucide-react';
import { matchesPlotExplorerFilter } from '../data/initialTownshipData';
import { PlotExplorerFilterState, PlotRecord, PlotStatus } from '../types/township';
import { formatINRCompact, getPlotPaymentSummary } from '../utils/financials';

interface PlotExplorerDrawerProps {
  plots: PlotRecord[];
  filter: PlotExplorerFilterState;
  selectedPlotId: string | null;
  hasCustomBoundary: boolean;
  plotContainmentMap?: Record<string, boolean>;
  onChangeFilter: (next: PlotExplorerFilterState) => void;
  onSelectPlot: (plotId: string) => void;
  onOpenFullTable: () => void;
  onClose: () => void;
}

export const DEFAULT_EXPLORER_FILTER: PlotExplorerFilterState = {
  search: '',
  status: 'all',
  block: 'all',
  areaRange: 'all',
  priceRange: 'all',
};

export const PlotExplorerDrawer: React.FC<PlotExplorerDrawerProps> = ({
  plots,
  filter,
  selectedPlotId,
  hasCustomBoundary,
  plotContainmentMap,
  onChangeFilter,
  onSelectPlot,
  onOpenFullTable,
  onClose,
}) => {
  const matchedPlots = useMemo(
    () => plots.filter((p) => matchesPlotExplorerFilter(p, filter)),
    [plots, filter],
  );

  const hasActive =
    filter.search.trim() !== '' ||
    filter.status !== 'all' ||
    filter.block !== 'all' ||
    filter.areaRange !== 'all' ||
    filter.priceRange !== 'all';

  return (
    <aside
      aria-label="Mode 2 Plot Explorer Panel"
      className="fixed left-3 top-36 bottom-24 z-20 w-[min(360px,calc(100vw-24px))] bg-[#081026]/95 border border-cyan-500/30 rounded-xl shadow-2xl flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#0b1736]">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">Plot Explorer Filters</h2>
        </div>
        <div className="flex items-center gap-1">
          {hasActive && (
            <button
              type="button"
              onClick={() => onChangeFilter(DEFAULT_EXPLORER_FILTER)}
              title="Reset explorer filters"
              className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plot explorer panel"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-3.5 border-b border-slate-800 space-y-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={filter.search}
            onChange={(e) => onChangeFilter({ ...filter, search: e.target.value })}
            placeholder="Plot number (e.g. 024) or road..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-950 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-400"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <select
            value={filter.status}
            onChange={(e) =>
              onChangeFilter({ ...filter, status: e.target.value as 'all' | PlotStatus })
            }
            aria-label="Filter by plot status"
            className="px-2 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="available">Available</option>
            <option value="sold">Sold</option>
            <option value="reserved">Reserved</option>
            <option value="blocked">Blocked</option>
          </select>

          <select
            value={filter.block}
            onChange={(e) =>
              onChangeFilter({
                ...filter,
                block: e.target.value as PlotExplorerFilterState['block'],
              })
            }
            aria-label="Filter by block"
            className="px-2 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-slate-200"
          >
            <option value="all">All Blocks</option>
            <option value="A">Block A (SW)</option>
            <option value="B">Block B (NW)</option>
            <option value="C">Block C (NE)</option>
            <option value="D">Block D (SE)</option>
          </select>

          <select
            value={filter.areaRange}
            onChange={(e) =>
              onChangeFilter({
                ...filter,
                areaRange: e.target.value as PlotExplorerFilterState['areaRange'],
              })
            }
            aria-label="Filter by area"
            className="px-2 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-slate-200"
          >
            <option value="all">All Areas</option>
            <option value="lt1200">&lt; 1,200 sq.ft.</option>
            <option value="1200to1600">1,200–1,600 sq.ft.</option>
            <option value="gt1600">&gt; 1,600 sq.ft.</option>
          </select>

          <select
            value={filter.priceRange}
            onChange={(e) =>
              onChangeFilter({
                ...filter,
                priceRange: e.target.value as PlotExplorerFilterState['priceRange'],
              })
            }
            aria-label="Filter by price"
            className="px-2 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-slate-200"
          >
            <option value="all">All Prices</option>
            <option value="lt15L">&lt; ₹15 Lakh</option>
            <option value="15to20L">₹15L – ₹20L</option>
            <option value="gt20L">&gt; ₹20 Lakh</option>
          </select>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <Filter className="w-3 h-3 text-cyan-400" />
            <span>
              Showing <strong className="text-cyan-300">{matchedPlots.length}</strong> of{' '}
              {plots.length} plots
            </span>
          </span>
          <button
            type="button"
            onClick={onOpenFullTable}
            className="text-cyan-300 hover:text-cyan-200 underline"
          >
            Open Full Table
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {matchedPlots.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            No plots match the selected filters.
          </div>
        ) : (
          matchedPlots.map((p) => {
            const pay = getPlotPaymentSummary(p);
            const active = p.id === selectedPlotId;
            const outside = hasCustomBoundary && plotContainmentMap && plotContainmentMap[p.id] === false;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPlot(p.id)}
                className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400/60 text-white'
                    : 'bg-slate-900/70 border-slate-800 text-slate-200 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold font-mono-tabular text-cyan-300 flex items-center gap-1.5">
                    <span>{p.label}</span>
                    {outside && (
                      <span className="px-1 py-0.5 rounded text-[9px] bg-amber-500/20 text-amber-300 font-sans">
                        Outside KML
                      </span>
                    )}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase ${
                      p.status === 'available'
                        ? 'bg-blue-500/20 text-blue-300'
                        : p.status === 'sold'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : p.status === 'reserved'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {p.status}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 mt-1 font-mono-tabular">
                  <span>
                    Blk {p.block} · {p.areaSqFt.toLocaleString('en-IN')} sf
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-200">
                    <span>{formatINRCompact(pay.askingTotal)}</span>
                    <Crosshair className="w-3 h-3 text-cyan-400" />
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
};
