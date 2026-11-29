import React, { useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraPreset,
  CinematicIntroState,
  ElectricalConnectionOption,
  EnvironmentLighting,
  LayerVisibility,
  PlotExplorerFilterState,
  PlotRecord,
  TownshipViewMode,
  WaterSystemOption,
} from '../types/township';
import {
  matchesPlotExplorerFilter,
  SITE_POLYGON_VERTICES,
} from '../data/initialTownshipData';
import { computePolygonBoundingBoxXZ } from '../utils/geospatial';
import {
  buildClubhouseComplex,
  buildElectricityNetworkGroup,
  buildEntranceGateComplex,
  buildHinduTempleComplex,
  buildInternalPipelineNetwork,
  buildOtherInfraGroup,
  buildParksAndLandscapingGroup,
  buildPlotVisual,
  buildRoadNetworkGroup,
  buildSiteSlabAndBoundaries,
  buildStreetLightingGroup,
  buildUndergroundConduitsGroup,
  buildUtilitiesZone,
  createSharedTownshipAssets,
  InfraBuildingHandle,
  PlotVisualHandle,
} from './proceduralModels';
import {
  disposePlotLabelCache,
  drawGateSignCanvas,
  GATE_SIGN_TEXT,
} from './proceduralTextures';
import {
  CINEMATIC_BASE_DURATION_SEC,
  computeCinematicCameraPose,
  getCinematicSceneInfo,
  getLayerRevealFactors,
  NanoParticleMaterialisationSystem,
} from './particleMaterialisation';

export interface TownshipCanvasHandle {
  applyCameraPreset: (preset: CameraPreset) => void;
  focusOnPosition: (x: number, y: number, z: number, distance?: number) => void;
  zoomStep: (factor: number) => void;
  playIntro: () => void;
  pauseIntro: () => void;
  replayIntro: () => void;
  skipIntro: () => void;
  resetIntro: () => void;
  seekIntro: (progress: number) => void;
  setIntroSpeed: (speed: 0.5 | 1 | 1.5 | 2) => void;
  setIntroReducedEffects: (reduced: boolean) => void;
}

interface TownshipCanvasProps {
  plots: PlotRecord[];
  layers: LayerVisibility;
  viewMode: TownshipViewMode;
  environmentLighting: EnvironmentLighting;
  showConceptBuildings: boolean;
  waterSystemOption: WaterSystemOption;
  electricalConnectionOption: ElectricalConnectionOption;
  selectedPlotId: string | null;
  selectedInfraId: string | null;
  undergroundXRay: boolean;
  interiorCutawayAll: boolean;
  autoRotate?: boolean;
  viewportVisible?: boolean;
  sitePolygonXZ?: [number, number][];
  siteBoundaryVerified?: boolean;
  hasCustomBoundary?: boolean;
  plotContainmentMap?: Record<string, boolean>;
  explorerFilter?: PlotExplorerFilterState;
  initialReducedMotion?: boolean;
  onIntroStateChange?: (intro: CinematicIntroState) => void;
  onSelectPlot: (plotId: string) => void;
  onSelectInfra: (infraId: string) => void;
  onClearSelection: () => void;
}

const _offsetVec = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _worldPos = new THREE.Vector3();
const _cinematicPos = new THREE.Vector3();
const _cinematicTarget = new THREE.Vector3();
const UP_AXIS = new THREE.Vector3(0, 1, 0);

function disposeObject3DResources(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as THREE.Mesh).material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}

export const TownshipCanvas = React.forwardRef<TownshipCanvasHandle, TownshipCanvasProps>(
  function TownshipCanvas(
    {
      plots,
      layers,
      viewMode,
      environmentLighting,
      showConceptBuildings,
      waterSystemOption,
      electricalConnectionOption,
      selectedPlotId,
      selectedInfraId,
      undergroundXRay,
      interiorCutawayAll,
      autoRotate = false,
      viewportVisible = true,
      sitePolygonXZ = SITE_POLYGON_VERTICES,
      siteBoundaryVerified = false,
      hasCustomBoundary = false,
      plotContainmentMap,
      explorerFilter,
      initialReducedMotion = false,
      onIntroStateChange,
      onSelectPlot,
      onSelectInfra,
      onClearSelection,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const prevAutoRotateRef = useRef(false);

    const propsRef = useRef({
      plots,
      layers,
      viewMode,
      showConceptBuildings,
      selectedPlotId,
      selectedInfraId,
      undergroundXRay,
      interiorCutawayAll,
      autoRotate,
      viewportVisible,
      sitePolygonXZ,
      onIntroStateChange,
      onSelectPlot,
      onSelectInfra,
      onClearSelection,
    });
    propsRef.current = {
      plots,
      layers,
      viewMode,
      showConceptBuildings,
      selectedPlotId,
      selectedInfraId,
      undergroundXRay,
      interiorCutawayAll,
      autoRotate,
      viewportVisible,
      sitePolygonXZ,
      onIntroStateChange,
      onSelectPlot,
      onSelectInfra,
      onClearSelection,
    };

    const sceneStateRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      hemi: THREE.HemisphereLight;
      keyLight: THREE.DirectionalLight;
      rimLight: THREE.DirectionalLight;
      outerGround: THREE.Mesh;
      siteSlab: THREE.Mesh;
      plotHandles: Map<string, PlotVisualHandle>;
      plotOrderIds: string[];
      infraHandles: Map<string, InfraBuildingHandle>;
      layerGroups: Record<string, THREE.Group>;
      interiorLight: THREE.PointLight;
      selectionRing: THREE.Mesh;
      cameraAnim: { active: boolean; pos: THREE.Vector3; target: THREE.Vector3; fov: number };
      particles: NanoParticleMaterialisationSystem;
      gateGoldMat: THREE.MeshStandardMaterial | null;
      gateSignMat: THREE.MeshBasicMaterial | null;
      cinematic: {
        active: boolean;
        playing: boolean;
        progress: number;
        speed: 0.5 | 1 | 1.5 | 2;
        elapsedSec: number;
        reducedEffects: boolean;
        completedOnce: boolean;
        userTookOverCamera: boolean;
        lastUiEmitTime: number;
        lastEmittedScene: number;
      };
      emitIntroState: (force?: boolean) => void;
      restoreNormalLayerVisibility: () => void;
      requestRender: () => void;
      assets: ReturnType<typeof createSharedTownshipAssets>;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      applyCameraPreset(preset: CameraPreset) {
        const st = sceneStateRef.current;
        if (!st) return;
        const bbox = computePolygonBoundingBoxXZ(propsRef.current.sitePolygonXZ);
        const scale = Math.max(0.65, Math.min(2.2, bbox.radiusM / 148));
        st.cinematic.userTookOverCamera = true;
        st.cameraAnim.active = true;
        if (preset === 'isometric') {
          st.cameraAnim.pos.set(
            bbox.centerX + 155 * scale,
            148 * scale,
            bbox.centerZ + 172 * scale,
          );
          st.cameraAnim.target.set(bbox.centerX, 0, bbox.centerZ);
          st.cameraAnim.fov = 40;
        } else if (preset === 'perspective') {
          st.cameraAnim.pos.set(
            bbox.centerX + 86 * scale,
            62 * scale,
            bbox.centerZ - 168 * scale,
          );
          st.cameraAnim.target.set(bbox.centerX, 1, bbox.centerZ - 18);
          st.cameraAnim.fov = 48;
        } else if (preset === 'top') {
          st.cameraAnim.pos.set(bbox.centerX, 285 * scale, bbox.centerZ + 0.01);
          st.cameraAnim.target.set(bbox.centerX, 0, bbox.centerZ);
          st.cameraAnim.fov = 34;
        } else if (preset === 'entrance') {
          st.cameraAnim.pos.set(22, 20, -142);
          st.cameraAnim.target.set(0, 2, -104);
          st.cameraAnim.fov = 42;
        } else if (preset === 'utilities') {
          st.cameraAnim.pos.set(74, 28, 16);
          st.cameraAnim.target.set(47.5, 2, -6);
          st.cameraAnim.fov = 42;
        }
        st.requestRender();
      },
      focusOnPosition(x: number, y: number, z: number, distance = 22) {
        const st = sceneStateRef.current;
        if (!st) return;
        st.cinematic.userTookOverCamera = true;
        st.cameraAnim.active = true;
        st.cameraAnim.target.set(x, y, z);
        st.cameraAnim.pos.set(x + distance * 0.65, y + distance * 0.72, z + distance * 0.75);
        st.cameraAnim.fov = 42;
        st.requestRender();
      },
      zoomStep(factor: number) {
        const st = sceneStateRef.current;
        if (!st) return;
        st.cinematic.userTookOverCamera = true;
        st.cameraAnim.active = false;
        _offsetVec.subVectors(st.camera.position, st.controls.target);
        const newLen = THREE.MathUtils.clamp(_offsetVec.length() * factor, 9, 520);
        _offsetVec.setLength(newLen);
        st.camera.position.copy(st.controls.target).add(_offsetVec);
        st.controls.update();
        st.requestRender();
      },
      playIntro() {
        const st = sceneStateRef.current;
        if (!st) return;
        if (st.cinematic.progress >= 0.999) {
          st.cinematic.progress = 0;
        }
        st.cinematic.active = true;
        st.cinematic.playing = true;
        st.cinematic.userTookOverCamera = false;
        st.cameraAnim.active = false;
        st.emitIntroState(true);
        st.requestRender();
      },
      pauseIntro() {
        const st = sceneStateRef.current;
        if (!st) return;
        st.cinematic.playing = false;
        st.emitIntroState(true);
        st.requestRender();
      },
      replayIntro() {
        const st = sceneStateRef.current;
        if (!st) return;
        st.cinematic.active = true;
        st.cinematic.playing = true;
        st.cinematic.progress = 0;
        st.cinematic.userTookOverCamera = false;
        st.cameraAnim.active = false;
        st.emitIntroState(true);
        st.requestRender();
      },
      skipIntro() {
        const st = sceneStateRef.current;
        if (!st) return;
        st.cinematic.active = false;
        st.cinematic.playing = false;
        st.cinematic.progress = 1;
        st.cinematic.completedOnce = true;
        st.restoreNormalLayerVisibility();
        const bbox = st.particles.getBoundingBox();
        const scale = Math.max(0.65, Math.min(2.2, bbox.radiusM / 148));
        st.cameraAnim.active = true;
        st.cameraAnim.pos.set(bbox.centerX + 155 * scale, 148 * scale, bbox.centerZ + 172 * scale);
        st.cameraAnim.target.set(bbox.centerX, 0, bbox.centerZ);
        st.cameraAnim.fov = 40;
        st.emitIntroState(true);
        st.requestRender();
      },
      resetIntro() {
        const st = sceneStateRef.current;
        if (!st) return;
        st.cinematic.active = true;
        st.cinematic.playing = false;
        st.cinematic.progress = 0;
        st.cinematic.userTookOverCamera = false;
        st.cameraAnim.active = false;
        const bbox = st.particles.getBoundingBox();
        computeCinematicCameraPose(0, bbox, st.camera.position, st.controls.target);
        st.controls.update();
        st.emitIntroState(true);
        st.requestRender();
      },
      seekIntro(progress: number) {
        const st = sceneStateRef.current;
        if (!st) return;
        st.cinematic.active = true;
        st.cinematic.progress = THREE.MathUtils.clamp(progress, 0, 1);
        st.cinematic.userTookOverCamera = false;
        st.emitIntroState(true);
        st.requestRender();
      },
      setIntroSpeed(speed: 0.5 | 1 | 1.5 | 2) {
        const st = sceneStateRef.current;
        if (!st) return;
        st.cinematic.speed = speed;
        st.emitIntroState(true);
        st.requestRender();
      },
      setIntroReducedEffects(reduced: boolean) {
        const st = sceneStateRef.current;
        if (!st) return;
        st.cinematic.reducedEffects = reduced;
        st.particles.rebuild(propsRef.current.sitePolygonXZ, propsRef.current.plots, reduced);
        st.emitIntroState(true);
        st.requestRender();
      },
    }));

    // Mount WebGL Renderer & Build Composite 3D Township ONCE
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = (() => {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      })();

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.14;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(
        container.clientWidth || window.innerWidth,
        container.clientHeight || window.innerHeight,
      );

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x041923);
      scene.fog = new THREE.FogExp2(0x041923, 0.0011);

      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();

      const aspect =
        (container.clientWidth || window.innerWidth) /
        (container.clientHeight || window.innerHeight);
      const camera = new THREE.PerspectiveCamera(40, aspect, 0.5, 1200);
      camera.position.set(165, 148, 175);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 9;
      controls.maxDistance = 520;
      controls.maxPolarAngle = Math.PI * 0.475;
      controls.target.set(6, 0, 2);
      controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      };

      const hemi = new THREE.HemisphereLight(0x5eead4, 0x0b2622, 0.95);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
      keyLight.position.set(105, 145, 95);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 20;
      keyLight.shadow.camera.far = 420;
      keyLight.shadow.camera.left = -165;
      keyLight.shadow.camera.right = 165;
      keyLight.shadow.camera.top = 165;
      keyLight.shadow.camera.bottom = -165;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x2dd4bf, 0.95);
      rimLight.position.set(-125, 70, -110);
      scene.add(rimLight);

      const interiorLight = new THREE.PointLight(0xfef3c7, 0, 32, 1.5);
      interiorLight.position.set(0, 6.5, 0);
      scene.add(interiorLight);

      const outerGround = new THREE.Mesh(
        new THREE.PlaneGeometry(1800, 1800),
        new THREE.MeshStandardMaterial({ color: 0x06201f, roughness: 0.95, metalness: 0.04 }),
      );
      outerGround.rotation.x = -Math.PI / 2;
      outerGround.position.y = -0.15;
      outerGround.receiveShadow = true;
      scene.add(outerGround);

      const gridHelper = new THREE.GridHelper(780, 78, 0x14b8a6, 0x0b2f38);
      gridHelper.position.y = -0.04;
      (gridHelper.material as THREE.Material).transparent = true;
      (gridHelper.material as THREE.Material).opacity = 0.22;
      scene.add(gridHelper);

      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const assets = createSharedTownshipAssets(maxAnisotropy, isSoftwareGl);

      const { siteSlab, boundariesGroup } = buildSiteSlabAndBoundaries(
        sitePolygonXZ,
        maxAnisotropy,
        siteBoundaryVerified,
      );
      scene.add(siteSlab);

      const { mainSpineGroup, internalRoadsGroup } = buildRoadNetworkGroup(maxAnisotropy);

      // --- 14 INFRASTRUCTURE LAYER GROUPS ---
      const layerGroups: Record<string, THREE.Group> = {
        plots: new THREE.Group(),
        mainSpineRoad: mainSpineGroup,
        internalRoads: internalRoadsGroup,
        parks: buildParksAndLandscapingGroup(maxAnisotropy),
        stormwaterDrainage: buildInternalPipelineNetwork(
          0x06b6d4,
          0.11,
          -2.4,
          'infra-stormwater-drainage',
          'stormwater-surface',
        ),
        undergroundDrainage: buildInternalPipelineNetwork(
          0x22d3ee,
          -0.65,
          -3.1,
          'infra-underground-drainage',
          'underground-drainage',
        ),
        water: new THREE.Group(),
        electricity: new THREE.Group(),
        streetLighting: buildStreetLightingGroup(),
        entrance: new THREE.Group(),
        facilities: new THREE.Group(),
        undergroundPipelines: buildUndergroundConduitsGroup(),
        otherInfra: buildOtherInfraGroup(),
        boundaries: boundariesGroup,
      };

      const selectionRing = new THREE.Mesh(
        new THREE.RingGeometry(5.6, 6.2, 4),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95,
        }),
      );
      selectionRing.rotation.x = -Math.PI / 2;
      selectionRing.rotation.z = Math.PI / 4;
      selectionRing.position.y = 0.24;
      selectionRing.visible = false;
      scene.add(selectionRing);

      // Build All Plots (Empty pads by default; conceptual buildings toggle in Future Vision)
      const plotHandles = new Map<string, PlotVisualHandle>();
      const plotOrderIds: string[] = [];
      plots.forEach((p) => {
        const handle = buildPlotVisual(p, assets);
        plotHandles.set(p.id, handle);
        plotOrderIds.push(p.id);
        layerGroups.plots.add(handle.group);
      });

      const infraHandles = new Map<string, InfraBuildingHandle>();
      const entranceBuilt = buildEntranceGateComplex(assets);
      layerGroups.entrance.add(entranceBuilt.group);
      infraHandles.set(entranceBuilt.buildingHandle.infraId, entranceBuilt.buildingHandle);

      let gateGoldMat: THREE.MeshStandardMaterial | null = null;
      let gateSignMat: THREE.MeshBasicMaterial | null = null;
      entranceBuilt.group.traverse((obj) => {
        const mat = (obj as THREE.Mesh).material;
        if (mat && !Array.isArray(mat)) {
          if (mat.name === 'samrudhiGateGoldMat') {
            gateGoldMat = mat as THREE.MeshStandardMaterial;
          } else if (mat.name === 'samrudhiSignMat') {
            gateSignMat = mat as THREE.MeshBasicMaterial;
          }
        }
      });

      const clubhouseBuilt = buildClubhouseComplex(assets);
      layerGroups.facilities.add(clubhouseBuilt.group);
      infraHandles.set(clubhouseBuilt.buildingHandle.infraId, clubhouseBuilt.buildingHandle);

      const templeBuilt = buildHinduTempleComplex(assets);
      layerGroups.facilities.add(templeBuilt.group);
      infraHandles.set('infra-hindu-temple', templeBuilt.buildingHandle);

      const utilBuilt = buildUtilitiesZone(assets);
      layerGroups.water.add(utilBuilt.waterGroup);
      infraHandles.set(utilBuilt.waterHandle.infraId, utilBuilt.waterHandle);
      layerGroups.water.add(
        buildInternalPipelineNetwork(0x38bdf8, -0.22, 2.7, 'infra-water', 'water'),
      );

      layerGroups.electricity.add(utilBuilt.elecGroup);
      layerGroups.electricity.add(buildElectricityNetworkGroup());
      infraHandles.set(utilBuilt.elecHandle.infraId, utilBuilt.elecHandle);

      Object.values(layerGroups).forEach((g) => scene.add(g));

      // GPU Nano-Particle Materialisation System
      const particles = new NanoParticleMaterialisationSystem(isSoftwareGl);
      particles.rebuild(sitePolygonXZ, plots, initialReducedMotion);
      scene.add(particles.group);

      const cinematic = {
        active: !initialReducedMotion,
        playing: !initialReducedMotion,
        progress: initialReducedMotion ? 1.0 : 0.0,
        speed: 1 as 0.5 | 1 | 1.5 | 2,
        elapsedSec: 0,
        reducedEffects: initialReducedMotion,
        completedOnce: initialReducedMotion,
        userTookOverCamera: false,
        lastUiEmitTime: 0,
        lastEmittedScene: -1,
        lastGateChars: -1,
        lastGateCursor: false,
        lastGateSub: false,
      };

      if (cinematic.active) {
        computeCinematicCameraPose(0, particles.getBoundingBox(), camera.position, controls.target);
        controls.update();
      }

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      let frameId = 0;
      let disposed = false;
      let renderBusy = false;
      let renderDirty = false;
      let lastTime = performance.now();

      const cameraAnim = {
        active: false,
        pos: camera.position.clone(),
        target: controls.target.clone(),
        fov: 40,
      };

      const emitIntroState = (force = false) => {
        const cb = propsRef.current.onIntroStateChange;
        if (!cb) return;
        const now = performance.now();
        const info = getCinematicSceneInfo(cinematic.progress);
        if (
          !force &&
          now - cinematic.lastUiEmitTime < 65 &&
          info.sceneIndex === cinematic.lastEmittedScene
        ) {
          return;
        }
        cinematic.lastUiEmitTime = now;
        cinematic.lastEmittedScene = info.sceneIndex;
        cb({
          active: cinematic.active,
          playing: cinematic.playing,
          progress: cinematic.progress,
          speed: cinematic.speed,
          sceneIndex: info.sceneIndex,
          sceneTitle: info.sceneTitle,
          sceneSubtitle: info.sceneSubtitle,
          reducedEffects: cinematic.reducedEffects,
          completedOnce: cinematic.completedOnce,
        });
      };

      const restoreNormalLayerVisibility = () => {
        const ly = propsRef.current.layers;
        layerGroups.plots.visible = ly.plots;
        layerGroups.mainSpineRoad.visible = ly.mainSpineRoad;
        layerGroups.internalRoads.visible = ly.internalRoads;
        layerGroups.parks.visible = ly.parks;
        layerGroups.stormwaterDrainage.visible = ly.stormwaterDrainage;
        layerGroups.undergroundDrainage.visible = ly.undergroundDrainage;
        layerGroups.water.visible = ly.water;
        layerGroups.electricity.visible = ly.electricity;
        layerGroups.streetLighting.visible = ly.streetLighting;
        layerGroups.entrance.visible = ly.entrance;
        layerGroups.facilities.visible = ly.facilities;
        layerGroups.undergroundPipelines.visible = ly.undergroundPipelines;
        layerGroups.otherInfra.visible = ly.otherInfra;
        layerGroups.boundaries.visible = ly.boundaries;

        plotHandles.forEach((h) => {
          h.group.visible = true;
          h.group.scale.set(1, 1, 1);
        });
        layerGroups.entrance.scale.set(1, 1, 1);
        layerGroups.parks.scale.set(1, 1, 1);
        layerGroups.facilities.scale.set(1, 1, 1);
        if (gateGoldMat) gateGoldMat.emissiveIntensity = 0.45;
        if (gateSignMat) {
          gateSignMat.opacity = 1;
          if (gateSignMat.map && cinematic.lastGateChars !== GATE_SIGN_TEXT.length) {
            drawGateSignCanvas(
              gateSignMat.map as THREE.CanvasTexture,
              GATE_SIGN_TEXT.length,
              false,
              true,
            );
            cinematic.lastGateChars = GATE_SIGN_TEXT.length;
            cinematic.lastGateCursor = false;
            cinematic.lastGateSub = true;
          }
        }
        particles.update(1, cinematic.elapsedSec, false, cinematic.reducedEffects);
      };

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const stepAndCheckAnimating = (dt: number): boolean => {
        let needsMoreFrames = false;

        // 1. Cinematic Nano-Particle Materialisation Timeline
        if (cinematic.active) {
          if (cinematic.playing && propsRef.current.viewportVisible) {
            const step = (dt * cinematic.speed) / CINEMATIC_BASE_DURATION_SEC;
            cinematic.progress = Math.min(1, cinematic.progress + step);
            cinematic.elapsedSec += dt;
            needsMoreFrames = true;
          }

          const reveal = getLayerRevealFactors(cinematic.progress);
          const ly = propsRef.current.layers;

          particles.update(cinematic.progress, cinematic.elapsedSec, true, cinematic.reducedEffects);

          // Progressive Stage Reveal synchronized to Scenes 1..7
          layerGroups.boundaries.visible = ly.boundaries && reveal.boundaryTrace > 0.05;
          layerGroups.mainSpineRoad.visible = ly.mainSpineRoad && reveal.roads > 0.04;
          layerGroups.internalRoads.visible = ly.internalRoads && reveal.roads > 0.14;
          layerGroups.mainSpineRoad.scale.set(1, Math.max(0.05, reveal.roads), 1);
          layerGroups.internalRoads.scale.set(1, Math.max(0.05, reveal.roads), 1);

          layerGroups.plots.visible = ly.plots && reveal.plots > 0.01;
          const visiblePlotCount = Math.floor(reveal.plotRevealFraction * plotOrderIds.length);
          plotOrderIds.forEach((pid, idx) => {
            const h = plotHandles.get(pid);
            if (!h) return;
            const shown = idx < visiblePlotCount;
            h.group.visible = shown;
            if (shown) {
              const localProgress = THREE.MathUtils.clamp(
                (reveal.plotRevealFraction * plotOrderIds.length - idx) / 3.5,
                0.25,
                1,
              );
              h.group.scale.set(1, localProgress, 1);
            }
          });

          const infraOn = reveal.infrastructure > 0.04;
          const infraY = Math.max(0.05, reveal.infrastructure);
          layerGroups.parks.visible = ly.parks && infraOn;
          layerGroups.parks.scale.set(1, infraY, 1);
          layerGroups.facilities.visible = ly.facilities && infraOn;
          layerGroups.facilities.scale.set(1, infraY, 1);
          layerGroups.water.visible = ly.water && reveal.infrastructure > 0.25;
          layerGroups.electricity.visible = ly.electricity && reveal.infrastructure > 0.25;
          layerGroups.streetLighting.visible = ly.streetLighting && reveal.infrastructure > 0.35;
          layerGroups.stormwaterDrainage.visible =
            ly.stormwaterDrainage && reveal.infrastructure > 0.35;
          layerGroups.undergroundDrainage.visible =
            ly.undergroundDrainage && reveal.infrastructure > 0.45;
          layerGroups.undergroundPipelines.visible =
            ly.undergroundPipelines && reveal.infrastructure > 0.45;
          layerGroups.otherInfra.visible = ly.otherInfra && reveal.infrastructure > 0.45;

          layerGroups.entrance.visible = ly.entrance && reveal.gate > 0.04;
          layerGroups.entrance.scale.set(1, Math.max(0.06, reveal.gate), 1);
          if (gateGoldMat) {
            gateGoldMat.emissiveIntensity = 0.2 + reveal.gateGlow * 1.15;
          }
          if (gateSignMat) {
            gateSignMat.opacity = Math.max(0.15, reveal.gateGlow);
            if (gateSignMat.map) {
              const typedChars = Math.round(reveal.gateTyping * GATE_SIGN_TEXT.length);
              const cursorOn =
                typedChars < GATE_SIGN_TEXT.length &&
                Math.floor(cinematic.elapsedSec * 3.5) % 2 === 0;
              const subOn = reveal.gateTyping >= 0.99;
              if (
                typedChars !== cinematic.lastGateChars ||
                cursorOn !== cinematic.lastGateCursor ||
                subOn !== cinematic.lastGateSub
              ) {
                drawGateSignCanvas(
                  gateSignMat.map as THREE.CanvasTexture,
                  typedChars,
                  cursorOn,
                  subOn,
                );
                cinematic.lastGateChars = typedChars;
                cinematic.lastGateCursor = cursorOn;
                cinematic.lastGateSub = subOn;
              }
            }
          }

          if (!cinematic.userTookOverCamera && !isPointerDown && !cameraAnim.active) {
            computeCinematicCameraPose(
              cinematic.progress,
              particles.getBoundingBox(),
              _cinematicPos,
              _cinematicTarget,
            );
            const lerpAmt = Math.min(1, dt * 5.2);
            camera.position.lerp(_cinematicPos, lerpAmt);
            controls.target.lerp(_cinematicTarget, lerpAmt);
          }

          emitIntroState(false);

          if (cinematic.progress >= 1.0 && cinematic.playing) {
            cinematic.active = false;
            cinematic.playing = false;
            cinematic.completedOnce = true;
            restoreNormalLayerVisibility();
            emitIntroState(true);
            needsMoreFrames = true;
          }
        }

        if (cameraAnim.active) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraAnim.pos.x, 6.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraAnim.pos.y, 6.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraAnim.pos.z, 6.5, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, cameraAnim.target.x, 6.5, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, cameraAnim.target.y, 6.5, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, cameraAnim.target.z, 6.5, dt);
          if (Math.abs(camera.fov - cameraAnim.fov) > 0.05) {
            camera.fov = THREE.MathUtils.damp(camera.fov, cameraAnim.fov, 6.5, dt);
            camera.updateProjectionMatrix();
          }

          const dist =
            camera.position.distanceTo(cameraAnim.pos) +
            controls.target.distanceTo(cameraAnim.target) +
            Math.abs(camera.fov - cameraAnim.fov);
          if (dist < 0.1) {
            camera.position.copy(cameraAnim.pos);
            controls.target.copy(cameraAnim.target);
            camera.fov = cameraAnim.fov;
            camera.updateProjectionMatrix();
            cameraAnim.active = false;
          } else {
            needsMoreFrames = true;
          }
        }

        const {
          viewMode: mode,
          showConceptBuildings: showBldg,
          selectedPlotId: selPlot,
          selectedInfraId: selInfra,
          interiorCutawayAll: cutAll,
        } = propsRef.current;

        const buildingsActive = mode === 'future_vision' && showBldg;

        plotHandles.forEach((h) => {
          const isOpen = buildingsActive && (cutAll || h.plotId === selPlot);
          const floors = h.upperFloorGroups.length + 1;
          const targetLift = isOpen ? 3.2 : 0;
          if (Math.abs(h.currentRoofLift - targetLift) > 0.01) {
            h.currentRoofLift = THREE.MathUtils.damp(h.currentRoofLift, targetLift, 9, dt);
            needsMoreFrames = true;
          } else {
            h.currentRoofLift = targetLift;
          }

          const floorH = 2.45;
          h.upperFloorGroups.forEach((fg, idx) => {
            fg.position.y = 0.28 + floorH * (idx + 1) + h.currentRoofLift * (idx + 1) * 0.48;
          });
          const extraTopLift = h.upperFloorGroups.length * h.currentRoofLift * 0.48;
          h.roofGroup.position.y = 0.28 + floorH * floors + extraTopLift + h.currentRoofLift;
          h.roofGroup.visible = h.currentRoofLift < 2.85;
        });

        infraHandles.forEach((h) => {
          const isOpen = cutAll || h.infraId === selInfra;
          const targetLift = isOpen ? 3.4 : 0;
          if (Math.abs(h.currentRoofLift - targetLift) > 0.01) {
            h.currentRoofLift = THREE.MathUtils.damp(h.currentRoofLift, targetLift, 9, dt);
            needsMoreFrames = true;
          } else {
            h.currentRoofLift = targetLift;
          }
          const baseRoofY =
            h.infraId === 'infra-clubhouse'
              ? 3.92
              : h.infraId === 'infra-hindu-temple'
                ? 3.18
                : h.infraId === 'infra-entrance-gate'
                  ? 2.7
                  : 2.4;
          h.roofGroup.position.y = baseRoofY + h.currentRoofLift;
          h.roofGroup.visible = h.currentRoofLift < 3.0;
        });

        if (
          propsRef.current.autoRotate &&
          propsRef.current.viewportVisible &&
          !isPointerDown &&
          !cinematic.active
        ) {
          const angle = 0.16 * dt;
          if (cameraAnim.active) {
            _offsetVec.subVectors(cameraAnim.pos, cameraAnim.target);
            _offsetVec.applyAxisAngle(UP_AXIS, angle);
            cameraAnim.pos.copy(cameraAnim.target).add(_offsetVec);
          }
          _offsetVec.subVectors(camera.position, controls.target);
          _offsetVec.applyAxisAngle(UP_AXIS, angle);
          camera.position.copy(controls.target).add(_offsetVec);
          needsMoreFrames = true;
        }

        controls.update();
        return needsMoreFrames;
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          const now = performance.now();
          const rawDeltaSec = (now - lastTime) / 1000;
          const dt = rawDeltaSec > 0.15 ? 0.016 : Math.min(rawDeltaSec, 0.1);
          lastTime = now;

          const keepGoing = stepAndCheckAnimating(dt);
          renderer.render(scene, camera);

          const done = () => {
            renderBusy = false;
            if (keepGoing || renderDirty) {
              requestRender();
            }
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      };

      sceneStateRef.current = {
        renderer,
        scene,
        camera,
        controls,
        hemi,
        keyLight,
        rimLight,
        outerGround,
        siteSlab,
        plotHandles,
        plotOrderIds,
        infraHandles,
        layerGroups,
        interiorLight,
        selectionRing,
        cameraAnim,
        particles,
        gateGoldMat,
        gateSignMat,
        cinematic,
        emitIntroState,
        restoreNormalLayerVisibility,
        requestRender,
        assets,
      };

      emitIntroState(true);

      controls.addEventListener('start', () => {
        cameraAnim.active = false;
        if (cinematic.active) {
          cinematic.userTookOverCamera = true;
        }
      });
      controls.addEventListener('change', () => {
        requestRender();
      });

      const raycaster = new THREE.Raycaster();
      raycaster.layers.set(1);

      let downX = 0;
      let downY = 0;
      let lastHoverCheck = 0;
      let isPointerDown = false;

      const onPointerDown = (e: PointerEvent) => {
        isPointerDown = true;
        downX = e.clientX;
        downY = e.clientY;
      };

      const onWindowPointerEnd = () => {
        if (!isPointerDown) return;
        isPointerDown = false;
        if (propsRef.current.autoRotate && propsRef.current.viewportVisible) {
          requestRender();
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        isPointerDown = false;
        const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (moved > 6) return;

        const rect = renderer.domElement.getBoundingClientRect();
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(_pointerNdc, camera);
        const hits = raycaster.intersectObjects(scene.children, true);

        const visibleHit = hits.find((h) => {
          let obj: THREE.Object3D | null = h.object;
          while (obj) {
            if (!obj.visible) return false;
            obj = obj.parent;
          }
          return Boolean(h.object.userData.plotId || h.object.userData.infraId);
        });

        if (visibleHit) {
          const { plotId, infraId } = visibleHit.object.userData;
          if (plotId) {
            propsRef.current.onSelectPlot(plotId);
            return;
          }
          if (infraId) {
            propsRef.current.onSelectInfra(infraId);
            return;
          }
        } else {
          propsRef.current.onClearSelection();
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        const now = performance.now();
        if (now - lastHoverCheck < 75) return;
        lastHoverCheck = now;

        const rect = renderer.domElement.getBoundingClientRect();
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_pointerNdc, camera);
        const hits = raycaster.intersectObjects(scene.children, true);
        const hasHit = hits.some((h) => {
          let obj: THREE.Object3D | null = h.object;
          while (obj) {
            if (!obj.visible) return false;
            obj = obj.parent;
          }
          return Boolean(h.object.userData.plotId || h.object.userData.infraId);
        });
        renderer.domElement.style.cursor = hasHit ? 'pointer' : 'grab';
      };

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      };

      const onContextLost = (ev: Event) => {
        ev.preventDefault();
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      window.addEventListener('pointerup', onWindowPointerEnd);
      window.addEventListener('pointercancel', onWindowPointerEnd);
      window.addEventListener('resize', onResize);

      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        window.removeEventListener('pointerup', onWindowPointerEnd);
        window.removeEventListener('pointercancel', onWindowPointerEnd);
        window.removeEventListener('resize', onResize);
        particles.dispose();
        controls.dispose();
        disposePlotLabelCache();
        renderer.dispose();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Rebuild 3D Site Boundary Slab, Perimeter Walls & Particle Emitter when KML Polygon changes
    useEffect(() => {
      const st = sceneStateRef.current;
      if (!st) return;

      st.scene.remove(st.siteSlab);
      disposeObject3DResources(st.siteSlab);

      const oldBoundaries = st.layerGroups.boundaries;
      st.scene.remove(oldBoundaries);
      disposeObject3DResources(oldBoundaries);

      const { siteSlab, boundariesGroup } = buildSiteSlabAndBoundaries(
        sitePolygonXZ,
        st.assets.maxAnisotropy,
        siteBoundaryVerified,
      );
      st.siteSlab = siteSlab;
      st.layerGroups.boundaries = boundariesGroup;
      boundariesGroup.visible = layers.boundaries;
      st.scene.add(siteSlab);
      st.scene.add(boundariesGroup);

      st.particles.rebuild(sitePolygonXZ, plots, st.cinematic.reducedEffects);
      st.requestRender();
    }, [sitePolygonXZ, siteBoundaryVerified, layers.boundaries, plots]);

    // Sync plot statuses, building types, explorer filter dimming, containment warnings & view mode
    useEffect(() => {
      const st = sceneStateRef.current;
      if (!st) return;

      const buildingsVisible = viewMode === 'future_vision' && showConceptBuildings;
      const hasActiveFilter =
        viewMode === 'plot_explorer' &&
        Boolean(
          explorerFilter &&
            (explorerFilter.search.trim() !== '' ||
              explorerFilter.status !== 'all' ||
              explorerFilter.block !== 'all' ||
              explorerFilter.areaRange !== 'all' ||
              explorerFilter.priceRange !== 'all'),
        );
      const explorerDimming =
        viewMode === 'plot_explorer' && (Boolean(selectedPlotId) || hasActiveFilter);

      plots.forEach((plot) => {
        let handle = st.plotHandles.get(plot.id);
        if (!handle) return;

        const wM = Math.max(4, plot.widthFt * 0.3048);
        const dM = Math.max(4, plot.depthFt * 0.3048);

        if (
          handle.buildingType !== plot.buildingType ||
          Math.abs(handle.widthM - wM) > 0.05 ||
          Math.abs(handle.depthM - dM) > 0.05
        ) {
          st.layerGroups.plots.remove(handle.group);
          handle = buildPlotVisual(plot, st.assets);
          st.layerGroups.plots.add(handle.group);
          st.plotHandles.set(plot.id, handle);
        }

        handle.status = plot.status;

        const isSelected = plot.id === selectedPlotId;
        const matchesFilter =
          !hasActiveFilter || !explorerFilter || matchesPlotExplorerFilter(plot, explorerFilter);
        const isHighlighted = selectedPlotId ? isSelected && matchesFilter : matchesFilter;
        const isDimmed = explorerDimming && !isHighlighted;
        const isOutsideCustomBoundary =
          hasCustomBoundary && plotContainmentMap && plotContainmentMap[plot.id] === false;

        handle.padMesh.material = isDimmed
          ? st.assets.dimmedPadMaterials[plot.status]
          : st.assets.statusPadMaterials[plot.status];

        handle.boundaryLines.material = isSelected
          ? st.assets.selectedEdgeMat
          : isOutsideCustomBoundary
            ? st.assets.outsideBoundaryEdgeMat
            : isDimmed
              ? st.assets.dimmedEdgeMat
              : st.assets.holoEdgeMat;

        handle.houseGroup.visible = buildingsVisible;
        handle.labelMesh.position.z = buildingsVisible ? handle.depthM * 0.5 - 1.25 : 0;

        const totalHeightM = buildingsVisible
          ? plot.floors === 3
            ? 9.2
            : plot.floors === 2
              ? 6.6
              : 4.2
          : 1.2;
        handle.hitMesh.scale.set(wM, totalHeightM, dM);
        handle.hitMesh.position.y = totalHeightM / 2;

        const wallMat = st.assets.statusWallMaterials[plot.status];
        handle.wallMeshes.forEach((m) => {
          m.material = wallMat;
        });
        const roofMat = st.assets.statusRoofMaterials[plot.status];
        handle.roofMeshes.forEach((m) => {
          m.material = roofMat;
        });
      });

      st.requestRender();
    }, [
      plots,
      viewMode,
      showConceptBuildings,
      selectedPlotId,
      explorerFilter,
      hasCustomBoundary,
      plotContainmentMap,
    ]);

    // Sync All 14 Infrastructure Layers + Underground X-Ray Mode
    useEffect(() => {
      const st = sceneStateRef.current;
      if (!st) return;

      if (!st.cinematic.active) {
        st.layerGroups.plots.visible = layers.plots;
        st.layerGroups.mainSpineRoad.visible = layers.mainSpineRoad;
        st.layerGroups.internalRoads.visible = layers.internalRoads;
        st.layerGroups.parks.visible = layers.parks;
        st.layerGroups.stormwaterDrainage.visible = layers.stormwaterDrainage;
        st.layerGroups.undergroundDrainage.visible = layers.undergroundDrainage;
        st.layerGroups.water.visible = layers.water;
        st.layerGroups.electricity.visible = layers.electricity;
        st.layerGroups.streetLighting.visible = layers.streetLighting;
        st.layerGroups.entrance.visible = layers.entrance;
        st.layerGroups.facilities.visible = layers.facilities;
        st.layerGroups.undergroundPipelines.visible = layers.undergroundPipelines;
        st.layerGroups.otherInfra.visible = layers.otherInfra;
        st.layerGroups.boundaries.visible = layers.boundaries;
      }

      const surfaceOpacity = undergroundXRay ? 0.16 : 0.88;
      Object.values(st.assets.statusPadMaterials).forEach((m) => {
        m.opacity = surfaceOpacity;
      });
      Object.values(st.assets.dimmedPadMaterials).forEach((m) => {
        m.opacity = undergroundXRay ? 0.1 : 0.3;
      });

      [st.layerGroups.mainSpineRoad, st.layerGroups.internalRoads].forEach((grp) => {
        grp.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat && 'opacity' in mat && !mat.map) {
              if (mat.transparent !== undergroundXRay) {
                mat.transparent = undergroundXRay;
                mat.needsUpdate = true;
              }
              mat.opacity = undergroundXRay ? 0.2 : 1.0;
            }
          }
        });
      });

      st.requestRender();
    }, [layers, undergroundXRay]);

    // Sync Water Pipeline System & Electrical Connection Options in 3D
    useEffect(() => {
      const st = sceneStateRef.current;
      if (!st) return;

      const overheadWires = st.layerGroups.electricity.getObjectByName('elecOverheadWires');
      if (overheadWires) {
        overheadWires.visible = electricalConnectionOption !== 'underground_armoured_250kva';
      }
      const solarArray = st.layerGroups.electricity.getObjectByName('elecSolarArray');
      if (solarArray) {
        solarArray.visible = electricalConnectionOption === 'solar_hybrid_500kva';
      }

      const waterTower = st.layerGroups.water.getObjectByName('waterTankTower');
      if (waterTower) {
        waterTower.visible = waterSystemOption !== 'municipal_tie_in';
      }

      st.requestRender();
    }, [waterSystemOption, electricalConnectionOption]);

    // Sync Environment Lighting State ('daytime' | 'sunset' | 'night')
    useEffect(() => {
      const st = sceneStateRef.current;
      if (!st) return;

      const groundMat = st.outerGround.material as THREE.MeshStandardMaterial;
      let lampEmissiveIntensity = 1.45;

      if (environmentLighting === 'daytime') {
        st.scene.background = new THREE.Color(0x162d4c);
        st.scene.fog = new THREE.FogExp2(0x162d4c, 0.00075);
        groundMat.color.setHex(0x1a273b);
        st.hemi.color.setHex(0xe0f2fe);
        st.hemi.groundColor.setHex(0x334155);
        st.hemi.intensity = 1.4;
        st.keyLight.color.setHex(0xfffbeb);
        st.keyLight.intensity = 2.85;
        st.keyLight.position.set(110, 175, 95);
        st.rimLight.color.setHex(0xbae6fd);
        st.rimLight.intensity = 0.78;
        st.renderer.toneMappingExposure = 1.24;
        lampEmissiveIntensity = 0.25;
      } else if (environmentLighting === 'sunset') {
        st.scene.background = new THREE.Color(0x1b122e);
        st.scene.fog = new THREE.FogExp2(0x2a173b, 0.00135);
        groundMat.color.setHex(0x120f24);
        st.hemi.color.setHex(0xfb923c);
        st.hemi.groundColor.setHex(0x1e1b4b);
        st.hemi.intensity = 1.05;
        st.keyLight.color.setHex(0xfdba74);
        st.keyLight.intensity = 2.65;
        st.keyLight.position.set(-145, 58, 95);
        st.rimLight.color.setHex(0x818cf8);
        st.rimLight.intensity = 0.98;
        st.renderer.toneMappingExposure = 1.18;
        lampEmissiveIntensity = 1.0;
      } else {
        st.scene.background = new THREE.Color(0x041923);
        st.scene.fog = new THREE.FogExp2(0x041923, 0.0011);
        groundMat.color.setHex(0x06201f);
        st.hemi.color.setHex(0x5eead4);
        st.hemi.groundColor.setHex(0x0b2622);
        st.hemi.intensity = 0.95;
        st.keyLight.color.setHex(0xfff1d6);
        st.keyLight.intensity = 2.35;
        st.keyLight.position.set(105, 145, 95);
        st.rimLight.color.setHex(0x2dd4bf);
        st.rimLight.intensity = 0.95;
        st.renderer.toneMappingExposure = 1.18;
        lampEmissiveIntensity = 1.75;
      }

      st.layerGroups.streetLighting.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat && mat.emissive && mat.emissive.getHex() === 0xfacc15) {
            mat.emissiveIntensity = lampEmissiveIntensity;
          }
        }
      });

      st.requestRender();
    }, [environmentLighting]);

    // Sync Selected Plot / Infra Highlight Ring & Interior Light
    useEffect(() => {
      const st = sceneStateRef.current;
      if (!st) return;

      if (selectedPlotId) {
        const handle = st.plotHandles.get(selectedPlotId);
        if (handle) {
          st.selectionRing.visible = true;
          st.selectionRing.position.set(handle.group.position.x, 0.24, handle.group.position.z);
          st.selectionRing.scale.set(1.25, 1.25, 1);
          st.interiorLight.position.set(handle.group.position.x, 7.5, handle.group.position.z);
          st.interiorLight.intensity = viewMode === 'future_vision' && showConceptBuildings ? 22 : 6;
        }
      } else if (selectedInfraId) {
        const handle = st.infraHandles.get(selectedInfraId);
        if (handle) {
          handle.group.getWorldPosition(_worldPos);
          st.selectionRing.visible = true;
          st.selectionRing.position.set(_worldPos.x, 0.28, _worldPos.z);
          st.selectionRing.scale.set(1.6, 1.6, 1);
          st.interiorLight.position.set(_worldPos.x, 7.5, _worldPos.z);
          st.interiorLight.intensity = 24;
        } else {
          st.selectionRing.visible = false;
          st.interiorLight.intensity = 0;
        }
      } else {
        st.selectionRing.visible = false;
        st.interiorLight.intensity =
          viewMode === 'future_vision' && showConceptBuildings && interiorCutawayAll ? 10 : 0;
      }

      st.requestRender();
    }, [selectedPlotId, selectedInfraId, interiorCutawayAll, viewMode, showConceptBuildings]);

    // Sync Cinematic Auto-Rotate around the center of the active site
    useEffect(() => {
      const st = sceneStateRef.current;
      const justActivated = autoRotate && !prevAutoRotateRef.current;
      prevAutoRotateRef.current = autoRotate;
      if (!st) return;

      if (autoRotate && viewportVisible) {
        const bbox = computePolygonBoundingBoxXZ(sitePolygonXZ);
        const centerVec = new THREE.Vector3(bbox.centerX, 0, bbox.centerZ);
        if (justActivated) {
          _offsetVec.subVectors(st.camera.position, st.controls.target);
          const horizDist = Math.hypot(_offsetVec.x, _offsetVec.z);
          st.cameraAnim.active = true;
          st.cameraAnim.target.copy(centerVec);
          if (horizDist < 40) {
            st.cameraAnim.pos.set(bbox.centerX + 165, 148, bbox.centerZ + 175);
            st.cameraAnim.fov = 40;
          } else {
            st.cameraAnim.pos.copy(centerVec).add(_offsetVec);
            st.cameraAnim.fov = st.camera.fov;
          }
        }
        st.requestRender();
      }
    }, [autoRotate, viewportVisible, sitePolygonXZ]);

    return (
      <div
        ref={mountRef}
        className="w-full h-full touch-none select-none"
        aria-label="3D Holographic Residential Township Viewport"
      />
    );
  },
);
