import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const Z_AXIS = new THREE.Vector3(0, 0, 1);

function roundedPlate(width, height, depth, radius, material) {
  const geometry = new RoundedBoxGeometry(width, height, depth, 3, radius);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function bar(width, height, depth, material) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  geometry.translate(0, 0, 0);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function partialTorus(radius, tube, arc, start, z, material, radialSegments = 12) {
  const geometry = new THREE.TorusGeometry(radius, tube, radialSegments, 72, arc);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.z = start;
  mesh.position.z = z;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addScrews(group, positions, material, z = 0.18, radius = 0.045) {
  const geometry = new THREE.CylinderGeometry(radius, radius, 0.04, 12);
  geometry.rotateX(Math.PI / 2);
  positions.forEach(([x, y]) => {
    const screw = new THREE.Mesh(geometry, material);
    screw.position.set(x, y, z);
    screw.castShadow = true;
    group.add(screw);
  });
}

function createCore(materials) {
  const core = new THREE.Group();
  core.name = 'portrait-core';

  const rear = new THREE.Mesh(
    new THREE.CylinderGeometry(1.53, 1.53, 0.22, 64),
    materials.blackMetal
  );
  rear.rotation.x = Math.PI / 2;
  rear.position.z = -0.2;
  rear.receiveShadow = true;
  core.add(rear);

  const rearRim = partialTorus(1.47, 0.13, Math.PI * 1.82, Math.PI * 0.1, -0.05, materials.graphite, 18);
  core.add(rearRim);

  const portraitMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    toneMapped: false
  });
  const portrait = new THREE.Mesh(new THREE.CircleGeometry(1.34, 96), portraitMaterial);
  portrait.position.z = 0.02;
  portrait.name = 'portrait';
  core.add(portrait);

  const innerRim = partialTorus(1.39, 0.075, Math.PI * 1.9, Math.PI * 0.05, 0.1, materials.warmEdge, 18);
  const frontRim = partialTorus(1.5, 0.09, Math.PI * 1.62, Math.PI * 0.19, 0.16, materials.gunmetal, 18);
  core.add(innerRim, frontRim);

  const glass = new THREE.Mesh(new THREE.CircleGeometry(1.32, 96), materials.glass);
  glass.position.z = 0.2;
  glass.name = 'protective-glass';
  core.add(glass);

  const rimLightCyan = partialTorus(1.42, 0.023, Math.PI * 0.34, Math.PI * 0.08, 0.24, materials.cyan, 8);
  const rimLightAmber = partialTorus(1.42, 0.022, Math.PI * 0.18, Math.PI * 1.2, 0.24, materials.amber, 8);
  core.add(rimLightCyan, rimLightAmber);

  return { core, portraitMaterial, glassMaterial: materials.glass };
}

function createSegmentStructure(materials, mobile) {
  const segments = new THREE.Group();
  segments.name = 'outer-segments';

  const specs = mobile
    ? [
        [1.83, 0.16, Math.PI * 0.92, Math.PI * 0.07, -0.2, materials.graphite],
        [1.88, 0.12, Math.PI * 0.62, Math.PI * 1.08, -0.08, materials.gunmetal]
      ]
    : [
        [1.86, 0.18, Math.PI * 0.78, Math.PI * 0.04, -0.26, materials.graphite],
        [1.86, 0.18, Math.PI * 0.49, Math.PI * 0.91, -0.2, materials.gunmetal],
        [1.86, 0.18, Math.PI * 0.38, Math.PI * 1.55, -0.1, materials.graphite],
        [2.18, 0.13, Math.PI * 0.72, Math.PI * 0.17, -0.42, materials.gunmetal],
        [2.18, 0.13, Math.PI * 0.5, Math.PI * 1.12, -0.34, materials.blackMetal],
        [2.18, 0.13, Math.PI * 0.32, Math.PI * 1.72, -0.25, materials.graphite]
      ];

  specs.forEach((spec, index) => {
    const piece = partialTorus(...spec, 16);
    piece.name = `mechanical-arc-${index + 1}`;
    segments.add(piece);
  });

  const cyanArc = partialTorus(mobile ? 1.9 : 2.05, 0.027, Math.PI * 0.42, Math.PI * 0.06, 0.08, materials.cyan, 8);
  const amberArc = partialTorus(mobile ? 1.78 : 2.03, 0.026, Math.PI * 0.27, Math.PI * 1.14, 0.07, materials.amber, 8);
  segments.add(cyanArc, amberArc);

  const toothGeometry = new THREE.BoxGeometry(0.07, 0.2, 0.13);
  const toothCount = mobile ? 14 : 28;
  const teeth = new THREE.InstancedMesh(toothGeometry, materials.steel, toothCount);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  for (let index = 0; index < toothCount; index += 1) {
    const angle = (index / toothCount) * Math.PI * 2;
    const radius = 1.68;
    quaternion.setFromAxisAngle(Z_AXIS, angle);
    matrix.compose(
      new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, -0.1),
      quaternion,
      scale
    );
    teeth.setMatrixAt(index, matrix);
  }
  teeth.castShadow = true;
  teeth.receiveShadow = true;
  segments.add(teeth);

  return { segments, idleArc: cyanArc };
}

function createLeftClamp(materials) {
  const group = new THREE.Group();
  group.name = 'left-clamp';
  group.position.set(-2.18, 0.03, 0.08);

  const rail = bar(1.38, 0.16, 0.16, materials.steel);
  rail.position.x = -0.34;
  const railInset = bar(1.08, 0.035, 0.18, materials.amber);
  railInset.position.set(-0.17, 0, 0.13);
  const body = roundedPlate(0.84, 0.74, 0.38, 0.1, materials.gunmetal);
  body.position.x = -0.64;
  const jawTop = roundedPlate(0.46, 0.22, 0.32, 0.06, materials.graphite);
  jawTop.position.set(0.35, 0.23, 0.03);
  const jawBottom = jawTop.clone();
  jawBottom.position.y = -0.23;
  const contact = roundedPlate(0.18, 0.58, 0.27, 0.04, materials.warmEdge);
  contact.position.x = 0.63;

  group.add(rail, railInset, body, jawTop, jawBottom, contact);
  addScrews(group, [[-0.9, 0.22], [-0.9, -0.22], [-0.4, 0.22], [-0.4, -0.22]], materials.blackMetal, 0.24);
  return group;
}

function createTopRail(materials) {
  const group = new THREE.Group();
  group.name = 'top-rail';
  group.position.set(0.08, 2.25, 0.05);

  const track = bar(0.14, 1.28, 0.18, materials.steel);
  track.position.y = 0.52;
  const carriage = roundedPlate(0.78, 0.92, 0.42, 0.09, materials.gunmetal);
  carriage.position.y = 0.34;
  const centerPlate = roundedPlate(0.46, 0.64, 0.48, 0.06, materials.graphite);
  centerPlate.position.set(0, 0.34, 0.1);
  const collar = roundedPlate(0.48, 0.28, 0.35, 0.05, materials.blackMetal);
  collar.position.y = -0.28;
  const pin = bar(0.16, 0.42, 0.26, materials.warmEdge);
  pin.position.y = -0.52;
  const indicator = roundedPlate(0.07, 0.18, 0.06, 0.02, materials.amber);
  indicator.position.set(0, 0.48, 0.34);

  group.add(track, carriage, centerPlate, collar, pin, indicator);
  addScrews(group, [[-0.27, 0.62], [0.27, 0.62], [-0.27, 0.08], [0.27, 0.08]], materials.blackMetal, 0.32);
  return group;
}

function createRightModule(materials) {
  const group = new THREE.Group();
  group.name = 'right-module';
  group.position.set(2.28, 0.03, 0.16);

  const connector = bar(0.72, 0.2, 0.24, materials.steel);
  connector.position.x = -0.44;
  const hingeTop = roundedPlate(0.32, 0.27, 0.38, 0.05, materials.gunmetal);
  hingeTop.position.set(-0.55, 0.35, 0.02);
  const hingeBottom = hingeTop.clone();
  hingeBottom.position.y = -0.35;
  const rearPlate = roundedPlate(1.28, 1.44, 0.42, 0.12, materials.blackMetal);
  rearPlate.position.x = 0.36;
  const shell = roundedPlate(1.08, 1.23, 0.48, 0.1, materials.gunmetal);
  shell.position.set(0.31, 0, 0.12);
  const glass = roundedPlate(0.79, 0.68, 0.055, 0.055, materials.smokedGlass);
  glass.position.set(0.31, 0.03, 0.39);
  const cyanLine = roundedPlate(0.58, 0.025, 0.025, 0.01, materials.cyan);
  cyanLine.position.set(0.31, 0.22, 0.45);
  const amberLock = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), materials.amber);
  amberLock.position.set(0.31, -0.23, 0.46);

  group.add(connector, hingeTop, hingeBottom, rearPlate, shell, glass, cyanLine, amberLock);
  addScrews(group, [[-0.05, 0.52], [0.67, 0.52], [-0.05, -0.52], [0.67, -0.52]], materials.blackMetal, 0.42);
  group.userData.glass = glass;
  return group;
}

function createBottomLock(materials) {
  const group = new THREE.Group();
  group.name = 'bottom-lock';
  group.position.set(0.08, -2.23, 0.1);

  const track = bar(0.15, 1.04, 0.17, materials.steel);
  track.position.y = -0.43;
  const collar = roundedPlate(0.54, 0.34, 0.36, 0.06, materials.blackMetal);
  collar.position.y = 0.37;
  const body = roundedPlate(0.75, 0.92, 0.43, 0.09, materials.gunmetal);
  body.position.y = -0.22;
  const face = roundedPlate(0.45, 0.62, 0.1, 0.05, materials.graphite);
  face.position.set(0, -0.22, 0.27);
  const lockLine = roundedPlate(0.08, 0.24, 0.035, 0.015, materials.amber);
  lockLine.position.set(0, -0.2, 0.34);

  group.add(track, collar, body, face, lockLine);
  addScrews(group, [[-0.24, 0.06], [0.24, 0.06], [-0.24, -0.5], [0.24, -0.5]], materials.blackMetal, 0.34);
  return group;
}

export function createMechanicalAssembly(materials, { mobile = false } = {}) {
  const world = new THREE.Group();
  world.name = 'profile-assembly-world';
  world.position.x = mobile ? 0 : 0.08;

  const { core, portraitMaterial, glassMaterial } = createCore(materials);
  const { segments, idleArc } = createSegmentStructure(materials, mobile);
  const leftClamp = createLeftClamp(materials);
  const topRail = createTopRail(materials);
  const rightModule = createRightModule(materials);
  const bottomLock = createBottomLock(materials);

  if (mobile) {
    rightModule.visible = false;
    topRail.scale.setScalar(0.88);
    topRail.position.y = 2.06;
    bottomLock.scale.setScalar(0.9);
    bottomLock.position.y = -2.02;
  }

  world.add(segments, core, leftClamp, topRail, rightModule, bottomLock);

  return {
    world,
    pieces: { core, segments, leftClamp, topRail, rightModule, bottomLock },
    portraitMaterial,
    glassMaterial,
    idleArc,
    emissiveMaterials: [materials.cyan, materials.amber],
    hoverMesh: rightModule.userData.glass
  };
}

export function disposeAssembly(root, extraTextures = []) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set(extraTextures);

  root.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
    objectMaterials.filter(Boolean).forEach((material) => {
      materials.add(material);
      Object.values(material).forEach((value) => {
        if (value?.isTexture) textures.add(value);
      });
    });
  });

  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
  textures.forEach((texture) => texture.dispose());
}
