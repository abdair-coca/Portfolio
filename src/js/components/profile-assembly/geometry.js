import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const Z_AXIS = new THREE.Vector3(0, 0, 1);

function meshFromUnit(geometry, material, size, position = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(...size);
  mesh.position.set(...position);
  return mesh;
}

function partialTorus(radius, tube, arc, start, z, material, segments, radial = 8) {
  const geometry = new THREE.TorusGeometry(radius, tube, radial, segments, arc);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.z = start;
  mesh.position.z = z;
  return mesh;
}

function addScrews(group, geometry, material, positions, z) {
  if (!positions.length) return null;
  const screws = new THREE.InstancedMesh(geometry, material, positions.length);
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  const scale = new THREE.Vector3(1, 1, 1);
  positions.forEach(([x, y], index) => {
    matrix.compose(new THREE.Vector3(x, y, z), rotation, scale);
    screws.setMatrixAt(index, matrix);
  });
  screws.instanceMatrix.needsUpdate = true;
  group.add(screws);
  return screws;
}

function makeSharedGeometry(bevelSegments) {
  return {
    box: new THREE.BoxGeometry(1, 1, 1),
    plate: new RoundedBoxGeometry(1, 1, 1, bevelSegments, 0.09),
    screw: new THREE.CylinderGeometry(0.043, 0.043, 0.038, 8),
    tooth: new THREE.BoxGeometry(0.055, 0.18, 0.11),
    glowDot: new THREE.SphereGeometry(0.05, 10, 8)
  };
}

function createRearStructure(materials, shared, quality, segments) {
  const group = new THREE.Group();
  group.name = 'rear-structure';
  group.position.z = -0.42;

  const rearPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(1.43, 1.43, 0.14, segments),
    materials.anodized
  );
  rearPlate.rotation.x = Math.PI / 2;
  rearPlate.receiveShadow = quality === 'high';
  group.add(rearPlate);

  const rearArc = partialTorus(1.56, 0.1, Math.PI * 1.72, Math.PI * 0.16, 0.08, materials.graphite, segments, 8);
  rearArc.receiveShadow = quality === 'high';
  group.add(rearArc);

  if (quality === 'high') {
    const teeth = new THREE.InstancedMesh(shared.tooth, materials.machined, quality === 'high' ? 22 : 16);
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    for (let index = 0; index < teeth.count; index += 1) {
      const angle = (index / teeth.count) * Math.PI * 2;
      quaternion.setFromAxisAngle(Z_AXIS, angle);
      matrix.compose(new THREE.Vector3(Math.cos(angle) * 1.67, Math.sin(angle) * 1.67, 0.13), quaternion, scale);
      teeth.setMatrixAt(index, matrix);
    }
    teeth.instanceMatrix.needsUpdate = true;
    group.add(teeth);
  }

  return group;
}

function createCore(materials, config, portraitTexture, externalPart = null) {
  const group = new THREE.Group();
  group.name = 'portrait-core';

  const portraitMaterial = new THREE.MeshBasicMaterial({
    map: portraitTexture,
    color: 0xb7c5c7,
    transparent: true,
    opacity: 0,
    toneMapped: false
  });
  const portrait = new THREE.Mesh(new THREE.CircleGeometry(1.3, config.circleSegments), portraitMaterial);
  portrait.name = 'portrait';
  portrait.position.z = 0.05;
  group.add(portrait);

  const innerRings = [
    partialTorus(1.38, 0.065, Math.PI * 1.72, Math.PI * 0.08, 0.12, materials.machined, config.torusSegments, 8),
    partialTorus(1.51, 0.075, Math.PI * 1.58, Math.PI * 0.29, 0.16, materials.gunmetal, config.torusSegments, 8)
  ];
  innerRings.forEach((ring, index) => {
    ring.name = `inner-ring-${index + 1}`;
    if (config.shadows) ring.castShadow = true;
    group.add(ring);
  });

  const cyanArc = partialTorus(1.42, 0.021, Math.PI * 0.38, Math.PI * 0.06, 0.22, materials.cyan, Math.max(18, config.torusSegments / 2), 6);
  group.add(cyanArc);

  if (externalPart?.root) {
    innerRings.forEach((ring) => { ring.visible = false; });
    cyanArc.visible = false;
    externalPart.root.position.z = -0.18;
    externalPart.attached = true;
    group.add(externalPart.root);
  }

  return { group, portraitMaterial, innerRings, cyanArc, externalRoot: externalPart?.root ?? null };
}

function createOuterStructure(materials, config, quality, externalPart = null) {
  const group = new THREE.Group();
  group.name = 'outer-segments';
  group.position.z = -0.16;

  const specs = quality === 'low'
    ? [
        [1.78, 0.14, Math.PI * 0.86, Math.PI * 0.05, materials.graphite],
        [1.91, 0.1, Math.PI * 0.58, Math.PI * 1.08, materials.gunmetal]
      ]
    : quality === 'medium'
      ? [
          [1.79, 0.15, Math.PI * 0.72, Math.PI * 0.03, materials.graphite],
          [1.83, 0.14, Math.PI * 0.53, Math.PI * 0.88, materials.gunmetal],
          [2.02, 0.1, Math.PI * 0.62, Math.PI * 1.34, materials.graphite]
        ]
      : [
          [1.78, 0.16, Math.PI * 0.68, Math.PI * 0.03, materials.graphite],
          [1.82, 0.14, Math.PI * 0.48, Math.PI * 0.84, materials.gunmetal],
          [2.02, 0.11, Math.PI * 0.55, Math.PI * 1.31, materials.graphite],
          [2.12, 0.085, Math.PI * 0.36, Math.PI * 1.84, materials.machined]
        ];

  const outerArcs = specs.map(([radius, tube, arc, start, material], index) => {
    const piece = partialTorus(radius, tube, arc, start, index * 0.045, material, config.torusSegments, 8);
    piece.name = `outer-arc-${index + 1}`;
    piece.userData.homeAngle = start;
    if (config.shadows && index < 3) piece.castShadow = true;
    group.add(piece);
    return piece;
  });

  if (externalPart?.root) {
    outerArcs.forEach((arc) => { arc.visible = false; });
    // One imported GLB represents one mechanical segment. Do not clone it
    // across every procedural slot: that creates stacked full rings and
    // destroys the intended depth order of the assembly.
    const imported = externalPart.root;
    imported.name = 'glb-outer-ring-segment';
    imported.position.copy(outerArcs[0].position);
    imported.rotation.copy(outerArcs[0].rotation);
    externalPart.attached = true;
    group.add(imported);
    return { group, outerArcs: [imported], externalRoot: imported };
  }

  if (quality !== 'low') {
    const amberArc = partialTorus(1.97, 0.021, Math.PI * 0.2, Math.PI * 1.18, 0.23, materials.amber, 20, 6);
    amberArc.name = 'amber-lock-arc';
    group.add(amberArc);
  }

  return { group, outerArcs };
}

function createFront(materials, config) {
  const group = new THREE.Group();
  group.name = 'front-rim-glass';
  group.position.z = 0.22;

  const rim = partialTorus(1.34, 0.045, Math.PI * 1.84, Math.PI * 0.06, 0, materials.machined, config.torusSegments, 8);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(1.29, config.circleSegments), materials.glass);
  glass.position.z = 0.055;
  group.add(rim, glass);

  const shutters = [];
  if (config.torusSegments > 24) {
    const shutterGeometry = new THREE.RingGeometry(0.05, 1.28, Math.max(20, config.circleSegments / 2), 1, 0, Math.PI / 2 - 0.035);
    for (let index = 0; index < 4; index += 1) {
      const shutter = new THREE.Mesh(shutterGeometry, materials.anodized);
      shutter.rotation.z = index * Math.PI / 2 + 0.018;
      shutter.position.z = 0.02 + index * 0.002;
      shutter.name = `portrait-shutter-${index + 1}`;
      group.add(shutter);
      shutters.push(shutter);
    }
  }

  return { group, shutters, glassMaterial: materials.glass };
}

function createLeftClamp(materials, shared, quality, externalPart = null) {
  const group = new THREE.Group();
  group.name = 'left-clamp';
  group.position.set(-1.98, 0.03, 0.28);

  group.add(
    meshFromUnit(shared.box, materials.machined, [1.02, 0.13, 0.16], [-0.28, 0, 0]),
    meshFromUnit(shared.plate, materials.gunmetal, [0.65, 0.62, 0.33], [-0.62, 0, 0.05]),
    meshFromUnit(shared.plate, materials.graphite, [0.28, 0.46, 0.28], [0.22, 0, 0.02])
  );
  if (quality !== 'low') {
    group.add(meshFromUnit(shared.box, materials.amber, [0.58, 0.025, 0.025], [-0.2, 0, 0.21]));
  }
  if (quality === 'high') {
    addScrews(group, shared.screw, materials.anodized, [[-0.82, 0.19], [-0.82, -0.19], [-0.43, 0.19], [-0.43, -0.19]], 0.23);
  }
  if (quality === 'high') group.children.forEach((mesh) => { mesh.castShadow = true; });
  if (externalPart?.root) {
    group.children.forEach((child) => { child.visible = false; });
    externalPart.attached = true;
    group.add(externalPart.root);
  }
  return group;
}

function createTopRail(materials, shared, quality) {
  if (quality === 'low') return null;
  const group = new THREE.Group();
  group.name = 'top-rail';
  group.position.set(0.12, 2.02, 0.3);
  group.add(
    meshFromUnit(shared.box, materials.machined, [0.12, 0.92, 0.16], [0, 0.34, 0]),
    meshFromUnit(shared.plate, materials.gunmetal, [0.66, 0.72, 0.36], [0, 0.19, 0.05]),
    meshFromUnit(shared.plate, materials.graphite, [0.36, 0.48, 0.42], [0, 0.16, 0.11]),
    meshFromUnit(shared.box, materials.amber, [0.055, 0.13, 0.035], [0, 0.25, 0.34])
  );
  if (quality === 'high') addScrews(group, shared.screw, materials.anodized, [[-0.22, 0.4], [0.22, 0.4], [-0.22, -0.02], [0.22, -0.02]], 0.3);
  if (quality === 'high') group.children.slice(0, 3).forEach((mesh) => { mesh.castShadow = true; });
  return group;
}

function createRightModule(materials, shared, quality) {
  if (quality === 'low') return null;
  const group = new THREE.Group();
  group.name = 'right-module';
  group.position.set(2.16, 0.02, 0.38);
  group.add(
    meshFromUnit(shared.box, materials.machined, [0.56, 0.16, 0.2], [-0.43, 0, 0]),
    meshFromUnit(shared.plate, materials.anodized, [1.08, 1.18, 0.35], [0.26, 0, 0.02]),
    meshFromUnit(shared.plate, materials.gunmetal, [0.91, 0.98, 0.4], [0.21, 0, 0.1]),
    meshFromUnit(shared.plate, materials.glass, [0.64, 0.5, 0.04], [0.21, 0.01, 0.34]),
    meshFromUnit(shared.box, materials.cyan, [0.47, 0.018, 0.02], [0.21, 0.16, 0.39])
  );
  const lock = new THREE.Mesh(shared.glowDot, materials.amber);
  lock.position.set(0.21, -0.16, 0.4);
  group.add(lock);
  if (quality === 'high') addScrews(group, shared.screw, materials.anodized, [[-0.07, 0.41], [0.55, 0.41], [-0.07, -0.41], [0.55, -0.41]], 0.34);
  if (quality === 'high') group.children.slice(0, 3).forEach((mesh) => { mesh.castShadow = true; });
  return group;
}

function createBottomLock(materials, shared, quality) {
  const group = new THREE.Group();
  group.name = 'bottom-lock';
  group.position.set(0.1, -2.0, 0.34);
  group.add(
    meshFromUnit(shared.box, materials.machined, [0.13, 0.72, 0.15], [0, -0.25, 0]),
    meshFromUnit(shared.plate, materials.gunmetal, [0.62, 0.69, 0.36], [0, -0.1, 0.05]),
    meshFromUnit(shared.plate, materials.graphite, [0.36, 0.43, 0.09], [0, -0.1, 0.28])
  );
  if (quality !== 'low') {
    group.add(meshFromUnit(shared.box, materials.amber, [0.055, 0.17, 0.025], [0, -0.1, 0.35]));
  }
  if (quality === 'high') {
    addScrews(group, shared.screw, materials.anodized, [[-0.2, 0.1], [0.2, 0.1], [-0.2, -0.31], [0.2, -0.31]], 0.31);
  }
  if (quality === 'high') group.children.slice(0, 2).forEach((mesh) => { mesh.castShadow = true; });
  return group;
}

export function createMechanicalAssembly(materials, portraitTexture, { quality, config, externalParts = {} }) {
  const world = new THREE.Group();
  world.name = 'profile-assembly-world';
  const shared = makeSharedGeometry(config.bevelSegments);

  const rear = createRearStructure(materials, shared, quality, config.circleSegments);
  const coreData = createCore(materials, config, portraitTexture, externalParts.core);
  const outerData = createOuterStructure(materials, config, quality, externalParts.outerRingSegment);
  const frontData = createFront(materials, config);
  const mechanical = new THREE.Group();
  mechanical.name = 'mechanical-modules';

  const leftClamp = createLeftClamp(materials, shared, quality, externalParts.leftClamp);
  const topRail = createTopRail(materials, shared, quality);
  const rightModule = createRightModule(materials, shared, quality);
  const bottomLock = createBottomLock(materials, shared, quality);
  [leftClamp, topRail, rightModule, bottomLock].filter(Boolean).forEach((piece) => mechanical.add(piece));

  const layers = {
    rear,
    core: coreData.group,
    outer: outerData.group,
    front: new THREE.Group()
  };
  layers.front.name = 'front-layer';
  layers.front.add(frontData.group, mechanical);
  world.add(layers.rear, layers.outer, layers.core, layers.front);
  world.position.x = quality === 'low' ? 0 : 0.04;

  return {
    world,
    layers,
    pieces: {
      core: coreData.group,
      innerRings: coreData.innerRings,
      outerArcs: outerData.outerArcs,
      leftClamp,
      topRail,
      rightModule,
      bottomLock,
      shutters: frontData.shutters
    },
    portraitMaterial: coreData.portraitMaterial,
    glassMaterial: frontData.glassMaterial,
    emissiveMaterials: [materials.cyan, materials.amber],
    sharedGeometries: Object.values(shared)
  };
}

export function disposeAssembly(root, extraTextures = [], extraGeometries = []) {
  const geometries = new Set(extraGeometries);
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
