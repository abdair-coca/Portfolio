import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as THREE from 'three';

export const ASSEMBLY_PART_DEFINITIONS = Object.freeze([
  {
    id: 'core',
    model: '/assets/profile-assembly/portrait-core.glb',
    targetSize: 5.0,
    material: 'gunmetal'
  },
  {
    id: 'outerRingSegment',
    model: '/assets/profile-assembly/outer-ring-segment.glb',
    targetSize: 5.0,
    material: 'gunmetal'
  },
  {
    id: 'leftClamp',
    model: '/assets/profile-assembly/left-clamp.glb',
    targetSize: 1.9,
    material: 'gunmetal',
    // Fusion's clamp is authored upside down relative to the web assembly
    // coordinate system. Flip it vertically while preserving its inward rail.
    modelRotation: [Math.PI, 0, 0]
  }
]);

function releaseImportedMaterials(root) {
  const materials = new Set();
  const textures = new Set();
  root.traverse((object) => {
    const list = Array.isArray(object.material) ? object.material : [object.material];
    list.filter(Boolean).forEach((material) => {
      materials.add(material);
      Object.values(material).forEach((value) => {
        if (value?.isTexture) textures.add(value);
      });
    });
  });
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
}

function setSharedMaterial(root, material, shadows) {
  releaseImportedMaterials(root);
  root.traverse((object) => {
    if (!object.isMesh) return;
    object.material = material;
    object.castShadow = shadows;
    object.receiveShadow = shadows;
    object.frustumCulled = true;
  });
}

export function prepareAssemblyPart(root, definition, material, shadows) {
  root.name = `glb-${definition.id}`;
  setSharedMaterial(root, material, shadows);
  root.updateMatrixWorld(true);

  const bounds = new THREE.Box3().setFromObject(root);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const largestDimension = Math.max(size.x, size.y, size.z) || 1;
  const scale = definition.targetSize / largestDimension;
  const wrapper = new THREE.Group();
  wrapper.name = `assembly-part-${definition.id}`;
  wrapper.scale.setScalar(scale);
  if (definition.modelRotation) wrapper.rotation.fromArray(definition.modelRotation);
  root.position.sub(center);
  wrapper.add(root);
  wrapper.userData.assemblyPart = definition.id;
  wrapper.userData.sourceModel = definition.model;
  wrapper.userData.sourceBounds = { x: size.x, y: size.y, z: size.z };
  return wrapper;
}

export function createAssemblyPartRegistry({ quality, materials, shadows }) {
  const loader = new GLTFLoader();
  const records = new Map();
  let disposed = false;

  const registerAssemblyPart = (input) => {
    if (!input?.id || !input?.model) throw new Error('Assembly part requires id and model');
    const record = {
      ...input,
      quality,
      state: 'registered',
      root: null,
      error: null,
      attached: false,
      initialTransform: input.initialTransform ?? null,
      finalTransform: input.finalTransform ?? null,
      animation: input.animation ?? null
    };
    records.set(input.id, record);
    return record;
  };

  const load = async (record) => {
    record.state = 'loading';
    try {
      const gltf = await loader.loadAsync(record.model);
      if (disposed) {
        gltf.scene.traverse((object) => object.geometry?.dispose?.());
        releaseImportedMaterials(gltf.scene);
        record.state = 'disposed';
        return record;
      }
      record.root = prepareAssemblyPart(
        gltf.scene,
        record,
        materials[record.material] ?? materials.gunmetal,
        shadows
      );
      record.state = 'ready';
    } catch (error) {
      record.state = 'error';
      record.error = error;
    }
    return record;
  };

  const loadAll = () => Promise.all(Array.from(records.values()).map(load));

  const dispose = () => {
    disposed = true;
    records.forEach((record) => {
      if (!record.root) return;
      if (!record.attached) {
        record.root.traverse((object) => object.geometry?.dispose?.());
      }
      record.root = null;
      record.state = 'disposed';
    });
    records.clear();
  };

  ASSEMBLY_PART_DEFINITIONS.forEach(registerAssemblyPart);
  return { records, registerAssemblyPart, loadAll, dispose };
}
