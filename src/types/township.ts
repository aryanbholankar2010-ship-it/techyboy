export type PlotStatus = 'available' | 'sold' | 'reserved' | 'blocked';

export type PlotBuildingType =
  | 'commercial-store'
  | '2bhk-1floor'
  | '3bhk-1floor'
  | '2bhk-2floor'
  | '3bhk-3floor';

export type InfrastructureLayerKey =
  | 'plots'
  | 'roads'
  | 'parks'
  | 'drainage'
  | 'water'
  | 'electricity'
  | 'entrance'
  | 'facilities'
  | 'underground'
  | 'boundaries';

export type WorkspaceTab =
  | 'township3d'
  | 'financials'
  | 'plots'
  | 'phases'
  | 'location'
  | 'reports';

export type CameraPreset = 'isometric' | 'top' | 'entrance' | 'utilities';

export interface InteriorRoomSpec {
  name: string;
  dimensionsFt: string;
  areaSqFt: number;
}

export interface PlotRecord {
  id: string;
  plotNumber: string; // e.g., "001"
  label: string; // e.g., "Plot 001"
  block: 'A' | 'B' | 'C' | 'D';
  facing: 'North' | 'South' | 'East' | 'West';
  buildingType: PlotBuildingType;
  floors: 1 | 2 | 3;
  widthFt: number;
  depthFt: number;
  areaSqFt: number;
  pricePerSqFt: number;
  status: PlotStatus;
  phaseId: string;
  notes: string;
  // Local 3D coordinates in meters (center of plot on the 7-acre site plane)
  worldX: number;
  worldZ: number;
  rotationY: number;
  roadAccessLabel: string;
}

export interface InfrastructureComponent {
  id: string;
  name: string;
  layerKey: InfrastructureLayerKey;
  subLayer: 'surface' | 'underground';
  lengthOrArea: string;
  estimatedCostLakhs: number;
  status: 'Planned' | 'Preliminary Design' | 'Survey Pending' | 'Under Review';
  maintenanceNotes: string;
  hasInterior: boolean;
  interiorSummary?: string;
  interiorRooms?: InteriorRoomSpec[];
  focusPosition: [number, number, number];
}

export interface BudgetCategory {
  id: string;
  name: string;
  estimatedLakhs: number;
  actualSpentLakhs: number;
  notes: string;
  isCustom?: boolean;
}

export interface DevelopmentPhase {
  id: string;
  name: string;
  subtitle: string;
  budgetLakhs: number;
  expensesLakhs: number;
  completionPct: number;
  status: 'Not Started' | 'Preliminary Planning' | 'In Progress' | 'Completed';
  notes: string;
}

export interface AccessScenario {
  id: string;
  name: string;
  corridorWidthM: number;
  corridorLengthM: number;
  estimatedCostLakhs: number;
  legalStatus: 'UNVERIFIED' | 'SURVEY_PENDING' | 'VERIFIED_DOCUMENTED';
  notes: string;
  bearingDeg: number;
}

export interface ProjectMetadata {
  projectName: string;
  location: string;
  state: string;
  totalAcres: number;
  totalAreaSqFt: number;
  landClassification: string;
  ownership: string;
  existingRoadAccess: string;
  preferredPlotSizeSqFt: number;
  // Indicative site pin placed by user on Google Maps (marked unverified by default)
  indicativeSiteLatLng: { lat: number; lng: number } | null;
  siteBoundaryVerified: boolean;
}

export type LayerVisibility = Record<InfrastructureLayerKey, boolean>;

export interface TownshipState {
  metadata: ProjectMetadata;
  plots: PlotRecord[];
  infrastructure: InfrastructureComponent[];
  budget: BudgetCategory[];
  phases: DevelopmentPhase[];
  accessScenarios: AccessScenario[];
  activeAccessScenarioId: string;
  layers: LayerVisibility;
  undergroundXRay: boolean;
  interiorCutawayAll: boolean;
}
