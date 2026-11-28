import {
  AccessScenario,
  BudgetCategory,
  DevelopmentPhase,
  InfrastructureComponent,
  LayerVisibility,
  PlotBuildingType,
  PlotRecord,
  PlotStatus,
  TownshipState,
} from '../types/township';

const FT_TO_M = 0.3048;

// Exact 7-acre trapezoidal site boundary modeled after the user's Google Earth screenshot
// Vertices [xMeters, zMeters] where -Z is North (highway side), +Z is South, -X is West, +X is East.
// Shoelace area = 28,330 sq.m = 7.00 acres = 304,941 sq.ft.
// Note: Actual cadastral survey coordinates remain UNVERIFIED until measured by a licensed surveyor.
export const SITE_POLYGON_VERTICES: [number, number][] = [
  [-58, -124], // North-West corner (near highway)
  [36, -104], // North-East corner (highway slant)
  [88, 126], // South-East corner (widens SE)
  [-68, 106], // South-West corner
];

export const SITE_WIDTH_M = 156;
export const SITE_DEPTH_M = 250;

export function isPointInsideSitePolygon(x: number, z: number, insetM = 1.5): boolean {
  // Linear interpolation check along West/East and North/South edges of our quad
  const tWest = (z + 124) / 230;
  const xWest = -58 + (-10) * tWest;
  const tEast = (z + 104) / 230;
  const xEast = 36 + 52 * tEast;

  const tNorth = (x + 58) / 94;
  const zNorth = -124 + 20 * tNorth;
  const tSouth = (x + 68) / 156;
  const zSouth = 106 + 20 * tSouth;

  return (
    x >= xWest + insetM &&
    x <= xEast - insetM &&
    z >= zNorth + insetM &&
    z <= zSouth - insetM
  );
}

export const BUILDING_TYPE_LABELS: Record<PlotBuildingType, string> = {
  'commercial-store': 'Commercial Store / Shop (G)',
  '2bhk-1floor': '2 BHK House (1 Floor)',
  '3bhk-1floor': '3 BHK Bungalow (1 Floor)',
  '2bhk-2floor': '2 BHK Duplex (2 Floors)',
  '3bhk-3floor': '3 BHK Villa / Apt (3 Floors)',
};

function buildInitialPlots(): PlotRecord[] {
  const plots: PlotRecord[] = [];
  let idx = 1;

  const getInitialStatus = (num: number): PlotStatus => {
    const soldSet = new Set([1, 2, 5, 8, 12, 15, 19, 24, 29, 34, 41, 48, 53, 62, 68, 75, 84, 92]);
    const reservedSet = new Set([3, 7, 14, 21, 27, 36, 44, 51, 59, 66, 73, 81, 89, 98]);
    const blockedSet = new Set([10, 32, 56, 78, 104]);
    if (soldSet.has(num)) return 'sold';
    if (reservedSet.has(num)) return 'reserved';
    if (blockedSet.has(num)) return 'blocked';
    return 'available';
  };

  const getPhase = (block: 'A' | 'B' | 'C' | 'D', num: number): string => {
    if (num <= 12) return 'phase-2';
    if (block === 'A' || block === 'B') return 'phase-3';
    return 'phase-4';
  };

  const assignBuildingType = (
    num: number,
    isFrontCommercial: boolean,
  ): { buildingType: PlotBuildingType; floors: 1 | 2 | 3 } => {
    if (isFrontCommercial) {
      return { buildingType: 'commercial-store', floors: 1 };
    }
    // Rich realistic Indian township mix across residential plots
    const mod = num % 10;
    if (mod === 0 || mod === 5) return { buildingType: '3bhk-3floor', floors: 3 };
    if (mod === 2 || mod === 7) return { buildingType: '2bhk-2floor', floors: 2 };
    if (mod === 4 || mod === 9) return { buildingType: '3bhk-1floor', floors: 1 };
    return { buildingType: '2bhk-1floor', floors: 1 };
  };

  const addPlot = (
    block: 'A' | 'B' | 'C' | 'D',
    xM: number,
    zM: number,
    widthFt: number,
    depthFt: number,
    facing: PlotRecord['facing'],
    rotationY: number,
    roadAccessLabel: string,
    isFrontCommercial = false,
  ) => {
    // Check 4 corners against trapezoidal boundary (using rotated width/depth footprint)
    const wM = widthFt * FT_TO_M;
    const dM = depthFt * FT_TO_M;
    const isEastWestOriented = Math.abs(Math.sin(rotationY)) > 0.7;
    const halfX = (isEastWestOriented ? dM : wM) / 2;
    const halfZ = (isEastWestOriented ? wM : dM) / 2;

    const corners: [number, number][] = [
      [xM - halfX, zM - halfZ],
      [xM + halfX, zM - halfZ],
      [xM - halfX, zM + halfZ],
      [xM + halfX, zM + halfZ],
    ];
    if (!corners.every(([cx, cz]) => isPointInsideSitePolygon(cx, cz, 1.2))) {
      return;
    }

    const numStr = String(idx).padStart(3, '0');
    const status = getInitialStatus(idx);
    const areaSqFt = Math.round(widthFt * depthFt);
    const { buildingType, floors } = assignBuildingType(idx, isFrontCommercial);
    const rate = isFrontCommercial ? 1350 : buildingType === '3bhk-3floor' ? 1100 : 1000;

    plots.push({
      id: `plot-${numStr}`,
      plotNumber: numStr,
      label: `Plot ${numStr}`,
      block,
      facing,
      buildingType,
      floors,
      widthFt,
      depthFt,
      areaSqFt,
      pricePerSqFt: rate,
      status,
      phaseId: getPhase(block, idx),
      notes: isFrontCommercial
        ? 'North highway-facing commercial store / retail shop plot (preliminary).'
        : status === 'sold'
          ? 'Illustrative demo booking — subject to layout approval & title verification.'
          : status === 'reserved'
            ? 'Preliminary hold — awaiting statutory layout sanction.'
            : status === 'blocked'
              ? 'Utility / corner buffer hold (preliminary).'
              : 'Available in Indian minimal-road preliminary layout.',
      worldX: Number(xM.toFixed(2)),
      worldZ: Number(zM.toFixed(2)),
      rotationY,
      roadAccessLabel,
    });
    idx += 1;
  };

  // --- INDIAN MINIMAL-ROAD LAYOUT ---
  // 1. Main 9m (30 ft) Central Spine Road: x = 0 (spans -4.5 to +4.5), z from -112 to +94
  // 2. North Approach Cross-Lane (7.5m / 25 ft): z = -82 (spans -85.75 to -78.25), x from -39.5 to +36
  // 3. West 7.5m (25 ft) Internal Lane: x = -36 (spans -39.75 to -32.25), z from -82 to +90
  // 4. East 7.5m (25 ft) Internal Lane: x = +36 (spans +32.25 to +39.75), z from -82 to +90
  // 5. South Turning Loop (7.5m / 25 ft): z = +90 (spans +86.25 to +93.75), x from -39.75 to +64

  // SECTION A: North Highway Frontage Commercial Stores (z = -95.2, facing South onto 7.5m North Lane)
  // Shop size: 22 ft x 45 ft = 990 sq ft (compact Indian highway retail frontage)
  const storeXs = [-47.5, -40.2, -32.9, -25.6, -18.3, -11.0, 11.0, 18.3, 25.6, 32.9];
  for (const x of storeXs) {
    addPlot(
      x < 0 ? 'B' : 'C',
      x,
      -95.2,
      22,
      45,
      'South',
      0,
      '9m North Entrance & 7.5m Front Lane',
      true,
    );
  }

  // Standard Residential Plots facing N-S roads:
  // Width along Z = 32 ft (9.75m), Depth along X = 46.88 ft (14.29m) -> ~1,500 sq ft!
  const resW = 32;
  const resD = 46.88;
  const rowZs = [
    -71.5, -61.4, -51.3, -41.2, -31.1, -21.0, -10.9, -0.8, 9.3, 19.4, 29.5, 39.6, 49.7, 59.8, 69.9,
    80.0,
  ];

  // Reserved central amenity slots:
  // - Central Landscaped Park + Hindu Temple (Mandir): West inner cols (x=-24.5, -12.1) at z = -10.9, -0.8, +9.3
  // - Community Clubhouse Pavilion: East inner cols (x=+12.1, +24.5) at z = -10.9, -0.8
  // - Utilities Zone (Water Tank + Substation): NE/East outer x=+47.5 at z = -10.9, -0.8 (where x_east allows)

  // Block B (North-West) & Block A (South-West) along West Spine & West Lane
  for (const z of rowZs) {
    const blk: 'A' | 'B' = z < 0 ? 'B' : 'A';
    // West Outer Col (x = -47.5, facing East onto 7.5m West Lane)
    addPlot(blk, -47.5, z, resW, resD, 'East', Math.PI / 2, '7.5m West Internal Lane');

    // Central Park + Hindu Temple zone occupies x=-24.5 and x=-12.1 at z = -10.9, -0.8, 9.3
    const isParkSlot = Math.abs(z - -10.9) < 0.2 || Math.abs(z - -0.8) < 0.2 || Math.abs(z - 9.3) < 0.2;
    if (!isParkSlot) {
      addPlot(blk, -24.5, z, resW, resD, 'West', -Math.PI / 2, '7.5m West Internal Lane');
      addPlot(blk, -12.1, z, resW, resD, 'East', Math.PI / 2, '9m Main Central Spine Road');
    }
  }

  // Block C (North-East) & Block D (South-East) along East Spine & East Lane
  for (const z of rowZs) {
    const blk: 'C' | 'D' = z < 0 ? 'C' : 'D';
    const isClubhouseSlot = Math.abs(z - -10.9) < 0.2 || Math.abs(z - -0.8) < 0.2;
    if (!isClubhouseSlot) {
      addPlot(blk, 12.1, z, resW, resD, 'West', -Math.PI / 2, '9m Main Central Spine Road');
      addPlot(blk, 24.5, z, resW, resD, 'East', Math.PI / 2, '7.5m East Internal Lane');
    }

    // East Outer Col (x = +47.5, facing West onto 7.5m East Lane) — skip z=-10.9, -0.8 for Utilities Zone!
    const isUtilitySlot = Math.abs(z - -10.9) < 0.2 || Math.abs(z - -0.8) < 0.2;
    if (!isUtilitySlot) {
      addPlot(blk, 47.5, z, resW, resD, 'West', -Math.PI / 2, '7.5m East Internal Lane');
    }
  }

  // South Loop Row (z = +101.8, facing North onto 7.5m South Turning Loop)
  const southLoopXs = [-49, -38.8, -28.6, -18.4, -8.2, 8.2, 18.4, 28.6, 38.8, 49.0, 59.2, 69.4];
  for (const x of southLoopXs) {
    addPlot(
      x < 0 ? 'A' : 'D',
      x,
      101.8,
      32,
      46.88,
      'North',
      Math.PI,
      '7.5m South Turning Loop',
    );
  }

  // Normalize standard residential plots to clean 1,500 sq ft initial area
  return plots.map((p) =>
    p.buildingType === 'commercial-store'
      ? { ...p, areaSqFt: 990 }
      : { ...p, areaSqFt: 1500 },
  );
}

export const INITIAL_INFRASTRUCTURE: InfrastructureComponent[] = [
  {
    id: 'infra-main-roads',
    name: 'Minimal Indian Road Network (9m Main Spine & 7.5m Lanes)',
    layerKey: 'roads',
    subLayer: 'surface',
    lengthOrArea: '~590 m total road length (~48,200 sq. ft.)',
    estimatedCostLakhs: 38,
    status: 'Preliminary Design',
    maintenanceNotes:
      'Compact Indian plotted layout with 1 Main 9m (30ft) Central Spine Road from the North Highway side, two 7.5m (25ft) residential lanes, and a South turning loop — minimizing wasted road area.',
    hasInterior: false,
    focusPosition: [0, 0, 0],
  },
  {
    id: 'infra-entrance-gate',
    name: 'Main North Highway Entrance Gate & Security Cabin',
    layerKey: 'entrance',
    subLayer: 'surface',
    lengthOrArea: '2,600 sq. ft. north entrance plaza + cabin',
    estimatedCostLakhs: 14,
    status: 'Survey Pending',
    maintenanceNotes:
      'North portal gate positioned toward the highway corridor visible in the aerial site view. Legal highway/access approval remains UNVERIFIED until revenue/ROW verification.',
    hasInterior: true,
    interiorSummary: 'Security check-in desk, CCTV monitoring console, visitor register kiosk, and guard room.',
    interiorRooms: [
      { name: 'Security Control Desk', dimensionsFt: '10 × 8 ft', areaSqFt: 80 },
      { name: 'CCTV & Barrier Console', dimensionsFt: '6 × 6 ft', areaSqFt: 36 },
      { name: 'Visitor Screening Porch', dimensionsFt: '12 × 8 ft', areaSqFt: 96 },
    ],
    focusPosition: [0, 0, -106],
  },
  {
    id: 'infra-central-park',
    name: 'Central Landscaped Park, Lawn & Walking Path',
    layerKey: 'parks',
    subLayer: 'surface',
    lengthOrArea: '~15,400 sq. ft. central open green & playground',
    estimatedCostLakhs: 7,
    status: 'Preliminary Design',
    maintenanceNotes:
      'Central garden lawn with circular walking loop, shaded seating pergola, native neem/banyan plantation, and community open space adjacent to the Mandir.',
    hasInterior: false,
    focusPosition: [-18.3, 0, 1.5],
  },
  {
    id: 'infra-hindu-temple',
    name: 'Hindu Temple (Mandir) & Sacred Garden Court',
    layerKey: 'facilities',
    subLayer: 'surface',
    lengthOrArea: '~1,400 sq. ft. sacred plinth (720 sq. ft. Mandir)',
    estimatedCostLakhs: 9,
    status: 'Planned',
    maintenanceNotes:
      'Traditional Nagara-inspired community Hindu Mandir in the North wing of Central Park with Shikhara spire, Sabha Mandapa, and Garbhagriha sanctum. Click in 3D to lift Shikhara and inspect rough interior.',
    hasInterior: true,
    interiorSummary: 'Garbhagriha inner sanctum with elevated altar & brass Murti backdrop, 6-pillar Sabha Mandapa prayer hall, and brass Aarti Diya stand.',
    interiorRooms: [
      { name: 'Garbhagriha (Sanctum)', dimensionsFt: '12 × 12 ft', areaSqFt: 144 },
      { name: 'Sabha Mandapa (Prayer Hall)', dimensionsFt: '18 × 16 ft', areaSqFt: 288 },
      { name: 'Pradakshina & Entrance Porch', dimensionsFt: '24 × 12 ft', areaSqFt: 288 },
    ],
    focusPosition: [-18.3, 0, -9.5],
  },
  {
    id: 'infra-clubhouse',
    name: 'Community Amenity Clubhouse & Society Hall',
    layerKey: 'facilities',
    subLayer: 'surface',
    lengthOrArea: '~7,800 sq. ft. amenity zone (2,400 sq. ft. hall)',
    estimatedCostLakhs: 18,
    status: 'Planned',
    maintenanceNotes:
      'Designated community amenity pavilion opposite Central Park. Final amenity % must comply with competent authority Maharashtra UDCPR norms.',
    hasInterior: true,
    interiorSummary: 'Multipurpose community hall, society office, reception counter, indoor fitness bay, and utility restrooms.',
    interiorRooms: [
      { name: 'Multipurpose Hall', dimensionsFt: '32 × 22 ft', areaSqFt: 704 },
      { name: 'Society Office & Lounge', dimensionsFt: '16 × 14 ft', areaSqFt: 224 },
      { name: 'Indoor Fitness Bay', dimensionsFt: '20 × 15 ft', areaSqFt: 300 },
    ],
    focusPosition: [18.3, 0, -5.8],
  },
  {
    id: 'infra-drainage',
    name: 'Internal Stormwater Drainage Pipeline & Chambers',
    layerKey: 'drainage',
    subLayer: 'underground',
    lengthOrArea: '640 m HDPE/RCC road-shoulder pipeline + 24 manholes',
    estimatedCostLakhs: 18,
    status: 'Preliminary Design',
    maintenanceNotes:
      'Visible cutaway stormwater pipeline running along all internal road shoulders with inspection manhole chambers and rainwater recharge pits.',
    hasInterior: false,
    focusPosition: [0, -0.5, 0],
  },
  {
    id: 'infra-water',
    name: 'Overhead Water Tank, Pump House & Internal Water Pipeline',
    layerKey: 'water',
    subLayer: 'underground',
    lengthOrArea: '620 m pressurized HDPE ring pipeline + plot taps',
    estimatedCostLakhs: 14,
    status: 'Planned',
    maintenanceNotes:
      'Elevated water tank & booster pump house at East utility pad feeding sky-blue water distribution pipelines with plot-level service stub connections.',
    hasInterior: true,
    interiorSummary: 'Dual centrifugal booster pumps, filtration pressure vessels, flow-meter manifold, and chlorination control panel.',
    interiorRooms: [
      { name: 'Pump & Manifold Bay', dimensionsFt: '16 × 12 ft', areaSqFt: 192 },
      { name: 'Filtration & Valve Room', dimensionsFt: '12 × 10 ft', areaSqFt: 120 },
    ],
    focusPosition: [47.5, 0, -10.9],
  },
  {
    id: 'infra-electricity',
    name: 'Overhead 3-Phase Electricity Line, Poles & Transformer',
    layerKey: 'electricity',
    subLayer: 'underground',
    lengthOrArea: '640 m overhead + trench distribution lines & 250 kVA Tx',
    estimatedCostLakhs: 15,
    status: 'Planned',
    maintenanceNotes:
      '250 kVA substation transformer & switchgear cabin feeding visible overhead RCC pole 3-phase power lines, LED streetlights, and underground service conduits.',
    hasInterior: true,
    interiorSummary: 'HT ring main unit, LT distribution feeder panels, metering bay, and safety earthing trench.',
    interiorRooms: [
      { name: 'Switchgear Control Room', dimensionsFt: '14 × 12 ft', areaSqFt: 168 },
      { name: 'Transformer Plinth Yard', dimensionsFt: '16 × 14 ft', areaSqFt: 224 },
    ],
    focusPosition: [47.5, 0, -0.8],
  },
  {
    id: 'infra-boundaries',
    name: 'Trapezoidal 7-Acre Site Boundary (From Aerial Photo)',
    layerKey: 'boundaries',
    subLayer: 'surface',
    lengthOrArea: '~708 m perimeter (28,330 sq.m / 7 Acres)',
    estimatedCostLakhs: 8,
    status: 'Survey Pending',
    maintenanceNotes:
      'Trapezoidal footprint aligned to your Google Earth site screenshot (wider South-East edge, highway along North). Official ETS/DGPS measurement by a licensed surveyor is required.',
    hasInterior: false,
    focusPosition: [0, 0, 0],
  },
];

export const INITIAL_BUDGET: BudgetCategory[] = [
  { id: 'b-survey', name: 'Survey and legal', estimatedLakhs: 6, actualSpentLakhs: 1.5, notes: 'ETS/DGPS boundary survey, 7/12 extract, title search' },
  { id: 'b-architect', name: 'Architect and planning', estimatedLakhs: 8, actualSpentLakhs: 2.0, notes: 'Trapezoidal Indian layout & utility engineering' },
  { id: 'b-gov', name: 'Government permissions', estimatedLakhs: 18, actualSpentLakhs: 0, notes: 'NA conversion, TP sanction, statutory fees' },
  { id: 'b-access', name: 'Access arrangements', estimatedLakhs: 28, actualSpentLakhs: 0, notes: 'North highway / approach ROW verification' },
  { id: 'b-roads', name: 'Internal roads', estimatedLakhs: 38, actualSpentLakhs: 0, notes: '9m Main Spine & 7.5m Indian internal lanes' },
  { id: 'b-drainage', name: 'Drainage', estimatedLakhs: 18, actualSpentLakhs: 0, notes: 'Internal stormwater pipelines & chambers' },
  { id: 'b-water', name: 'Water infrastructure', estimatedLakhs: 14, actualSpentLakhs: 0, notes: 'Overhead tank, pump house & internal water pipelines' },
  { id: 'b-electricity', name: 'Electricity', estimatedLakhs: 15, actualSpentLakhs: 0, notes: '250 kVA transformer, overhead poles, lines & LEDs' },
  { id: 'b-landscaping', name: 'Landscaping', estimatedLakhs: 7, actualSpentLakhs: 0, notes: 'Central park, avenue trees & Mandir garden' },
  { id: 'b-marketing', name: 'Marketing', estimatedLakhs: 7, actualSpentLakhs: 0.5, notes: 'Site signage, brochure, 3D visualization' },
  { id: 'b-contingency', name: 'Contingency', estimatedLakhs: 20, actualSpentLakhs: 0, notes: 'Unforeseen site & regulatory buffer' },
];

export const INITIAL_PHASES: DevelopmentPhase[] = [
  {
    id: 'phase-1',
    name: 'Phase 1: Land Survey & Highway Access Clearance',
    subtitle: 'ETS/DGPS boundary survey, legal title & North approach ROW',
    budgetLakhs: 42,
    expensesLakhs: 3.5,
    completionPct: 15,
    status: 'Preliminary Planning',
    notes: 'Management stage only. Does not authorize plot sales prior to NA & layout approval.',
  },
  {
    id: 'phase-2',
    name: 'Phase 2: North Highway Commercial Stores & Spine Road',
    subtitle: 'Entrance gate, 9m Central Spine, commercial store row, water & power poles',
    budgetLakhs: 62,
    expensesLakhs: 0,
    completionPct: 0,
    status: 'Not Started',
    notes: 'Covers North highway commercial frontage, transformer yard, and trunk pipelines.',
  },
  {
    id: 'phase-3',
    name: 'Phase 3: West Residential Plots & 7.5m Lane (Blocks A–B)',
    subtitle: '2 BHK, 3 BHK & multi-floor plots with branch water/power connections',
    budgetLakhs: 45,
    expensesLakhs: 0,
    completionPct: 0,
    status: 'Not Started',
    notes: 'Includes Central Park & Hindu Mandir plinth works.',
  },
  {
    id: 'phase-4',
    name: 'Phase 4: East Residential Plots, Clubhouse & South Loop (Blocks C–D)',
    subtitle: 'East 7.5m lane, South turning loop, Clubhouse pavilion & handover',
    budgetLakhs: 30,
    expensesLakhs: 0.5,
    completionPct: 0,
    status: 'Not Started',
    notes: 'Final completion and statutory documentation.',
  },
];

export const INITIAL_ACCESS_SCENARIOS: AccessScenario[] = [
  {
    id: 'acc-1',
    name: 'Scenario A: Direct North Highway Frontage Entry (From Aerial Photo)',
    corridorWidthM: 12,
    corridorLengthM: 45,
    estimatedCostLakhs: 28,
    legalStatus: 'UNVERIFIED',
    notes: 'Aligns with the East-West highway visible just North of the parcel in your Google Earth screenshot. Requires NH/PWD access permission & setback verification.',
    bearingDeg: 352,
  },
  {
    id: 'acc-2',
    name: 'Scenario B: 9m East Agricultural Approach Link',
    corridorWidthM: 9,
    corridorLengthM: 140,
    estimatedCostLakhs: 22,
    legalStatus: 'UNVERIFIED',
    notes: 'Alternate service approach via adjoining survey numbers; requires registered easement/sale deed and UDCPR width compliance check.',
    bearingDeg: 78,
  },
  {
    id: 'acc-3',
    name: 'Scenario C: 18m Service Road + Highway Deceleration Lane',
    corridorWidthM: 18,
    corridorLengthM: 110,
    estimatedCostLakhs: 48,
    legalStatus: 'UNVERIFIED',
    notes: 'Expanded commercial frontage entry if highway authority mandates a service road for commercial stores.',
    bearingDeg: 12,
  },
];

export const INITIAL_LAYERS: LayerVisibility = {
  plots: true,
  roads: true,
  parks: true,
  drainage: true,
  water: true,
  electricity: true,
  entrance: true,
  facilities: true,
  underground: true,
  boundaries: true,
};

export function createInitialTownshipState(): TownshipState {
  return {
    metadata: {
      projectName: 'JALGAON RESIDENTIAL PLOTTED DEVELOPMENT',
      location: 'Near KBCNMU Main Gate, Jalgaon',
      state: 'Maharashtra, India',
      totalAcres: 7,
      totalAreaSqFt: 304920,
      landClassification: 'Residential zone (to be verified)',
      ownership: 'Personally owned',
      existingRoadAccess: 'Highway corridor on North edge (Legal access UNVERIFIED)',
      preferredPlotSizeSqFt: 1500,
      indicativeSiteLatLng: null,
      siteBoundaryVerified: false,
    },
    plots: buildInitialPlots(),
    infrastructure: INITIAL_INFRASTRUCTURE,
    budget: INITIAL_BUDGET,
    phases: INITIAL_PHASES,
    accessScenarios: INITIAL_ACCESS_SCENARIOS,
    activeAccessScenarioId: 'acc-1',
    layers: { ...INITIAL_LAYERS },
    undergroundXRay: false,
    interiorCutawayAll: false,
  };
}
