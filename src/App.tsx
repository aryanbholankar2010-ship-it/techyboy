import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { createInitialTownshipState } from './data/initialTownshipData';
import {
  AccessScenario,
  BudgetCategory,
  DevelopmentPhase,
  InfrastructureComponent,
  InfrastructureLayerKey,
  PlotRecord,
  TownshipState,
  WorkspaceTab,
} from './types/township';
import { computeFinancialSummary, formatINRCompact } from './utils/financials';
import { exportTownshipReport } from './utils/exports';
import { TownshipCanvas, TownshipCanvasHandle } from './three/TownshipCanvas';
import { TopNavBar } from './components/TopNavBar';
import { PlotInspectorDrawer } from './components/PlotInspectorDrawer';
import { InfrastructureDrawer } from './components/InfrastructureDrawer';
import { FinancialDashboard } from './components/FinancialDashboard';
import { PlotInventoryTable } from './components/PlotInventoryTable';
import { PhasesView } from './components/PhasesView';
import { LocationAccessView } from './components/LocationAccessView';
import { ReportsView } from './components/ReportsView';
import { DisclaimerModal } from './components/DisclaimerModal';

const STORAGE_KEY = 'jalgaon_township_planner_v3';

function loadInitialState(): TownshipState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as TownshipState;
      if (parsed && Array.isArray(parsed.plots) && parsed.plots.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial demo state
  }
  return createInitialTownshipState();
}

const LEGEND_ITEMS = [
  { label: 'Available', color: '#2563eb' },
  { label: 'Sold', color: '#16a34a' },
  { label: 'Reserved', color: '#eab308' },
  { label: 'Blocked', color: '#dc2626' },
  { label: 'Roads', color: '#64748b' },
  { label: 'Parks', color: '#4ade80' },
  { label: 'Utilities', color: '#a855f7' },
  { label: 'Entrance', color: '#f97316' },
];

export function App() {
  const [state, setState] = useState<TownshipState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('township3d');
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(null);
  const [selectedInfraId, setSelectedInfraId] = useState<string | null>(null);
  const [layersDrawerOpen, setLayersDrawerOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [disclaimerOpen, setDisclaimerOpen] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);

  const canvasRef = useRef<TownshipCanvasHandle | null>(null);
  const rootContainerRef = useRef<HTMLDivElement | null>(null);

  // Persist state locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Listen for Google Maps Demo Key quota exceedance
  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Keyboard shortcut 'H' to toggle HUD dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Sync fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const financialSummary = useMemo(() => computeFinancialSummary(state), [state]);

  const selectedPlot = useMemo(
    () => state.plots.find((p) => p.id === selectedPlotId) || null,
    [state.plots, selectedPlotId],
  );

  // Handlers
  const handleSelectPlot = useCallback(
    (plotId: string) => {
      setSelectedInfraId(null);
      setSelectedPlotId(plotId);
      const target = state.plots.find((p) => p.id === plotId);
      if (target && activeTab === 'township3d') {
        canvasRef.current?.focusOnPosition(target.worldX, 1.2, target.worldZ, 21);
      }
    },
    [state.plots, activeTab],
  );

  const handleSelectInfra = useCallback((infraId: string) => {
    setSelectedPlotId(null);
    setSelectedInfraId(infraId);
    setLayersDrawerOpen(true);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedPlotId(null);
    setSelectedInfraId(null);
  }, []);

  const handleSearchPlot = useCallback(
    (query: string) => {
      const normalized = query.replace(/[^0-9a-z]/gi, '').toLowerCase();
      const match = state.plots.find(
        (p) =>
          p.plotNumber.toLowerCase() === normalized ||
          p.plotNumber.replace(/^0+/, '') === normalized.replace(/^0+/, '') ||
          p.label.toLowerCase().replace(/\s+/g, '') === normalized,
      );
      if (!match) {
        setSearchNotice(
          `Plot "${query}" not found (try 001–${String(state.plots.length).padStart(3, '0')}).`,
        );
        window.setTimeout(() => setSearchNotice(null), 3000);
        return;
      }
      setActiveTab('township3d');
      setSelectedInfraId(null);
      setSelectedPlotId(match.id);
      window.setTimeout(() => {
        canvasRef.current?.focusOnPosition(match.worldX, 1.2, match.worldZ, 21);
      }, 60);
    },
    [state.plots],
  );

  const handleUpdatePlot = useCallback((plotId: string, patch: Partial<PlotRecord>) => {
    setState((prev) => ({
      ...prev,
      plots: prev.plots.map((p) => (p.id === plotId ? { ...p, ...patch } : p)),
    }));
  }, []);

  const handleToggleLayer = useCallback((key: InfrastructureLayerKey) => {
    setState((prev) => ({
      ...prev,
      layers: { ...prev.layers, [key]: !prev.layers[key] },
    }));
  }, []);

  const handleToggleUndergroundXRay = useCallback(() => {
    setState((prev) => ({
      ...prev,
      undergroundXRay: !prev.undergroundXRay,
      layers: !prev.undergroundXRay
        ? { ...prev.layers, underground: true, drainage: true, water: true, electricity: true }
        : prev.layers,
    }));
  }, []);

  const handleToggleInteriorCutawayAll = useCallback(() => {
    setState((prev) => ({
      ...prev,
      interiorCutawayAll: !prev.interiorCutawayAll,
    }));
  }, []);

  const handleSelectInfraFromList = useCallback((comp: InfrastructureComponent) => {
    setSelectedPlotId(null);
    setSelectedInfraId(comp.id);
    setActiveTab('township3d');
    const [fx, fy, fz] = comp.focusPosition;
    canvasRef.current?.focusOnPosition(fx, fy + 1.5, fz, 26);
  }, []);

  const handleApplyPriceAll = useCallback((pricePerSqFt: number, onlyUnsold: boolean) => {
    setState((prev) => ({
      ...prev,
      plots: prev.plots.map((p) => {
        if (onlyUnsold && (p.status === 'sold' || p.status === 'blocked')) {
          return p;
        }
        return { ...p, pricePerSqFt };
      }),
    }));
  }, []);

  const handleUpdateBudgetItem = useCallback((id: string, patch: Partial<BudgetCategory>) => {
    setState((prev) => ({
      ...prev,
      budget: prev.budget.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  }, []);

  const handleAddBudgetItem = useCallback((item: Omit<BudgetCategory, 'id'>) => {
    setState((prev) => ({
      ...prev,
      budget: [...prev.budget, { ...item, id: `b-custom-${Date.now()}` }],
    }));
  }, []);

  const handleDeleteBudgetItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      budget: prev.budget.filter((b) => b.id !== id),
    }));
  }, []);

  const handleUpdatePhase = useCallback((id: string, patch: Partial<DevelopmentPhase>) => {
    setState((prev) => ({
      ...prev,
      phases: prev.phases.map((ph) => (ph.id === id ? { ...ph, ...patch } : ph)),
    }));
  }, []);

  const handleUpdateAccessScenario = useCallback((id: string, patch: Partial<AccessScenario>) => {
    setState((prev) => ({
      ...prev,
      accessScenarios: prev.accessScenarios.map((sc) =>
        sc.id === id ? { ...sc, ...patch } : sc,
      ),
    }));
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      rootContainerRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div
      ref={rootContainerRef}
      className="w-screen h-screen flex flex-col bg-[#050a18] text-slate-100 overflow-hidden"
    >
      {/* Google Maps Demo Key Quota Exhausted Banner (Section 8 Case A) */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <TopNavBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onSearchPlot={handleSearchPlot}
        onOpenDisclaimer={() => setDisclaimerOpen(true)}
      />

      {searchNotice && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg bg-slate-900 border border-amber-400/50 text-xs text-amber-200 shadow-lg">
          {searchNotice}
        </div>
      )}

      {/* Main Content Area */}
      <main className="relative flex-1 min-h-0 overflow-hidden">
        {/* Keep 3D Canvas Mounted & Full-Bleed when on 3D tab */}
        <div
          className={`absolute inset-0 ${activeTab === 'township3d' ? 'block' : 'hidden'}`}
        >
          <TownshipCanvas
            ref={canvasRef}
            plots={state.plots}
            layers={state.layers}
            selectedPlotId={selectedPlotId}
            selectedInfraId={selectedInfraId}
            undergroundXRay={state.undergroundXRay}
            interiorCutawayAll={state.interiorCutawayAll}
            onSelectPlot={handleSelectPlot}
            onSelectInfra={handleSelectInfra}
            onClearSelection={handleClearSelection}
          />

          {/* Compact Live Project Telemetry Strip (Top-Left, non-obstructive) */}
          <div className="pointer-events-none fixed top-16 left-3 z-10 max-w-[calc(100vw-24px)]">
            <div className="pointer-events-auto inline-flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2 rounded-lg bg-[#081026]/92 border border-cyan-500/25 text-xs shadow-lg">
              <span className="font-semibold text-cyan-300">7 Acres (3,04,920 sq.ft.)</span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="text-slate-200 font-mono-tabular">
                Potential: {formatINRCompact(financialSummary.totalPotentialRevenue)}
              </span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="text-emerald-300 font-mono-tabular">
                Sold: {formatINRCompact(financialSummary.actualCollectedRevenue)}
              </span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="text-slate-200 font-mono-tabular">
                Est. Profit: {formatINRCompact(financialSummary.estimatedNetProfit)}
              </span>
              <span className="text-slate-500 hidden sm:inline" aria-hidden="true">·</span>
              <span className="text-amber-300 hidden sm:inline">Access: UNVERIFIED</span>
            </div>
          </div>

          {/* Left Drawer: Layers & Infrastructure */}
          {layersDrawerOpen && (
            <InfrastructureDrawer
              layers={state.layers}
              undergroundXRay={state.undergroundXRay}
              interiorCutawayAll={state.interiorCutawayAll}
              infrastructure={state.infrastructure}
              selectedInfraId={selectedInfraId}
              onToggleLayer={handleToggleLayer}
              onToggleUndergroundXRay={handleToggleUndergroundXRay}
              onToggleInteriorCutawayAll={handleToggleInteriorCutawayAll}
              onSelectInfra={handleSelectInfraFromList}
              onClose={() => setLayersDrawerOpen(false)}
            />
          )}

          {/* Right Drawer: Selected Plot Inspector + Rough Interior Cutaway */}
          {selectedPlot && (
            <PlotInspectorDrawer
              plot={selectedPlot}
              onUpdatePlot={handleUpdatePlot}
              onFocusPlot={(p) =>
                canvasRef.current?.focusOnPosition(p.worldX, 1.2, p.worldZ, 21)
              }
              onExportPlot={(p) => exportTownshipReport('individual_plot', 'pdf', state, p)}
              onClose={() => setSelectedPlotId(null)}
            />
          )}

          {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
          <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(980px,95vw)] flex flex-col items-center pointer-events-none">
            <button
              type="button"
              onClick={() => setDockCollapsed((prev) => !prev)}
              className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#081026]/95 border border-b-0 border-cyan-500/30 text-[11px] font-medium text-cyan-200 hover:text-white transition-colors"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Show Controls (H)</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Hide Controls (H)</span>
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div className="pointer-events-auto w-full rounded-xl bg-[#081026]/95 border border-cyan-500/30 shadow-2xl px-3 py-2.5 space-y-2">
                {/* Row 1: Camera & Inspection Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLayersDrawerOpen((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        layersDrawerOpen
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Layers</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleUndergroundXRay}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        state.undergroundXRay
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Pipelines & X-Ray</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleInteriorCutawayAll}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        state.interiorCutawayAll
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      <Box className="w-3.5 h-3.5" />
                      <span>Cutaway Interiors</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlotId(null);
                        setSelectedInfraId('infra-hindu-temple');
                        setLayersDrawerOpen(true);
                        canvasRef.current?.focusOnPosition(-18.3, 1.5, -9.5, 22);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border bg-orange-500/15 border-orange-400/40 text-orange-200 hover:bg-orange-500/25 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Mandir</span>
                    </button>
                  </div>

                  {/* Camera Presets & Zoom */}
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => canvasRef.current?.applyCameraPreset('isometric')}
                      className="px-2 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200"
                    >
                      45° Iso
                    </button>
                    <button
                      type="button"
                      onClick={() => canvasRef.current?.applyCameraPreset('top')}
                      className="px-2 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200"
                    >
                      Top View
                    </button>
                    <button
                      type="button"
                      onClick={() => canvasRef.current?.zoomStep(0.8)}
                      title="Zoom in"
                      aria-label="Zoom in"
                      className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => canvasRef.current?.zoomStep(1.25)}
                      title="Zoom out"
                      aria-label="Zoom out"
                      className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleClearSelection();
                        canvasRef.current?.applyCameraPreset('isometric');
                      }}
                      title="Reset camera"
                      aria-label="Reset camera"
                      className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleFullscreen}
                      title="Toggle fullscreen"
                      aria-label="Toggle fullscreen"
                      className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="w-3.5 h-3.5" />
                      ) : (
                        <Maximize2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Row 2: Colour Legend */}
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1.5 border-t border-slate-800/80 text-[11px] text-slate-300">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {LEGEND_ITEMS.map((item) => (
                      <span key={item.label} className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>{item.label}</span>
                      </span>
                    ))}
                  </div>
                  <span className="text-slate-400 hidden md:inline">
                    Click any house or building to lift roof & inspect rough interior
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Non-3D Workspace Views */}
        {activeTab === 'financials' && (
          <FinancialDashboard
            state={state}
            onApplyPriceAll={handleApplyPriceAll}
            onUpdateBudgetItem={handleUpdateBudgetItem}
            onAddBudgetItem={handleAddBudgetItem}
            onDeleteBudgetItem={handleDeleteBudgetItem}
          />
        )}

        {activeTab === 'plots' && (
          <PlotInventoryTable
            plots={state.plots}
            onUpdatePlot={handleUpdatePlot}
            onInspectIn3D={(plotId) => {
              setActiveTab('township3d');
              window.setTimeout(() => handleSelectPlot(plotId), 60);
            }}
          />
        )}

        {activeTab === 'phases' && (
          <PhasesView
            phases={state.phases}
            plots={state.plots}
            onUpdatePhase={handleUpdatePhase}
          />
        )}

        {activeTab === 'location' && (
          <LocationAccessView
            scenarios={state.accessScenarios}
            activeScenarioId={state.activeAccessScenarioId}
            indicativeSiteLatLng={state.metadata.indicativeSiteLatLng}
            siteBoundaryVerified={state.metadata.siteBoundaryVerified}
            onSelectScenario={(id) =>
              setState((prev) => ({ ...prev, activeAccessScenarioId: id }))
            }
            onUpdateScenario={handleUpdateAccessScenario}
            onSetIndicativeSite={(pos) =>
              setState((prev) => ({
                ...prev,
                metadata: { ...prev.metadata, indicativeSiteLatLng: pos },
              }))
            }
            onToggleSiteVerified={(verified) =>
              setState((prev) => ({
                ...prev,
                metadata: { ...prev.metadata, siteBoundaryVerified: verified },
              }))
            }
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView state={state} selectedPlot={selectedPlot} />
        )}
      </main>

      <DisclaimerModal open={disclaimerOpen} onClose={() => setDisclaimerOpen(false)} />
    </div>
  );
}

export default App;
