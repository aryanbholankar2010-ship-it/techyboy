import * as THREE from 'three';
import { PlotRecord } from '../types/township';
import {
  computePolygonBoundingBoxXZ,
  PolygonBoundingBoxXZ,
  samplePointsInsidePolygonXZ,
} from '../utils/geospatial';

export interface CinematicSceneInfo {
  sceneIndex: number; // 1..7
  sceneTitle: string;
  sceneSubtitle: string;
}

export interface LayerRevealFactors {
  boundaryTrace: number; // 0..1
  roads: number; // 0..1
  plots: number; // 0..1
  plotRevealFraction: number; // 0..1 sequential plot appearance
  infrastructure: number; // 0..1
  gate: number; // 0..1
  gateGlow: number; // 0..1
  gateTyping: number; // 0..1 SAMRUDHI NAGAR typewriter progression
  revealBanner: number; // 0..1 (Scene 7)
}

export const CINEMATIC_BASE_DURATION_SEC = 22;

const SCENE_DEFS: { end: number; index: number; title: string; subtitle: string }[] = [
  {
    end: 0.13,
    index: 1,
    title: 'Scene 1 — The Awakening Land',
    subtitle: 'Tracing preliminary property perimeter near KBCNMU, Jalgaon',
  },
  {
    end: 0.31,
    index: 2,
    title: 'Scene 2 — Nano-Particle Emergence',
    subtitle: 'Holographic field rising strictly within the site boundary',
  },
  {
    end: 0.46,
    index: 3,
    title: 'Scene 3 — Roads Materialise',
    subtitle: '9m central spine & 7.5m internal feeder network locking in',
  },
  {
    end: 0.63,
    index: 4,
    title: 'Scene 4 — Residential Plots Form',
    subtitle: 'Sequential demarcation of empty ~1,500 sq.ft. preliminary plots',
  },
  {
    end: 0.76,
    index: 5,
    title: 'Scene 5 — Infrastructure Emerges',
    subtitle: 'Central park, playground, Mandir, pipelines & power lines',
  },
  {
    end: 0.87,
    index: 6,
    title: 'Scene 6 — SAMRUDHI NAGAR Gate Assembles',
    subtitle: 'Approaching proposed entrance portal from highway corridor',
  },
  {
    end: 1.01,
    index: 7,
    title: 'Scene 7 — Gate Reveal & Typing Signature',
    subtitle: 'SAMRUDHI NAGAR • Dream • Plan • Prosper',
  },
];

export function getCinematicSceneInfo(progress: number): CinematicSceneInfo {
  const p = THREE.MathUtils.clamp(progress, 0, 1);
  for (const s of SCENE_DEFS) {
    if (p <= s.end) {
      return { sceneIndex: s.index, sceneTitle: s.title, sceneSubtitle: s.subtitle };
    }
  }
  const last = SCENE_DEFS[SCENE_DEFS.length - 1];
  return { sceneIndex: last.index, sceneTitle: last.title, sceneSubtitle: last.subtitle };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function getLayerRevealFactors(progress: number): LayerRevealFactors {
  const clamped = THREE.MathUtils.clamp(progress, 0, 1);
  const gateTyping = THREE.MathUtils.clamp((clamped - 0.83) / 0.13, 0, 1);
  return {
    boundaryTrace: smoothstep(0.01, 0.13, clamped),
    roads: smoothstep(0.32, 0.48, clamped),
    plots: smoothstep(0.46, 0.63, clamped),
    plotRevealFraction: smoothstep(0.46, 0.63, clamped),
    infrastructure: smoothstep(0.64, 0.77, clamped),
    gate: smoothstep(0.75, 0.86, clamped),
    gateGlow: smoothstep(0.80, 0.92, clamped),
    gateTyping,
    revealBanner: smoothstep(0.82, 0.88, clamped),
  };
}

export function computeCinematicCameraPose(
  progress: number,
  bbox: PolygonBoundingBoxXZ,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
): void {
  const cx = bbox.centerX;
  const cz = bbox.centerZ;
  const scale = Math.max(0.55, Math.min(2.2, bbox.radiusM / 145));

  // Keyframe camera waypoints matching Scenes 1..7, ending directly in front of SAMRUDHI NAGAR gate
  const p = THREE.MathUtils.clamp(progress, 0, 1);
  if (p < 0.24) {
    const t = smoothstep(0, 0.24, p);
    outPos.set(
      THREE.MathUtils.lerp(cx - 25 * scale, cx + 115 * scale, t),
      THREE.MathUtils.lerp(245 * scale, 125 * scale, t),
      THREE.MathUtils.lerp(cz + 65 * scale, cz + 145 * scale, t),
    );
    outTarget.set(cx, 0, cz);
  } else if (p < 0.52) {
    const t = smoothstep(0.24, 0.52, p);
    outPos.set(
      THREE.MathUtils.lerp(cx + 115 * scale, cx - 105 * scale, t),
      THREE.MathUtils.lerp(125 * scale, 96 * scale, t),
      THREE.MathUtils.lerp(cz + 145 * scale, cz + 105 * scale, t),
    );
    outTarget.set(cx, 0.5, cz - 8 * scale);
  } else if (p < 0.74) {
    const t = smoothstep(0.52, 0.74, p);
    outPos.set(
      THREE.MathUtils.lerp(cx - 105 * scale, cx + 82 * scale, t),
      THREE.MathUtils.lerp(96 * scale, 70 * scale, t),
      THREE.MathUtils.lerp(cz + 105 * scale, cz - 78 * scale, t),
    );
    outTarget.set(cx, 1.0, cz - 16 * scale);
  } else if (p < 0.87) {
    // Scene 6 — Sweeping approach around the North Highway corridor toward the Samrudhi Gate plaza
    const t = smoothstep(0.74, 0.87, p);
    outPos.set(
      THREE.MathUtils.lerp(cx + 82 * scale, 14, t),
      THREE.MathUtils.lerp(70 * scale, 12, t),
      THREE.MathUtils.lerp(cz - 78 * scale, -142, t),
    );
    outTarget.set(
      THREE.MathUtils.lerp(cx, 0, t),
      THREE.MathUtils.lerp(1.0, 5.2, t),
      THREE.MathUtils.lerp(cz - 16 * scale, -109, t),
    );
  } else {
    // Scene 7 — Gate Typing Finale (0.87..0.935) -> Elevated Heroic Township Aerial Reveal behind Gate (0.935..1.0)
    if (p < 0.935) {
      const t = smoothstep(0.87, 0.935, p);
      outPos.set(
        THREE.MathUtils.lerp(14, 0, t),
        THREE.MathUtils.lerp(12, 8.6, t),
        THREE.MathUtils.lerp(-142, -135, t),
      );
      outTarget.set(
        0,
        THREE.MathUtils.lerp(5.2, 5.4, t),
        THREE.MathUtils.lerp(-109, -102, t),
      );
    } else {
      const t = smoothstep(0.935, 1.0, p);
      outPos.set(
        0,
        THREE.MathUtils.lerp(8.6, 30, t),
        THREE.MathUtils.lerp(-135, -162, t),
      );
      outTarget.set(
        0,
        THREE.MathUtils.lerp(5.4, 2.0, t),
        THREE.MathUtils.lerp(-102, -26, t),
      );
    }
  }
}

const PARTICLE_VERTEX_SHADER = /* glsl */ `
  uniform float uProgress;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReducedFx;

  attribute vec3 aOrigin;
  attribute vec3 aTarget;
  attribute vec3 aColor;
  attribute vec4 aParams; // x: stageStart, y: stageDur, z: baseSize, w: phase

  varying vec3 vColor;
  varying float vAlpha;

  float easeOutCubic(float x) {
    float inv = 1.0 - clamp(x, 0.0, 1.0);
    return 1.0 - inv * inv * inv;
  }

  void main() {
    float startT = aParams.x;
    float dur = max(0.06, aParams.y);
    float localT = clamp((uProgress - startT) / dur, 0.0, 1.0);

    // Appear as progress enters stage, fade gracefully as Scene 7 ends
    float fadeIn = smoothstep(0.0, 0.16, localT);
    float settleFade = 1.0 - smoothstep(0.84, 1.0, localT) * 0.72;
    float finalDissipate = 1.0 - smoothstep(0.91, 1.0, uProgress);

    float moveT = easeOutCubic(localT);
    vec3 pos = mix(aOrigin, aTarget, moveT);

    // Upward energy surge & gentle helical swirl during mid-flight
    float arc = sin(moveT * 3.14159265);
    float swirlStrength = (1.0 - uReducedFx * 0.65) * arc;
    float angle = aParams.w + uTime * 1.9 + moveT * 4.5;
    float radius = swirlStrength * (2.6 + mod(aParams.w * 7.3, 2.4));

    pos.x += cos(angle) * radius;
    pos.z += sin(angle) * radius;
    pos.y += arc * (5.5 + mod(aParams.w * 11.1, 8.5)) * (1.0 - uReducedFx * 0.4);

    // Ambient subtle shimmer before solidifying
    pos.y += sin(uTime * 2.5 + aParams.w * 12.0) * 0.18 * (1.0 - moveT);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float distScale = clamp(240.0 / max(12.0, -mvPosition.z), 0.75, 4.5);
    gl_PointSize = aParams.z * uPixelRatio * distScale * (0.65 + 0.55 * arc);

    vColor = mix(aColor, vec3(1.0, 0.96, 0.85), arc * 0.25);
    vAlpha = fadeIn * settleFade * finalDissipate * step(0.005, uProgress);
  }
`;

const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = smoothstep(0.22, 0.0, d);
    float halo = pow(max(0.0, 1.0 - d * 2.0), 2.1);
    vec3 finalCol = vColor * (0.85 + core * 0.95);
    gl_FragColor = vec4(finalCol, (halo * 0.78 + core * 0.55) * vAlpha);
  }
`;

const BOUNDARY_VERTEX_SHADER = /* glsl */ `
  attribute float aLineProgress;
  varying float vLineProgress;

  void main() {
    vLineProgress = aLineProgress;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BOUNDARY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTraceProgress;
  uniform float uTime;
  uniform float uActive;

  varying float vLineProgress;

  void main() {
    if (uActive <= 0.01) discard;
    float head = smoothstep(uTraceProgress + 0.01, uTraceProgress - 0.04, vLineProgress);
    if (vLineProgress > uTraceProgress) discard;

    float pulse = smoothstep(0.08, 0.0, abs(vLineProgress - uTraceProgress));
    vec3 cyan = vec3(0.13, 0.83, 0.93);
    vec3 goldHead = vec3(1.0, 0.85, 0.38);
    vec3 col = mix(cyan, goldHead, pulse * 0.85);
    float alpha = (0.55 + 0.35 * sin(uTime * 3.0) * 0.25 + pulse * 0.45) * head * uActive;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

export class NanoParticleMaterialisationSystem {
  public readonly group = new THREE.Group();
  private points: THREE.Points | null = null;
  private pointsGeo: THREE.BufferGeometry | null = null;
  private pointsMat: THREE.ShaderMaterial | null = null;
  private boundaryLine: THREE.Line | null = null;
  private boundaryGeo: THREE.BufferGeometry | null = null;
  private boundaryMat: THREE.ShaderMaterial | null = null;
  private bbox: PolygonBoundingBoxXZ = computePolygonBoundingBoxXZ([]);

  constructor(private readonly isSoftwareGl: boolean) {
    this.group.name = 'nanoParticleMaterialisationGroup';
  }

  public getBoundingBox(): PolygonBoundingBoxXZ {
    return this.bbox;
  }

  public rebuild(
    sitePolygonXZ: [number, number][],
    plots: PlotRecord[],
    reducedEffects: boolean,
  ): void {
    this.disposeGeometryOnly();

    this.bbox = computePolygonBoundingBoxXZ(sitePolygonXZ);
    const totalCount = this.isSoftwareGl || reducedEffects ? 3600 : 16500;

    // Sample all starting origins STRICTLY inside the active property polygon!
    const origins = samplePointsInsidePolygonXZ(sitePolygonXZ, totalCount, 42);

    const originArr = new Float32Array(totalCount * 3);
    const targetArr = new Float32Array(totalCount * 3);
    const colorArr = new Float32Array(totalCount * 3);
    const paramArr = new Float32Array(totalCount * 4);

    const cyan = new THREE.Color(0x22d3ee);
    const electricBlue = new THREE.Color(0x3b82f6);
    const gold = new THREE.Color(0xfbbf24);
    const tmpCol = new THREE.Color();

    // Precompute road segments for Scene 3 targeting
    const roadSegments: [number, number, number, number, number][] = [
      [0, -110, 0, 92, 9.0],
      [-38, -82, 38, -82, 7.5],
      [-36, -84, -36, 92, 7.5],
      [36, -84, 36, 92, 7.5],
      [-38, 90, 71, 90, 7.5],
    ];

    // Precompute infrastructure focal anchors (Park, Mandir, Water, Substation, Gate)
    const infraAnchors: [number, number, number, number][] = [
      [-18.3, 0, 5.2, 12.0], // Central Park & Playground
      [-18.3, 2.2, -9.5, 6.0], // Hindu Mandir
      [18.3, 1.5, -5.8, 10.0], // Clubhouse Zone
      [47.5, 4.5, -10.9, 6.0], // Water Tank & Pump House
      [47.5, 1.6, -0.8, 6.0], // Electrical Substation
      [62.0, 0.5, 54.0, 10.0], // SE Fountain Park
    ];

    let seed = 987654321;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const scene2EndCount = Math.floor(totalCount * 0.24);
    const scene3EndCount = Math.floor(totalCount * 0.46);
    const scene4EndCount = Math.floor(totalCount * 0.72);
    const scene5EndCount = Math.floor(totalCount * 0.87);

    for (let i = 0; i < totalCount; i++) {
      const [ox, oz] = origins[i];
      originArr[i * 3] = ox;
      originArr[i * 3 + 1] = 0.05 + rand() * 0.45;
      originArr[i * 3 + 2] = oz;

      let tx = ox;
      let ty = 0.5;
      let tz = oz;
      let stageStart = 0.12;
      let stageDur = 0.2;
      let baseSize = 2.6 + rand() * 3.4;

      if (i < scene2EndCount) {
        // Scene 2: Swirling holographic emergence inside boundary
        tx = ox + (rand() - 0.5) * 8;
        ty = 4.0 + rand() * 22.0;
        tz = oz + (rand() - 0.5) * 8;
        stageStart = 0.10 + rand() * 0.12;
        stageDur = 0.24;
        const cMix = rand();
        if (cMix < 0.58) tmpCol.copy(cyan);
        else if (cMix < 0.88) tmpCol.copy(electricBlue);
        else tmpCol.copy(gold);
      } else if (i < scene3EndCount) {
        // Scene 3: Roads materialise
        const seg = roadSegments[i % roadSegments.length];
        const t = rand();
        const lateral = (rand() - 0.5) * seg[4];
        const dx = seg[2] - seg[0];
        const dz = seg[3] - seg[1];
        const len = Math.max(1, Math.hypot(dx, dz));
        tx = seg[0] + dx * t + (-dz / len) * lateral;
        tz = seg[1] + dz * t + (dx / len) * lateral;
        ty = 0.16 + rand() * 0.35;
        stageStart = 0.29 + t * 0.12;
        stageDur = 0.14;
        tmpCol.copy(rand() < 0.65 ? cyan : electricBlue);
      } else if (i < scene4EndCount && plots.length > 0) {
        // Scene 4: Plots form sequentially one after another
        const plotIdx = Math.floor(((i - scene3EndCount) / (scene4EndCount - scene3EndCount)) * plots.length);
        const plot = plots[Math.min(plots.length - 1, plotIdx)];
        const halfW = (plot.widthFt * 0.3048) / 2;
        const halfD = (plot.depthFt * 0.3048) / 2;
        const edgePick = rand();
        let lx = 0;
        let lz = 0;
        if (edgePick < 0.25) {
          lx = (rand() - 0.5) * 2 * halfW;
          lz = -halfD;
        } else if (edgePick < 0.5) {
          lx = (rand() - 0.5) * 2 * halfW;
          lz = halfD;
        } else if (edgePick < 0.75) {
          lx = -halfW;
          lz = (rand() - 0.5) * 2 * halfD;
        } else {
          lx = halfW;
          lz = (rand() - 0.5) * 2 * halfD;
        }
        const cos = Math.cos(plot.rotationY);
        const sin = Math.sin(plot.rotationY);
        tx = plot.worldX + lx * cos + lz * sin;
        tz = plot.worldZ - lx * sin + lz * cos;
        ty = 0.22 + rand() * 0.45;
        const frac = plotIdx / Math.max(1, plots.length - 1);
        stageStart = 0.45 + frac * 0.16;
        stageDur = 0.12;
        tmpCol.copy(rand() < 0.72 ? cyan : rand() < 0.85 ? electricBlue : gold);
      } else if (i < scene5EndCount) {
        // Scene 5: Infrastructure, Parks, Mandir, Water, Electricity
        const anchor = infraAnchors[i % infraAnchors.length];
        const ang = rand() * Math.PI * 2;
        const rad = Math.sqrt(rand()) * anchor[3];
        tx = anchor[0] + Math.cos(ang) * rad;
        tz = anchor[2] + Math.sin(ang) * rad;
        ty = anchor[1] + rand() * 3.8;
        stageStart = 0.64 + rand() * 0.1;
        stageDur = 0.13;
        tmpCol.copy(rand() < 0.45 ? gold : rand() < 0.75 ? cyan : electricBlue);
      } else {
        // Scene 6: SAMRUDHI NAGAR Entrance Gate Assembly & Signage Illumination
        const isArchOrSign = rand() < 0.55;
        if (isArchOrSign) {
          tx = (rand() - 0.5) * 16.5;
          ty = 5.4 + rand() * 2.1;
          tz = -109 + (rand() - 0.5) * 2.4;
        } else {
          const side = rand() < 0.5 ? -7.1 : 7.1;
          tx = side + (rand() - 0.5) * 2.2;
          ty = rand() * 6.8;
          tz = -109 + (rand() - 0.5) * 2.2;
        }
        stageStart = 0.77 + rand() * 0.08;
        stageDur = 0.11;
        baseSize = 3.2 + rand() * 3.8;
        tmpCol.copy(rand() < 0.72 ? gold : cyan);
      }

      targetArr[i * 3] = tx;
      targetArr[i * 3 + 1] = ty;
      targetArr[i * 3 + 2] = tz;

      colorArr[i * 3] = tmpCol.r;
      colorArr[i * 3 + 1] = tmpCol.g;
      colorArr[i * 3 + 2] = tmpCol.b;

      paramArr[i * 4] = stageStart;
      paramArr[i * 4 + 1] = stageDur;
      paramArr[i * 4 + 2] = baseSize;
      paramArr[i * 4 + 3] = rand() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(originArr, 3));
    geo.setAttribute('aOrigin', new THREE.BufferAttribute(originArr, 3));
    geo.setAttribute('aTarget', new THREE.BufferAttribute(targetArr, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colorArr, 3));
    geo.setAttribute('aParams', new THREE.BufferAttribute(paramArr, 4));
    geo.computeBoundingSphere();

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uPixelRatio: { value: this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2) },
        uReducedFx: { value: reducedEffects ? 1.0 : 0.0 },
      },
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const ptsMesh = new THREE.Points(geo, mat);
    ptsMesh.frustumCulled = false;
    this.pointsGeo = geo;
    this.pointsMat = mat;
    this.points = ptsMesh;
    this.group.add(ptsMesh);

    // Build Scene 1 Boundary Energy Beam along active sitePolygonXZ
    if (sitePolygonXZ.length >= 3) {
      const subdivided: THREE.Vector3[] = [];
      const segSub = 18;
      for (let e = 0; e < sitePolygonXZ.length; e++) {
        const [x1, z1] = sitePolygonXZ[e];
        const [x2, z2] = sitePolygonXZ[(e + 1) % sitePolygonXZ.length];
        for (let s = 0; s < segSub; s++) {
          const f = s / segSub;
          subdivided.push(new THREE.Vector3(x1 + (x2 - x1) * f, 0.55, z1 + (z2 - z1) * f));
        }
      }
      subdivided.push(subdivided[0].clone());

      const linePos = new Float32Array(subdivided.length * 3);
      const lineProg = new Float32Array(subdivided.length);
      for (let idx = 0; idx < subdivided.length; idx++) {
        linePos[idx * 3] = subdivided[idx].x;
        linePos[idx * 3 + 1] = subdivided[idx].y;
        linePos[idx * 3 + 2] = subdivided[idx].z;
        lineProg[idx] = idx / Math.max(1, subdivided.length - 1);
      }

      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
      bGeo.setAttribute('aLineProgress', new THREE.BufferAttribute(lineProg, 1));
      const bMat = new THREE.ShaderMaterial({
        uniforms: {
          uTraceProgress: { value: 0 },
          uTime: { value: 0 },
          uActive: { value: 1 },
        },
        vertexShader: BOUNDARY_VERTEX_SHADER,
        fragmentShader: BOUNDARY_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const line = new THREE.Line(bGeo, bMat);
      line.frustumCulled = false;
      this.boundaryGeo = bGeo;
      this.boundaryMat = bMat;
      this.boundaryLine = line;
      this.group.add(line);
    }
  }

  public update(progress: number, elapsedSec: number, active: boolean, reducedEffects: boolean): void {
    this.group.visible = active;
    if (!active) return;

    if (this.pointsMat) {
      this.pointsMat.uniforms.uProgress.value = progress;
      this.pointsMat.uniforms.uTime.value = elapsedSec;
      this.pointsMat.uniforms.uReducedFx.value = reducedEffects ? 1.0 : 0.0;
    }

    if (this.boundaryMat) {
      this.boundaryMat.uniforms.uTraceProgress.value = smoothstep(0.0, 0.16, progress);
      this.boundaryMat.uniforms.uTime.value = elapsedSec;
      this.boundaryMat.uniforms.uActive.value = 1.0 - smoothstep(0.88, 1.0, progress);
    }
  }

  private disposeGeometryOnly(): void {
    if (this.points) {
      this.group.remove(this.points);
      this.points = null;
    }
    this.pointsGeo?.dispose();
    this.pointsMat?.dispose();
    this.pointsGeo = null;
    this.pointsMat = null;

    if (this.boundaryLine) {
      this.group.remove(this.boundaryLine);
      this.boundaryLine = null;
    }
    this.boundaryGeo?.dispose();
    this.boundaryMat?.dispose();
    this.boundaryGeo = null;
    this.boundaryMat = null;
  }

  public dispose(): void {
    this.disposeGeometryOnly();
  }
}
