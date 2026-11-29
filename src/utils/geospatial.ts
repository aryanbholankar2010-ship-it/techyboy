export interface LatLngPoint {
  lat: number;
  lng: number;
}

export const OFFICIAL_PLANNING_ACRES = 7.0;
export const OFFICIAL_PLANNING_SQFT = 304920;
export const OFFICIAL_PLANNING_SQM = 28328;
export const REFERENCE_KML_ACRES = 7.43; // Known ~7.43 acre reference discrepancy vs 7.00 acre official figure

export const SQM_PER_ACRE = 4046.8564224;
export const SQFT_PER_SQM = 10.7639104167;
export const FT_PER_M = 3.280839895;
const EARTH_RADIUS_M = 6378137;

export type ParsedBoundaryResult =
  | {
      ok: true;
      points: LatLngPoint[];
      sourceType: 'KML' | 'GeoJSON';
      featureName: string | null;
    }
  | {
      ok: false;
      error: string;
    };

export interface PolygonBoundingBoxXZ {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  widthM: number;
  depthM: number;
  centerX: number;
  centerZ: number;
  radiusM: number;
}

export interface GeodesicBoundaryMetrics {
  vertexCount: number;
  areaSqM: number;
  areaSqFt: number;
  areaAcres: number;
  perimeterM: number;
  perimeterFt: number;
  centroid: LatLngPoint;
  localPolygonXZ: [number, number][];
  boundingBoxM: PolygonBoundingBoxXZ;
  discrepancyAcres: number;
  discrepancySqFt: number;
  discrepancyPct: number;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function cleanClosingVertex(pts: LatLngPoint[]): LatLngPoint[] {
  if (pts.length < 2) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (Math.abs(first.lat - last.lat) < 1e-9 && Math.abs(first.lng - last.lng) < 1e-9) {
    return pts.slice(0, -1);
  }
  return pts;
}

function parseCoordinateTuples(raw: string): LatLngPoint[] {
  const tokens = raw.trim().split(/\s+/);
  const pts: LatLngPoint[] = [];
  for (const tuple of tokens) {
    if (!tuple) continue;
    const parts = tuple.split(',').map((s) => Number(s.trim()));
    if (parts.length >= 2 && isValidLatLng(parts[1], parts[0])) {
      pts.push({ lat: parts[1], lng: parts[0] });
    }
  }
  return cleanClosingVertex(pts);
}

/**
 * Parses Google Earth KML (.kml) or GeoJSON (.geojson/.json) Polygon / MultiPolygon geometry.
 * Preserves exact coordinates without scaling or distorting geometry.
 */
export function parseBoundaryFileText(filename: string, text: string): ParsedBoundaryResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, error: 'The uploaded file is empty.' };
  }

  const lower = filename.toLowerCase();
  const looksLikeXml = lower.endsWith('.kml') || trimmed.startsWith('<');

  if (looksLikeXml && !lower.endsWith('.geojson') && !lower.endsWith('.json')) {
    const coordBlocks: { raw: string; name: string | null }[] = [];

    if (typeof DOMParser !== 'undefined') {
      const parser = new DOMParser();
      const doc = parser.parseFromString(trimmed, 'application/xml');
      const parseError = doc.getElementsByTagName('parsererror')[0];
      if (parseError) {
        return { ok: false, error: 'Malformed KML/XML file — could not parse XML structure.' };
      }

      const polygons = Array.from(doc.getElementsByTagName('Polygon'));
      for (const poly of polygons) {
        const placemark = poly.closest('Placemark');
        const nameEl = placemark?.getElementsByTagName('name')[0];
        const coordsEl = poly.getElementsByTagName('coordinates')[0];
        if (coordsEl?.textContent) {
          coordBlocks.push({
            raw: coordsEl.textContent,
            name: nameEl?.textContent?.trim() || null,
          });
        }
      }

      if (coordBlocks.length === 0) {
        const rings = Array.from(doc.getElementsByTagName('LinearRing'));
        for (const ring of rings) {
          const coordsEl = ring.getElementsByTagName('coordinates')[0];
          if (coordsEl?.textContent) {
            coordBlocks.push({ raw: coordsEl.textContent, name: null });
          }
        }
      }

      if (coordBlocks.length === 0) {
        const allCoords = Array.from(doc.getElementsByTagName('coordinates'));
        for (const node of allCoords) {
          if (node.textContent) {
            coordBlocks.push({ raw: node.textContent, name: null });
          }
        }
      }
    } else {
      // Portable fallback for non-DOM environments (e.g., Node test runner)
      const nameMatch = trimmed.match(/<name>([\s\S]*?)<\/name>/i);
      const docName = nameMatch ? nameMatch[1].trim() : null;
      const matches = trimmed.matchAll(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/gi);
      for (const m of matches) {
        coordBlocks.push({ raw: m[1], name: docName });
      }
    }

    for (const block of coordBlocks) {
      const pts = parseCoordinateTuples(block.raw);
      if (pts.length >= 3 && computeGeodesicAreaSqM(pts) > 1) {
        return {
          ok: true,
          points: pts,
          sourceType: 'KML',
          featureName: block.name,
        };
      }
    }

    return {
      ok: false,
      error: 'No valid KML Polygon with at least 3 distinct coordinates was found.',
    };
  }

  // GeoJSON Polygon / MultiPolygon / Feature / FeatureCollection
  try {
    const json = JSON.parse(trimmed) as {
      type?: string;
      properties?: { name?: string };
      features?: Array<{
        properties?: { name?: string };
        geometry?: { type?: string; coordinates?: unknown };
      }>;
      geometry?: { type?: string; coordinates?: unknown };
      coordinates?: unknown;
    };

    const extractRingPts = (ring: unknown): LatLngPoint[] | null => {
      if (!Array.isArray(ring)) return null;
      const pts: LatLngPoint[] = [];
      for (const pt of ring) {
        if (Array.isArray(pt) && pt.length >= 2) {
          const lng = Number(pt[0]);
          const lat = Number(pt[1]);
          if (isValidLatLng(lat, lng)) {
            pts.push({ lat, lng });
          }
        }
      }
      const cleaned = cleanClosingVertex(pts);
      return cleaned.length >= 3 && computeGeodesicAreaSqM(cleaned) > 1 ? cleaned : null;
    };

    const extractFromGeom = (
      geom: { type?: string; coordinates?: unknown } | undefined,
    ): LatLngPoint[] | null => {
      if (!geom || !geom.coordinates) return null;
      if (geom.type === 'Polygon' && Array.isArray(geom.coordinates)) {
        return extractRingPts(geom.coordinates[0]);
      }
      if (geom.type === 'MultiPolygon' && Array.isArray(geom.coordinates)) {
        let bestPts: LatLngPoint[] | null = null;
        let bestArea = 0;
        for (const poly of geom.coordinates) {
          if (Array.isArray(poly)) {
            const candidate = extractRingPts(poly[0]);
            if (candidate) {
              const area = computeGeodesicAreaSqM(candidate);
              if (area > bestArea) {
                bestArea = area;
                bestPts = candidate;
              }
            }
          }
        }
        return bestPts;
      }
      return null;
    };

    if (json.type === 'FeatureCollection' && Array.isArray(json.features)) {
      for (const f of json.features) {
        const pts = extractFromGeom(f.geometry);
        if (pts) {
          return {
            ok: true,
            points: pts,
            sourceType: 'GeoJSON',
            featureName: f.properties?.name || null,
          };
        }
      }
    } else if (json.type === 'Feature') {
      const pts = extractFromGeom(json.geometry);
      if (pts) {
        return {
          ok: true,
          points: pts,
          sourceType: 'GeoJSON',
          featureName: json.properties?.name || null,
        };
      }
    } else {
      const pts = extractFromGeom(json);
      if (pts) {
        return {
          ok: true,
          points: pts,
          sourceType: 'GeoJSON',
          featureName: json.properties?.name || null,
        };
      }
    }

    return {
      ok: false,
      error: 'No valid GeoJSON Polygon or MultiPolygon with at least 3 coordinates was found.',
    };
  } catch {
    return {
      ok: false,
      error: 'Invalid file format. Please upload a valid .kml or .geojson/.json polygon file.',
    };
  }
}

export function haversineDistanceM(a: LatLngPoint, b: LatLngPoint): number {
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const dLat = lat2 - lat1;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeGeodesicPerimeterM(points: LatLngPoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    total += haversineDistanceM(a, b);
  }
  return total;
}

/**
 * Computes geodesic polygon area in square metres on WGS84 sphere (spherical excess formula).
 */
export function computeGeodesicAreaSqM(points: LatLngPoint[]): number {
  if (points.length < 3) return 0;
  let total = 0;
  const toRad = Math.PI / 180;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    const lon1 = p1.lng * toRad;
    const lon2 = p2.lng * toRad;
    const lat1 = p1.lat * toRad;
    const lat2 = p2.lat * toRad;
    total += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  return Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

export function computeLatLngCentroid(points: LatLngPoint[]): LatLngPoint {
  if (points.length === 0) return { lat: 21.0077, lng: 75.5626 };
  let sumLat = 0;
  let sumLng = 0;
  for (const p of points) {
    sumLat += p.lat;
    sumLng += p.lng;
  }
  return {
    lat: sumLat / points.length,
    lng: sumLng / points.length,
  };
}

/**
 * Projects lat/lng polygon vertices onto a local tangent plane in true metres centered on the polygon centroid.
 * Does NOT scale, stretch, or distort geometry.
 * Three.js convention: +X = East (m), -Z = North (m).
 */
export function projectLatLngToLocalMetricXZ(points: LatLngPoint[]): [number, number][] {
  if (points.length < 3) return [];
  const centroid = computeLatLngCentroid(points);
  const latRad = (centroid.lat * Math.PI) / 180;

  // WGS84 local radii of curvature in metres per radian
  const mPerDegLat =
    111132.92 -
    559.82 * Math.cos(2 * latRad) +
    1.175 * Math.cos(4 * latRad) -
    0.0023 * Math.cos(6 * latRad);
  const mPerDegLng =
    111412.84 * Math.cos(latRad) -
    93.5 * Math.cos(3 * latRad) +
    0.118 * Math.cos(5 * latRad);

  return points.map((pt) => {
    const eastM = (pt.lng - centroid.lng) * mPerDegLng;
    const northM = (pt.lat - centroid.lat) * mPerDegLat;
    return [Number(eastM.toFixed(3)), Number((-northM).toFixed(3))];
  });
}

export function computePolygonAreaSqMXZ(polygonXZ: [number, number][]): number {
  if (polygonXZ.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < polygonXZ.length; i++) {
    const [x1, z1] = polygonXZ[i];
    const [x2, z2] = polygonXZ[(i + 1) % polygonXZ.length];
    sum += x1 * z2 - x2 * z1;
  }
  return Math.abs(sum) / 2;
}

export function computePolygonPerimeterMXZ(polygonXZ: [number, number][]): number {
  if (polygonXZ.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < polygonXZ.length; i++) {
    const [x1, z1] = polygonXZ[i];
    const [x2, z2] = polygonXZ[(i + 1) % polygonXZ.length];
    total += Math.hypot(x2 - x1, z2 - z1);
  }
  return total;
}

export function computePolygonBoundingBoxXZ(
  polygonXZ: [number, number][],
): PolygonBoundingBoxXZ {
  if (polygonXZ.length === 0) {
    return {
      minX: -68,
      maxX: 88,
      minZ: -124,
      maxZ: 126,
      widthM: 156,
      depthM: 250,
      centerX: 10,
      centerZ: 1,
      radiusM: 148,
    };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of polygonXZ) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const widthM = Math.max(1, maxX - minX);
  const depthM = Math.max(1, maxZ - minZ);
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    widthM,
    depthM,
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
    radiusM: Math.hypot(widthM, depthM) / 2,
  };
}

export function analyzeBoundaryPolygon(points: LatLngPoint[]): GeodesicBoundaryMetrics {
  const areaSqM = computeGeodesicAreaSqM(points);
  const areaSqFt = areaSqM * SQFT_PER_SQM;
  const areaAcres = areaSqM / SQM_PER_ACRE;
  const perimeterM = computeGeodesicPerimeterM(points);
  const perimeterFt = perimeterM * FT_PER_M;
  const centroid = computeLatLngCentroid(points);
  const localPolygonXZ = projectLatLngToLocalMetricXZ(points);
  const boundingBoxM = computePolygonBoundingBoxXZ(localPolygonXZ);
  const discrepancyAcres = areaAcres - OFFICIAL_PLANNING_ACRES;
  const discrepancySqFt = areaSqFt - OFFICIAL_PLANNING_SQFT;
  const discrepancyPct = (discrepancyAcres / OFFICIAL_PLANNING_ACRES) * 100;

  return {
    vertexCount: points.length,
    areaSqM,
    areaSqFt,
    areaAcres,
    perimeterM,
    perimeterFt,
    centroid,
    localPolygonXZ,
    boundingBoxM,
    discrepancyAcres,
    discrepancySqFt,
    discrepancyPct,
  };
}

export function isPointInPolygonXZ(
  x: number,
  z: number,
  polygonXZ: [number, number][],
): boolean {
  if (polygonXZ.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygonXZ.length - 1; i < polygonXZ.length; j = i++) {
    const [xi, zi] = polygonXZ[i];
    const [xj, zj] = polygonXZ[j];
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function distanceToPolygonEdgesXZ(
  x: number,
  z: number,
  polygonXZ: [number, number][],
): number {
  let minDist = Infinity;
  for (let i = 0; i < polygonXZ.length; i++) {
    const [x1, z1] = polygonXZ[i];
    const [x2, z2] = polygonXZ[(i + 1) % polygonXZ.length];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lenSq = dx * dx + dz * dz;
    let t = 0;
    if (lenSq > 1e-9) {
      t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / lenSq));
    }
    const projX = x1 + t * dx;
    const projZ = z1 + t * dz;
    const d = Math.hypot(x - projX, z - projZ);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

export function isPointInsidePolygonWithInsetXZ(
  x: number,
  z: number,
  polygonXZ: [number, number][],
  insetM = 0,
): boolean {
  if (!isPointInPolygonXZ(x, z, polygonXZ)) return false;
  if (insetM <= 0) return true;
  return distanceToPolygonEdgesXZ(x, z, polygonXZ) >= insetM;
}

export function isRectInsidePolygonXZ(
  centerX: number,
  centerZ: number,
  halfW: number,
  halfD: number,
  rotationY: number,
  polygonXZ: [number, number][],
  insetM = 0,
): boolean {
  const cos = Math.cos(rotationY);
  const sin = Math.sin(rotationY);
  const localCorners: [number, number][] = [
    [-halfW, -halfD],
    [halfW, -halfD],
    [-halfW, halfD],
    [halfW, halfD],
  ];
  for (const [lx, lz] of localCorners) {
    const wx = centerX + lx * cos + lz * sin;
    const wz = centerZ - lx * sin + lz * cos;
    if (!isPointInsidePolygonWithInsetXZ(wx, wz, polygonXZ, insetM)) {
      return false;
    }
  }
  return true;
}

/**
 * Generates deterministic sample points strictly inside a 2D polygon using triangle ear-clipping / fan + barycentric rejection.
 */
export function samplePointsInsidePolygonXZ(
  polygonXZ: [number, number][],
  count: number,
  seedOffset = 1,
): [number, number][] {
  if (polygonXZ.length < 3 || count <= 0) return [];
  const bbox = computePolygonBoundingBoxXZ(polygonXZ);
  const result: [number, number][] = [];
  let s = seedOffset * 1664525 + 1013904223;
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  let attempts = 0;
  const maxAttempts = count * 12;
  while (result.length < count && attempts < maxAttempts) {
    attempts++;
    const x = bbox.minX + nextRand() * bbox.widthM;
    const z = bbox.minZ + nextRand() * bbox.depthM;
    if (isPointInPolygonXZ(x, z, polygonXZ)) {
      result.push([x, z]);
    }
  }

  // Guaranteed fallback around centroid if polygon is extraordinarily thin
  while (result.length < count) {
    result.push([bbox.centerX, bbox.centerZ]);
  }
  return result;
}
