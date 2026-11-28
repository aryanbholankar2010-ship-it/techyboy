import * as THREE from 'three';
import { PlotBuildingType, PlotRecord, PlotStatus } from '../types/township';
import { SITE_POLYGON_VERTICES } from '../data/initialTownshipData';
import {
  createGateSignTexture,
  createRoadSignTexture,
  getContactShadowTexture,
  getInteriorFloorTexture,
  getPlotLabelTexture,
  getStoreSignTexture,
} from './proceduralTextures';

const FT_TO_M = 0.3048;

export const STATUS_HEX: Record<PlotStatus, number> = {
  available: 0x2563eb, // Blue
  sold: 0x16a34a, // Green
  reserved: 0xeab308, // Yellow
  blocked: 0xdc2626, // Red
};

export const STATUS_EMISSIVE: Record<PlotStatus, number> = {
  available: 0x0c4a6e,
  sold: 0x064e3b,
  reserved: 0x713f12,
  blocked: 0x7f1d1d,
};

export interface SharedTownshipAssets {
  statusPadMaterials: Record<PlotStatus, THREE.MeshStandardMaterial>;
  statusWallMaterials: Record<PlotStatus, THREE.MeshPhysicalMaterial>;
  statusRoofMaterials: Record<PlotStatus, THREE.MeshPhysicalMaterial>;
  interiorFloorMat: THREE.MeshStandardMaterial;
  interiorWallMat: THREE.MeshStandardMaterial;
  furnitureSofaMat: THREE.MeshStandardMaterial;
  furnitureWoodMat: THREE.MeshStandardMaterial;
  furnitureBedMat: THREE.MeshStandardMaterial;
  furnitureKitchenMat: THREE.MeshStandardMaterial;
  storeAwningMat: THREE.MeshStandardMaterial;
  storeRackMat: THREE.MeshStandardMaterial;
  plinthMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  holoEdgeMat: THREE.LineBasicMaterial;
  selectedEdgeMat: THREE.LineBasicMaterial;
  storeSignTex: THREE.CanvasTexture;
  unitBoxGeo: THREE.BoxGeometry;
  maxAnisotropy: number;
}

export function createSharedTownshipAssets(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): SharedTownshipAssets {
  const statusPadMaterials = {} as Record<PlotStatus, THREE.MeshStandardMaterial>;
  const statusWallMaterials = {} as Record<PlotStatus, THREE.MeshPhysicalMaterial>;
  const statusRoofMaterials = {} as Record<PlotStatus, THREE.MeshPhysicalMaterial>;

  (['available', 'sold', 'reserved', 'blocked'] as PlotStatus[]).forEach((status) => {
    const col = STATUS_HEX[status];
    statusPadMaterials[status] = new THREE.MeshStandardMaterial({
      color: col,
      emissive: STATUS_EMISSIVE[status],
      emissiveIntensity: 0.25,
      roughness: 0.55,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
    });

    statusWallMaterials[status] = new THREE.MeshPhysicalMaterial({
      color: status === 'available' ? 0xbae6fd : 0xe2e8f0,
      emissive: col,
      emissiveIntensity: 0.14,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: status === 'available' ? 0.44 : 0.72,
      clearcoat: 0.6,
    });

    statusRoofMaterials[status] = new THREE.MeshPhysicalMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.22,
      roughness: 0.3,
      metalness: 0.35,
      transparent: true,
      opacity: status === 'available' ? 0.58 : 0.88,
      clearcoat: 0.5,
    });
  });

  const floorTex = getInteriorFloorTexture(maxAnisotropy);
  const interiorFloorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.6,
    metalness: 0.05,
  });

  const interiorWallMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.75,
    metalness: 0.05,
  });

  const furnitureSofaMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.7,
    metalness: 0.05,
  });

  const furnitureWoodMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.65,
    metalness: 0.1,
  });

  const furnitureBedMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.8,
    metalness: 0.02,
  });

  const furnitureKitchenMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.6,
  });

  const storeAwningMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.25,
    roughness: 0.4,
    metalness: 0.25,
  });

  const storeRackMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    roughness: 0.45,
    metalness: 0.4,
  });

  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.2,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.12,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.6,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 0.75,
    ior: 1.5,
    depthWrite: false,
  });

  const holoEdgeMat = new THREE.LineBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.65,
  });

  const selectedEdgeMat = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1,
  });

  return {
    statusPadMaterials,
    statusWallMaterials,
    statusRoofMaterials,
    interiorFloorMat,
    interiorWallMat,
    furnitureSofaMat,
    furnitureWoodMat,
    furnitureBedMat,
    furnitureKitchenMat,
    storeAwningMat,
    storeRackMat,
    plinthMat,
    glassMat,
    holoEdgeMat,
    selectedEdgeMat,
    storeSignTex: getStoreSignTexture(maxAnisotropy),
    unitBoxGeo: new THREE.BoxGeometry(1, 1, 1),
    maxAnisotropy,
  };
}

export interface PlotVisualHandle {
  plotId: string;
  buildingType: PlotBuildingType;
  group: THREE.Group;
  padMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  boundaryLines: THREE.LineSegments;
  houseGroup: THREE.Group;
  upperFloorGroups: THREE.Group[]; // 1st & 2nd floor shells that stagger upward on click
  roofGroup: THREE.Group;
  interiorGroup: THREE.Group;
  wallMeshes: THREE.Mesh[];
  roofMeshes: THREE.Mesh[];
  labelMesh: THREE.Mesh;
  currentRoofLift: number;
}

function addFurnitureRoom(
  parent: THREE.Group,
  assets: SharedTownshipAssets,
  hW: number,
  hD: number,
  baseY: number,
  kind: 'living-kitchen' | '2bhk-ground' | '3bhk-ground' | 'upper-2bed' | 'upper-master' | 'store',
) {
  const partH = 1.85;
  const partY = baseY + partH / 2;

  if (kind === 'store') {
    // Storefront checkout counter + back stockroom wall + 3 display shelving racks
    const backRoomWall = new THREE.Mesh(assets.unitBoxGeo, assets.interiorWallMat);
    backRoomWall.scale.set(hW - 0.5, partH, 0.14);
    backRoomWall.position.set(0, partY, -hD * 0.2);
    parent.add(backRoomWall);

    const counter = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureWoodMat);
    counter.scale.set(hW * 0.52, 0.92, 0.65);
    counter.position.set(-hW * 0.15, baseY + 0.46, hD * 0.18);
    parent.add(counter);

    for (let r = -1; r <= 1; r++) {
      const rack = new THREE.Mesh(assets.unitBoxGeo, assets.storeRackMat);
      rack.scale.set(0.42, 1.45, hD * 0.34);
      rack.position.set(r * (hW * 0.25), baseY + 0.72, -0.1);
      parent.add(rack);
    }

    const crate1 = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureWoodMat);
    crate1.scale.set(1.1, 0.75, 0.9);
    crate1.position.set(-hW * 0.22, baseY + 0.38, -hD * 0.34);
    parent.add(crate1);
    return;
  }

  if (kind === '2bhk-ground' || kind === '3bhk-ground') {
    const midCrossWall = new THREE.Mesh(assets.unitBoxGeo, assets.interiorWallMat);
    midCrossWall.scale.set(hW - 0.5, partH, 0.14);
    midCrossWall.position.set(0, partY, -0.35);
    parent.add(midCrossWall);

    const rearSplitWall = new THREE.Mesh(assets.unitBoxGeo, assets.interiorWallMat);
    rearSplitWall.scale.set(0.14, partH, hD * 0.45);
    rearSplitWall.position.set(kind === '3bhk-ground' ? -0.6 : 0, partY, -hD * 0.26);
    parent.add(rearSplitWall);

    if (kind === '3bhk-ground') {
      const thirdRoomWall = new THREE.Mesh(assets.unitBoxGeo, assets.interiorWallMat);
      thirdRoomWall.scale.set(0.14, partH, hD * 0.45);
      thirdRoomWall.position.set(1.3, partY, -hD * 0.26);
      parent.add(thirdRoomWall);

      // 3rd Bedroom Bed
      const bed3 = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureBedMat);
      bed3.scale.set(1.35, 0.42, 1.85);
      bed3.position.set(hW * 0.32, baseY + 0.24, -hD * 0.27);
      parent.add(bed3);
    }

    const frontSplitWall = new THREE.Mesh(assets.unitBoxGeo, assets.interiorWallMat);
    frontSplitWall.scale.set(0.14, partH, hD * 0.4);
    frontSplitWall.position.set(0.75, partY, hD * 0.25);
    parent.add(frontSplitWall);

    // Living Sofa & Coffee Table
    const sofa = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureSofaMat);
    sofa.scale.set(2.0, 0.62, 0.8);
    sofa.position.set(-hW * 0.22, baseY + 0.34, hD * 0.14);
    parent.add(sofa);

    const coffeeTable = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureWoodMat);
    coffeeTable.scale.set(1.0, 0.36, 0.62);
    coffeeTable.position.set(-hW * 0.22, baseY + 0.22, hD * 0.31);
    parent.add(coffeeTable);

    // Kitchen Counter
    const kCounter = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureKitchenMat);
    kCounter.scale.set(hW * 0.3, 0.78, 0.55);
    kCounter.position.set(hW * 0.28, baseY + 0.42, hD * 0.1);
    parent.add(kCounter);

    // Master Bed + Bed 2
    const mBed = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureBedMat);
    mBed.scale.set(1.55, 0.42, 1.9);
    mBed.position.set(-hW * 0.26, baseY + 0.24, -hD * 0.27);
    parent.add(mBed);

    const bed2 = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureBedMat);
    bed2.scale.set(1.3, 0.42, 1.8);
    bed2.position.set(kind === '3bhk-ground' ? 0.32 : hW * 0.24, baseY + 0.24, -hD * 0.27);
    parent.add(bed2);
    return;
  }

  if (kind === 'living-kitchen') {
    // Ground floor of 2F/3F homes: wide living lounge + kitchen + internal staircase
    const partWall = new THREE.Mesh(assets.unitBoxGeo, assets.interiorWallMat);
    partWall.scale.set(0.14, partH, hD * 0.65);
    partWall.position.set(0.8, partY, -0.2);
    parent.add(partWall);

    const sofa = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureSofaMat);
    sofa.scale.set(2.3, 0.65, 0.85);
    sofa.position.set(-hW * 0.18, baseY + 0.35, hD * 0.12);
    parent.add(sofa);

    const dining = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureWoodMat);
    dining.scale.set(1.3, 0.66, 0.9);
    dining.position.set(-hW * 0.18, baseY + 0.35, -hD * 0.18);
    parent.add(dining);

    const kitchen = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureKitchenMat);
    kitchen.scale.set(1.5, 0.82, 0.6);
    kitchen.position.set(hW * 0.28, baseY + 0.42, -hD * 0.28);
    parent.add(kitchen);

    // Stepped Staircase block
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureWoodMat);
      step.scale.set(0.95, 0.25 + s * 0.42, 0.55);
      step.position.set(hW * 0.3, baseY + (0.25 + s * 0.42) / 2, hD * 0.04 + s * 0.5);
      parent.add(step);
    }
    return;
  }

  if (kind === 'upper-2bed') {
    const split = new THREE.Mesh(assets.unitBoxGeo, assets.interiorWallMat);
    split.scale.set(0.14, partH, hD * 0.8);
    split.position.set(0, partY, -0.2);
    parent.add(split);

    const bedL = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureBedMat);
    bedL.scale.set(1.5, 0.42, 1.9);
    bedL.position.set(-hW * 0.24, baseY + 0.24, -0.35);
    parent.add(bedL);

    const bedR = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureBedMat);
    bedR.scale.set(1.4, 0.42, 1.85);
    bedR.position.set(hW * 0.24, baseY + 0.24, -0.35);
    parent.add(bedR);
    return;
  }

  // upper-master (2nd floor suite + lounge)
  const suiteWall = new THREE.Mesh(assets.unitBoxGeo, assets.interiorWallMat);
  suiteWall.scale.set(hW * 0.88, partH, 0.14);
  suiteWall.position.set(0, partY, 0.1);
  parent.add(suiteWall);

  const kingBed = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureBedMat);
  kingBed.scale.set(1.85, 0.45, 2.0);
  kingBed.position.set(-hW * 0.15, baseY + 0.25, -hD * 0.2);
  parent.add(kingBed);

  const loungeSofa = new THREE.Mesh(assets.unitBoxGeo, assets.furnitureSofaMat);
  loungeSofa.scale.set(1.9, 0.6, 0.78);
  loungeSofa.position.set(0, baseY + 0.32, hD * 0.26);
  parent.add(loungeSofa);
}

export function buildPlotVisual(
  plot: PlotRecord,
  assets: SharedTownshipAssets,
): PlotVisualHandle {
  const group = new THREE.Group();
  group.position.set(plot.worldX, 0, plot.worldZ);
  group.rotation.y = plot.rotationY;

  const wM = Math.max(4, plot.widthFt * FT_TO_M);
  const dM = Math.max(4, plot.depthFt * FT_TO_M);

  // 1. Plot Base Pad
  const padMesh = new THREE.Mesh(assets.unitBoxGeo, assets.statusPadMaterials[plot.status]);
  padMesh.scale.set(wM, 0.16, dM);
  padMesh.position.y = 0.08;
  padMesh.receiveShadow = true;
  group.add(padMesh);

  // 2. Invisible click/hover proxy box sized to building height
  const totalHeightM = plot.floors === 3 ? 9.2 : plot.floors === 2 ? 6.6 : 4.2;
  const hitMesh = new THREE.Mesh(
    assets.unitBoxGeo,
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.scale.set(wM, totalHeightM, dM);
  hitMesh.position.y = totalHeightM / 2;
  hitMesh.userData = { plotId: plot.id };
  hitMesh.layers.enable(1);
  group.add(hitMesh);

  // 3. Plot holographic perimeter border
  const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(wM + 0.06, 0.22, dM + 0.06));
  const boundaryLines = new THREE.LineSegments(borderGeo, assets.holoEdgeMat);
  boundaryLines.position.y = 0.12;
  group.add(boundaryLines);

  // 4. Plot Number & Unit Tag Decal
  const unitBadge =
    plot.buildingType === 'commercial-store'
      ? 'STORE'
      : plot.buildingType === '3bhk-3floor'
        ? '3BHK · 3F'
        : plot.buildingType === '2bhk-2floor'
          ? '2BHK · 2F'
          : plot.buildingType === '3bhk-1floor'
            ? '3BHK · 1F'
            : '2BHK · 1F';

  const labelTex = getPlotLabelTexture(
    plot.plotNumber,
    `${unitBadge} · ${Math.round(plot.areaSqFt)}sf`,
    assets.maxAnisotropy,
  );
  const labelMat = new THREE.MeshBasicMaterial({
    map: labelTex,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const labelMesh = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(3.8, wM * 0.72), 1.8), labelMat);
  labelMesh.rotation.x = -Math.PI / 2;
  labelMesh.position.set(0, 0.18, dM * 0.5 - 1.25);
  group.add(labelMesh);

  // 5. Composite Building Model (Store / 2BHK 1F / 3BHK 1F / 2BHK 2F / 3BHK 3F)
  const houseGroup = new THREE.Group();
  const isStore = plot.buildingType === 'commercial-store';
  const is3Bhk1F = plot.buildingType === '3bhk-1floor';
  const hW = isStore ? Math.min(wM * 0.84, 5.8) : is3Bhk1F ? Math.min(wM * 0.8, 7.8) : Math.min(wM * 0.74, 7.2);
  const hD = isStore ? Math.min(dM * 0.68, 9.2) : is3Bhk1F ? Math.min(dM * 0.68, 9.6) : Math.min(dM * 0.62, 8.8);
  houseGroup.position.set(0, 0.16, -0.7);
  group.add(houseGroup);

  const plinth = new THREE.Mesh(assets.unitBoxGeo, assets.plinthMat);
  plinth.scale.set(hW + 0.36, 0.28, hD + 0.36);
  plinth.position.y = 0.14;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  houseGroup.add(plinth);

  const wallMat = assets.statusWallMaterials[plot.status];
  const roofMat = assets.statusRoofMaterials[plot.status];
  const wallMeshes: THREE.Mesh[] = [];
  const roofMeshes: THREE.Mesh[] = [];
  const interiorGroup = new THREE.Group();
  houseGroup.add(interiorGroup);
  const upperFloorGroups: THREE.Group[] = [];

  const floorH = 2.45;
  const wallT = 0.16;

  const buildShell = (
    target: THREE.Group,
    baseY: number,
    withShopAwning: boolean,
    withBalcony: boolean,
  ) => {
    const floorSlab = new THREE.Mesh(assets.unitBoxGeo, assets.interiorFloorMat);
    floorSlab.scale.set(hW - 0.1, 0.1, hD - 0.1);
    floorSlab.position.y = baseY + 0.05;
    floorSlab.receiveShadow = true;
    target.add(floorSlab);

    const bWall = new THREE.Mesh(assets.unitBoxGeo, wallMat);
    bWall.scale.set(hW, floorH, wallT);
    bWall.position.set(0, baseY + floorH / 2, -hD / 2 + wallT / 2);
    wallMeshes.push(bWall);

    const lWall = new THREE.Mesh(assets.unitBoxGeo, wallMat);
    lWall.scale.set(wallT, floorH, hD);
    lWall.position.set(-hW / 2 + wallT / 2, baseY + floorH / 2, 0);
    wallMeshes.push(lWall);

    const rWall = new THREE.Mesh(assets.unitBoxGeo, wallMat);
    rWall.scale.set(wallT, floorH, hD);
    rWall.position.set(hW / 2 - wallT / 2, baseY + floorH / 2, 0);
    wallMeshes.push(rWall);

    if (withShopAwning) {
      // Full-width glazed storefront + signboard awning
      const shopGlass = new THREE.Mesh(assets.unitBoxGeo, assets.glassMat);
      shopGlass.scale.set(hW - 0.36, floorH * 0.9, 0.12);
      shopGlass.position.set(0, baseY + floorH * 0.45, hD / 2 - 0.08);
      target.add(shopGlass);

      const awning = new THREE.Mesh(assets.unitBoxGeo, assets.storeAwningMat);
      awning.scale.set(hW + 0.3, 0.36, 1.05);
      awning.position.set(0, baseY + floorH + 0.1, hD / 2 + 0.35);
      target.add(awning);

      const signBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(hW * 0.86, 0.95),
        new THREE.MeshBasicMaterial({ map: assets.storeSignTex }),
      );
      signBoard.position.set(0, baseY + floorH + 0.45, hD / 2 + 0.55);
      target.add(signBoard);
    } else {
      const frontL = new THREE.Mesh(assets.unitBoxGeo, wallMat);
      frontL.scale.set(hW * 0.44, floorH, wallT);
      frontL.position.set(-hW * 0.28, baseY + floorH / 2, hD / 2 - wallT / 2);
      wallMeshes.push(frontL);

      const frontR = new THREE.Mesh(assets.unitBoxGeo, assets.glassMat);
      frontR.scale.set(hW * 0.34, floorH * 0.88, wallT);
      frontR.position.set(hW * 0.33, baseY + floorH * 0.44, hD / 2 - wallT / 2);
      target.add(frontR);

      if (withBalcony) {
        const balSlab = new THREE.Mesh(assets.unitBoxGeo, assets.plinthMat);
        balSlab.scale.set(hW * 0.72, 0.14, 1.1);
        balSlab.position.set(0, baseY + 0.07, hD / 2 + 0.55);
        target.add(balSlab);

        const rail = new THREE.Mesh(assets.unitBoxGeo, assets.glassMat);
        rail.scale.set(hW * 0.72, 0.78, 0.08);
        rail.position.set(0, baseY + 0.52, hD / 2 + 1.06);
        target.add(rail);
      }
    }

    wallMeshes.forEach((m) => {
      if (m.parent !== target && !m.parent) {
        m.castShadow = true;
        target.add(m);
      }
    });
  };

  // Ground Floor (always present)
  buildShell(houseGroup, 0.28, isStore, false);
  const groundKind = isStore
    ? 'store'
    : plot.floors >= 2
      ? 'living-kitchen'
      : is3Bhk1F
        ? '3bhk-ground'
        : '2bhk-ground';
  addFurnitureRoom(interiorGroup, assets, hW, hD, 0.36, groundKind);

  // Upper Floor 1 (for 2-floor and 3-floor buildings)
  if (plot.floors >= 2) {
    const f1Group = new THREE.Group();
    f1Group.position.y = 0.28 + floorH;
    houseGroup.add(f1Group);
    buildShell(f1Group, 0, false, true);
    addFurnitureRoom(f1Group, assets, hW, hD, 0.08, 'upper-2bed');
    upperFloorGroups.push(f1Group);
  }

  // Upper Floor 2 (for 3-floor buildings)
  if (plot.floors === 3) {
    const f2Group = new THREE.Group();
    f2Group.position.y = 0.28 + floorH * 2;
    houseGroup.add(f2Group);
    buildShell(f2Group, 0, false, true);
    addFurnitureRoom(f2Group, assets, hW, hD, 0.08, 'upper-master');
    upperFloorGroups.push(f2Group);
  }

  // Liftable Roof Group
  const roofBaseY = 0.28 + floorH * plot.floors;
  const roofGroup = new THREE.Group();
  roofGroup.position.y = roofBaseY;
  houseGroup.add(roofGroup);

  const roofSlab = new THREE.Mesh(assets.unitBoxGeo, roofMat);
  roofSlab.scale.set(hW + 0.45, 0.22, hD + 0.45);
  roofSlab.position.y = 0.11;
  roofSlab.castShadow = true;
  roofMeshes.push(roofSlab);
  roofGroup.add(roofSlab);

  if (isStore) {
    // Store parapet fascia
    const fascia = new THREE.Mesh(assets.unitBoxGeo, assets.storeAwningMat);
    fascia.scale.set(hW + 0.5, 0.42, 0.24);
    fascia.position.set(0, 0.38, hD / 2 + 0.12);
    roofGroup.add(fascia);
  } else if (plot.floors === 1) {
    // Sloped residential crown
    const upperCap = new THREE.Mesh(assets.unitBoxGeo, roofMat);
    upperCap.scale.set(hW * 0.62, 0.55, hD * 0.62);
    upperCap.position.y = 0.48;
    upperCap.castShadow = true;
    roofMeshes.push(upperCap);
    roofGroup.add(upperCap);
  } else {
    // Multi-floor terrace parapet + overhead water tank + solar panel
    const parapet = new THREE.Mesh(assets.unitBoxGeo, roofMat);
    parapet.scale.set(hW + 0.35, 0.48, hD + 0.35);
    parapet.position.y = 0.34;
    roofMeshes.push(parapet);
    roofGroup.add(parapet);

    const oht = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.95, 12),
      assets.furnitureKitchenMat,
    );
    oht.position.set(-hW * 0.26, 0.98, -hD * 0.25);
    roofGroup.add(oht);

    const solar = new THREE.Mesh(assets.unitBoxGeo, assets.glassMat);
    solar.scale.set(hW * 0.45, 0.08, 1.3);
    solar.rotation.x = 0.22;
    solar.position.set(hW * 0.16, 0.72, -0.2);
    roofGroup.add(solar);
  }

  return {
    plotId: plot.id,
    buildingType: plot.buildingType,
    group,
    padMesh,
    hitMesh,
    boundaryLines,
    houseGroup,
    upperFloorGroups,
    roofGroup,
    interiorGroup,
    wallMeshes,
    roofMeshes,
    labelMesh,
    currentRoofLift: 0,
  };
}

export interface InfraBuildingHandle {
  infraId: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  roofGroup: THREE.Group;
  interiorGroup: THREE.Group;
  currentRoofLift: number;
}

export function buildTrapezoidalSiteAndBoundaries(
  maxAnisotropy: number,
): {
  siteSlab: THREE.Mesh;
  boundariesGroup: THREE.Group;
} {
  // Build extruded flat trapezoidal 7-acre slab matching user's Google Earth screenshot
  const shape = new THREE.Shape();
  shape.moveTo(SITE_POLYGON_VERTICES[0][0], -SITE_POLYGON_VERTICES[0][1]);
  for (let i = 1; i < SITE_POLYGON_VERTICES.length; i++) {
    shape.lineTo(SITE_POLYGON_VERTICES[i][0], -SITE_POLYGON_VERTICES[i][1]);
  }
  shape.closePath();

  const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false });
  slabGeo.rotateX(-Math.PI / 2);
  const siteSlab = new THREE.Mesh(
    slabGeo,
    new THREE.MeshStandardMaterial({ color: 0x09132b, roughness: 0.85, metalness: 0.2 }),
  );
  siteSlab.position.y = -0.14;
  siteSlab.receiveShadow = true;

  const boundariesGroup = new THREE.Group();

  // Holographic cyan & electric-blue trapezoidal perimeter wall & top rail
  const pts3D = SITE_POLYGON_VERTICES.map(([x, z]) => new THREE.Vector3(x, 0.15, z));
  pts3D.push(pts3D[0].clone());
  const lowLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts3D),
    new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.95 }),
  );
  boundariesGroup.add(lowLine);

  const highPts = SITE_POLYGON_VERTICES.map(([x, z]) => new THREE.Vector3(x, 2.2, z));
  highPts.push(highPts[0].clone());
  const highLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(highPts),
    new THREE.LineBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.78 }),
  );
  boundariesGroup.add(highLine);

  const beaconGeo = new THREE.CylinderGeometry(0.42, 0.62, 6.8, 12);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.85,
  });
  SITE_POLYGON_VERTICES.forEach(([bx, bz]) => {
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(bx, 3.4, bz);
    beacon.userData = { infraId: 'infra-boundaries' };
    beacon.layers.enable(1);
    boundariesGroup.add(beacon);

    // Vertical post connecting lower and upper boundary lines
    const vLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(bx, 0.15, bz),
        new THREE.Vector3(bx, 2.2, bz),
      ]),
      new THREE.LineBasicMaterial({ color: 0x22d3ee }),
    );
    boundariesGroup.add(vLine);
  });

  // North Highway Corridor Visual Reference (mirrors highway seen at top of Google Earth screenshot)
  const hwyGroup = new THREE.Group();
  hwyGroup.position.set(-10, 0.02, -126);
  hwyGroup.rotation.y = -0.21; // matches ~12° North boundary slant
  const hwyRoad = new THREE.Mesh(
    new THREE.BoxGeometry(210, 0.06, 11),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85,
      transparent: true,
      opacity: 0.72,
    }),
  );
  hwyGroup.add(hwyRoad);

  const hwySignTex = createRoadSignTexture('NORTH HIGHWAY CORRIDOR (ACCESS UNVERIFIED)', maxAnisotropy);
  const hwySign = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 3.8),
    new THREE.MeshBasicMaterial({ map: hwySignTex, transparent: true }),
  );
  hwySign.rotation.x = -Math.PI / 2;
  hwySign.position.set(0, 0.06, 0);
  hwyGroup.add(hwySign);
  boundariesGroup.add(hwyGroup);

  return { siteSlab, boundariesGroup };
}

export function buildEntranceGateComplex(
  assets: SharedTownshipAssets,
): { group: THREE.Group; buildingHandle: InfraBuildingHandle } {
  const group = new THREE.Group();
  // Positioned at the North Highway approach (x = 0, z = -109) facing North (-Z)
  group.position.set(0, 0, -109);
  group.rotation.y = Math.PI;

  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.45,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.7,
  });

  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(16.5, 0.16, 10.5),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8, metalness: 0.1 }),
  );
  plaza.position.set(0, 0.08, 0);
  plaza.receiveShadow = true;
  group.add(plaza);

  const pillarGeo = new THREE.BoxGeometry(1.4, 6.2, 1.4);
  const leftPillar = new THREE.Mesh(pillarGeo, steelMat);
  leftPillar.position.set(-6.5, 3.1, 0);
  leftPillar.castShadow = true;
  group.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, steelMat);
  rightPillar.position.set(6.5, 3.1, 0);
  rightPillar.castShadow = true;
  group.add(rightPillar);

  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.4, 2.0), orangeMat);
  archBeam.position.set(0, 5.9, 0);
  archBeam.castShadow = true;
  group.add(archBeam);

  const signTex = createGateSignTexture(assets.maxAnisotropy);
  const signPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(13.2, 2.4),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  signPlate.position.set(0, 5.9, 1.05);
  group.add(signPlate);

  const signPlateBack = signPlate.clone();
  signPlateBack.rotation.y = Math.PI;
  signPlateBack.position.z = -1.05;
  group.add(signPlateBack);

  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.4 });
  const barL = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.14), barrierMat);
  barL.position.set(-2.4, 1.15, 0.8);
  group.add(barL);
  const barR = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.14), barrierMat);
  barR.position.set(2.4, 1.15, 0.8);
  group.add(barR);

  // Security Cabin at side of Gate with liftable roof & rough interior
  const cabinGroup = new THREE.Group();
  cabinGroup.position.set(-7.6, 0, -3.6);
  group.add(cabinGroup);

  const cabinPlinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 4.4), assets.plinthMat);
  cabinPlinth.position.y = 0.14;
  cabinGroup.add(cabinPlinth);

  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.08, 3.8), assets.interiorFloorMat);
  cabinFloor.position.y = 0.32;
  cabinGroup.add(cabinFloor);

  const cabinBack = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.4, 0.2), steelMat);
  cabinBack.position.set(0, 1.5, -1.8);
  cabinGroup.add(cabinBack);

  const cabinGlassFront = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.3, 0.15), assets.glassMat);
  cabinGlassFront.position.set(0, 1.45, 1.8);
  cabinGroup.add(cabinGlassFront);

  const cabinInterior = new THREE.Group();
  cabinGroup.add(cabinInterior);

  const guardDesk = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.85, 0.8), assets.furnitureWoodMat);
  guardDesk.position.set(-0.3, 0.78, 0.65);
  cabinInterior.add(guardDesk);

  const monitorRack = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 0.42), assets.furnitureKitchenMat);
  monitorRack.position.set(1.3, 0.9, -1.1);
  cabinInterior.add(monitorRack);

  const guardChair = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.9, 0.65), assets.furnitureSofaMat);
  guardChair.position.set(-0.3, 0.82, -0.25);
  cabinInterior.add(guardChair);

  const cabinRoof = new THREE.Group();
  cabinRoof.position.y = 2.7;
  cabinGroup.add(cabinRoof);

  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.3, 4.8), orangeMat);
  roofSlab.position.y = 0.15;
  cabinRoof.add(roofSlab);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(18, 7.0, 11),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.set(-2, 3.5, -1.2);
  hitMesh.userData = { infraId: 'infra-entrance-gate' };
  hitMesh.layers.enable(1);
  group.add(hitMesh);

  return {
    group,
    buildingHandle: {
      infraId: 'infra-entrance-gate',
      group: cabinGroup,
      hitMesh,
      roofGroup: cabinRoof,
      interiorGroup: cabinInterior,
      currentRoofLift: 0,
    },
  };
}

export function buildClubhouseComplex(
  assets: SharedTownshipAssets,
): { group: THREE.Group; buildingHandle: InfraBuildingHandle } {
  const group = new THREE.Group();
  // East Amenity Zone: x = +18.3, z = -5.85 (occupies East inner 2-row park-facing slot)
  group.position.set(18.3, 0, -5.85);

  const purpleMat = new THREE.MeshStandardMaterial({
    color: 0x9333ea,
    emissive: 0x581c87,
    emissiveIntensity: 0.3,
    roughness: 0.35,
    metalness: 0.45,
  });

  const plazaPad = new THREE.Mesh(
    new THREE.BoxGeometry(26.5, 0.18, 19.5),
    new THREE.MeshStandardMaterial({
      color: 0x7e22ce,
      emissive: 0x3b0764,
      emissiveIntensity: 0.22,
      roughness: 0.65,
      transparent: true,
      opacity: 0.82,
    }),
  );
  plazaPad.position.y = 0.09;
  group.add(plazaPad);

  const bGroup = new THREE.Group();
  bGroup.position.set(0, 0.18, 0);
  group.add(bGroup);

  const bPlinth = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.38, 13.8), assets.plinthMat);
  bPlinth.position.y = 0.19;
  bPlinth.castShadow = true;
  bGroup.add(bPlinth);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.1, 13.2), assets.interiorFloorMat);
  floor.position.y = 0.43;
  bGroup.add(floor);

  const wallH = 3.5;
  const gWallF = new THREE.Mesh(new THREE.BoxGeometry(18.5, wallH, 0.2), assets.glassMat);
  gWallF.position.set(0, 0.38 + wallH / 2, 6.5);
  bGroup.add(gWallF);

  const gWallB = new THREE.Mesh(new THREE.BoxGeometry(18.5, wallH, 0.24), purpleMat);
  gWallB.position.set(0, 0.38 + wallH / 2, -6.5);
  bGroup.add(gWallB);

  const gWallL = new THREE.Mesh(new THREE.BoxGeometry(0.2, wallH, 13.0), assets.glassMat);
  gWallL.position.set(-9.15, 0.38 + wallH / 2, 0);
  bGroup.add(gWallL);

  const gWallR = new THREE.Mesh(new THREE.BoxGeometry(0.2, wallH, 13.0), assets.glassMat);
  gWallR.position.set(9.15, 0.38 + wallH / 2, 0);
  bGroup.add(gWallR);

  const interior = new THREE.Group();
  bGroup.add(interior);

  const partWall1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.7, 12.6), assets.interiorWallMat);
  partWall1.position.set(2.2, 1.75, 0);
  interior.add(partWall1);

  const partWall2 = new THREE.Mesh(new THREE.BoxGeometry(11.0, 2.7, 0.2), assets.interiorWallMat);
  partWall2.position.set(-3.4, 1.75, 1.5);
  interior.add(partWall2);

  const recDesk = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.05, 1.0), assets.furnitureWoodMat);
  recDesk.position.set(-4.5, 0.95, 4.0);
  interior.add(recDesk);

  for (let row = 0; row < 3; row++) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.58, 0.95), assets.furnitureSofaMat);
    bench.position.set(-4.0, 0.76, -1.2 - row * 1.8);
    interior.add(bench);
  }

  for (let i = 0; i < 4; i++) {
    const equip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 1.7), assets.furnitureKitchenMat);
    equip.position.set(5.5, 1.05, -4.2 + i * 2.6);
    interior.add(equip);
  }

  const roofGroup = new THREE.Group();
  roofGroup.position.y = 3.92;
  bGroup.add(roofGroup);

  const mainRoof = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.42, 15.0), purpleMat);
  mainRoof.position.y = 0.21;
  mainRoof.castShadow = true;
  roofGroup.add(mainRoof);

  const skylight = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.5, 6.2), assets.glassMat);
  skylight.position.y = 0.42;
  roofGroup.add(skylight);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(26.5, 5.2, 19.5),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 2.6;
  hitMesh.userData = { infraId: 'infra-clubhouse' };
  hitMesh.layers.enable(1);
  group.add(hitMesh);

  return {
    group,
    buildingHandle: {
      infraId: 'infra-clubhouse',
      group: bGroup,
      hitMesh,
      roofGroup,
      interiorGroup: interior,
      currentRoofLift: 0,
    },
  };
}

export function buildUtilitiesZone(
  assets: SharedTownshipAssets,
): {
  waterGroup: THREE.Group;
  elecGroup: THREE.Group;
  waterHandle: InfraBuildingHandle;
  elecHandle: InfraBuildingHandle;
} {
  // Utilities Zone at East Outer Col: Water at (47.5, -10.9), Electricity Substation at (47.5, -0.8)
  const purpleMat = new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0x581c87,
    emissiveIntensity: 0.25,
    roughness: 0.4,
    metalness: 0.5,
  });

  // 1. WATER TANK + PUMP HOUSE (x = +47.5, z = -10.9)
  const waterGroup = new THREE.Group();
  waterGroup.position.set(47.5, 0, -10.9);

  const wPad = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.18, 9.6), purpleMat);
  wPad.position.y = 0.09;
  waterGroup.add(wPad);

  const tankTower = new THREE.Group();
  tankTower.position.set(3.2, 0.18, 0);
  waterGroup.add(tankTower);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8, metalness: 0.1 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.35 });

  const colGeo = new THREE.CylinderGeometry(0.26, 0.3, 7.5, 10);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(colGeo, concreteMat);
    col.position.set(Math.cos(angle) * 2.1, 3.75, Math.sin(angle) * 2.1);
    col.castShadow = true;
    tankTower.add(col);
  }
  const ringBeam = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.2, 8, 24), concreteMat);
  ringBeam.rotation.x = Math.PI / 2;
  ringBeam.position.y = 4.0;
  tankTower.add(ringBeam);

  const tankDrum = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.45, 3.2, 24), tankMat);
  tankDrum.position.y = 9.0;
  tankDrum.castShadow = true;
  tankTower.add(tankDrum);

  const tankDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.65, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    concreteMat,
  );
  tankDome.position.y = 10.6;
  tankTower.add(tankDome);

  const pumpHouse = new THREE.Group();
  pumpHouse.position.set(-3.1, 0.18, 0);
  waterGroup.add(pumpHouse);

  const pFloor = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 6.8), assets.interiorFloorMat);
  pFloor.position.y = 0.08;
  pumpHouse.add(pFloor);

  const pWallB = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 6.8), concreteMat);
  pWallB.position.set(2.8, 1.2, 0);
  pumpHouse.add(pWallB);
  const pWallF = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.4, 6.8), assets.glassMat);
  pWallF.position.set(-2.8, 1.2, 0);
  pumpHouse.add(pWallF);

  const pumpInterior = new THREE.Group();
  pumpHouse.add(pumpInterior);
  const pumpBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.7 });
  for (let i = -1; i <= 1; i += 2) {
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.4, 14), pumpBlueMat);
    motor.rotation.x = Math.PI / 2;
    motor.position.set(0, 0.65, i * 1.4);
    pumpInterior.add(motor);
  }
  const headerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 5.2, 12), pumpBlueMat);
  headerPipe.rotation.x = Math.PI / 2;
  headerPipe.position.set(1.2, 1.1, 0);
  pumpInterior.add(headerPipe);

  const pumpRoof = new THREE.Group();
  pumpRoof.position.y = 2.4;
  pumpHouse.add(pumpRoof);
  const pRoofSlab = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.28, 7.2), purpleMat);
  pRoofSlab.position.y = 0.14;
  pumpRoof.add(pRoofSlab);

  const wHit = new THREE.Mesh(new THREE.BoxGeometry(13.8, 12, 9.6), new THREE.MeshBasicMaterial({ visible: false }));
  wHit.position.y = 6;
  wHit.userData = { infraId: 'infra-water' };
  wHit.layers.enable(1);
  waterGroup.add(wHit);

  // 2. ELECTRICAL SUBSTATION & SWITCHGEAR CABIN (x = +47.5, z = -0.8)
  const elecGroup = new THREE.Group();
  elecGroup.position.set(47.5, 0, -0.8);

  const ePad = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.18, 9.6), purpleMat);
  ePad.position.y = 0.09;
  elecGroup.add(ePad);

  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.7 });
  const txBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 3.0), assets.furnitureKitchenMat);
  txBody.position.set(3.2, 1.3, 0);
  txBody.castShadow = true;
  elecGroup.add(txBody);
  for (let b = -1; b <= 1; b++) {
    const bushing = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.9, 10), amberMat);
    bushing.position.set(3.2, 2.8, b * 0.9);
    elecGroup.add(bushing);
  }

  const swCabin = new THREE.Group();
  swCabin.position.set(-2.9, 0.18, 0);
  elecGroup.add(swCabin);

  const swFloor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 6.8), assets.interiorFloorMat);
  swFloor.position.y = 0.08;
  swCabin.add(swFloor);

  const swBack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 6.8), concreteMat);
  swBack.position.set(2.7, 1.2, 0);
  swCabin.add(swBack);
  const swFront = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.4, 6.8), assets.glassMat);
  swFront.position.set(-2.7, 1.2, 0);
  swCabin.add(swFront);

  const swInterior = new THREE.Group();
  swCabin.add(swInterior);
  for (let c = -2; c <= 2; c++) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.85, 1.0), assets.furnitureKitchenMat);
    panel.position.set(1.2, 1.05, c * 1.15);
    swInterior.add(panel);
  }
  const trench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 5.6), amberMat);
  trench.position.set(-0.6, 0.18, 0);
  swInterior.add(trench);

  const swRoof = new THREE.Group();
  swRoof.position.y = 2.4;
  swCabin.add(swRoof);
  const swRoofSlab = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.28, 7.2), amberMat);
  swRoofSlab.position.y = 0.14;
  swRoof.add(swRoofSlab);

  const eHit = new THREE.Mesh(new THREE.BoxGeometry(13.8, 5, 9.6), new THREE.MeshBasicMaterial({ visible: false }));
  eHit.position.y = 2.5;
  eHit.userData = { infraId: 'infra-electricity' };
  eHit.layers.enable(1);
  elecGroup.add(eHit);

  return {
    waterGroup,
    elecGroup,
    waterHandle: {
      infraId: 'infra-water',
      group: pumpHouse,
      hitMesh: wHit,
      roofGroup: pumpRoof,
      interiorGroup: pumpInterior,
      currentRoofLift: 0,
    },
    elecHandle: {
      infraId: 'infra-electricity',
      group: swCabin,
      hitMesh: eHit,
      roofGroup: swRoof,
      interiorGroup: swInterior,
      currentRoofLift: 0,
    },
  };
}

export function buildHinduTempleComplex(
  assets: SharedTownshipAssets,
): { group: THREE.Group; buildingHandle: InfraBuildingHandle } {
  // Situated inside Central Park's North Sacred Courtyard (x = -18.3, z = -9.5) facing South (+Z)
  const group = new THREE.Group();
  group.position.set(-18.3, 0.22, -9.5);

  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.18,
    roughness: 0.65,
    metalness: 0.12,
  });
  const saffronMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.25,
    roughness: 0.5,
    metalness: 0.22,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.35,
    metalness: 0.08,
  });
  const brassGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.88,
  });

  const tier1 = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.28, 12.0), sandstoneMat);
  tier1.position.y = 0.14;
  tier1.castShadow = true;
  tier1.receiveShadow = true;
  group.add(tier1);

  const tier2 = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.28, 10.2), marbleMat);
  tier2.position.y = 0.42;
  tier2.castShadow = true;
  group.add(tier2);

  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 0.65), marbleMat);
    step.position.set(0, 0.09 + s * 0.16, 5.9 - s * 0.55);
    group.add(step);
  }

  const floor = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.08, 9.2), assets.interiorFloorMat);
  floor.position.y = 0.58;
  floor.receiveShadow = true;
  group.add(floor);

  const wallH = 2.6;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.6, wallH, 0.24), sandstoneMat);
  backWall.position.set(0, 0.58 + wallH / 2, -4.0);
  backWall.castShadow = true;
  group.add(backWall);

  const leftGarbhaWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, 4.2), sandstoneMat);
  leftGarbhaWall.position.set(-3.2, 0.58 + wallH / 2, -1.9);
  group.add(leftGarbhaWall);

  const rightGarbhaWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, 4.2), sandstoneMat);
  rightGarbhaWall.position.set(3.2, 0.58 + wallH / 2, -1.9);
  group.add(rightGarbhaWall);

  const pillarGeo = new THREE.CylinderGeometry(0.2, 0.24, wallH, 10);
  [
    [-3.1, 1.1],
    [3.1, 1.1],
    [-3.1, 3.8],
    [3.1, 3.8],
    [-1.3, 3.8],
    [1.3, 3.8],
  ].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(pillarGeo, marbleMat);
    pillar.position.set(px, 0.58 + wallH / 2, pz);
    pillar.castShadow = true;
    group.add(pillar);
  });

  const interiorGroup = new THREE.Group();
  group.add(interiorGroup);

  const sanctumL = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.3, 0.2), assets.interiorWallMat);
  sanctumL.position.set(-2.1, 1.75, -0.1);
  interiorGroup.add(sanctumL);
  const sanctumR = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.3, 0.2), assets.interiorWallMat);
  sanctumR.position.set(2.1, 1.75, -0.1);
  interiorGroup.add(sanctumR);

  const altarBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 1.5), marbleMat);
  altarBase.position.set(0, 0.92, -2.5);
  interiorGroup.add(altarBase);

  const prabhavali = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.45, 0.14), brassGoldMat);
  prabhavali.position.set(0, 1.95, -3.1);
  interiorGroup.add(prabhavali);

  const deityPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.55, 16), brassGoldMat);
  deityPedestal.position.set(0, 1.52, -2.4);
  interiorGroup.add(deityPedestal);

  const deityCrown = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.68, 12), brassGoldMat);
  deityCrown.position.set(0, 2.1, -2.4);
  interiorGroup.add(deityCrown);

  const diyaPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.95, 10), brassGoldMat);
  diyaPost.position.set(0, 1.05, 1.3);
  interiorGroup.add(diyaPost);

  const diyaBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.12, 0.18, 12), brassGoldMat);
  diyaBowl.position.set(0, 1.56, 1.3);
  interiorGroup.add(diyaBowl);

  const mat1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 2.1), saffronMat);
  mat1.position.set(-1.5, 0.64, 2.0);
  interiorGroup.add(mat1);
  const mat2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 2.1), saffronMat);
  mat2.position.set(1.5, 0.64, 2.0);
  interiorGroup.add(mat2);

  const roofGroup = new THREE.Group();
  roofGroup.position.y = 3.18;
  group.add(roofGroup);

  const roofCornice = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.35, 8.8), sandstoneMat);
  roofCornice.position.set(0, 0.18, -0.1);
  roofCornice.castShadow = true;
  roofGroup.add(roofCornice);

  [
    { w: 4.6, h: 1.0, y: 0.85 },
    { w: 3.5, h: 1.1, y: 1.9 },
    { w: 2.4, h: 1.1, y: 3.0 },
    { w: 1.5, h: 0.9, y: 4.0 },
  ].forEach((t, idx) => {
    const tierMesh = new THREE.Mesh(
      new THREE.BoxGeometry(t.w, t.h, t.w),
      idx % 2 === 0 ? saffronMat : sandstoneMat,
    );
    tierMesh.position.set(0, t.y, -2.0);
    tierMesh.castShadow = true;
    roofGroup.add(tierMesh);
  });

  const amalaka = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.02, 0.32, 16), sandstoneMat);
  amalaka.position.set(0, 4.6, -2.0);
  roofGroup.add(amalaka);

  const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), brassGoldMat);
  kalash.position.set(0, 5.05, -2.0);
  roofGroup.add(kalash);

  const kalashSpire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.65, 10), brassGoldMat);
  kalashSpire.position.set(0, 5.55, -2.0);
  roofGroup.add(kalashSpire);

  const mandapaDome1 = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.7, 0.7, 4), sandstoneMat);
  mandapaDome1.rotation.y = Math.PI / 4;
  mandapaDome1.position.set(0, 0.7, 2.0);
  roofGroup.add(mandapaDome1);

  const mandapaKalash = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.6, 10), brassGoldMat);
  mandapaKalash.position.set(0, 1.3, 2.0);
  roofGroup.add(mandapaKalash);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(11.0, 9.2, 12.0),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 4.5;
  hitMesh.userData = { infraId: 'infra-hindu-temple' };
  hitMesh.layers.enable(1);
  group.add(hitMesh);

  return {
    group,
    buildingHandle: {
      infraId: 'infra-hindu-temple',
      group,
      hitMesh,
      roofGroup,
      interiorGroup,
      currentRoofLift: 0,
    },
  };
}

// --- MINIMAL INDIAN ROAD NETWORK ---
export function buildRoadNetworkGroup(maxAnisotropy: number): THREE.Group {
  const group = new THREE.Group();

  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.82,
    metalness: 0.1,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.78,
    metalness: 0.08,
  });
  const stripeMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // 1. Main 9m (30ft) Central Spine Road: x = 0, z from -112 to +94
  const nsMain = new THREE.Mesh(new THREE.BoxGeometry(9, 0.08, 206), roadMat);
  nsMain.position.set(0, 0.04, -9);
  nsMain.receiveShadow = true;
  nsMain.userData = { infraId: 'infra-main-roads' };
  group.add(nsMain);

  // 2. North Approach Cross-Lane (7.5m / 25ft): z = -82, x from -39.75 to +37
  const northCross = new THREE.Mesh(new THREE.BoxGeometry(77, 0.08, 7.5), roadMat);
  northCross.position.set(-1.4, 0.038, -82);
  northCross.receiveShadow = true;
  northCross.userData = { infraId: 'infra-main-roads' };
  group.add(northCross);

  // 3. West 7.5m Internal Lane: x = -36, z from -85.75 to +93.75
  const westLane = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.08, 179.5), roadMat);
  westLane.position.set(-36, 0.038, 4);
  westLane.receiveShadow = true;
  westLane.userData = { infraId: 'infra-main-roads' };
  group.add(westLane);

  // 4. East 7.5m Internal Lane: x = +36, z from -85.75 to +93.75
  const eastLane = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.08, 179.5), roadMat);
  eastLane.position.set(36, 0.038, 4);
  eastLane.receiveShadow = true;
  eastLane.userData = { infraId: 'infra-main-roads' };
  group.add(eastLane);

  // 5. South Turning Loop (7.5m): z = +90, x from -39.75 to +71
  const southLoop = new THREE.Mesh(new THREE.BoxGeometry(111, 0.08, 7.5), roadMat);
  southLoop.position.set(15.6, 0.038, 90);
  southLoop.receiveShadow = true;
  southLoop.userData = { infraId: 'infra-main-roads' };
  group.add(southLoop);

  // Turning Cul-de-sac Circle at South-East End
  const turnaround = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.08, 24), roadMat);
  turnaround.position.set(71, 0.039, 90);
  group.add(turnaround);

  // Center Dashed Markings along Main Spine
  const dashGeo = new THREE.PlaneGeometry(0.22, 2.8);
  const dashMesh = new THREE.InstancedMesh(dashGeo, stripeMat, 40);
  const dummy = new THREE.Object3D();
  let dIdx = 0;
  for (let z = -102; z <= 84; z += 5.5) {
    if (Math.abs(z - -82) < 5) continue;
    if (dIdx < 40) {
      dummy.position.set(0, 0.09, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      dashMesh.setMatrixAt(dIdx++, dummy.matrix);
    }
  }
  dashMesh.count = dIdx;
  dashMesh.instanceMatrix.needsUpdate = true;
  dashMesh.computeBoundingSphere();
  group.add(dashMesh);

  // Road Width Signs
  const sign9m = createRoadSignTexture('9m MAIN CENTRAL SPINE (30 FT)', maxAnisotropy);
  const sign9Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 2.0),
    new THREE.MeshBasicMaterial({ map: sign9m, transparent: true }),
  );
  sign9Mesh.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  sign9Mesh.position.set(0, 0.11, -35);
  group.add(sign9Mesh);

  const sign7m = createRoadSignTexture('7.5m INTERNAL LANE (25 FT)', maxAnisotropy);
  const sign7Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 1.7),
    new THREE.MeshBasicMaterial({ map: sign7m, transparent: true }),
  );
  sign7Mesh.rotation.set(-Math.PI / 2, 0, 0);
  sign7Mesh.position.set(18, 0.11, 90);
  group.add(sign7Mesh);

  // Curbs along Main Spine
  [-4.75, 4.75].forEach((cx) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 200), sidewalkMat);
    curb.position.set(cx, 0.06, -9);
    group.add(curb);
  });

  return group;
}

export function buildParksAndLandscapingGroup(): THREE.Group {
  const group = new THREE.Group();

  const parkLawnMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x166534,
    emissiveIntensity: 0.2,
    roughness: 0.85,
    metalness: 0.05,
  });

  const walkPathMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.7,
    metalness: 0.05,
  });

  // Central Landscaped Park (West Inner 3-slot block: x = -18.3, z = -0.8, 25.5m x 29.5m)
  const centralPark = new THREE.Mesh(new THREE.BoxGeometry(25.5, 0.22, 29.5), parkLawnMat);
  centralPark.position.set(-18.3, 0.11, -0.8);
  centralPark.receiveShadow = true;
  centralPark.userData = { infraId: 'infra-central-park' };
  centralPark.layers.enable(1);
  group.add(centralPark);

  // Walking Ring Path inside South Lawn half of Central Park
  const ringWalk = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.6, 32), walkPathMat);
  ringWalk.rotation.x = -Math.PI / 2;
  ringWalk.position.set(-18.3, 0.23, 6.2);
  group.add(ringWalk);

  // Pergola Seating Gazebo in Central Park
  const pergolaMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 });
  const gazeboBase = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.2, 16), walkPathMat);
  gazeboBase.position.set(-18.3, 0.3, 6.2);
  group.add(gazeboBase);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 8), pergolaMat);
    post.position.set(-18.3 + Math.cos(a) * 1.5, 1.5, 6.2 + Math.sin(a) * 1.5);
    group.add(post);
  }
  const gazeboRoof = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.15, 8), pergolaMat);
  gazeboRoof.position.set(-18.3, 2.75, 6.2);
  group.add(gazeboRoof);

  // South-East Landscaped Pocket Garden in the wide trapezoidal corner (x = +64, z = +56)
  const sePark = new THREE.Mesh(new THREE.BoxGeometry(16, 0.18, 28), parkLawnMat);
  sePark.position.set(62, 0.09, 54);
  sePark.receiveShadow = true;
  sePark.userData = { infraId: 'infra-central-park' };
  sePark.layers.enable(1);
  group.add(sePark);

  // Instanced Multi-Part Avenue & Park Trees
  const treeCoords: [number, number][] = [
    // Central park trees
    [-27, -12], [-9, -12], [-27, 11], [-9, 11], [-27, 1], [-9, 1],
    // SE Pocket Park trees
    [57, 44], [67, 44], [57, 64], [67, 64], [62, 54],
    // Main Spine Avenue trees
    [-5.3, -64], [-5.3, -34], [-5.3, 24], [-5.3, 56], [-5.3, 78],
    [5.3, -64], [5.3, -34], [5.3, 24], [5.3, 56], [5.3, 78],
    // Perimeter & Trapezoid Edge Trees
    [-56, -110], [-58, -50], [-60, 10], [-63, 75],
    [40, -70], [49, -30], [74, 92], [-46, 110], [10, 114], [55, 116],
  ];

  const count = treeCoords.length;
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.9, 8);
  const crownGeo = new THREE.IcosahedronGeometry(1.35, 1);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9, metalness: 0.02 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.78, metalness: 0.04 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
  trunks.castShadow = true;
  crowns.castShadow = true;

  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.45,
  });
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.2, 3.2), shadowMat, count);

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  treeCoords.forEach(([tx, tz], i) => {
    const scaleVar = 0.85 + ((i * 37) % 30) / 100;
    dummy.position.set(tx, 0.95 * scaleVar, tz);
    dummy.scale.set(scaleVar, scaleVar, scaleVar);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 2.35 * scaleVar, tz);
    dummy.scale.set(scaleVar * 1.05, scaleVar * 0.95, scaleVar * 1.05);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    tint.setHSL(0.36 + ((i % 5) - 2) * 0.015, 0.65, 0.45);
    crowns.setColorAt(i, tint);

    dummy.position.set(tx, 0.14, tz);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(scaleVar, scaleVar, 1);
    dummy.updateMatrix();
    shadows.setMatrixAt(i, dummy.matrix);
  });

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  shadows.instanceMatrix.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  shadows.computeBoundingSphere();

  group.add(trunks, crowns, shadows);
  return group;
}

// --- VISIBLE INTERNAL PIPELINES (WATER + DRAINAGE) ---
export function buildInternalPipelineNetwork(
  colorHex: number,
  yDepth: number,
  offsetFromCenter: number,
  infraId: string,
  kind: 'water' | 'drainage',
): THREE.Group {
  const group = new THREE.Group();
  const pipeMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.7,
    roughness: 0.25,
    metalness: 0.65,
  });

  const makePipe = (x1: number, z1: number, x2: number, z2: number, radius: number, yVal = yDepth) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), pipeMat);
    mesh.position.set((x1 + x2) / 2, yVal, (z1 + z2) / 2);
    mesh.rotation.z = Math.PI / 2;
    mesh.rotation.y = -Math.atan2(dz, dx);
    mesh.userData = { infraId };
    mesh.layers.enable(1);
    group.add(mesh);
  };

  const ox = offsetFromCenter;
  const oz = offsetFromCenter;

  // Main Spine Pipeline (along Main 9m Spine shoulder)
  makePipe(ox, -104, ox, 90 + oz, 0.22);
  // North Approach Pipeline
  makePipe(-36 + ox, -82 + oz, 36 + ox, -82 + oz, 0.18);
  // West Lane Pipeline
  makePipe(-36 + ox, -82 + oz, -36 + ox, 90 + oz, 0.18);
  // East Lane Pipeline
  makePipe(36 + ox, -82 + oz, 36 + ox, 90 + oz, 0.18);
  // South Turning Loop Pipeline
  makePipe(-36 + ox, 90 + oz, 68, 90 + oz, 0.18);

  if (kind === 'water') {
    // Feeder tie-in from Overhead Water Tank (x = 47.5, z = -10.9) to East Lane
    makePipe(36 + ox, -10.9, 44.5, -10.9, 0.22);

    // Visible Plot-Level Water Tap Stubs / Riser Valves along road shoulders so pipeline connections are clear!
    const riserGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.52, 8);
    const branchGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8);
    const branchCoords: [number, number, number][] = [];
    for (let z = -72; z <= 80; z += 10.1) {
      branchCoords.push([ox + 1.1, z, 0], [-36 + ox - 1.1, z, 0], [36 + ox + 1.1, z, 0]);
    }
    const risers = new THREE.InstancedMesh(riserGeo, pipeMat, branchCoords.length);
    const branches = new THREE.InstancedMesh(branchGeo, pipeMat, branchCoords.length);
    const dummy = new THREE.Object3D();
    branchCoords.forEach(([bx, bz], i) => {
      dummy.position.set(bx, 0.18, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      risers.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx - Math.sign(bx - Math.round(bx / 36) * 36) * 0.55, yDepth, bz);
      dummy.rotation.set(0, 0, Math.PI / 2);
      dummy.updateMatrix();
      branches.setMatrixAt(i, dummy.matrix);
    });
    risers.instanceMatrix.needsUpdate = true;
    branches.instanceMatrix.needsUpdate = true;
    risers.computeBoundingSphere();
    branches.computeBoundingSphere();
    risers.userData = { infraId };
    group.add(risers, branches);
  } else {
    // Stormwater Inspection Manhole Chambers protruding cleanly to road-shoulder surface (+0.11m)
    const chamberGeo = new THREE.CylinderGeometry(0.48, 0.48, Math.abs(yDepth) + 0.16, 12);
    const chamberPoints: [number, number][] = [];
    for (let z = -82; z <= 90; z += 17.2) {
      chamberPoints.push([ox, z], [-36 + ox, z], [36 + ox, z]);
    }
    chamberPoints.push([18, 90 + oz], [54, 90 + oz], [-18, -82 + oz], [18, -82 + oz]);

    const chambers = new THREE.InstancedMesh(chamberGeo, pipeMat, chamberPoints.length);
    const dummy = new THREE.Object3D();
    chamberPoints.forEach(([cx, cz], idx) => {
      dummy.position.set(cx, yDepth / 2 + 0.08, cz);
      dummy.updateMatrix();
      chambers.setMatrixAt(idx, dummy.matrix);
    });
    chambers.instanceMatrix.needsUpdate = true;
    chambers.computeBoundingSphere();
    chambers.userData = { infraId };
    chambers.layers.enable(1);
    group.add(chambers);
  }

  return group;
}

// --- VISIBLE OVERHEAD ELECTRICITY LINE, POLES, CROSS-ARMS & STREETLIGHTS ---
export function buildElectricityNetworkGroup(): THREE.Group {
  const group = new THREE.Group();

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.85 });
  const wireMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.7,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  // Pole Runs (forming connected overhead 3-phase power lines from Substation at (47.5, -0.8))
  const spineEastPoles: [number, number][] = [];
  for (let z = -104; z <= 90; z += 21.5) spineEastPoles.push([4.9, z]);

  const westLanePoles: [number, number][] = [];
  for (let z = -82; z <= 90; z += 21.5) westLanePoles.push([-31.8, z]);

  const eastLanePoles: [number, number][] = [];
  for (let z = -82; z <= 90; z += 21.5) eastLanePoles.push([40.2, z]);

  const northCrossPoles: [number, number][] = [
    [-31.8, -82], [-18, -82], [4.9, -82], [22, -82], [40.2, -82],
  ];
  const southLoopPoles: [number, number][] = [
    [-31.8, 90], [-14, 90], [4.9, 90], [22, 90], [40.2, 90], [56, 90], [68, 90],
  ];
  const subFeedPoles: [number, number][] = [
    [40.2, -0.8], [45.5, -0.8],
  ];

  const allPoles = [
    ...spineEastPoles,
    ...westLanePoles,
    ...eastLanePoles,
    ...northCrossPoles,
    ...southLoopPoles,
    ...subFeedPoles,
  ];

  const count = allPoles.length;
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.17, 6.2, 8), poleMat, count);
  const crossArms = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.12, 0.14), poleMat, count);
  const lampHeads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.65, 0.14, 0.28), headMat, count);
  const dummy = new THREE.Object3D();

  allPoles.forEach(([px, pz], i) => {
    dummy.position.set(px, 3.1, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, 5.95, pz);
    dummy.updateMatrix();
    crossArms.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px + (px > 0 ? -0.42 : 0.42), 4.75, pz);
    dummy.updateMatrix();
    lampHeads.setMatrixAt(i, dummy.matrix);
  });

  poles.instanceMatrix.needsUpdate = true;
  crossArms.instanceMatrix.needsUpdate = true;
  lampHeads.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  crossArms.computeBoundingSphere();
  lampHeads.computeBoundingSphere();
  poles.userData = { infraId: 'infra-electricity' };
  poles.layers.enable(1);
  group.add(poles, crossArms, lampHeads);

  // Connect consecutive poles with 3 visible overhead conductor wires
  const connectPoleChain = (chain: [number, number][]) => {
    for (let i = 0; i < chain.length - 1; i++) {
      const [x1, z1] = chain[i];
      const [x2, z2] = chain[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) continue;

      [-0.55, 0, 0.55].forEach((offset) => {
        const perpX = (-dz / len) * offset;
        const perpZ = (dx / len) * offset;
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 6), wireMat);
        wire.position.set((x1 + x2) / 2 + perpX, 5.95, (z1 + z2) / 2 + perpZ);
        wire.rotation.z = Math.PI / 2;
        wire.rotation.y = -Math.atan2(dz, dx);
        wire.userData = { infraId: 'infra-electricity' };
        wire.layers.enable(1);
        group.add(wire);
      });
    }
  };

  connectPoleChain(spineEastPoles);
  connectPoleChain(westLanePoles);
  connectPoleChain(eastLanePoles);
  connectPoleChain(northCrossPoles);
  connectPoleChain(southLoopPoles);
  connectPoleChain(subFeedPoles);

  // Underground Power Feeder Ducts as well (visible in X-Ray mode at y = -0.85m)
  const conduitMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.6,
  });
  const addConduit = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, len, 8), conduitMat);
    c.position.set((x1 + x2) / 2, -0.85, (z1 + z2) / 2);
    c.rotation.z = Math.PI / 2;
    c.rotation.y = -Math.atan2(dz, dx);
    c.userData = { infraId: 'infra-electricity' };
    group.add(c);
  };
  addConduit(4.1, -104, 4.1, 90);
  addConduit(-32.5, -82, -32.5, 90);
  addConduit(39.5, -82, 39.5, 90);
  addConduit(-32.5, -82, 39.5, -82);
  addConduit(-32.5, 90, 68, 90);

  return group;
}
