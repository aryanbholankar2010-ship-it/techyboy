import {
  isPointInsidePolygonWithInsetXZ,
  isRectInsidePolygonXZ,
} from '../utils/geospatial';
import {
  AccessScenario,
  BudgetCategory,
  DevelopmentPhase,
  InfrastructureComponent,
  LayerVisibility,
  PlotBuildingType,
  PlotExplorerFilterState,
  PlotRecord,
  PlotStatus,
  TownshipState,
} from '../types/township';

const FT_TO_M = 0.3048;
const SQFT_TO_SQM = 0.09290304;

// Conceptual 7-acre (28,328 sq.m / 304,920 sq.ft.) trapezoidal boundary placeholder
// aligned with the user's Google Earth aerial view. Actual cadastral survey coordinates remain UNVERIFIED.
export const SITE_POLYGON_VERTICES: [number, number][] = [
  [-58, -124], // North-West corner (conceptual)
  [36, -104], // North-East corner (conceptual)
  [88, 126], // South-East corner (conceptual)
  [-68, 106], // South-West corner (conceptual)
];

export const SITE_WIDTH_M = 156;
export const SITE_DEPTH_M = 250;

export function isPointInsideSitePolygon(
  x: number,
  z: number,
  insetM = 1.5,
  polygonXZ: [number, number][] = SITE_POLYGON_VERTICES,
): boolean {
  return isPointInsidePolygonWithInsetXZ(x, z, polygonXZ, insetM);
}

export function getPlotContainmentMap(
  plots: PlotRecord[],
  polygonXZ: [number, number][],
): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  for (const p of plots) {
    const wM = Math.max(4, p.widthFt * FT_TO_M);
    const dM = Math.max(4, p.depthFt * FT_TO_M);
    result[p.id] = isRectInsidePolygonXZ(p.worldX, p.worldZ, wM / 2, dM / 2, p.rotationY, polygonXZ, 0);
  }
  return result;
}

export function matchesPlotExplorerFilter(
  plot: PlotRecord,
  filter: PlotExplorerFilterState,
): boolean {
  if (filter.status !== 'all' && plot.status !== filter.status) return false;
  if (filter.block !== 'all' && plot.block !== filter.block) return false;

  if (filter.areaRange === 'lt1200' && plot.areaSqFt >= 1200) return false;
  if (filter.areaRange === '1200to1600' && (plot.areaSqFt < 1200 || plot.areaSqFt > 1600)) {
    return false;
  }
  if (filter.areaRange === 'gt1600' && plot.areaSqFt <= 1600) return false;

  const asking = Math.round(plot.areaSqFt * plot.pricePerSqFt);
  if (filter.priceRange === 'lt15L' && asking >= 1500000) return false;
  if (filter.priceRange === '15to20L' && (asking < 1500000 || asking > 2000000)) return false;
  if (filter.priceRange === 'gt20L' && asking <= 2000000) return false;

  const q = filter.search.trim().toLowerCase();
  if (
    q &&
    !plot.plotNumber.toLowerCase().includes(q) &&
    !plot.label.toLowerCase().includes(q) &&
    !plot.roadAccessLabel.toLowerCase().includes(q)
  ) {
    return false;
  }
  return true;
}

export const BUILDING_TYPE_LABELS: Record<PlotBuildingType, string> = {
  'commercial-store': 'Commercial Concept (Frontage)',
  '2bhk-1floor': '2 BHK House Concept (1 Floor)',
  '3bhk-1floor': '3 BHK Bungalow Concept (1 Floor)',
  '2bhk-2floor': '2 BHK Duplex Concept (2 Floors)',
  '3bhk-3floor': '3 BHK Multi-Floor Concept (3 Floors)',
};

function buildInitialPlots(): PlotRecord[] {
  const plots: PlotRecord[] = [];
  let idx = 1;
  const today = '2026-11-28';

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
    if (num <= 12) return 'phase-3';
    if (block === 'A' || block === 'B') return 'phase-4';
    return 'phase-4';
  };

  const assignBuildingType = (
    num: number,
    isFrontCommercial: boolean,
  ): { buildingType: PlotBuildingType; floors: 1 | 2 | 3 } => {
    if (isFrontCommercial) {
      return { buildingType: 'commercial-store', floors: 1 };
    }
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
    roadWidthM: number,
    isFrontCommercial = false,
  ) => {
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
    const areaSqFt = isFrontCommercial ? 990 : 1500;
    const areaSqM = Number((areaSqFt * SQFT_TO_SQM).toFixed(2));
    const { buildingType, floors } = assignBuildingType(idx, isFrontCommercial);
    const rate = isFrontCommercial ? 1350 : buildingType === '3bhk-3floor' ? 1100 : 1000;
    const agreedSaleValue = status === 'sold' ? areaSqFt * rate : null;

    plots.push({
      id: `plot-${numStr}`,
      plotNumber: numStr,
      label: `Plot ${numStr}`,
      block,
      plotType: isFrontCommercial ? 'Commercial Frontage' : idx % 15 === 0 ? 'Corner' : 'Residential',
      facing,
      roadFacingSide: facing,
      roadWidthM,
      buildingType,
      floors,
      widthFt,
      depthFt,
      areaSqFt,
      areaSqM,
      irregularSurveyedArea: false,
      pricePerSqFt: rate,
      agreedSaleValue,
      paymentReceipts: [], // Independent of status: cash collected stays ₹0 until receipts are recorded
      priceHistory: [
        {
          date: today,
          oldRate: rate,
          newRate: rate,
          note: 'Initial preliminary planning rate',
        },
      ],
      status,
      phaseId: getPhase(block, idx),
      surveyReference: 'UNVERIFIED — Requires Licensed Survey',
      adjacentPlots: `Block ${block} Neighboring Plots (Preliminary)`,
      restrictions: isFrontCommercial
        ? 'Highway setback & commercial zoning approval required.'
        : 'Residential zoning, NA conversion & layout sanction required.',
      notes: isFrontCommercial
        ? 'Conceptual North frontage plot (commercial feasibility subject to approval).'
        : status === 'sold'
          ? 'Illustrative demo booking — payment receipts not recorded; subject to legal approvals.'
          : status === 'reserved'
            ? 'Preliminary hold — not an approved sale.'
            : status === 'blocked'
              ? 'Utility / buffer hold (preliminary).'
              : 'Conceptual empty plot (~1,500 sq.ft., preliminary).',
      lastUpdated: today,
      worldX: Number(xM.toFixed(2)),
      worldZ: Number(zM.toFixed(2)),
      rotationY,
      roadAccessLabel,
    });
    idx += 1;
  };

  // North Frontage Plots (z = -95.2, facing South onto 7.5m Preliminary North Lane)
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
      '7.5m Preliminary North Lane (Near Proposed Gate)',
      7.5,
      true,
    );
  }

  // Standard Residential Plots (~1,500 sq.ft. preliminary)
  const resW = 32;
  const resD = 46.88;
  const rowZs = [
    -71.5, -61.4, -51.3, -41.2, -31.1, -21.0, -10.9, -0.8, 9.3, 19.4, 29.5, 39.6, 49.7, 59.8, 69.9,
    80.0,
  ];

  for (const z of rowZs) {
    const blk: 'A' | 'B' = z < 0 ? 'B' : 'A';
    addPlot(blk, -47.5, z, resW, resD, 'East', Math.PI / 2, '7.5m West Lane (Preliminary)', 7.5);

    const isParkSlot = Math.abs(z - -10.9) < 0.2 || Math.abs(z - -0.8) < 0.2 || Math.abs(z - 9.3) < 0.2;
    if (!isParkSlot) {
      addPlot(blk, -24.5, z, resW, resD, 'West', -Math.PI / 2, '7.5m West Lane (Preliminary)', 7.5);
      addPlot(blk, -12.1, z, resW, resD, 'East', Math.PI / 2, '9m Central Spine Road (Preliminary)', 9);
    }
  }

  for (const z of rowZs) {
    const blk: 'C' | 'D' = z < 0 ? 'C' : 'D';
    const isClubhouseSlot = Math.abs(z - -10.9) < 0.2 || Math.abs(z - -0.8) < 0.2;
    if (!isClubhouseSlot) {
      addPlot(blk, 12.1, z, resW, resD, 'West', -Math.PI / 2, '9m Central Spine Road (Preliminary)', 9);
      addPlot(blk, 24.5, z, resW, resD, 'East', Math.PI / 2, '7.5m East Lane (Preliminary)', 7.5);
    }

    const isUtilitySlot = Math.abs(z - -10.9) < 0.2 || Math.abs(z - -0.8) < 0.2;
    if (!isUtilitySlot) {
      addPlot(blk, 47.5, z, resW, resD, 'West', -Math.PI / 2, '7.5m East Lane (Preliminary)', 7.5);
    }
  }

  // South Loop Row (z = +101.8, facing North onto 7.5m Preliminary South Loop)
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
      '7.5m South Turning Loop (Preliminary)',
      7.5,
    );
  }

  return plots;
}

export const INITIAL_INFRASTRUCTURE: InfrastructureComponent[] = [
  {
    id: 'infra-residential-plots',
    name: 'Residential & Frontage Land Plots',
    category: 'Residential plots',
    layerKey: 'plots',
    subLayer: 'surface',
    lengthOrArea: '~159,900 sq. ft. preliminary plot area',
    proposedDimensions: 'Mostly 32 × 46.88 ft (~1,500 sq. ft.)',
    estimatedCostLakhs: 0,
    status: 'Preliminary Design',
    verificationStatus: 'PRELIMINARY',
    maintenanceNotes:
      'Plots remain empty by default in Master Plan and Plot Explorer modes. Exact count and dimensions depend on survey and UDCPR sanction.',
    hasInterior: false,
    focusPosition: [0, 0, 0],
  },
  {
    id: 'infra-main-spine-road',
    name: 'Main Central Spine Road (Preliminary Assumption)',
    category: 'Main spine road',
    layerKey: 'mainSpineRoad',
    subLayer: 'surface',
    lengthOrArea: '~206 m length (~19,950 sq. ft.)',
    proposedDimensions: '9.0 m width (preliminary — subject to UDCPR check)',
    estimatedCostLakhs: 18,
    status: 'Preliminary Design',
    verificationStatus: 'REQUIRES APPROVAL',
    maintenanceNotes:
      'Central N-S spine corridor. 9m width is a preliminary design assumption and must be verified against Maharashtra UDCPR / Town Planning standards.',
    hasInterior: false,
    focusPosition: [0, 0, -20],
  },
  {
    id: 'infra-internal-roads',
    name: 'Secondary Internal Lanes & South Turning Loop',
    category: 'Internal roads',
    layerKey: 'internalRoads',
    subLayer: 'surface',
    lengthOrArea: '~384 m length (~31,000 sq. ft.)',
    proposedDimensions: '7.5 m width (preliminary assumption)',
    estimatedCostLakhs: 22,
    status: 'Preliminary Design',
    verificationStatus: 'REQUIRES APPROVAL',
    maintenanceNotes:
      'Minimal Indian feeder lanes (West lane, East lane, North cross-lane, South cul-de-sac). Width subject to competent authority approval.',
    hasInterior: false,
    focusPosition: [18, 0, 90],
  },
  {
    id: 'infra-central-park',
    name: 'Central Park, Children Playground & SE Recreation Park',
    category: 'Parks and green spaces',
    layerKey: 'parks',
    subLayer: 'surface',
    lengthOrArea: '~24,800 sq. ft. parks & playground area',
    proposedDimensions: 'Central park + playground (25.5m × 29.5m) & SE badminton/fountain park (18m × 30m)',
    estimatedCostLakhs: 8.5,
    status: 'Preliminary Design',
    verificationStatus: 'CONCEPTUAL',
    maintenanceNotes:
      'Includes central lawn, jogging loop, gazebo pergola, children playground (slides, swings, seesaw, spinner), SE badminton/multi-play court, and fountain plaza.',
    hasInterior: false,
    focusPosition: [-18.3, 0, 5.5],
  },
  {
    id: 'infra-stormwater-drainage',
    name: 'Surface Stormwater Channels & Inspection Chambers',
    category: 'Stormwater drainage',
    layerKey: 'stormwaterDrainage',
    subLayer: 'surface',
    lengthOrArea: '590 m roadside kerbs + 24 inspection covers',
    proposedDimensions: '0.45m × 0.60m covered roadside saucer drain',
    estimatedCostLakhs: 9,
    status: 'Preliminary Design',
    verificationStatus: 'PRELIMINARY',
    maintenanceNotes:
      'Surface runoff channels directing rainwater toward recharge pits and chambers.',
    hasInterior: false,
    focusPosition: [-3, 0, 10],
  },
  {
    id: 'infra-underground-drainage',
    name: 'Underground Stormwater & Sewer Pipeline',
    category: 'Underground drainage',
    layerKey: 'undergroundDrainage',
    subLayer: 'underground',
    lengthOrArea: '640 m HDPE/RCC subsurface trunk',
    proposedDimensions: '300mm–450mm diameter @ -0.6m to -1.2m depth',
    estimatedCostLakhs: 11,
    status: 'Planned',
    verificationStatus: 'CONCEPTUAL',
    maintenanceNotes:
      'Subsurface gravity drainage lines beneath road shoulders with silt-trap chambers.',
    hasInterior: false,
    focusPosition: [-3, -0.6, 0],
  },
  {
    id: 'infra-water',
    name: 'Water Supply Tank, Pump House & Ring Pipeline',
    category: 'Water supply',
    layerKey: 'water',
    subLayer: 'underground',
    lengthOrArea: '620 m HDPE distribution ring + 1.5 Lakh L OHT',
    proposedDimensions: '110mm–160mm HDPE mains + plot tap risers',
    estimatedCostLakhs: 14,
    status: 'Planned',
    verificationStatus: 'CONCEPTUAL',
    maintenanceNotes:
      'Elevated water tank & booster pump house feeding pressurized mains. Source borewell/municipal tie-in requires approval.',
    hasInterior: true,
    interiorSummary: 'Dual booster pumps, filtration vessels, flow-meter manifold, and control panel.',
    interiorRooms: [
      { name: 'Pump & Manifold Bay', dimensionsFt: '16 × 12 ft', areaSqFt: 192 },
      { name: 'Filtration & Valve Room', dimensionsFt: '12 × 10 ft', areaSqFt: 120 },
    ],
    focusPosition: [47.5, 0, -10.9],
  },
  {
    id: 'infra-electricity',
    name: 'Electricity Distribution Poles, Overhead Lines & Transformer',
    category: 'Electricity distribution',
    layerKey: 'electricity',
    subLayer: 'surface',
    lengthOrArea: '640 m 3-phase lines + 250 kVA substation',
    proposedDimensions: '9m RCC poles + HT/LT switchgear cabin',
    estimatedCostLakhs: 15,
    status: 'Planned',
    verificationStatus: 'REQUIRES APPROVAL',
    maintenanceNotes:
      'Proposed 250 kVA transformer plinth & overhead 3-phase pole lines along roads (subject to MSEDCL sanction).',
    hasInterior: true,
    interiorSummary: 'HT ring main unit, LT feeder panels, metering bay, and earthing trench.',
    interiorRooms: [
      { name: 'Switchgear Control Room', dimensionsFt: '14 × 12 ft', areaSqFt: 168 },
      { name: 'Transformer Plinth Yard', dimensionsFt: '16 × 14 ft', areaSqFt: 224 },
    ],
    focusPosition: [47.5, 0, -0.8],
  },
  {
    id: 'infra-street-lighting',
    name: 'Street Lighting Network (LED Poles)',
    category: 'Street lighting',
    layerKey: 'streetLighting',
    subLayer: 'surface',
    lengthOrArea: '46 solar/LED street light fixtures',
    proposedDimensions: '6.2m pole height @ ~21.5m spacing',
    estimatedCostLakhs: 5,
    status: 'Planned',
    verificationStatus: 'CONCEPTUAL',
    maintenanceNotes:
      'LED road lighting fixtures mounted along the central spine and internal lanes.',
    hasInterior: false,
    focusPosition: [4.9, 3, -40],
  },
  {
    id: 'infra-entrance-gate',
    name: 'Proposed Entry Gate — SAMRUDHI NAGAR (Access Unverified)',
    category: 'Entry gate and access',
    layerKey: 'entrance',
    subLayer: 'surface',
    lengthOrArea: '~2,600 sq. ft. proposed north portal & cabin',
    proposedDimensions: '15.2m wide gate arch + security cabin',
    estimatedCostLakhs: 14,
    status: 'Survey Pending',
    verificationStatus: 'UNVERIFIED',
    maintenanceNotes:
      'Proposed SAMRUDHI NAGAR entrance portal positioned near the North side. Legal highway/road access is UNVERIFIED; gate construction is strictly subject to ROW permission.',
    hasInterior: true,
    interiorSummary: 'Security check-in desk, CCTV console, visitor log kiosk, and guard room.',
    interiorRooms: [
      { name: 'Security Control Desk', dimensionsFt: '10 × 8 ft', areaSqFt: 80 },
      { name: 'CCTV & Barrier Console', dimensionsFt: '6 × 6 ft', areaSqFt: 36 },
      { name: 'Visitor Screening Porch', dimensionsFt: '12 × 8 ft', areaSqFt: 96 },
    ],
    focusPosition: [0, 0, -106],
  },
  {
    id: 'infra-clubhouse',
    name: 'Common Facilities — Community Amenity & Clubhouse Zone',
    category: 'Common-use facilities',
    layerKey: 'facilities',
    subLayer: 'surface',
    lengthOrArea: '~6,400 sq. ft. designated amenity pad',
    proposedDimensions: 'Amenity hall pad + community courtyard',
    estimatedCostLakhs: 18,
    status: 'Planned',
    verificationStatus: 'CONCEPTUAL',
    maintenanceNotes:
      'Illustrative common amenity allocation (shown as 3D structure in Future Township Vision or Facilities layer). Final amenity % must follow UDCPR.',
    hasInterior: true,
    interiorSummary: 'Multipurpose community hall, society office, and fitness lounge.',
    interiorRooms: [
      { name: 'Multipurpose Community Hall', dimensionsFt: '32 × 22 ft', areaSqFt: 704 },
      { name: 'Society Office & Lounge', dimensionsFt: '16 × 14 ft', areaSqFt: 224 },
      { name: 'Fitness & Activity Bay', dimensionsFt: '18 × 14 ft', areaSqFt: 252 },
    ],
    focusPosition: [18.3, 0, -5.8],
  },
  {
    id: 'infra-hindu-temple',
    name: 'Community Hindu Mandir (Garbhagriha & Mandapa)',
    category: 'Common-use facilities',
    layerKey: 'facilities',
    subLayer: 'surface',
    lengthOrArea: '~2,800 sq. ft. sacred courtyard & plinth',
    proposedDimensions: 'Mandir sanctum plinth + open mandapa pavilion',
    estimatedCostLakhs: 7,
    status: 'Planned',
    verificationStatus: 'CONCEPTUAL',
    maintenanceNotes:
      'Proposed community Hindu Mandir adjoining the central park plaza. Click in 3D to lift shikhara/roof and inspect Garbhagriha & Mandapa.',
    hasInterior: true,
    interiorSummary: 'Marble sanctum pedestal (Garbhagriha), parikrama path, and pillared Mandapa.',
    interiorRooms: [
      { name: 'Garbhagriha (Sanctum)', dimensionsFt: '12 × 12 ft', areaSqFt: 144 },
      { name: 'Pillared Sabha Mandapa', dimensionsFt: '20 × 16 ft', areaSqFt: 320 },
    ],
    focusPosition: [-18.3, 0, -9.5],
  },
  {
    id: 'infra-underground-pipelines',
    name: 'Underground Utility Conduit Corridors',
    category: 'Underground utility pipelines',
    layerKey: 'undergroundPipelines',
    subLayer: 'underground',
    lengthOrArea: '640 m armoured power & telecom ducting',
    proposedDimensions: 'HDPE cable ducts @ -0.85m depth',
    estimatedCostLakhs: 6,
    status: 'Planned',
    verificationStatus: 'CONCEPTUAL',
    maintenanceNotes:
      'Subsurface utility ducts beneath road shoulders (toggle X-Ray to inspect separately).',
    hasInterior: false,
    focusPosition: [4, -0.85, 0],
  },
  {
    id: 'infra-other',
    name: 'Other Infrastructure — Rainwater Harvesting & Signage',
    category: 'Other infrastructure',
    layerKey: 'otherInfra',
    subLayer: 'surface',
    lengthOrArea: '4 recharge pits + internal wayfinding',
    proposedDimensions: 'Modular percolation pits @ park & low points',
    estimatedCostLakhs: 4,
    status: 'Planned',
    verificationStatus: 'CONCEPTUAL',
    maintenanceNotes:
      'Rainwater harvesting pits and preliminary boundary pillars.',
    hasInterior: false,
    focusPosition: [-18.3, 0, 10],
  },
  {
    id: 'infra-boundaries',
    name: 'Conceptual 7-Acre Boundary Placeholder',
    category: 'Other infrastructure',
    layerKey: 'boundaries',
    subLayer: 'surface',
    lengthOrArea: '~708 m perimeter (28,328 sq.m / 7 Acres)',
    proposedDimensions: 'Conceptual trapezoid — REQUIRES ETS/DGPS SURVEY',
    estimatedCostLakhs: 8,
    status: 'Survey Pending',
    verificationStatus: 'REQUIRES SURVEY',
    maintenanceNotes:
      'CONCEPTUAL PLACEHOLDER only. Upload your Google Earth KML in Location & Access or obtain an official ETS/DGPS survey map before relying on boundary geometry.',
    hasInterior: false,
    focusPosition: [0, 0, 0],
  },
];

export const INITIAL_BUDGET: BudgetCategory[] = [
  { id: 'b-survey', name: 'Survey and measurement', group: 'development', estimatedLakhs: 4, actualSpentLakhs: 1.0, notes: 'ETS/DGPS boundary measurement, contour survey' },
  { id: 'b-legal', name: 'Legal due diligence', group: 'development', estimatedLakhs: 4, actualSpentLakhs: 0.5, notes: '7/12 extract, title search, public notice' },
  { id: 'b-architect', name: 'Architect and town planner', group: 'development', estimatedLakhs: 8, actualSpentLakhs: 2.0, notes: 'Master layout, UDCPR compliance, engineering' },
  { id: 'b-gov', name: 'Government and approval charges', group: 'development', estimatedLakhs: 18, actualSpentLakhs: 0, notes: 'NA conversion, Town Planning sanction, statutory fees' },
  { id: 'b-access', name: 'Access development', group: 'development', estimatedLakhs: 28, actualSpentLakhs: 0, notes: 'Approach road / ROW arrangement (UNVERIFIED)' },
  { id: 'b-roads', name: 'Road construction', group: 'development', estimatedLakhs: 40, actualSpentLakhs: 0, notes: '9m central spine & 7.5m internal roads (preliminary)' },
  { id: 'b-drainage', name: 'Drainage', group: 'development', estimatedLakhs: 20, actualSpentLakhs: 0, notes: 'Surface & underground stormwater network' },
  { id: 'b-water', name: 'Water supply', group: 'development', estimatedLakhs: 14, actualSpentLakhs: 0, notes: 'Overhead tank, pump house & HDPE mains' },
  { id: 'b-electricity', name: 'Electricity', group: 'development', estimatedLakhs: 15, actualSpentLakhs: 0, notes: '250 kVA transformer, overhead poles & lines' },
  { id: 'b-lighting', name: 'Street lighting', group: 'development', estimatedLakhs: 5, actualSpentLakhs: 0, notes: 'LED / solar street light poles' },
  { id: 'b-landscaping', name: 'Landscaping', group: 'development', estimatedLakhs: 7, actualSpentLakhs: 0, notes: 'Central park, gazebo, play court & trees' },
  { id: 'b-facilities', name: 'Common facilities', group: 'development', estimatedLakhs: 22, actualSpentLakhs: 0, notes: 'Proposed gate, security cabin & amenity allocation' },
  { id: 'b-marketing', name: 'Marketing and sales', group: 'other', estimatedLakhs: 8, actualSpentLakhs: 0.5, notes: 'Signage, brochure, 3D visualization, brokerage' },
  { id: 'b-financing', name: 'Financing and interest', group: 'financing_tax', estimatedLakhs: 12, actualSpentLakhs: 0, notes: 'Working capital interest & project finance cost' },
  { id: 'b-taxes', name: 'Taxes and statutory expenses', group: 'financing_tax', estimatedLakhs: 15, actualSpentLakhs: 0, notes: 'Stamp duty, GST on works, local taxes' },
  { id: 'b-contingency', name: 'Contingency', group: 'development', estimatedLakhs: 18, actualSpentLakhs: 0, notes: 'Unforeseen site & regulatory buffer' },
  { id: 'b-other', name: 'Other expenses', group: 'other', estimatedLakhs: 5, actualSpentLakhs: 0, notes: 'Site security, temporary water/power, miscellaneous' },
];

export const INITIAL_PHASES: DevelopmentPhase[] = [
  {
    id: 'phase-1',
    name: 'Phase 1 — Due Diligence',
    subtitle: 'Title verification, survey and boundaries, zoning & legal access verification',
    plannedStartDate: '2026-12-01',
    plannedCompletionDate: '2027-02-28',
    actualStartDate: '2026-11-15',
    actualCompletionDate: '',
    budgetLakhs: 36,
    expensesLakhs: 1.5,
    completionPct: 15,
    status: 'Preliminary Planning',
    notes: 'Not legally verified. Must confirm 7/12 title, residential zone certificate, ETS boundary, and enforceable road ROW before proceeding.',
    documents: '7/12 Extract (Pending), Legal Title Search (In Review), ETS/DGPS Survey (Pending), Road ROW Deed (Not Available)',
  },
  {
    id: 'phase-2',
    name: 'Phase 2 — Planning and Approvals',
    subtitle: 'Layout design, town planner review, statutory permissions & infrastructure design',
    plannedStartDate: '2027-03-01',
    plannedCompletionDate: '2027-07-31',
    actualStartDate: '',
    actualCompletionDate: '',
    budgetLakhs: 26,
    expensesLakhs: 2.0,
    completionPct: 5,
    status: 'Preliminary Planning',
    notes: 'Requires licensed architect/town planner layout compliance under Maharashtra UDCPR, NA order, and Town Planning sanction.',
    documents: 'Preliminary Conceptual Master Plan (Draft), NA Permission (Not Applied), TP Layout Sanction (Pending)',
  },
  {
    id: 'phase-3',
    name: 'Phase 3 — Infrastructure Development',
    subtitle: 'Access development, roads, drainage, water, electricity & landscaping',
    plannedStartDate: '2027-08-01',
    plannedCompletionDate: '2028-04-30',
    actualStartDate: '',
    actualCompletionDate: '',
    budgetLakhs: 121,
    expensesLakhs: 0,
    completionPct: 0,
    status: 'Not Started',
    notes: 'Subject to verified road access and sanctioned layout drawings prior to physical execution.',
    documents: 'Road & Drainage BOQ (Draft), MSEDCL Estimate (Not Applied), Water Tank Design (Conceptual)',
  },
  {
    id: 'phase-4',
    name: 'Phase 4 — Plot Inventory and Sales',
    subtitle: 'Plot demarcation, pricing, reservations, agreements & payment tracking',
    plannedStartDate: '2028-02-01',
    plannedCompletionDate: '2029-03-31',
    actualStartDate: '',
    actualCompletionDate: '',
    budgetLakhs: 35,
    expensesLakhs: 0.5,
    completionPct: 0,
    status: 'Not Started',
    notes: 'Plot bookings/agreements must only commence after applicable statutory permissions & RERA check.',
    documents: 'Plot Rate Card (Hypothetical), Draft Allotment Format (Not Issued)',
  },
  {
    id: 'phase-5',
    name: 'Phase 5 — Completion and Handover',
    subtitle: 'Completion documentation, infrastructure verification, handover & maintenance',
    plannedStartDate: '2029-04-01',
    plannedCompletionDate: '2029-09-30',
    actualStartDate: '',
    actualCompletionDate: '',
    budgetLakhs: 25,
    expensesLakhs: 0,
    completionPct: 0,
    status: 'Not Started',
    notes: 'Final completion certificate, society formation, and infrastructure handover checklist.',
    documents: 'Completion Certificate (Pending), Society Handover Dossier (Not Started)',
  },
];

export const INITIAL_ACCESS_SCENARIOS: AccessScenario[] = [
  {
    id: 'acc-1',
    name: 'Route A: Hypothetical North Corridor Toward KBCNMU Approach',
    routeType: 'Hypothetical Route',
    corridorWidthM: 12,
    corridorLengthM: 45,
    estimatedCostLakhs: 28,
    legalStatus: 'Not Checked',
    requiredDocumentation: 'NH/PWD NOC, Registered Access Easement or Sale Deed, Revenue Map (Nakasha)',
    supportingDocRefs: 'None uploaded — Access UNVERIFIED',
    notes: 'Hypothetical alignment toward the northern road shown in aerial imagery. Does NOT assume highway access permission or legal ROW.',
    bearingDeg: 352,
  },
  {
    id: 'acc-2',
    name: 'Route B: Proposed 9m East Agricultural Strip Approach',
    routeType: 'Proposed Route',
    corridorWidthM: 9,
    corridorLengthM: 140,
    estimatedCostLakhs: 22,
    legalStatus: 'Requires Legal Review',
    requiredDocumentation: 'Adjoining Survey Owner Consent, Registered Conveyance Deed, UDCPR Width Check',
    supportingDocRefs: 'None uploaded — Requires Legal Review',
    notes: 'Alternative corridor through neighbouring survey parcels; width must be verified against Maharashtra UDCPR layout rules.',
    bearingDeg: 78,
  },
  {
    id: 'acc-3',
    name: 'Route C: Proposed 18m Service Road & Deceleration Link',
    routeType: 'Proposed Route',
    corridorWidthM: 18,
    corridorLengthM: 110,
    estimatedCostLakhs: 48,
    legalStatus: 'Not Available',
    requiredDocumentation: 'Highway Authority Service-Road Sanction, Joint Land Acquisition Agreement',
    supportingDocRefs: 'None uploaded — Not Available',
    notes: 'Conceptual wider entry option if commercial frontage is permitted and highway authority mandates a service road.',
    bearingDeg: 12,
  },
];

export const INITIAL_LAYERS: LayerVisibility = {
  plots: true,
  internalRoads: true,
  mainSpineRoad: true,
  parks: true,
  stormwaterDrainage: true,
  undergroundDrainage: true,
  water: true,
  electricity: true,
  streetLighting: true,
  entrance: true,
  facilities: true,
  undergroundPipelines: true,
  otherInfra: true,
  boundaries: true,
};

export function createInitialTownshipState(): TownshipState {
  return {
    metadata: {
      projectName: 'HoloPlan Jalgaon — Samrudhi Nagar (Preliminary)',
      entranceGateName: 'SAMRUDHI NAGAR',
      location: 'Near KBCNMU Main Gate, Jalgaon',
      state: 'Maharashtra, India',
      totalAcres: 7,
      totalAreaSqFt: 304920,
      totalAreaSqM: 28328,
      landClassification: 'Residential zone (owner-supplied — documents to be verified)',
      ownership: 'Personally owned',
      existingRoadAccess: 'No verified public road access nearby',
      accessVerificationStatus: 'Not Checked',
      preferredPlotSizeSqFt: 1500,
      landOpportunityValueLakhs: 150, // Editable preliminary land opportunity assumption
      waterSystemOption: 'overhead_tank_borewell',
      electricalConnectionOption: 'overhead_poles_250kva',
      indicativeSiteLatLng: null,
      siteBoundaryVerified: false,
      uploadedKmlPolygon: null,
      uploadedKmlName: null,
    },
    viewMode: 'master_plan', // Default opening view: Empty plots Master Plan
    environmentLighting: 'night',
    showConceptBuildings: true, // Active only when user switches to Future Township Vision
    plots: buildInitialPlots(),
    infrastructure: INITIAL_INFRASTRUCTURE,
    budget: INITIAL_BUDGET,
    phases: INITIAL_PHASES,
    accessScenarios: INITIAL_ACCESS_SCENARIOS,
    activeAccessScenarioId: 'acc-1',
    layers: { ...INITIAL_LAYERS },
    undergroundXRay: false,
    interiorCutawayAll: false,
    auditLog: [
      {
        id: 'audit-init',
        timestamp: '2026-11-28 08:45',
        entityType: 'Access',
        entityLabel: 'Project Initialization',
        previousValue: '-',
        newValue: 'Access: Not Checked | Boundary: Conceptual Placeholder',
        description: 'Initialized 7-acre preliminary planning model (empty plots in Master Plan mode).',
      },
    ],
  };
}
