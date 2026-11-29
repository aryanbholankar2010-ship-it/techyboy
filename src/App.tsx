import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Droplets,
  Eye,
  Filter,
  Layers,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  Sparkles,
  Sun,
  Sunset,
  Trees,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  createInitialTownshipState,
  getPlotContainmentMap,
  SITE_POLYGON_VERTICES,
} from './data/initialTownshipData';
import {
  AccessScenario,
  AuditLogEntry,
  BudgetCategory,
  CinematicIntroState,
  DevelopmentPhase,
  ElectricalConnectionOption,
  EnvironmentLighting,
  InfrastructureComponent,
  InfrastructureLayerKey,
  PlotExplorerFilterState,
  PlotRecord,
  ProjectMetadata,
  TownshipState,
  TownshipViewMode,
  WaterSystemOption,
  WorkspaceTab,
} from './types/township';
import { computeFinancialSummary, formatINRCompact } from './utils/financials';
import { exportTownshipReport } from './utils/exports';
import {
  analyzeBoundaryPolygon,
  OFFICIAL_PLANNING_ACRES,
  REFERENCE_KML_ACRES,
} from './utils/geospatial';
import { TownshipCanvas, TownshipCanvasHandle } from './three/TownshipCanvas';
import { TopNavBar } from './components/TopNavBar';
import { PlotAuditMeta, PlotInspectorDrawer } from './components/PlotInspectorDrawer';
import { InfrastructureDrawer } from './components/InfrastructureDrawer';
import { DEFAULT_EXPLORER_FILTER, PlotExplorerDrawer } from './components/PlotExplorerDrawer';
import { FinancialDashboard } from './components/FinancialDashboard';
import { PlotInventoryTable } from './components/PlotInventoryTable';
import { PhasesView } from './components/PhasesView';
import { LocationAccessView } from './components/LocationAccessView';
import { ReportsView } from './components/ReportsView';
import { DisclaimerModal } from './components/DisclaimerModal';

const STORAGE_KEY = 'holoplan_jalgaon_v4';

function loadInitialState(): TownshipState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as TownshipState;
      if (parsed && Array.isArray(parsed.plots) && parsed.plots.length > 0 && parsed.viewMode) {
        const fallback = createInitialTownshipState();
        return {
          ...fallback,
          ...parsed,
          environmentLighting: parsed.environmentLighting || 'night',
          layers: {
            ...fallback.layers,
            ...(parsed.layers || {}),
          },
          metadata: {
            ...fallback.metadata,
            ...parsed.metadata,
          },
        };
      }
    }
  } catch {
    // Fallback to initial state
  }
  return createInitialTownshipState();
}

function nowStamp(): string {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
}

const LEGEND_ITEMS = [
  { label: 'Available', color: '#2563eb' },
  { label: 'Sold', color: '#16a34a' },
  { label: 'Reserved', color: '#eab308' },
  { label: 'Blocked', color: '#dc2626' },
  { label: 'Roads', color: '#64748b' },
  { label: 'Parks', color: '#4ade80' },
  { label: 'Utilities', color: '#a855f7' },
  { label: 'Samrudhi Gate', color: '#f97316' },
];

const VIEW_MODES: { id: TownshipViewMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'master_plan', label: 'Master Plan', icon: MapIcon },
  { id: 'plot_explorer', label: 'Plot Explorer', icon: Compass },
  { id: 'future_vision', label: 'Future Township Vision', icon: Building2 },
];

const LIGHTING_MODES: {
  id: EnvironmentLighting;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'daytime', label: 'Daytime', icon: Sun },
  { id: 'sunset', label: 'Sunset', icon: Sunset },
  { id: 'night', label: 'Night', icon: Moon },
];

export function App() {
  const [state, setState] = useState<TownshipState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('township3d');
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(null);
  const [selectedInfraId, setSelectedInfraId] = useState<string | null>(null);
  const [layersDrawerOpen, setLayersDrawerOpen] = useState(false);
  const [explorerDrawerOpen, setExplorerDrawerOpen] = useState(false);
  const [explorerFilter, setExplorerFilter] = useState<PlotExplorerFilterState>(DEFAULT_EXPLORER_FILTER);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [disclaimerOpen, setDisclaimerOpen] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [initialReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  );
  const [introState, setIntroState] = useState<CinematicIntroState>(() => ({
    active: !initialReducedMotion,
    playing: !initialReducedMotion,
    progress: initialReducedMotion ? 1 : 0,
    speed: 1,
    sceneIndex: initialReducedMotion ? 7 : 1,
    sceneTitle: initialReducedMotion ? 'Master Plan Ready' : 'Awakening Land',
    sceneSubtitle: initialReducedMotion
      ? 'Samrudhi Nagar Interactive 3D Master Plan'
      : 'Scanning preliminary Jalgaon site perimeter near KBCNMU',
    reducedEffects: initialReducedMotion,
    completedOnce: initialReducedMotion,
  }));

  const canvasRef = useRef<TownshipCanvasHandle | null>(null);
  const rootContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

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

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const financialSummary = useMemo(() => computeFinancialSummary(state), [state]);

  const boundaryMetrics = useMemo(
    () =>
      state.metadata.uploadedKmlPolygon
        ? analyzeBoundaryPolygon(state.metadata.uploadedKmlPolygon)
        : null,
    [state.metadata.uploadedKmlPolygon],
  );
  const hasCustomBoundary = Boolean(boundaryMetrics);
  const activePolygonXZ = useMemo(
    () => (boundaryMetrics ? boundaryMetrics.localPolygonXZ : SITE_POLYGON_VERTICES),
    [boundaryMetrics],
  );
  const plotContainmentMap = useMemo(
    () => getPlotContainmentMap(state.plots, activePolygonXZ),
    [state.plots, activePolygonXZ],
  );
  const plotsInsideBoundaryCount = useMemo(
    () => state.plots.filter((p) => plotContainmentMap[p.id] !== false).length,
    [state.plots, plotContainmentMap],
  );

  const selectedPlot = useMemo(
    () => state.plots.find((p) => p.id === selectedPlotId) || null,
    [state.plots, selectedPlotId],
  );

  const makeAuditEntry = (
    entityType: AuditLogEntry['entityType'],
    entityLabel: string,
    previousValue: string,
    newValue: string,
    description: string,
  ): AuditLogEntry => ({
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowStamp(),
    entityType,
    entityLabel,
    previousValue,
    newValue,
    description,
  });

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
    setExplorerDrawerOpen(false);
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
      canvasRef.current?.skipIntro();
      setActiveTab('township3d');
      setSelectedInfraId(null);
      setSelectedPlotId(match.id);
      if (state.viewMode === 'master_plan') {
        setState((prev) => ({ ...prev, viewMode: 'plot_explorer' }));
      }
      window.setTimeout(() => {
        canvasRef.current?.focusOnPosition(match.worldX, 1.2, match.worldZ, 21);
      }, 60);
    },
    [state.plots, state.viewMode],
  );

  const handleUpdatePlot = useCallback(
    (plotId: string, patch: Partial<PlotRecord>, auditMeta?: PlotAuditMeta) => {
      setState((prev) => {
        const target = prev.plots.find((p) => p.id === plotId);
        const nextPlots = prev.plots.map((p) => (p.id === plotId ? { ...p, ...patch } : p));
        let nextLog = prev.auditLog;
        if (auditMeta && target) {
          const entry = makeAuditEntry(
            auditMeta.entityType || 'Plot',
            target.label,
            auditMeta.previousValue || '-',
            auditMeta.newValue || '-',
            auditMeta.description,
          );
          nextLog = [entry, ...prev.auditLog].slice(0, 200);
        }
        return { ...prev, plots: nextPlots, auditLog: nextLog };
      });
    },
    [],
  );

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
        ? {
            ...prev.layers,
            stormwaterDrainage: true,
            undergroundDrainage: true,
            water: true,
            undergroundPipelines: true,
          }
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
    setState((prev) => {
      const today = new Date().toISOString().slice(0, 10);
      const nextPlots = prev.plots.map((p) => {
        if (onlyUnsold && (p.status === 'sold' || p.status === 'blocked')) {
          return p;
        }
        if (p.pricePerSqFt === pricePerSqFt) return p;
        return {
          ...p,
          pricePerSqFt,
          lastUpdated: today,
          priceHistory: [
            {
              date: today,
              oldRate: p.pricePerSqFt,
              newRate: pricePerSqFt,
              note: onlyUnsold ? 'Bulk simulator update (unsold)' : 'Bulk simulator update (all)',
            },
            ...(p.priceHistory || []),
          ],
        };
      });
      const entry = makeAuditEntry(
        'Plot',
        onlyUnsold ? 'Unsold Plots' : 'All Plots',
        'Previous rates',
        `₹${pricePerSqFt}/sq.ft.`,
        `Applied simulated asking rate ₹${pricePerSqFt}/sq.ft. to ${onlyUnsold ? 'unsold plots' : 'all plots'}.`,
      );
      return {
        ...prev,
        plots: nextPlots,
        auditLog: [entry, ...prev.auditLog].slice(0, 200),
      };
    });
  }, []);

  const handleUpdateLandOpportunityValue = useCallback((lakhs: number) => {
    setState((prev) => {
      const entry = makeAuditEntry(
        'Budget',
        'Land Opportunity Value',
        `₹${prev.metadata.landOpportunityValueLakhs} L`,
        `₹${lakhs} L`,
        'Updated imputed land opportunity value assumption.',
      );
      return {
        ...prev,
        metadata: { ...prev.metadata, landOpportunityValueLakhs: lakhs },
        auditLog: [entry, ...prev.auditLog].slice(0, 200),
      };
    });
  }, []);

  const handleUpdateBudgetItem = useCallback((id: string, patch: Partial<BudgetCategory>) => {
    setState((prev) => ({
      ...prev,
      budget: prev.budget.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  }, []);

  const handleAddBudgetItem = useCallback((item: Omit<BudgetCategory, 'id'>) => {
    setState((prev) => {
      const entry = makeAuditEntry(
        'Budget',
        item.name,
        '-',
        `₹${item.estimatedLakhs} L`,
        `Added custom budget category "${item.name}".`,
      );
      return {
        ...prev,
        budget: [...prev.budget, { ...item, id: `b-custom-${Date.now()}` }],
        auditLog: [entry, ...prev.auditLog].slice(0, 200),
      };
    });
  }, []);

  const handleDeleteBudgetItem = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.budget.find((b) => b.id === id);
      const entry = target
        ? makeAuditEntry(
            'Budget',
            target.name,
            `₹${target.estimatedLakhs} L`,
            'Removed',
            `Deleted budget category "${target.name}".`,
          )
        : null;
      return {
        ...prev,
        budget: prev.budget.filter((b) => b.id !== id),
        auditLog: entry ? [entry, ...prev.auditLog].slice(0, 200) : prev.auditLog,
      };
    });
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

  const handleUpdateMetadata = useCallback((patch: Partial<ProjectMetadata>, auditDesc?: string) => {
    setState((prev) => {
      const nextMeta = { ...prev.metadata, ...patch };
      let nextLog = prev.auditLog;
      if (auditDesc) {
        const entry = makeAuditEntry(
          'Access',
          'Site Access & Boundary',
          prev.metadata.accessVerificationStatus,
          nextMeta.accessVerificationStatus,
          auditDesc,
        );
        nextLog = [entry, ...prev.auditLog].slice(0, 200);
      }
      return { ...prev, metadata: nextMeta, auditLog: nextLog };
    });
  }, []);

  const handleChangeWaterOption = useCallback((opt: WaterSystemOption) => {
    const costMap: Record<WaterSystemOption, number> = {
      overhead_tank_borewell: 14,
      municipal_tie_in: 12,
      dual_hybrid: 17,
    };
    const nextCost = costMap[opt];
    setState((prev) => {
      const entry = makeAuditEntry(
        'Infrastructure',
        'Water Pipeline System',
        prev.metadata.waterSystemOption,
        opt,
        `Switched water supply architecture to ${opt} (₹${nextCost}L est.).`,
      );
      return {
        ...prev,
        metadata: { ...prev.metadata, waterSystemOption: opt },
        layers: { ...prev.layers, water: true },
        budget: prev.budget.map((b) =>
          b.id === 'b-water' ? { ...b, estimatedLakhs: nextCost } : b,
        ),
        infrastructure: prev.infrastructure.map((inf) =>
          inf.id === 'infra-water' ? { ...inf, estimatedCostLakhs: nextCost } : inf,
        ),
        auditLog: [entry, ...prev.auditLog].slice(0, 200),
      };
    });
  }, []);

  const handleChangeElectricalOption = useCallback((opt: ElectricalConnectionOption) => {
    const costMap: Record<ElectricalConnectionOption, number> = {
      overhead_poles_250kva: 15,
      underground_armoured_250kva: 24,
      solar_hybrid_500kva: 28,
    };
    const nextCost = costMap[opt];
    setState((prev) => {
      const entry = makeAuditEntry(
        'Infrastructure',
        'Electrical Connection',
        prev.metadata.electricalConnectionOption,
        opt,
        `Switched electrical distribution option to ${opt} (₹${nextCost}L est.).`,
      );
      return {
        ...prev,
        metadata: {
          ...prev.metadata,
          electricalConnectionOption: opt,
        },
        layers: {
          ...prev.layers,
          electricity: true,
          undergroundPipelines:
            opt === 'underground_armoured_250kva' ? true : prev.layers.undergroundPipelines,
        },
        budget: prev.budget.map((b) =>
          b.id === 'b-electricity' ? { ...b, estimatedLakhs: nextCost } : b,
        ),
        infrastructure: prev.infrastructure.map((inf) =>
          inf.id === 'infra-electricity' ? { ...inf, estimatedCostLakhs: nextCost } : inf,
        ),
        auditLog: [entry, ...prev.auditLog].slice(0, 200),
      };
    });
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
      className="w-screen h-screen flex flex-col bg-[#041219] text-slate-100 overflow-hidden"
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
        <div className={`absolute inset-0 ${activeTab === 'township3d' ? 'block' : 'hidden'}`}>
          <TownshipCanvas
            ref={canvasRef}
            plots={state.plots}
            layers={state.layers}
            viewMode={state.viewMode}
            environmentLighting={state.environmentLighting}
            showConceptBuildings={state.showConceptBuildings}
            waterSystemOption={state.metadata.waterSystemOption}
            electricalConnectionOption={state.metadata.electricalConnectionOption}
            selectedPlotId={selectedPlotId}
            selectedInfraId={selectedInfraId}
            undergroundXRay={state.undergroundXRay}
            interiorCutawayAll={state.interiorCutawayAll}
            autoRotate={autoRotate}
            viewportVisible={activeTab === 'township3d'}
            sitePolygonXZ={activePolygonXZ}
            siteBoundaryVerified={state.metadata.siteBoundaryVerified}
            hasCustomBoundary={hasCustomBoundary}
            plotContainmentMap={plotContainmentMap}
            explorerFilter={state.viewMode === 'plot_explorer' ? explorerFilter : undefined}
            initialReducedMotion={initialReducedMotion}
            onIntroStateChange={setIntroState}
            onSelectPlot={handleSelectPlot}
            onSelectInfra={handleSelectInfra}
            onClearSelection={handleClearSelection}
          />

          {/* Top-Left 6-Metric Telemetry Strip + Boundary/Access Badge */}
          <div className="pointer-events-none fixed top-16 left-3 z-10 max-w-[calc(100vw-24px)] space-y-1.5">
            <div className="pointer-events-auto inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3.5 py-2 rounded-lg bg-[#061b24]/95 border border-teal-400/30 text-xs shadow-lg">
              <span className="font-semibold text-cyan-300">
                7.00 Acres · 3,04,920 sq.ft.
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span
                className="text-amber-300 font-mono-tabular"
                title={
                  boundaryMetrics
                    ? `Uploaded KML: ${boundaryMetrics.areaAcres.toFixed(2)} Acres vs 7.00 Acres official`
                    : 'Preliminary Google Earth KML measures ~7.43 Acres vs 7.00 Acres official (REQUIRES SURVEY)'
                }
              >
                {boundaryMetrics
                  ? `KML: ${boundaryMetrics.areaAcres.toFixed(2)} Ac (${boundaryMetrics.discrepancyAcres >= 0 ? '+' : ''}${boundaryMetrics.discrepancyAcres.toFixed(2)})`
                  : `KML Ref: ~${REFERENCE_KML_ACRES.toFixed(2)} Ac (+${(REFERENCE_KML_ACRES - OFFICIAL_PLANNING_ACRES).toFixed(2)})`}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-200 font-mono-tabular">
                Potential: {formatINRCompact(financialSummary.potentialGrossRevenue)}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-cyan-200 font-mono-tabular">
                Realized: {formatINRCompact(financialSummary.realizedSaleValue)}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-emerald-300 font-mono-tabular">
                Cash Recd: {formatINRCompact(financialSummary.actualCashCollected)}
              </span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
              <span className="text-slate-200 font-mono-tabular hidden sm:inline">
                Est. Profit: {formatINRCompact(financialSummary.estimatedNetProfit)}
              </span>
              <span className="text-slate-600 hidden md:inline" aria-hidden="true">·</span>
              <span
                className={`hidden md:inline font-medium ${
                  state.metadata.accessVerificationStatus === 'Verified'
                    ? 'text-emerald-300'
                    : 'text-amber-300'
                }`}
              >
                Access: {state.metadata.accessVerificationStatus.toUpperCase()}
              </span>
            </div>

            {/* 3-Mode Visualization Switcher + Future Vision Toggle */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center p-1 rounded-lg bg-[#061b24]/95 border border-teal-400/30 shadow-lg">
                {VIEW_MODES.map((m) => {
                  const Icon = m.icon;
                  const active = state.viewMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setState((prev) => ({
                          ...prev,
                          viewMode: m.id,
                          showConceptBuildings:
                            m.id === 'future_vision' ? true : prev.showConceptBuildings,
                        }));
                        if (m.id === 'plot_explorer') {
                          setLayersDrawerOpen(false);
                          setExplorerDrawerOpen(true);
                        } else {
                          setExplorerDrawerOpen(false);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        active
                          ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/45'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {state.viewMode === 'future_vision' && (
                <button
                  type="button"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      showConceptBuildings: !prev.showConceptBuildings,
                    }))
                  }
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border shadow-lg transition-colors ${
                    state.showConceptBuildings
                      ? 'bg-amber-500/20 border-amber-400/45 text-amber-200'
                      : 'bg-[#081026]/92 border-slate-700 text-slate-300'
                  }`}
                >
                  {state.showConceptBuildings ? 'Concept Buildings: ON' : 'Concept Buildings: OFF'}
                </button>
              )}
            </div>

            {/* Mandatory Future Vision Disclaimer Banner */}
            {state.viewMode === 'future_vision' && (
              <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/45 text-[11px] text-amber-100 shadow-lg">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  Conceptual future-development visualization. Buildings are illustrative and are not evidence of construction approval.
                </span>
              </div>
            )}
          </div>

          {/* Cinematic 7-Scene Materialisation HUD (No backdrop-blur over WebGL) */}
          {introState.active && (
            <>
              <div className="pointer-events-none fixed top-16 right-3 z-20 w-[min(340px,calc(100vw-24px))]">
                <div className="rounded-xl bg-[#061b24]/95 border border-teal-400/40 shadow-2xl px-3.5 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono-tabular font-semibold text-cyan-300 uppercase tracking-wider">
                      Scene {introState.sceneIndex} / 7
                    </span>
                    <span className="font-mono-tabular text-slate-400">
                      {Math.round(introState.progress * 100)}%
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-white">
                    {introState.sceneTitle}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {introState.sceneSubtitle}
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-cyan-400 transition-[width] duration-75"
                      style={{ width: `${Math.round(introState.progress * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {introState.progress >= 0.81 && (() => {
                const typingFrac = Math.max(0, Math.min(1, (introState.progress - 0.83) / 0.13));
                const fullName = 'SAMRUDHI NAGAR';
                const typedCount = Math.round(typingFrac * fullName.length);
                const typedTitle = fullName.slice(0, typedCount);
                const isTyping = typedCount < fullName.length;
                return (
                  <div className="pointer-events-none fixed inset-x-0 top-36 z-20 flex justify-center px-4">
                    <div className="px-6 py-4 rounded-xl bg-[#051822]/95 border border-amber-400/45 shadow-2xl text-center space-y-1 min-w-[min(420px,90vw)]">
                      <div className="text-[11px] uppercase tracking-[0.22em] text-cyan-300 font-semibold">
                        HoloPlan Jalgaon · Entrance Gate Finale
                      </div>
                      <h2 className="text-2xl sm:text-3xl font-bold tracking-[0.14em] text-amber-300 font-mono-tabular min-h-[2.25rem]">
                        {typedTitle}
                        {isTyping && (
                          <span className="inline-block w-0.5 h-6 sm:h-7 bg-cyan-300 align-middle ml-1" />
                        )}
                      </h2>
                      <div
                        className={`text-xs sm:text-sm font-medium tracking-wide transition-opacity duration-300 ${
                          isTyping ? 'opacity-30 text-slate-400' : 'opacity-100 text-slate-200'
                        }`}
                      >
                        Dream • Plan • Prosper
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Near KBCNMU Main Gate, Jalgaon · 7.00 Acres (Conceptual Boundary — Requires Survey)
                      </div>
                    </div>
                  </div>
                );
              })()}
            </>
          )}

          {/* Left Drawer: Mode 2 Plot Explorer Filters */}
          {explorerDrawerOpen && !introState.active && (
            <PlotExplorerDrawer
              plots={state.plots}
              filter={explorerFilter}
              selectedPlotId={selectedPlotId}
              hasCustomBoundary={hasCustomBoundary}
              plotContainmentMap={plotContainmentMap}
              onChangeFilter={setExplorerFilter}
              onSelectPlot={handleSelectPlot}
              onOpenFullTable={() => setActiveTab('plots')}
              onClose={() => setExplorerDrawerOpen(false)}
            />
          )}

          {/* Left Drawer: 14 Infrastructure Layers & Utility Options */}
          {layersDrawerOpen && !introState.active && (
            <InfrastructureDrawer
              viewMode={state.viewMode}
              layers={state.layers}
              undergroundXRay={state.undergroundXRay}
              interiorCutawayAll={state.interiorCutawayAll}
              waterSystemOption={state.metadata.waterSystemOption}
              electricalConnectionOption={state.metadata.electricalConnectionOption}
              infrastructure={state.infrastructure}
              selectedInfraId={selectedInfraId}
              onToggleLayer={handleToggleLayer}
              onToggleUndergroundXRay={handleToggleUndergroundXRay}
              onToggleInteriorCutawayAll={handleToggleInteriorCutawayAll}
              onChangeWaterOption={handleChangeWaterOption}
              onChangeElectricalOption={handleChangeElectricalOption}
              onSelectInfra={handleSelectInfraFromList}
              onClose={() => setLayersDrawerOpen(false)}
            />
          )}

          {/* Right Drawer: Selected Plot Inspector */}
          {selectedPlot && !introState.active && (
            <PlotInspectorDrawer
              plot={selectedPlot}
              allPlots={state.plots}
              viewMode={state.viewMode}
              showConceptBuildings={state.showConceptBuildings}
              outsideCustomBoundary={
                hasCustomBoundary && plotContainmentMap[selectedPlot.id] === false
              }
              onUpdatePlot={handleUpdatePlot}
              onFocusPlot={(p) =>
                canvasRef.current?.focusOnPosition(p.worldX, 1.2, p.worldZ, 21)
              }
              onExportPlot={(p) => exportTownshipReport('individual_plot', 'pdf', state, p)}
              onClose={() => setSelectedPlotId(null)}
            />
          )}

          {/* Cinematic Intro Transport Bar OR Collapsible Bottom Control Dock */}
          {introState.active ? (
            <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(920px,95vw)] pointer-events-auto">
              <div className="rounded-xl bg-[#061b24]/95 border border-teal-400/40 shadow-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      introState.playing
                        ? canvasRef.current?.pauseIntro()
                        : canvasRef.current?.playIntro()
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 whitespace-nowrap"
                  >
                    {introState.playing ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Play</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => canvasRef.current?.replayIntro()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Replay</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => canvasRef.current?.resetIntro()}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 whitespace-nowrap"
                  >
                    Reset
                  </button>
                </div>

                <div className="flex-1 min-w-[160px] flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={1000}
                    value={Math.round(introState.progress * 1000)}
                    aria-label="Cinematic sequence timeline"
                    onChange={(e) =>
                      canvasRef.current?.seekIntro(Number(e.target.value) / 1000)
                    }
                    className="w-full accent-cyan-400"
                  />
                  <span className="text-[11px] font-mono-tabular text-cyan-300 w-9 text-right shrink-0">
                    {Math.round(introState.progress * 100)}%
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-900 border border-slate-700">
                    {([0.5, 1, 1.5, 2] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => canvasRef.current?.setIntroSpeed(spd)}
                        className={`px-2 py-1 text-[11px] font-mono-tabular rounded-md whitespace-nowrap ${
                          introState.speed === spd
                            ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      canvasRef.current?.setIntroReducedEffects(!introState.reducedEffects)
                    }
                    aria-pressed={introState.reducedEffects}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                      introState.reducedEffects
                        ? 'bg-amber-500/20 border-amber-400/45 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    Reduced FX
                  </button>

                  <button
                    type="button"
                    onClick={() => canvasRef.current?.skipIntro()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 whitespace-nowrap"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>Return to Completed 3D Model</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(1080px,95vw)] flex flex-col items-center pointer-events-none">
            <button
              type="button"
              onClick={() => setDockCollapsed((prev) => !prev)}
              className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#061b24]/95 border border-b-0 border-teal-400/30 text-[11px] font-medium text-teal-200 hover:text-white transition-colors"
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
              <div className="pointer-events-auto w-full rounded-xl bg-[#061b24]/95 border border-teal-400/30 shadow-2xl px-3 py-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setExplorerDrawerOpen(false);
                        setLayersDrawerOpen((prev) => !prev);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap transition-colors ${
                        layersDrawerOpen
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Layers (14)</span>
                    </button>

                    {state.viewMode === 'plot_explorer' && (
                      <button
                        type="button"
                        onClick={() => {
                          setLayersDrawerOpen(false);
                          setExplorerDrawerOpen((prev) => !prev);
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap transition-colors ${
                          explorerDrawerOpen
                            ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                            : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                        }`}
                      >
                        <Filter className="w-3.5 h-3.5" />
                        <span>Explorer Filters</span>
                      </button>
                    )}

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

                    {state.viewMode === 'future_vision' && (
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
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlotId(null);
                        setSelectedInfraId('infra-water');
                        setLayersDrawerOpen(true);
                        canvasRef.current?.focusOnPosition(47.5, 2, -10.9, 24);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border bg-cyan-500/15 border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/25 transition-colors"
                    >
                      <Droplets className="w-3.5 h-3.5" />
                      <span>Water Options</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlotId(null);
                        setSelectedInfraId('infra-electricity');
                        setLayersDrawerOpen(true);
                        canvasRef.current?.focusOnPosition(47.5, 2, -0.8, 24);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25 transition-colors"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Electrical Options</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlotId(null);
                        setSelectedInfraId('infra-central-park');
                        setLayersDrawerOpen(true);
                        canvasRef.current?.focusOnPosition(-18.3, 1.0, 5.5, 28);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border bg-emerald-500/15 border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                    >
                      <Trees className="w-3.5 h-3.5" />
                      <span>Park & Playground</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlotId(null);
                        setSelectedInfraId('infra-entrance-gate');
                        setLayersDrawerOpen(true);
                        canvasRef.current?.applyCameraPreset('entrance');
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25 transition-colors"
                    >
                      <span>Samrudhi Gate</span>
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
                      onClick={() => canvasRef.current?.applyCameraPreset('perspective')}
                      className="px-2 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200"
                    >
                      Perspective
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

                {/* Row 2: Environment Lighting & Presentation Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="Environment Lighting"
                      className="inline-flex flex-wrap items-center gap-1.5"
                    >
                      <span className="text-[11px] font-medium text-slate-400 mr-1 whitespace-nowrap">
                        Environment Lighting:
                      </span>
                      <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-900 border border-slate-700/80">
                        {LIGHTING_MODES.map((mode) => {
                          const Icon = mode.icon;
                          const active = state.environmentLighting === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() =>
                                setState((prev) => ({ ...prev, environmentLighting: mode.id }))
                              }
                              aria-pressed={active}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                                active
                                  ? mode.id === 'daytime'
                                    ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50'
                                    : mode.id === 'sunset'
                                      ? 'bg-orange-500/25 text-orange-200 border border-orange-400/50'
                                      : 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50'
                                  : 'text-slate-300 hover:text-white border border-transparent'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              <span>{mode.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setAutoRotate((prev) => !prev)}
                      aria-pressed={autoRotate}
                      title={
                        autoRotate
                          ? 'Pause cinematic township orbit rotation'
                          : 'Slowly rotate 3D scene around township center'
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                        autoRotate
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/30'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500 hover:text-white'
                      }`}
                    >
                      {autoRotate ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pause Auto-Rotate</span>
                        </>
                      ) : (
                        <>
                          <RotateCw className="w-3.5 h-3.5" />
                          <span>Cinematic Auto-Rotate</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setLayersDrawerOpen(false);
                        setExplorerDrawerOpen(false);
                        canvasRef.current?.replayIntro();
                      }}
                      title="Replay 7-scene nano-particle materialisation sequence"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border bg-cyan-500/15 border-cyan-400/45 text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Cinematic Intro</span>
                    </button>
                  </div>
                  <span className="text-[11px] text-slate-400 hidden xl:inline">
                    {state.viewMode === 'master_plan'
                      ? 'Master Plan: Empty demarcated plots (Conceptual Boundary)'
                      : state.viewMode === 'plot_explorer'
                        ? 'Plot Explorer: Click any plot to highlight, dim others & compare'
                        : 'Future Vision: Click any conceptual building to inspect rough interior'}
                  </span>
                </div>

                {/* Row 3: Colour Legend */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1.5 border-t border-slate-800/80 text-[11px] text-slate-300">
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
              </div>
            )}
            </div>
          )}
        </div>

        {/* Non-3D Workspace Views */}
        {activeTab === 'financials' && (
          <FinancialDashboard
            state={state}
            boundaryMetrics={boundaryMetrics}
            onApplyPriceAll={handleApplyPriceAll}
            onUpdateLandOpportunityValue={handleUpdateLandOpportunityValue}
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
              setState((prev) => ({
                ...prev,
                viewMode: prev.viewMode === 'master_plan' ? 'plot_explorer' : prev.viewMode,
              }));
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
            metadata={state.metadata}
            scenarios={state.accessScenarios}
            activeScenarioId={state.activeAccessScenarioId}
            boundaryMetrics={boundaryMetrics}
            totalPlots={state.plots.length}
            plotsInsideBoundaryCount={plotsInsideBoundaryCount}
            onSelectScenario={(id) =>
              setState((prev) => ({ ...prev, activeAccessScenarioId: id }))
            }
            onUpdateScenario={handleUpdateAccessScenario}
            onUpdateMetadata={handleUpdateMetadata}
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
