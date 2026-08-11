import * as THREE from 'three';

function createBrushedMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const image = context.createImageData(128, 128);

  for (let y = 0; y < 128; y += 1) {
    const band = Math.sin(y * 0.81) * 8 + Math.sin(y * 0.17) * 4;
    for (let x = 0; x < 128; x += 1) {
      const index = (y * 128 + x) * 4;
      const grain = ((x * 17 + y * 31) % 17) - 8;
      const value = Math.max(72, Math.min(182, 126 + band + grain));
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

export function createAssemblyMaterials(colors, quality = 'medium') {
  const brushedMap = createBrushedMap();
  const metalness = quality === 'high' ? 0.86 : 0.62;
  const environmentScale = quality === 'high' ? 0.62 : 1;
  const metal = (color, roughness, envMapIntensity, bumpScale) => new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.08,
    metalness,
    roughness,
    roughnessMap: brushedMap,
    bumpMap: brushedMap,
    bumpScale,
    envMapIntensity: envMapIntensity * environmentScale
  });

  const materials = {
    graphite: metal(colors.graphite, 0.5, 0.72, 0.008),
    gunmetal: metal(colors.gunmetal, 0.38, 0.88, 0.01),
    machined: metal(colors.machined, 0.24, 1.05, 0.005),
    anodized: new THREE.MeshStandardMaterial({
      color: colors.anodized,
      emissive: colors.anodized,
      emissiveIntensity: 0.12,
      metalness: quality === 'high' ? 0.76 : 0.5,
      roughness: 0.56,
      envMapIntensity: 0.64
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: colors.glass,
      metalness: 0.08,
      roughness: 0.22,
      transparent: true,
      opacity: 0.1,
      clearcoat: 0.55,
      clearcoatRoughness: 0.2,
      depthWrite: false,
      envMapIntensity: 0.8
    }),
    cyan: new THREE.MeshStandardMaterial({
      color: colors.cyan,
      emissive: colors.cyan,
      emissiveIntensity: 1.75,
      metalness: 0.32,
      roughness: 0.28,
      toneMapped: false
    }),
    amber: new THREE.MeshStandardMaterial({
      color: colors.amber,
      emissive: colors.amber,
      emissiveIntensity: 1.5,
      metalness: 0.28,
      roughness: 0.32,
      toneMapped: false
    })
  };

  return { materials, textures: [brushedMap] };
}
