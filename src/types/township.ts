export type PlotStatus = 'available' | 'sold' | 'reserved' | 'blocked';

export type PlotBuildingType =
  | 'commercial-store'
  | '2bhk-1floor'
  | '3bhk-1floor'
  | '2bhk-2floor'
  | '3bhk-3floor';

export type TownshipViewMode = 'master_plan' | 'plot_explorer' | 'future_vision';

export type EnvironmentLighting = 'daytime' | 'sunset' | 'night';

export type InfrastructureLayerKey =
  | 'plots'
  | 'internalRoads'
  | 'mainSpineRoad'
  | 'parks'
  | 'stormwaterDrainage'
  | 'undergroundDrainage'
  | 'water'
  | 'electricity'
  | 'streetLighting'
  | 'entrance'
  | 'facilities'
  | 'undergroundPipelines'
  | 'otherInfra'
  | 'boundaries';

export type WorkspaceTab =
  | 'township3d'
  | 'financials'
  | 'plots'
  | 'phases'
  | 'location'
  | 'reports';

export type CameraPreset = 'isometric' | 'perspective' | 'top' | 'entrance' | 'utilities';

export type AccessVerificationStatus =
  | 'Not Checked'
  | 'Under Verification'
  | 'Verified'
  | 'Not Available'
  | 'Requires Legal Review';

export interface InteriorRoomSpec {
  name: string;
  dimensionsFt: string;
  areaSqFt: number;
}

export interface PaymentReceipt {
  id: string;
  amount: number; // INR
  date: string; // YYYY-MM-DD
  mode: string; // e.g., Bank Transfer / Cheque / Recorded Receipt
  note: string;
}

export interface PriceHistoryEntry {
  date: string;
  oldRate: number;
  newRate: number;
  note: string;
}

export interface PlotRecord {
  id: string;
  plotNumber: string; // e.g., "001"
  label: string; // e.g., "Plot 001"
  block: 'A' | 'B' | 'C' | 'D';
  plotType: 'Residential' | 'Commercial Frontage' | 'Corner';
  facing: 'North' | 'South' | 'East' | 'West';
  roadFacingSide: 'North' | 'South' | 'East' | 'West';
  roadWidthM: number; // Preliminary road width in metres
  buildingType: PlotBuildingType; // Used ONLY in Future Township Vision mode
  floors: 1 | 2 | 3;
  widthFt: number;
  depthFt: number;
  areaSqFt: number;
  areaSqM: number;
  irregularSurveyedArea: boolean;
  pricePerSqFt: number;
  agreedSaleValue: number | null; // Optional agreed sale value when sold
  paymentReceipts: PaymentReceipt[]; // Independent of plot status
  priceHistory: PriceHistoryEntry[];
  status: PlotStatus;
  phaseId: string;
  surveyReference: string;
  adjacentPlots: string;
  restrictions: string;
  notes: string;
  lastUpdated: string;
  worldX: number;
  worldZ: number;
  rotationY: number;
  roadAccessLabel: string;
}

export interface InfrastructureComponent {
  id: string;
  name: string;
  category: string;
  layerKey: InfrastructureLayerKey;
  subLayer: 'surface' | 'underground';
  lengthOrArea: string;
  proposedDimensions: string;
  estimatedCostLakhs: number;
  status: 'Planned' | 'Preliminary Design' | 'Survey Pending' | 'Under Review';
  verificationStatus: 'UNVERIFIED' | 'PRELIMINARY' | 'CONCEPTUAL' | 'REQUIRES SURVEY' | 'REQUIRES APPROVAL';
  maintenanceNotes: string;
  hasInterior: boolean;
  interiorSummary?: string;
  interiorRooms?: InteriorRoomSpec[];
  focusPosition: [number, number, number];
}

export interface BudgetCategory {
  id: string;
  name: string;
  group: 'development' | 'financing_tax' | 'other';
  estimatedLakhs: number;
  actualSpentLakhs: number;
  notes: string;
  isCustom?: boolean;
}

export interface DevelopmentPhase {
  id: string;
  name: string;
  subtitle: string;
  plannedStartDate: string;
  plannedCompletionDate: string;
  actualStartDate: string;
  actualCompletionDate: string;
  budgetLakhs: number;
  expensesLakhs: number;
  completionPct: number;
  status: 'Not Started' | 'Preliminary Planning' | 'In Progress' | 'Completed';
  notes: string;
  documents: string;
}

export interface AccessScenario {
  id: string;
  name: string;
  routeType: 'Proposed Route' | 'Hypothetical Route' | 'Verified Existing Road';
  corridorWidthM: number;
  corridorLengthM: number;
  estimatedCostLakhs: number;
  legalStatus: AccessVerificationStatus;
  requiredDocumentation: string;
  supportingDocRefs: string;
  notes: string;
  bearingDeg: number;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  entityType: 'Plot' | 'Payment' | 'Budget' | 'Infrastructure' | 'Phase' | 'Access';
  entityLabel: string;
  previousValue: string;
  newValue: string;
  description: string;
}

export type WaterSystemOption =
  | 'overhead_tank_borewell'
  | 'municipal_tie_in'
  | 'dual_hybrid';

export type ElectricalConnectionOption =
  | 'overhead_poles_250kva'
  | 'underground_armoured_250kva'
  | 'solar_hybrid_500kva';

export interface ProjectMetadata {
  projectName: string;
  entranceGateName: string;
  location: string;
  state: string;
  totalAcres: number;
  totalAreaSqFt: number;
  totalAreaSqM: number;
  landClassification: string;
  ownership: string;
  existingRoadAccess: string;
  accessVerificationStatus: AccessVerificationStatus;
  preferredPlotSizeSqFt: number;
  landOpportunityValueLakhs: number;
  waterSystemOption: WaterSystemOption;
  electricalConnectionOption: ElectricalConnectionOption;
  indicativeSiteLatLng: { lat: number; lng: number } | null;
  siteBoundaryVerified: boolean;
  uploadedKmlPolygon: { lat: number; lng: number }[] | null;
  uploadedKmlName: string | null;
}

export type LayerVisibility = Record<InfrastructureLayerKey, boolean>;

export interface PlotExplorerFilterState {
  search: string;
  status: 'all' | PlotStatus;
  block: 'all' | 'A' | 'B' | 'C' | 'D';
  areaRange: 'all' | 'lt1200' | '1200to1600' | 'gt1600';
  priceRange: 'all' | 'lt15L' | '15to20L' | 'gt20L';
}

export interface CinematicIntroState {
  active: boolean;
  playing: boolean;
  progress: number; // 0..1
  speed: 0.5 | 1 | 1.5 | 2;
  sceneIndex: number; // 1..7
  sceneTitle: string;
  sceneSubtitle: string;
  reducedEffects: boolean;
  completedOnce: boolean;
}

export interface TownshipState {
  metadata: ProjectMetadata;
  viewMode: TownshipViewMode;
  environmentLighting: EnvironmentLighting;
  showConceptBuildings: boolean; // Toggle within Future Township Vision mode
  plots: PlotRecord[];
  infrastructure: InfrastructureComponent[];
  budget: BudgetCategory[];
  phases: DevelopmentPhase[];
  accessScenarios: AccessScenario[];
  activeAccessScenarioId: string;
  layers: LayerVisibility;
  undergroundXRay: boolean;
  interiorCutawayAll: boolean;
  auditLog: AuditLogEntry[];
}
