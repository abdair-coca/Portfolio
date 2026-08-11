import * as THREE from 'three';

function createBrushedMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const image = context.createImageData(128, 128);

  for (let y = 0; y < 128; y += 1) {
    const band = Math.sin(y * 0.82) * 9 + Math.sin(y * 0.17) * 5;
    for (let x = 0; x < 128; x += 1) {
      const index = (y * 128 + x) * 4;
      const grain = ((x * 17 + y * 31) % 19) - 9;
      const value = Math.max(70, Math.min(188, 126 + band + grain));
      image.data[index] = value;
      image.data[index + 1] = value;
      image.data[index + 2] = value;
      image.data[index + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.5, 2.5);
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

export function createAssemblyMaterials(colors) {
  const brushedMap = createBrushedMap();
  const materials = {
    graphite: new THREE.MeshStandardMaterial({
      color: colors.graphite,
      metalness: 0.92,
      roughness: 0.4,
      roughnessMap: brushedMap,
      envMapIntensity: 0.82
    }),
    gunmetal: new THREE.MeshStandardMaterial({
      color: colors.gunmetal,
      metalness: 0.9,
      roughness: 0.34,
      roughnessMap: brushedMap,
      envMapIntensity: 0.94
    }),
    steel: new THREE.MeshStandardMaterial({
      color: colors.steel,
      metalness: 0.96,
      roughness: 0.28,
      roughnessMap: brushedMap,
      envMapIntensity: 1.05
    }),
    blackMetal: new THREE.MeshStandardMaterial({
      color: colors.blackMetal,
      metalness: 0.82,
      roughness: 0.46,
      envMapIntensity: 0.78
    }),
    cyan: new THREE.MeshStandardMaterial({
      color: colors.cyan,
      emissive: colors.cyan,
      emissiveIntensity: 2.15,
      metalness: 0.35,
      roughness: 0.24,
      toneMapped: false
    }),
    amber: new THREE.MeshStandardMaterial({
      color: colors.amber,
      emissive: colors.amber,
      emissiveIntensity: 2.0,
      metalness: 0.3,
      roughness: 0.28,
      toneMapped: false
    }),
    warmEdge: new THREE.MeshStandardMaterial({
      color: colors.warmWhite,
      metalness: 0.88,
      roughness: 0.21,
      envMapIntensity: 1.08
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: colors.glass,
      metalness: 0,
      roughness: 0.12,
      transmission: 0.2,
      transparent: true,
      opacity: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      depthWrite: false,
      envMapIntensity: 1.3
    }),
    smokedGlass: new THREE.MeshPhysicalMaterial({
      color: 0x0a1618,
      metalness: 0.1,
      roughness: 0.18,
      transmission: 0.12,
      transparent: true,
      opacity: 0.84,
      clearcoat: 0.9,
      clearcoatRoughness: 0.13,
      envMapIntensity: 1.05
    })
  };

  return { materials, textures: [brushedMap] };
}
