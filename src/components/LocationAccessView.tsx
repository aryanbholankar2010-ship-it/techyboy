import React, { useCallback, useEffect, useState } from 'react';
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
import { AlertTriangle, Compass, MapPin, ShieldAlert } from 'lucide-react';
import { AccessScenario } from '../types/township';

interface LocationAccessViewProps {
  scenarios: AccessScenario[];
  activeScenarioId: string;
  indicativeSiteLatLng: { lat: number; lng: number } | null;
  siteBoundaryVerified: boolean;
  onSelectScenario: (id: string) => void;
  onUpdateScenario: (id: string, patch: Partial<AccessScenario>) => void;
  onSetIndicativeSite: (pos: { lat: number; lng: number } | null) => void;
  onToggleSiteVerified: (verified: boolean) => void;
}

// Neutral fallback view center in Jalgaon district until Places API resolves KBCNMU Main Gate
const JALGAON_VIEW_CENTER = { lat: 21.0077, lng: 75.5626 };

interface ResolvedLandmark {
  name: string;
  address: string;
  location: { lat: number; lng: number };
}

const AccessMapInner: React.FC<{
  indicativeSiteLatLng: { lat: number; lng: number } | null;
  activeScenario: AccessScenario;
  onPlaceSitePin: (pos: { lat: number; lng: number }) => void;
  onLandmarkResolved: (lm: ResolvedLandmark | null) => void;
}> = ({ indicativeSiteLatLng, activeScenario, onPlaceSitePin, onLandmarkResolved }) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const mapsLib = useMapsLibrary('maps');
  const [kbcnmu, setKbcnmu] = useState<ResolvedLandmark | null>(null);
  const [nearestRoadInfo, setNearestRoadInfo] = useState<string>('Search KBCNMU area to inspect public roads');
  const [infoOpen, setInfoOpen] = useState(false);
  const [markerRef, marker] = useAdvancedMarkerRef();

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
          map.setCenter(loc);
          map.setZoom(15);
          setNearestRoadInfo('KBCNMU Main Gate located via Google Maps Places API. Click map to place your unverified 7-acre parcel reference pin.');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setNearestRoadInfo('Unable to resolve landmark automatically; pan/zoom Jalgaon manually and click map to place unverified site pin.');
      }
    };

    void lookupKBCNMU();
    return () => {
      cancelled = true;
    };
  }, [placesLib, map, onLandmarkResolved]);

  // Draw hypothetical unverified access corridor preview line on the map when user places an indicative site pin
  useEffect(() => {
    if (!map || !mapsLib || !indicativeSiteLatLng) return;

    // Approximate offset endpoint along scenario bearing & length
    const rad = (activeScenario.bearingDeg * Math.PI) / 180;
    const meters = activeScenario.corridorLengthM;
    const dLat = (meters * Math.cos(rad)) / 111320;
    const dLng = (meters * Math.sin(rad)) / (111320 * Math.cos((indicativeSiteLatLng.lat * Math.PI) / 180));

    const endPt = {
      lat: indicativeSiteLatLng.lat + dLat,
      lng: indicativeSiteLatLng.lng + dLng,
    };

    const line = new mapsLib.Polyline({
      path: [indicativeSiteLatLng, endPt],
      geodesic: true,
      strokeColor: activeScenario.legalStatus === 'VERIFIED_DOCUMENTED' ? '#22c55e' : '#f97316',
      strokeOpacity: 0.9,
      strokeWeight: 4,
      map,
    });

    // Indicative conceptual 7-acre study circle (169m diameter ~ 28,328 sq.m) — explicitly unverified boundary
    const studyFootprint = new mapsLib.Circle({
      center: indicativeSiteLatLng,
      radius: 95,
      strokeColor: '#22d3ee',
      strokeOpacity: 0.85,
      strokeWeight: 2,
      fillColor: '#06b6d4',
      fillOpacity: 0.14,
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
      <div className="h-[440px] lg:h-[540px] w-full rounded-xl overflow-hidden border border-cyan-500/30">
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
  scenarios,
  activeScenarioId,
  indicativeSiteLatLng,
  siteBoundaryVerified,
  onSelectScenario,
  onUpdateScenario,
  onSetIndicativeSite,
  onToggleSiteVerified,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const activeScenario = scenarios.find((s) => s.id === activeScenarioId) || scenarios[0];
  const [resolvedLandmark, setResolvedLandmark] = useState<ResolvedLandmark | null>(null);

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 bg-[#050a18]">
      <div className="max-w-7xl mx-auto space-y-5 pb-12">
        {/* Strict Access Unresolved Alert */}
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/40 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-amber-200">
                Road Access Status: UNRESOLVED / UNVERIFIED
              </div>
              <p className="text-amber-100/85 leading-relaxed">
                Existing road access is recorded as &ldquo;No road nearby&rdquo;. This tool does not assume an access corridor exists or that neighbouring agricultural/private land can legally be crossed. Mark access verified only after registered easement/ROW documentation and licensed survey.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onToggleSiteVerified(!siteBoundaryVerified)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border shrink-0 transition-colors ${
              siteBoundaryVerified
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-amber-400/50'
            }`}
          >
            {siteBoundaryVerified ? 'Survey Boundary Marked Confirmed' : 'Boundary Status: UNVERIFIED'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Google Maps Platform Interactive Satellite View */}
          <div className="lg:col-span-7 space-y-3">
            {apiKey ? (
              <APIProvider apiKey={apiKey} language="en" region="IN">
                <AccessMapInner
                  indicativeSiteLatLng={indicativeSiteLatLng}
                  activeScenario={activeScenario}
                  onPlaceSitePin={onSetIndicativeSite}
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
                  Configure VITE_GOOGLE_MAPS_API_KEY via Google Maps setup to view satellite imagery near KBCNMU Main Gate, Jalgaon. You can still compare access corridor scenarios on the right.
                </p>
              </div>
            )}

            {resolvedLandmark && (
              <div className="p-3 rounded-lg bg-[#0a132c] border border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-slate-400">Verified Reference Landmark: </span>
                  <span className="text-cyan-300 font-medium">{resolvedLandmark.name}</span>
                </div>
                <span className="font-mono-tabular text-slate-400">
                  {resolvedLandmark.location.lat.toFixed(5)}, {resolvedLandmark.location.lng.toFixed(5)}
                </span>
              </div>
            )}

            {/* User Uploaded Aerial Reference Photo */}
            <div className="p-3 rounded-xl bg-[#0a132c] border border-cyan-500/25 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-cyan-300">
                  Uploaded Aerial Parcel Outline (Google Earth Reference)
                </span>
                <span className="text-[11px] text-amber-300 font-mono-tabular">
                  Trapezoid · Survey Pending
                </span>
              </div>
              <img
                src="/assets/aistudio/Screenshot_2026-11-28_at_9.27.25_PM_83ead759.png"
                alt="User uploaded Google Earth 7-acre trapezoidal property polygon near Jalgaon highway"
                className="w-full h-44 object-cover rounded-lg border border-slate-800"
              />
              <p className="text-[11px] text-slate-400 leading-relaxed">
                The 3D holographic parcel boundary is shaped after this trapezoidal outline (narrower North edge along the highway corridor, wider South-East base). Official ETS/DGPS demarcation is required before legal boundary lock.
              </p>
            </div>
          </div>

          {/* Right: Access Corridor Scenario Comparison & Editor */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 rounded-xl bg-[#0a132c] border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  Access-Road Scenarios (Compare & Edit)
                </h2>
                {indicativeSiteLatLng && (
                  <button
                    type="button"
                    onClick={() => onSetIndicativeSite(null)}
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
                          className={`font-mono-tabular ${
                            sc.legalStatus === 'VERIFIED_DOCUMENTED'
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                          }`}
                        >
                          {sc.legalStatus}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 font-mono-tabular">
                        Width: {sc.corridorWidthM}m · Length: {sc.corridorLengthM}m · Est. Cost: ₹{sc.estimatedCostLakhs}L
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Scenario Parameter Editor */}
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
                        bearingDeg: Number(e.target.value) % 360,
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
                        legalStatus: e.target.value as AccessScenario['legalStatus'],
                      })
                    }
                    className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-amber-200"
                  >
                    <option value="UNVERIFIED">UNVERIFIED</option>
                    <option value="SURVEY_PENDING">SURVEY_PENDING</option>
                    <option value="VERIFIED_DOCUMENTED">VERIFIED_DOCUMENTED</option>
                  </select>
                </div>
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
