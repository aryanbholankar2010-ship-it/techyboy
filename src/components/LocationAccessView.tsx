import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { AlertTriangle, Compass, FileUp, MapPin, ShieldAlert, Trash2 } from 'lucide-react';
import {
  AccessScenario,
  AccessVerificationStatus,
  ProjectMetadata,
} from '../types/township';
import {
  GeodesicBoundaryMetrics,
  OFFICIAL_PLANNING_ACRES,
  OFFICIAL_PLANNING_SQFT,
  OFFICIAL_PLANNING_SQM,
  parseBoundaryFileText,
  REFERENCE_KML_ACRES,
} from '../utils/geospatial';

interface LocationAccessViewProps {
  metadata: ProjectMetadata;
  scenarios: AccessScenario[];
  activeScenarioId: string;
  boundaryMetrics: GeodesicBoundaryMetrics | null;
  totalPlots: number;
  plotsInsideBoundaryCount: number;
  onSelectScenario: (id: string) => void;
  onUpdateScenario: (id: string, patch: Partial<AccessScenario>) => void;
  onUpdateMetadata: (patch: Partial<ProjectMetadata>, auditDesc?: string) => void;
}

const JALGAON_VIEW_CENTER = { lat: 21.0077, lng: 75.5626 };

const ACCESS_STATUS_OPTIONS: AccessVerificationStatus[] = [
  'Not Checked',
  'Under Verification',
  'Verified',
  'Not Available',
  'Requires Legal Review',
];

interface ResolvedLandmark {
  name: string;
  address: string;
  location: { lat: number; lng: number };
}

const AccessMapInner: React.FC<{
  indicativeSiteLatLng: { lat: number; lng: number } | null;
  uploadedKmlPolygon: { lat: number; lng: number }[] | null;
  siteBoundaryVerified: boolean;
  activeScenario: AccessScenario;
  onPlaceSitePin: (pos: { lat: number; lng: number }) => void;
  onLandmarkResolved: (lm: ResolvedLandmark | null) => void;
}> = ({
  indicativeSiteLatLng,
  uploadedKmlPolygon,
  siteBoundaryVerified,
  activeScenario,
  onPlaceSitePin,
  onLandmarkResolved,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const mapsLib = useMapsLibrary('maps');
  const coreLib = useMapsLibrary('core');
  const [kbcnmu, setKbcnmu] = useState<ResolvedLandmark | null>(null);
  const [nearestRoadInfo, setNearestRoadInfo] = useState<string>(
    'Locating KBCNMU Main Gate to inspect public roads...',
  );
  const [infoOpen, setInfoOpen] = useState(false);
  const [markerRef, marker] = useAdvancedMarkerRef();
  const hasKmlPolygonRef = useRef(Boolean(uploadedKmlPolygon && uploadedKmlPolygon.length >= 3));
  hasKmlPolygonRef.current = Boolean(uploadedKmlPolygon && uploadedKmlPolygon.length >= 3);

  // Locate KBCNMU Main Gate via modern Places API (New) Place.searchByText
  useEffect(() => {
    if (!placesLib || !map) return;
    let cancelled = false;

    const lookupKBCNMU = async () => {
      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: 'Kavayitri Bahinabai Chaudhari North Maharashtra University Main Gate Jalgaon',
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
          maxResultCount: 1,
        });
        if (cancelled) return;
        const first = places?.[0];
        if (first?.location) {
          const loc = { lat: first.location.lat(), lng: first.location.lng() };
          const resolved: ResolvedLandmark = {
            name: first.displayName || 'KBCNMU Main Gate, Jalgaon',
            address: first.formattedAddress || 'Jalgaon, Maharashtra',
            location: loc,
          };
          setKbcnmu(resolved);
          onLandmarkResolved(resolved);
          if (!hasKmlPolygonRef.current) {
            map.setCenter(loc);
            map.setZoom(15);
          }
          setNearestRoadInfo(
            'KBCNMU Main Gate located via Google Maps Places API. Click map to place an unverified parcel reference pin or upload a KML/GeoJSON boundary.',
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setNearestRoadInfo(
          'Unable to resolve landmark automatically; pan/zoom Jalgaon manually and click map to place unverified site pin.',
        );
      }
    };

    void lookupKBCNMU();
    return () => {
      cancelled = true;
    };
  }, [placesLib, map, onLandmarkResolved]);

  // Render uploaded KML / GeoJSON survey polygon (labeled UNVERIFIED / REQUIRES SURVEY)
  useEffect(() => {
    if (!map || !mapsLib || !uploadedKmlPolygon || uploadedKmlPolygon.length < 3) return;

    const polygon = new mapsLib.Polygon({
      paths: uploadedKmlPolygon,
      strokeColor: siteBoundaryVerified ? '#22c55e' : '#f59e0b',
      strokeOpacity: 0.95,
      strokeWeight: 2.5,
      fillColor: siteBoundaryVerified ? '#22c55e' : '#f59e0b',
      fillOpacity: 0.18,
      map,
    });

    if (coreLib?.LatLngBounds) {
      const bounds = new coreLib.LatLngBounds();
      uploadedKmlPolygon.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, 40);
    }

    return () => {
      polygon.setMap(null);
    };
  }, [map, mapsLib, coreLib, uploadedKmlPolygon, siteBoundaryVerified]);

  // Draw hypothetical unverified access corridor preview line on the map
  useEffect(() => {
    if (!map || !mapsLib || !indicativeSiteLatLng) return;

    const rad = (activeScenario.bearingDeg * Math.PI) / 180;
    const meters = activeScenario.corridorLengthM;
    const dLat = (meters * Math.cos(rad)) / 111320;
    const dLng =
      (meters * Math.sin(rad)) /
      (111320 * Math.cos((indicativeSiteLatLng.lat * Math.PI) / 180));

    const endPt = {
      lat: indicativeSiteLatLng.lat + dLat,
      lng: indicativeSiteLatLng.lng + dLng,
    };

    const line = new mapsLib.Polyline({
      path: [indicativeSiteLatLng, endPt],
      geodesic: true,
      strokeColor: activeScenario.legalStatus === 'Verified' ? '#22c55e' : '#f97316',
      strokeOpacity: 0.9,
      strokeWeight: 4,
      map,
    });

    const studyFootprint = new mapsLib.Circle({
      center: indicativeSiteLatLng,
      radius: 95,
      strokeColor: '#22d3ee',
      strokeOpacity: 0.85,
      strokeWeight: 2,
      fillColor: '#06b6d4',
      fillOpacity: 0.12,
      map,
    });

    return () => {
      line.setMap(null);
      studyFootprint.setMap(null);
    };
  }, [map, mapsLib, indicativeSiteLatLng, activeScenario]);

  const handleMapClick = useCallback(
    (e: { detail?: { latLng?: { lat: number; lng: number } | null } }) => {
      const ll = e.detail?.latLng;
      if (ll) {
        onPlaceSitePin({ lat: ll.lat, lng: ll.lng });
      }
    },
    [onPlaceSitePin],
  );

  return (
    <div className="space-y-2">
      <div className="h-[440px] lg:h-[520px] w-full rounded-xl overflow-hidden border border-cyan-500/30">
        <GoogleMap
          defaultCenter={JALGAON_VIEW_CENTER}
          defaultZoom={14}
          mapId="DEMO_MAP_ID"
          mapTypeId="hybrid"
          gestureHandling="greedy"
          onClick={handleMapClick}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          {kbcnmu && (
            <>
              <AdvancedMarker
                ref={markerRef}
                position={kbcnmu.location}
                title={kbcnmu.name}
                onClick={() => setInfoOpen(true)}
              >
                <Pin background="#0284c7" borderColor="#0369a1" glyphColor="#ffffff" />
              </AdvancedMarker>
              {infoOpen && marker && (
                <InfoWindow anchor={marker} onCloseClick={() => setInfoOpen(false)}>
                  <div className="text-slate-900 text-xs max-w-[220px]">
                    <div className="font-semibold">{kbcnmu.name}</div>
                    <div className="text-slate-600 mt-0.5">{kbcnmu.address}</div>
                  </div>
                </InfoWindow>
              )}
            </>
          )}

          {indicativeSiteLatLng && (
            <AdvancedMarker
              position={indicativeSiteLatLng}
              title="Indicative 7-Acre Site Reference (UNVERIFIED BOUNDARY)"
            >
              <Pin background="#f97316" borderColor="#c2410c" glyphColor="#ffffff" />
            </AdvancedMarker>
          )}
        </GoogleMap>
      </div>

      <p className="text-xs text-slate-400 flex items-center gap-2">
        <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
        <span>{nearestRoadInfo}</span>
      </p>
    </div>
  );
};

export const LocationAccessView: React.FC<LocationAccessViewProps> = ({
  metadata,
  scenarios,
  activeScenarioId,
  boundaryMetrics,
  totalPlots,
  plotsInsideBoundaryCount,
  onSelectScenario,
  onUpdateScenario,
  onUpdateMetadata,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const activeScenario = scenarios.find((s) => s.id === activeScenarioId) || scenarios[0];
  const [resolvedLandmark, setResolvedLandmark] = useState<ResolvedLandmark | null>(null);
  const [kmlMessage, setKmlMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleBoundaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBoundaryFileText(file.name, text);
      if (!parsed.ok) {
        setKmlMessage({ text: parsed.error, isError: true });
        return;
      }
      onUpdateMetadata(
        {
          uploadedKmlPolygon: parsed.points,
          uploadedKmlName: file.name,
          indicativeSiteLatLng: parsed.points[0],
        },
        `Uploaded ${parsed.sourceType} boundary "${file.name}" (${parsed.points.length} vertices, raw geometry preserved without scaling — UNVERIFIED / REQUIRES SURVEY).`,
      );
      setKmlMessage({
        text: `Loaded ${parsed.sourceType} "${file.name}" (${parsed.points.length} vertices) onto Google Maps & 3D Viewport — raw geometry preserved without scaling.`,
      });
    } catch {
      setKmlMessage({ text: 'Failed to read boundary file.', isError: true });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 bg-[#050a18]">
      <div className="max-w-7xl mx-auto space-y-5 pb-12">
        {/* Strict Access & Boundary Verification Banner */}
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/40 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 max-w-3xl">
            <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-amber-200">
                Primary Legal Road Access Status: {metadata.accessVerificationStatus.toUpperCase()}
              </div>
              <p className="text-amber-100/85 leading-relaxed">
                Existing access is recorded as &ldquo;{metadata.existingRoadAccess}&rdquo;. Aerial imagery and uploaded KML polygons are NOT legally verified cadastral boundaries and do NOT confirm legal road access or right-of-way across neighbouring parcels.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={metadata.accessVerificationStatus}
              onChange={(e) =>
                onUpdateMetadata(
                  { accessVerificationStatus: e.target.value as AccessVerificationStatus },
                  `Primary access status changed to "${e.target.value}".`,
                )
              }
              aria-label="Primary access verification status"
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-amber-400/40 bg-slate-950 text-amber-200"
            >
              {ACCESS_STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  Access: {opt}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                onUpdateMetadata(
                  { siteBoundaryVerified: !metadata.siteBoundaryVerified },
                  `Site boundary verification toggled to ${!metadata.siteBoundaryVerified ? 'Survey Confirmed' : 'UNVERIFIED'}.`,
                )
              }
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                metadata.siteBoundaryVerified
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-amber-400/50'
              }`}
            >
              {metadata.siteBoundaryVerified
                ? 'Survey Boundary Confirmed'
                : 'Boundary Status: UNVERIFIED (Conceptual)'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Google Maps Platform Satellite + KML Boundary Overlay */}
          <div className="lg:col-span-7 space-y-3">
            {/* KML / GeoJSON Boundary Upload Bar */}
            <div className="p-3 rounded-xl bg-[#0a132c] border border-cyan-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <FileUp className="w-4 h-4 text-cyan-400 shrink-0" />
                <div>
                  <span className="font-semibold text-white">Upload KML / GeoJSON Parcel Boundary</span>
                  <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-300 border border-amber-400/30">
                    REQUIRES SURVEY
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".kml,.geojson,.json"
                  onChange={handleBoundaryUpload}
                  className="text-[11px] text-slate-300 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-medium file:bg-cyan-500/20 file:text-cyan-200 hover:file:bg-cyan-500/30"
                />
                {metadata.uploadedKmlPolygon && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateMetadata(
                        { uploadedKmlPolygon: null, uploadedKmlName: null },
                        'Cleared uploaded KML/GeoJSON parcel polygon and restored conceptual boundary placeholder.',
                      );
                      setKmlMessage({
                        text: 'Removed uploaded boundary polygon. Restored conceptual 7-acre placeholder.',
                      });
                    }}
                    title="Remove uploaded polygon"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 text-slate-300 hover:text-rose-300 border border-slate-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              {kmlMessage && (
                <div
                  className={`w-full text-[11px] pt-1 ${
                    kmlMessage.isError ? 'text-rose-300' : 'text-cyan-300'
                  }`}
                >
                  {kmlMessage.text}
                </div>
              )}
              {metadata.uploadedKmlName && (
                <div className="w-full text-[11px] text-amber-200">
                  Active Map & 3D Boundary: <strong>{metadata.uploadedKmlName}</strong> (UNVERIFIED / REQUIRES SURVEY)
                </div>
              )}
            </div>

            {/* Official 7.00 Acre vs KML Boundary Discrepancy Reconciliation Card */}
            <div className="p-3.5 rounded-xl bg-[#0a132c] border border-amber-400/35 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-amber-200">
                  Boundary Area Discrepancy & Reconciliation (Official vs. KML)
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-400/30">
                  {metadata.siteBoundaryVerified ? 'SURVEY CONFIRMED' : 'REQUIRES SURVEY'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                  <div className="text-slate-400">Official Planning Area</div>
                  <div className="font-semibold font-mono-tabular text-cyan-300 mt-0.5">
                    {OFFICIAL_PLANNING_ACRES.toFixed(2)} Acres
                  </div>
                  <div className="text-slate-400 font-mono-tabular">
                    {OFFICIAL_PLANNING_SQFT.toLocaleString('en-IN')} sq.ft. · {OFFICIAL_PLANNING_SQM.toLocaleString('en-IN')} sq.m.
                  </div>
                </div>

                <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                  <div className="text-slate-400">
                    {boundaryMetrics ? 'Uploaded KML Area' : 'Reference KML Area'}
                  </div>
                  <div className="font-semibold font-mono-tabular text-amber-300 mt-0.5">
                    ~{(boundaryMetrics ? boundaryMetrics.areaAcres : REFERENCE_KML_ACRES).toFixed(2)} Acres
                  </div>
                  <div className="text-slate-400 font-mono-tabular">
                    {boundaryMetrics
                      ? `${Math.round(boundaryMetrics.areaSqFt).toLocaleString('en-IN')} sq.ft. (${boundaryMetrics.vertexCount} pts)`
                      : '~3,23,651 sq.ft. (preliminary KML)'}
                  </div>
                </div>

                <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                  <div className="text-slate-400">Area Discrepancy</div>
                  <div className="font-semibold font-mono-tabular text-rose-300 mt-0.5">
                    {boundaryMetrics
                      ? `${boundaryMetrics.discrepancyAcres >= 0 ? '+' : ''}${boundaryMetrics.discrepancyAcres.toFixed(2)} Ac (${boundaryMetrics.discrepancyPct >= 0 ? '+' : ''}${boundaryMetrics.discrepancyPct.toFixed(1)}%)`
                      : `+${(REFERENCE_KML_ACRES - OFFICIAL_PLANNING_ACRES).toFixed(2)} Ac (+6.1%)`}
                  </div>
                  <div className="text-slate-400 font-mono-tabular">
                    {boundaryMetrics
                      ? `Perim: ${Math.round(boundaryMetrics.perimeterM)}m (${Math.round(boundaryMetrics.perimeterFt)}ft)`
                      : 'Not scaled or distorted'}
                  </div>
                </div>

                <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                  <div className="text-slate-400">Plot Containment</div>
                  <div className="font-semibold font-mono-tabular text-emerald-300 mt-0.5">
                    {plotsInsideBoundaryCount} / {totalPlots} Plots
                  </div>
                  <div className="text-slate-400">
                    {plotsInsideBoundaryCount < totalPlots
                      ? `${totalPlots - plotsInsideBoundaryCount} outside active polygon`
                      : 'All plots within boundary'}
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Official 7.00-acre planning area is preserved. Uploaded or reference KML polygons are retained verbatim without scaling or distortion; discrepancies must be reconciled with licensed ETS/DGPS survey records.
              </p>
            </div>

            {apiKey ? (
              <APIProvider apiKey={apiKey} language="en" region="IN">
                <AccessMapInner
                  indicativeSiteLatLng={metadata.indicativeSiteLatLng}
                  uploadedKmlPolygon={metadata.uploadedKmlPolygon}
                  siteBoundaryVerified={metadata.siteBoundaryVerified}
                  activeScenario={activeScenario}
                  onPlaceSitePin={(pos) =>
                    onUpdateMetadata(
                      { indicativeSiteLatLng: pos },
                      `Placed unverified parcel reference pin at ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}.`,
                    )
                  }
                  onLandmarkResolved={setResolvedLandmark}
                />
              </APIProvider>
            ) : (
              <div className="h-[440px] rounded-xl bg-[#0a132c] border border-slate-800 flex flex-col items-center justify-center p-6 text-center space-y-2">
                <MapPin className="w-8 h-8 text-amber-400" />
                <div className="text-sm font-semibold text-white">
                  Google Maps API Key Not Available in Environment
                </div>
                <p className="text-xs text-slate-400 max-w-md">
                  Configure VITE_GOOGLE_MAPS_API_KEY to view satellite imagery near KBCNMU Main Gate, Jalgaon. You can still compare access corridor scenarios on the right.
                </p>
              </div>
            )}

            {resolvedLandmark && (
              <div className="p-3 rounded-lg bg-[#0a132c] border border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-slate-400">Reference Landmark: </span>
                  <span className="text-cyan-300 font-medium">{resolvedLandmark.name}</span>
                </div>
                <span className="font-mono-tabular text-slate-400">
                  {resolvedLandmark.location.lat.toFixed(5)}, {resolvedLandmark.location.lng.toFixed(5)}
                </span>
              </div>
            )}

            {/* Aerial Reference Photo & Samrudhi Nagar Concept Reference */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#0a132c] border border-cyan-500/25 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-cyan-300">Aerial Parcel Outline</span>
                  <span className="text-[10px] text-amber-300 font-mono-tabular">
                    REQUIRES SURVEY
                  </span>
                </div>
                <img
                  src="/assets/aistudio/Screenshot_2026-11-28_at_9.27.25_PM_83ead759.png"
                  alt="Google Earth 7-acre trapezoidal property polygon near Jalgaon"
                  className="w-full h-36 object-cover rounded-lg border border-slate-800"
                />
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Conceptual 3D boundary follows this trapezoidal shape. Not a legally verified cadastral survey.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#0a132c] border border-cyan-500/25 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-cyan-300">Samrudhi Nagar Visual Ref</span>
                  <span className="text-[10px] text-amber-300 font-mono-tabular">
                    CONCEPTUAL ONLY
                  </span>
                </div>
                <img
                  src="/assets/aistudio/Samrudhi_Nagar__Your_Future_Home_652389db.png"
                  alt="Samrudhi Nagar architectural visual reference"
                  className="w-full h-36 object-cover rounded-lg border border-slate-800"
                />
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Used strictly as visual inspiration for the proposed entrance gate and layout aesthetics — not legal approval.
                </p>
              </div>
            </div>
          </div>

          {/* Right: Access Corridor Scenarios & Verification Editor */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 rounded-xl bg-[#0a132c] border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  Access-Road Scenarios (Compare & Edit)
                </h2>
                {metadata.indicativeSiteLatLng && (
                  <button
                    type="button"
                    onClick={() => onUpdateMetadata({ indicativeSiteLatLng: null })}
                    className="text-[11px] text-slate-400 hover:text-rose-300"
                  >
                    Clear Site Pin
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {scenarios.map((sc) => {
                  const active = sc.id === activeScenario.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => onSelectScenario(sc.id)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${
                        active
                          ? 'bg-cyan-500/15 border-cyan-400/50 text-white'
                          : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span>{sc.name}</span>
                        <span
                          className={`font-mono-tabular shrink-0 ${
                            sc.legalStatus === 'Verified'
                              ? 'text-emerald-400'
                              : sc.legalStatus === 'Not Available'
                                ? 'text-rose-300'
                                : 'text-amber-300'
                          }`}
                        >
                          {sc.legalStatus}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 font-mono-tabular">
                        {sc.routeType} · W: {sc.corridorWidthM}m · L: {sc.corridorLengthM}m · Est. ₹{sc.estimatedCostLakhs}L
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Scenario Parameter & Documentation Editor */}
            <div className="p-4 rounded-xl bg-[#0a132c] border border-cyan-500/25 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Edit Selected Access Corridor</h3>
                <ShieldAlert className="w-4 h-4 text-amber-300" />
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Width (m)</label>
                  <input
                    type="number"
                    min={3}
                    max={30}
                    value={activeScenario.corridorWidthM}
                    onChange={(e) =>
                      onUpdateScenario(activeScenario.id, {
                        corridorWidthM: Math.max(3, Number(e.target.value) || 3),
                      })
                    }
                    className="w-full px-2.5 py-1.5 font-mono-tabular bg-slate-950 border border-slate-700 rounded text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Length (m)</label>
                  <input
                    type="number"
                    min={10}
                    max={2000}
                    value={activeScenario.corridorLengthM}
                    onChange={(e) =>
                      onUpdateScenario(activeScenario.id, {
                        corridorLengthM: Math.max(10, Number(e.target.value) || 10),
                      })
                    }
                    className="w-full px-2.5 py-1.5 font-mono-tabular bg-slate-950 border border-slate-700 rounded text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Est. Cost (₹L)</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={activeScenario.estimatedCostLakhs}
                    onChange={(e) =>
                      onUpdateScenario(activeScenario.id, {
                        estimatedCostLakhs: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-2.5 py-1.5 font-mono-tabular bg-slate-950 border border-slate-700 rounded text-cyan-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Corridor Bearing (°)</label>
                  <input
                    type="number"
                    min={0}
                    max={359}
                    value={activeScenario.bearingDeg}
                    onChange={(e) =>
                      onUpdateScenario(activeScenario.id, {
                        bearingDeg: ((Number(e.target.value) % 360) + 360) % 360,
                      })
                    }
                    className="w-full px-2.5 py-1.5 font-mono-tabular bg-slate-950 border border-slate-700 rounded text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Legal Access Status</label>
                  <select
                    value={activeScenario.legalStatus}
                    onChange={(e) =>
                      onUpdateScenario(activeScenario.id, {
                        legalStatus: e.target.value as AccessVerificationStatus,
                      })
                    }
                    className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-amber-200"
                  >
                    {ACCESS_STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Required Documentation</label>
                <input
                  type="text"
                  value={activeScenario.requiredDocumentation}
                  onChange={(e) =>
                    onUpdateScenario(activeScenario.id, {
                      requiredDocumentation: e.target.value,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 rounded text-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Supporting Document References</label>
                <input
                  type="text"
                  value={activeScenario.supportingDocRefs}
                  onChange={(e) =>
                    onUpdateScenario(activeScenario.id, {
                      supportingDocRefs: e.target.value,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 rounded text-amber-200"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Legal & Survey Notes</label>
                <textarea
                  rows={2}
                  value={activeScenario.notes}
                  onChange={(e) =>
                    onUpdateScenario(activeScenario.id, { notes: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 rounded text-slate-200 resize-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
