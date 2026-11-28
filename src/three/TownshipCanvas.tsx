import React, { useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraPreset,
  LayerVisibility,
  PlotRecord,
} from '../types/township';
import {
  buildClubhouseComplex,
  buildElectricityNetworkGroup,
  buildEntranceGateComplex,
  buildHinduTempleComplex,
  buildInternalPipelineNetwork,
  buildParksAndLandscapingGroup,
  buildPlotVisual,
  buildRoadNetworkGroup,
  buildTrapezoidalSiteAndBoundaries,
  buildUtilitiesZone,
  createSharedTownshipAssets,
  InfraBuildingHandle,
  PlotVisualHandle,
} from './proceduralModels';
import { disposePlotLabelCache } from './proceduralTextures';

export interface TownshipCanvasHandle {
  applyCameraPreset: (preset: CameraPreset) => void;
  focusOnPosition: (x: number, y: number, z: number, distance?: number) => void;
  zoomStep: (factor: number) => void;
}

interface TownshipCanvasProps {
  plots: PlotRecord[];
  layers: LayerVisibility;
  selectedPlotId: string | null;
  selectedInfraId: string | null;
  undergroundXRay: boolean;
  interiorCutawayAll: boolean;
  onSelectPlot: (plotId: string) => void;
  onSelectInfra: (infraId: string) => void;
  onClearSelection: () => void;
}

const _offsetVec = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();

export const TownshipCanvas = React.forwardRef<TownshipCanvasHandle, TownshipCanvasProps>(
  function TownshipCanvas(
    {
      plots,
      layers,
      selectedPlotId,
      selectedInfraId,
      undergroundXRay,
      interiorCutawayAll,
      onSelectPlot,
      onSelectInfra,
      onClearSelection,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);

    const propsRef = useRef({
      selectedPlotId,
      selectedInfraId,
      undergroundXRay,
      interiorCutawayAll,
      onSelectPlot,
      onSelectInfra,
      onClearSelection,
    });
    propsRef.current = {
      selectedPlotId,
      selectedInfraId,
      undergroundXRay,
      interiorCutawayAll,
      onSelectPlot,
      onSelectInfra,
      onClearSelection,
    };

    const sceneStateRef = useRef<{
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      plotHandles: Map<string, PlotVisualHandle>;
      infraHandles: Map<string, InfraBuildingHandle>;
      layerGroups: Record<string, THREE.Group>;
      interiorLight: THREE.PointLight;
      selectionRing: THREE.Mesh;
      cameraAnim: { active: boolean; pos: THREE.Vector3; target: THREE.Vector3 };
      requestRender: () => void;
      assets: ReturnType<typeof createSharedTownshipAssets>;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      applyCameraPreset(preset: CameraPreset) {
        const st = sceneStateRef.current;
        if (!st) return;
        st.cameraAnim.active = true;
        if (preset === 'isometric') {
          st.cameraAnim.pos.set(165, 148, 175);
          st.cameraAnim.target.set(6, 0, 2);
        } else if (preset === 'top') {
          st.cameraAnim.pos.set(4, 275, 0.01);
          st.cameraAnim.target.set(4, 0, 0);
        } else if (preset === 'entrance') {
          st.cameraAnim.pos.set(22, 20, -142);
          st.cameraAnim.target.set(0, 2, -104);
        } else if (preset === 'utilities') {
          st.cameraAnim.pos.set(74, 28, 16);
          st.cameraAnim.target.set(47.5, 2, -6);
        }
        st.requestRender();
      },
      focusOnPosition(x: number, y: number, z: number, distance = 22) {
        const st = sceneStateRef.current;
        if (!st) return;
        st.cameraAnim.active = true;
        st.cameraAnim.target.set(x, y, z);
        st.cameraAnim.pos.set(x + distance * 0.65, y + distance * 0.72, z + distance * 0.75);
        st.requestRender();
      },
      zoomStep(factor: number) {
        const st = sceneStateRef.current;
        if (!st) return;
        st.cameraAnim.active = false;
        _offsetVec.subVectors(st.camera.position, st.controls.target);
        const newLen = THREE.MathUtils.clamp(_offsetVec.length() * factor, 9, 420);
        _offsetVec.setLength(newLen);
        st.camera.position.copy(st.controls.target).add(_offsetVec);
        st.controls.update();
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
      scene.background = new THREE.Color(0x050a18);
      scene.fog = new THREE.FogExp2(0x050a18, 0.0012);

      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();

      const aspect =
        (container.clientWidth || window.innerWidth) /
        (container.clientHeight || window.innerHeight);
      const camera = new THREE.PerspectiveCamera(42, aspect, 0.5, 1100);
      // Elevated 45-degree isometric view framing the entire 7-acre trapezoidal property
      camera.position.set(165, 148, 175);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 9;
      controls.maxDistance = 420;
      controls.maxPolarAngle = Math.PI * 0.475;
      controls.target.set(6, 0, 2);
      controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      };

      const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.85);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
      keyLight.position.set(105, 145, 95);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 20;
      keyLight.shadow.camera.far = 420;
      keyLight.shadow.camera.left = -155;
      keyLight.shadow.camera.right = 155;
      keyLight.shadow.camera.top = 155;
      keyLight.shadow.camera.bottom = -155;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
      rimLight.position.set(-125, 70, -110);
      scene.add(rimLight);

      const interiorLight = new THREE.PointLight(0xfef3c7, 0, 32, 1.5);
      interiorLight.position.set(0, 6.5, 0);
      scene.add(interiorLight);

      // Extended Terrain & Holographic Coordinate Grid
      const outerGround = new THREE.Mesh(
        new THREE.PlaneGeometry(1600, 1600),
        new THREE.MeshStandardMaterial({ color: 0x040814, roughness: 0.95, metalness: 0.05 }),
      );
      outerGround.rotation.x = -Math.PI / 2;
      outerGround.position.y = -0.15;
      outerGround.receiveShadow = true;
      scene.add(outerGround);

      const gridHelper = new THREE.GridHelper(720, 72, 0x0ea5e9, 0x0f274a);
      gridHelper.position.y = -0.04;
      (gridHelper.material as THREE.Material).transparent = true;
      (gridHelper.material as THREE.Material).opacity = 0.25;
      scene.add(gridHelper);

      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const assets = createSharedTownshipAssets(maxAnisotropy, isSoftwareGl);

      // Trapezoidal Site Base & Holographic Boundaries (from Google Earth polygon)
      const { siteSlab, boundariesGroup } = buildTrapezoidalSiteAndBoundaries(maxAnisotropy);
      scene.add(siteSlab);

      // --- LAYER GROUPS ---
      const layerGroups: Record<string, THREE.Group> = {
        plots: new THREE.Group(),
        roads: buildRoadNetworkGroup(maxAnisotropy),
        parks: buildParksAndLandscapingGroup(),
        drainage: buildInternalPipelineNetwork(0x06b6d4, -0.45, -2.9, 'infra-drainage', 'drainage'),
        water: new THREE.Group(),
        electricity: new THREE.Group(),
        entrance: new THREE.Group(),
        facilities: new THREE.Group(),
        underground: new THREE.Group(),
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

      // Build All Plots (Commercial Stores + 2BHK/3BHK/2-Floor/3-Floor Houses)
      const plotHandles = new Map<string, PlotVisualHandle>();
      plots.forEach((p) => {
        const handle = buildPlotVisual(p, assets);
        plotHandles.set(p.id, handle);
        layerGroups.plots.add(handle.group);
      });

      // Entrance Gate & Security Cabin (North Highway Approach)
      const infraHandles = new Map<string, InfraBuildingHandle>();
      const entranceBuilt = buildEntranceGateComplex(assets);
      layerGroups.entrance.add(entranceBuilt.group);
      infraHandles.set(entranceBuilt.buildingHandle.infraId, entranceBuilt.buildingHandle);

      // Community Clubhouse & Hindu Temple (Mandir)
      const clubhouseBuilt = buildClubhouseComplex(assets);
      layerGroups.facilities.add(clubhouseBuilt.group);
      infraHandles.set(clubhouseBuilt.buildingHandle.infraId, clubhouseBuilt.buildingHandle);

      const templeBuilt = buildHinduTempleComplex(assets);
      layerGroups.facilities.add(templeBuilt.group);
      infraHandles.set(templeBuilt.buildingHandle.infraId, templeBuilt.buildingHandle);

      // Utilities Zone + Visible Internal Water Pipeline + Overhead Electricity Line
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

        if (cameraAnim.active) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraAnim.pos.x, 6.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraAnim.pos.y, 6.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraAnim.pos.z, 6.5, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, cameraAnim.target.x, 6.5, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, cameraAnim.target.y, 6.5, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, cameraAnim.target.z, 6.5, dt);

          const dist =
            camera.position.distanceTo(cameraAnim.pos) +
            controls.target.distanceTo(cameraAnim.target);
          if (dist < 0.08) {
            camera.position.copy(cameraAnim.pos);
            controls.target.copy(cameraAnim.target);
            cameraAnim.active = false;
          } else {
            needsMoreFrames = true;
          }
        }

        const {
          selectedPlotId: selPlot,
          selectedInfraId: selInfra,
          interiorCutawayAll: cutAll,
        } = propsRef.current;

        plotHandles.forEach((h) => {
          const isOpen = cutAll || h.plotId === selPlot;
          const floors = h.upperFloorGroups.length + 1;
          const targetLift = isOpen ? 3.2 : 0;
          if (Math.abs(h.currentRoofLift - targetLift) > 0.01) {
            h.currentRoofLift = THREE.MathUtils.damp(h.currentRoofLift, targetLift, 9, dt);
            needsMoreFrames = true;
          } else {
            h.currentRoofLift = targetLift;
          }

          // Exploded vertical stagger for 2-floor & 3-floor homes so every floor's interior shows cleanly!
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
          const dt = Math.min((now - lastTime) / 1000, 0.1);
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
        camera,
        controls,
        plotHandles,
        infraHandles,
        layerGroups,
        interiorLight,
        selectionRing,
        cameraAnim,
        requestRender,
        assets,
      };

      controls.addEventListener('start', () => {
        cameraAnim.active = false;
      });
      controls.addEventListener('change', () => {
        requestRender();
      });

      const raycaster = new THREE.Raycaster();
      raycaster.layers.set(1);

      let downX = 0;
      let downY = 0;
      let lastHoverCheck = 0;

      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
      };

      const onPointerUp = (e: PointerEvent) => {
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
        const hasHit = hits.some((h) => h.object.userData.plotId || h.object.userData.infraId);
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
        window.removeEventListener('resize', onResize);
        controls.dispose();
        disposePlotLabelCache();
        renderer.dispose();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Sync plot statuses, building types & dimensions when plots array updates
    useEffect(() => {
      const st = sceneStateRef.current;
      if (!st) return;

      plots.forEach((plot) => {
        const handle = st.plotHandles.get(plot.id);
        if (!handle) return;

        // If building type changed (e.g., Store <-> 2BHK <-> 3BHK 3-Floor), rebuild that plot's 3D group cleanly
        if (handle.buildingType !== plot.buildingType) {
          st.layerGroups.plots.remove(handle.group);
          const rebuilt = buildPlotVisual(plot, st.assets);
          st.layerGroups.plots.add(rebuilt.group);
          st.plotHandles.set(plot.id, rebuilt);
          return;
        }

        handle.padMesh.material = st.assets.statusPadMaterials[plot.status];
        const wM = Math.max(4, plot.widthFt * 0.3048);
        const dM = Math.max(4, plot.depthFt * 0.3048);
        handle.padMesh.scale.set(wM, 0.16, dM);
        const totalHeightM = plot.floors === 3 ? 9.2 : plot.floors === 2 ? 6.6 : 4.2;
        handle.hitMesh.scale.set(wM, totalHeightM, dM);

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
    }, [plots]);

    // Sync 10 Infrastructure Layers + Underground X-Ray Mode
    useEffect(() => {
      const st = sceneStateRef.current;
      if (!st) return;

      st.layerGroups.plots.visible = layers.plots;
      st.layerGroups.roads.visible = layers.roads;
      st.layerGroups.parks.visible = layers.parks;
      st.layerGroups.entrance.visible = layers.entrance;
      st.layerGroups.facilities.visible = layers.facilities;
      st.layerGroups.boundaries.visible = layers.boundaries;

      // Water, Drainage & Electricity lines remain clearly toggleable individually or via Underground
      st.layerGroups.drainage.visible = layers.drainage && layers.underground;
      st.layerGroups.water.visible = layers.water;
      st.layerGroups.electricity.visible = layers.electricity;

      // Underground X-Ray makes road surfaces & pads translucent so internal pipelines pop vividly
      const surfaceOpacity = undergroundXRay ? 0.16 : 0.88;
      Object.values(st.assets.statusPadMaterials).forEach((m) => {
        m.opacity = surfaceOpacity;
      });
      st.layerGroups.roads.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat && 'opacity' in mat) {
            mat.transparent = undergroundXRay;
            mat.opacity = undergroundXRay ? 0.2 : 1.0;
          }
        }
      });

      st.requestRender();
    }, [layers, undergroundXRay]);

    // Sync Selected Plot / Infra Highlight & Interior Light
    useEffect(() => {
      const st = sceneStateRef.current;
      if (!st) return;

      st.plotHandles.forEach((h) => {
        h.boundaryLines.material =
          h.plotId === selectedPlotId ? st.assets.selectedEdgeMat : st.assets.holoEdgeMat;
      });

      if (selectedPlotId) {
        const handle = st.plotHandles.get(selectedPlotId);
        if (handle) {
          st.selectionRing.visible = true;
          st.selectionRing.position.set(handle.group.position.x, 0.24, handle.group.position.z);
          st.selectionRing.scale.set(1.2, 1.2, 1);
          st.interiorLight.position.set(handle.group.position.x, 7.5, handle.group.position.z);
          st.interiorLight.intensity = 22;
        }
      } else if (selectedInfraId) {
        const handle = st.infraHandles.get(selectedInfraId);
        if (handle) {
          const worldPos = new THREE.Vector3();
          handle.group.getWorldPosition(worldPos);
          st.selectionRing.visible = true;
          st.selectionRing.position.set(worldPos.x, 0.28, worldPos.z);
          st.selectionRing.scale.set(1.6, 1.6, 1);
          st.interiorLight.position.set(worldPos.x, 7.5, worldPos.z);
          st.interiorLight.intensity = 24;
        } else {
          st.selectionRing.visible = false;
          st.interiorLight.intensity = 0;
        }
      } else {
        st.selectionRing.visible = false;
        st.interiorLight.intensity = interiorCutawayAll ? 10 : 0;
      }

      st.requestRender();
    }, [selectedPlotId, selectedInfraId, interiorCutawayAll]);

    return (
      <div
        ref={mountRef}
        className="w-full h-full touch-none select-none"
        aria-label="3D Holographic Residential Township Viewport"
      />
    );
  },
);
