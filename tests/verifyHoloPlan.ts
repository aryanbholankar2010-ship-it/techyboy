import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  createInitialTownshipState,
  getPlotContainmentMap,
  matchesPlotExplorerFilter,
  SITE_POLYGON_VERTICES,
} from '../src/data/initialTownshipData';
import {
  analyzeBoundaryPolygon,
  isPointInPolygonXZ,
  OFFICIAL_PLANNING_ACRES,
  OFFICIAL_PLANNING_SQFT,
  parseBoundaryFileText,
  samplePointsInsidePolygonXZ,
} from '../src/utils/geospatial';
import {
  computeFinancialSummary,
  getPlotPaymentSummary,
} from '../src/utils/financials';
import {
  computeCinematicCameraPose,
  getCinematicSceneInfo,
  getLayerRevealFactors,
} from '../src/three/particleMaterialisation';

function polygonAreaXZ(pts: [number, number][]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    area += x1 * z2 - x2 * z1;
  }
  return Math.abs(area) / 2;
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('1. KML parsing extracts Polygon vertices, strips closing duplicate, and rejects invalid KML', () => {
  const sampleKml = `<?xml version="1.0" encoding="UTF-8"?>
  <kml xmlns="http://www.opengis.net/kml/2.2">
    <Document>
      <Placemark>
        <name>Samrudhi Preliminary Site</name>
        <Polygon><outerBoundaryIs><LinearRing><coordinates>
          75.5610,21.0070,0 75.562925,21.0070,0 75.562925,21.008358,0 75.5610,21.008358,0 75.5610,21.0070,0
        </coordinates></LinearRing></outerBoundaryIs></Polygon>
      </Placemark>
    </Document>
  </kml>`;
  const parsed = parseBoundaryFileText('jalgaon_site.kml', sampleKml);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.sourceType, 'KML');
    assert.equal(parsed.points.length, 4);
    assert.equal(parsed.featureName, 'Samrudhi Preliminary Site');
  }

  const badKml = `<kml><Document><Placemark><Point><coordinates>75.56,21.00</coordinates></Point></Placemark></Document></kml>`;
  const badRes = parseBoundaryFileText('invalid.kml', badKml);
  assert.equal(badRes.ok, false);
});

test('2. GeoJSON Polygon & MultiPolygon parsing works and rejects insufficient vertices', () => {
  const geo = JSON.stringify({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Parcel 7.43' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [75.561, 21.007],
              [75.563, 21.007],
              [75.563, 21.008],
              [75.561, 21.008],
              [75.561, 21.007],
            ],
          ],
        },
      },
    ],
  });
  const res = parseBoundaryFileText('site.geojson', geo);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.sourceType, 'GeoJSON');
    assert.equal(res.points.length, 4);
  }

  const twoPts = JSON.stringify({
    type: 'Polygon',
    coordinates: [[[75.56, 21.0], [75.57, 21.0]]],
  });
  assert.equal(parseBoundaryFileText('bad.geojson', twoPts).ok, false);
});

test('3. Geodesic area, non-distorted local XZ projection & ~7.43 vs 7.00 acre discrepancy', () => {
  // ~200m E-W x ~150.34m N-S near lat 21.0077 -> ~30,068 sq.m (~7.43 acres)
  const dLat = 150.34 / 111319.49;
  const dLng = 200.0 / (111319.49 * Math.cos((21.0077 * Math.PI) / 180));
  const poly = [
    { lat: 21.007, lng: 75.561 },
    { lat: 21.007, lng: 75.561 + dLng },
    { lat: 21.007 + dLat, lng: 75.561 + dLng },
    { lat: 21.007 + dLat, lng: 75.561 },
  ];
  const metrics = analyzeBoundaryPolygon(poly);
  assert.ok(Math.abs(metrics.areaAcres - 7.43) < 0.03, `Expected ~7.43 acres, got ${metrics.areaAcres}`);
  assert.ok(
    Math.abs(metrics.discrepancyAcres - (metrics.areaAcres - OFFICIAL_PLANNING_ACRES)) < 1e-6,
  );
  assert.ok(metrics.discrepancyAcres > 0.4 && metrics.discrepancyAcres < 0.46);

  // Confirm local tangent-plane projection matches geodesic area without scaling/distortion
  const projectedAreaSqM = polygonAreaXZ(metrics.localPolygonXZ);
  const relDiff = Math.abs(projectedAreaSqM - metrics.areaSqM) / metrics.areaSqM;
  assert.ok(relDiff < 0.005, `Projected XZ area drifted by ${(relDiff * 100).toFixed(3)}%`);

  // Sampled particle points must stay strictly inside the polygon
  const sampled = samplePointsInsidePolygonXZ(metrics.localPolygonXZ, 300);
  assert.equal(sampled.length, 300);
  for (let i = 0; i < sampled.length; i++) {
    assert.equal(
      isPointInPolygonXZ(sampled[i][0], sampled[i][1], metrics.localPolygonXZ),
      true,
    );
  }
});

test('4. Baseline township integrity, Mode 2 filters & boundary containment', () => {
  const state = createInitialTownshipState();
  assert.equal(state.metadata.totalAcres, 7);
  assert.equal(state.metadata.totalAreaSqFt, OFFICIAL_PLANNING_SQFT);
  assert.equal(state.metadata.entranceGateName, 'SAMRUDHI NAGAR');
  assert.equal(state.viewMode, 'master_plan');
  // In master_plan & plot_explorer modes, TownshipCanvas enforces empty plots regardless of future_vision toggle
  assert.ok(
    state.plots.length >= 80 && state.plots.length <= 130,
    `Unexpected plot count: ${state.plots.length}`,
  );

  const fin = computeFinancialSummary(state);
  assert.equal(
    fin.saleableAreaSqFt + fin.roadAreaSqFt + fin.openSpaceAreaSqFt + fin.utilityCommonAreaSqFt,
    fin.totalLandSqFt,
  );

  // All baseline plots sit inside conceptual polygon
  const baselineContainment = getPlotContainmentMap(state.plots, SITE_POLYGON_VERTICES);
  const insideCount = Object.values(baselineContainment).filter(Boolean).length;
  assert.equal(insideCount, state.plots.length);

  // Narrow polygon flags outer plots as outside
  const narrowPoly: [number, number][] = [
    [-25, -25],
    [25, -25],
    [25, 25],
    [-25, 25],
  ];
  const narrowMap = getPlotContainmentMap(state.plots, narrowPoly);
  const narrowInside = Object.values(narrowMap).filter(Boolean).length;
  assert.ok(narrowInside > 0 && narrowInside < state.plots.length);

  // Plot Explorer filters
  const soldBlockA = state.plots.filter((p) =>
    matchesPlotExplorerFilter(p, {
      search: '',
      status: 'sold',
      block: 'A',
      areaRange: 'all',
      priceRange: 'all',
    }),
  );
  assert.ok(soldBlockA.every((p) => p.status === 'sold' && p.block === 'A'));
});

test('5. Financial accounting strictly separates Sold status from recorded receipts & includes Land Value', () => {
  const state = createInitialTownshipState();
  // Reset all receipts to 0 while keeping sold status -> actualCashCollected MUST be 0
  state.plots = state.plots.map((p) => ({ ...p, paymentReceipts: [] }));
  const finZero = computeFinancialSummary(state);
  assert.ok(finZero.soldCount > 0);
  assert.ok(finZero.realizedSaleValue > 0);
  assert.equal(finZero.actualCashCollected, 0);
  assert.equal(finZero.outstandingReceivables, finZero.realizedSaleValue);

  const soldPlot = state.plots.find((p) => p.status === 'sold')!;
  assert.equal(getPlotPaymentSummary(soldPlot).paymentStatus, 'Unpaid');

  // Record a ₹5,00,000 receipt on that sold plot
  soldPlot.paymentReceipts = [
    { id: 'r1', amount: 500000, date: '2026-11-28', mode: 'Bank Transfer', note: 'Token' },
  ];
  const finWithReceipt = computeFinancialSummary(state);
  assert.equal(finWithReceipt.actualCashCollected, 500000);
  assert.equal(finWithReceipt.outstandingReceivables, finWithReceipt.realizedSaleValue - 500000);

  // Increasing Land Opportunity Value by ₹50 Lakhs increases totalAllProjectCosts & decreases profit by ₹50L
  const beforeProfit = finWithReceipt.estimatedNetProfit;
  state.metadata.landOpportunityValueLakhs += 50;
  const finHigherLand = computeFinancialSummary(state);
  assert.equal(finHigherLand.totalAllProjectCosts - finWithReceipt.totalAllProjectCosts, 5000000);
  assert.equal(beforeProfit - finHigherLand.estimatedNetProfit, 5000000);
});

test('6. 7-Scene Nano-Particle Materialisation choreography, gate typing & gate-end camera', () => {
  const probes = [0.05, 0.25, 0.40, 0.55, 0.70, 0.82, 0.94];
  const scenes = probes.map((p) => getCinematicSceneInfo(p).sceneIndex);
  assert.deepEqual(scenes, [1, 2, 3, 4, 5, 6, 7]);

  const f1 = getLayerRevealFactors(0.08);
  assert.ok(f1.boundaryTrace > 0 && f1.roads === 0 && f1.plots === 0 && f1.gateTyping === 0);

  const f3 = getLayerRevealFactors(0.42);
  assert.ok(f3.roads > 0 && f3.plots === 0);

  const f4 = getLayerRevealFactors(0.55);
  assert.ok(f4.roads === 1 && f4.plotRevealFraction > 0.1 && f4.plotRevealFraction < 0.95 && f4.infrastructure === 0);

  const f6 = getLayerRevealFactors(0.86);
  assert.ok(f6.infrastructure === 1 && f6.gate > 0.8 && f6.gateTyping > 0.1 && f6.gateTyping < 0.5);

  const f7 = getLayerRevealFactors(0.98);
  assert.equal(f7.gateTyping, 1);

  const metrics = analyzeBoundaryPolygon([
    { lat: 21.007, lng: 75.561 },
    { lat: 21.007, lng: 75.563 },
    { lat: 21.0083, lng: 75.563 },
    { lat: 21.0083, lng: 75.561 },
  ]);
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  // Scene 7 first holds centered directly in front of the SAMRUDHI NAGAR gate while typing finishes (p = 0.93)
  computeCinematicCameraPose(0.93, metrics.boundingBoxM, camPos, camTarget);
  assert.ok(Number.isFinite(camPos.x) && Number.isFinite(camPos.y) && Number.isFinite(camPos.z));
  assert.ok(Math.abs(camPos.x) < 2 && camPos.z < -125 && camTarget.z < -95);

  // Scene 7 finale elevates up and back over the gate/fountain plaza to reveal the complete 7-acre township (p = 1.0)
  computeCinematicCameraPose(1.0, metrics.boundingBoxM, camPos, camTarget);
  assert.ok(Number.isFinite(camPos.x) && Number.isFinite(camPos.y) && Number.isFinite(camPos.z));
  assert.ok(Math.abs(camPos.x) < 1 && camPos.y >= 25 && camPos.z < -150 && camTarget.z > -40);
});

console.log(`\nAll ${passed} automated verification tests PASSED.`);
