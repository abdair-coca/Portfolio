import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PROFILE_ASSEMBLY_CONFIG as CONFIG } from './config.js';
import { createAssemblyMaterials } from './materials.js';
import { createMechanicalAssembly, disposeAssembly } from './geometry.js';
import { createAssemblyTimeline } from './animation.js';
import { createAssemblyPartRegistry } from './parts.js';

function createLighting(scene, config) {
  const hemisphere = new THREE.HemisphereLight(0xc8d4d0, 0x24201a, config.environment ? 0.7 : 1.16);
  const key = new THREE.DirectionalLight(0xffdfb5, config.environment ? 1.55 : 2.25);
  key.position.set(-3.7, 5.2, 7.2);
  key.castShadow = config.shadows;
  key.shadow.mapSize.set(512, 512);
  key.shadow.bias = -0.0005;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 16;
  const cyanRim = new THREE.SpotLight(CONFIG.colors.cyan, 7.5, 14, Math.PI * 0.25, 0.76, 1.7);
  cyanRim.position.set(4.8, 2.4, 5.2);
  cyanRim.target.position.set(0.5, 0, 0);
  const amberLock = new THREE.PointLight(CONFIG.colors.amber, 3.35, 7, 1.8);
  amberLock.position.set(-2.5, -2.1, 2.4);
  scene.add(hemisphere, key, cyanRim, cyanRim.target, amberLock);
  return { key, cyanRim };
}

function createPortraitTexture(image, renderer, quality) {
  const texture = new THREE.Texture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = quality === 'high'
    ? Math.min(8, renderer.capabilities.getMaxAnisotropy())
    : Math.min(4, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return texture;
}

export async function createProfileAssemblyScene(root, portraitImage, quality, startedAt = performance.now(), { assetMode = 'auto' } = {}) {
  const canvas = root.querySelector('[data-assembly-canvas]');
  const stage = root.querySelector('[data-assembly-stage]');
  const phase = root.querySelector('[data-assembly-phase]');
  const interfaceLabel = root.querySelector('[data-assembly-interface]');
  const gsap = window.gsap;
  const config = CONFIG.quality[quality];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!canvas || !stage || !portraitImage || !gsap || !config) {
    throw new Error('Profile assembly prerequisites unavailable');
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: quality !== 'low',
    powerPreference: quality === 'high' ? 'high-performance' : 'default',
    stencil: false,
    preserveDrawingBuffer: false
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = quality === 'high' ? 0.84 : 1.28;
  renderer.shadowMap.enabled = config.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, CONFIG.camera.near, CONFIG.camera.far);
  const portraitTexture = createPortraitTexture(portraitImage, renderer, quality);
  const { materials, textures } = createAssemblyMaterials(CONFIG.colors, quality);
  const partRegistry = createAssemblyPartRegistry({ quality, materials, shadows: config.shadows });
  let loadedParts = [];
  if (assetMode !== 'procedural') {
    const loadPromise = partRegistry.loadAll();
    loadedParts = assetMode === 'glb'
      ? await loadPromise
      : await Promise.race([
          loadPromise,
          new Promise((resolve) => window.setTimeout(() => resolve([]), 2800))
        ]);
  }
  const externalParts = Object.fromEntries(
    loadedParts
      .filter((record) => record.state === 'ready' && record.root)
      .map((record) => [record.id, record])
  );
  const assembly = createMechanicalAssembly(materials, portraitTexture, { quality, config, externalParts });
  scene.add(assembly.world);
  const lights = createLighting(scene, config);
  const finalBounds = new THREE.Box3().setFromObject(assembly.world);
  const boundsSize = finalBounds.getSize(new THREE.Vector3());
  const boundsCenter = finalBounds.getCenter(new THREE.Vector3());
  const layerHomes = Object.fromEntries(Object.entries(assembly.layers).map(([name, layer]) => [name, layer.rotation.clone()]));
  const rightModuleHomeZ = assembly.pieces.rightModule?.position.z ?? 0;
  const baseCyan = materials.cyan.emissiveIntensity;

  let disposed = false;
  let visible = false;
  let startRequested = false;
  let started = false;
  let pointerFrame = 0;
  let resizeFrame = 0;
  let environmentIdle = 0;
  let environmentSource = null;
  let pmrem = null;
  let environment = null;
  let resizeObserver = null;
  let intersectionObserver = null;
  let pointerX = 0;
  let pointerY = 0;
  let targetPointerX = 0;
  let targetPointerY = 0;
  let assemblyStartedAt = performance.now();

  const localDevelopment = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const metrics = (import.meta.env.DEV || localDevelopment) ? {
    quality,
    assetMode,
    loadedParts: Object.keys(externalParts),
    dpr: 1,
    initMs: 0,
    firstRenderMs: 0,
    assemblyMs: 0,
    calls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0
  } : null;
  if (metrics) root.__profileAssemblyMetrics = metrics;

  const snapshotMetrics = () => {
    if (!metrics) return;
    const { render: renderInfo, memory } = renderer.info;
    metrics.calls = renderInfo.calls;
    metrics.triangles = renderInfo.triangles;
    metrics.geometries = memory.geometries;
    metrics.textures = memory.textures;
    metrics.dpr = renderer.getPixelRatio();
    root.dataset.profileMetrics = JSON.stringify(metrics);
  };

  const render = () => {
    if (disposed) return;
    renderer.render(scene, camera);
    snapshotMetrics();
  };

  const fitCamera = (width, height) => {
    const aspect = width / height;
    camera.aspect = aspect;
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * aspect);
    const padding = CONFIG.camera.padding[quality];
    const fitHeightDistance = (boundsSize.y * padding * 0.5) / Math.tan(verticalFov / 2);
    const fitWidthDistance = (boundsSize.x * padding * 0.5) / Math.tan(horizontalFov / 2);
    const distance = Math.max(fitHeightDistance, fitWidthDistance) + boundsSize.z * 0.55;
    camera.position.set(boundsCenter.x, boundsCenter.y, boundsCenter.z + distance);
    camera.lookAt(boundsCenter);
    camera.near = Math.max(0.1, distance / 50);
    camera.far = distance * 4;
    camera.updateProjectionMatrix();
  };

  const resize = () => {
    if (disposed) return;
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, config.dpr));
    renderer.setSize(Math.round(width), Math.round(height), false);
    fitCamera(width, height);
    render();
  };

  const onLocked = () => {
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = false;
    if (metrics) metrics.assemblyMs = performance.now() - assemblyStartedAt;
    render();
    snapshotMetrics();
  };

  const animation = createAssemblyTimeline({
    gsap,
    root,
    pieces: assembly.pieces,
    portraitMaterial: assembly.portraitMaterial,
    glassMaterial: assembly.glassMaterial,
    emissiveMaterials: assembly.emissiveMaterials,
    phase,
    interfaceLabel,
    quality,
    reducedMotion,
    render,
    onLocked
  });

  const playWhenReady = () => {
    if (disposed || started || !startRequested || !visible || document.hidden) return;
    started = true;
    assemblyStartedAt = performance.now();
    renderer.shadowMap.autoUpdate = config.shadows;
    animation.play();
  };

  const applyParallax = () => {
    pointerFrame = 0;
    if (disposed || !visible || document.hidden || reducedMotion) return;
    pointerX += (targetPointerX - pointerX) * 0.16;
    pointerY += (targetPointerY - pointerY) * 0.16;
    Object.entries(assembly.layers).forEach(([name, layer]) => {
      const factor = CONFIG.motion.layerFactors[name] ?? CONFIG.motion.layerFactors.front;
      layer.rotation.x = layerHomes[name].x + THREE.MathUtils.degToRad(-pointerY * CONFIG.motion.maxRotationX * factor);
      layer.rotation.y = layerHomes[name].y + THREE.MathUtils.degToRad(pointerX * CONFIG.motion.maxRotationY * factor);
    });
    render();
    const unsettled = Math.abs(targetPointerX - pointerX) > 0.002 || Math.abs(targetPointerY - pointerY) > 0.002;
    if (unsettled) pointerFrame = requestAnimationFrame(applyParallax);
  };

  const requestPointerFrame = () => {
    if (!pointerFrame) pointerFrame = requestAnimationFrame(applyParallax);
  };

  const onPointerMove = (event) => {
    if (!finePointer || reducedMotion || root.dataset.state !== 'locked') return;
    const rect = root.getBoundingClientRect();
    targetPointerX = THREE.MathUtils.clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
    targetPointerY = THREE.MathUtils.clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
    requestPointerFrame();
  };

  const setHover = (active) => {
    if (!finePointer || reducedMotion || root.dataset.state !== 'locked' || !assembly.pieces.rightModule) return;
    gsap.killTweensOf([assembly.pieces.rightModule.position, materials.cyan]);
    gsap.to(assembly.pieces.rightModule.position, {
      z: rightModuleHomeZ + (active ? CONFIG.motion.hoverLift : 0),
      duration: 0.28,
      ease: 'power2.out',
      onUpdate: render
    });
    gsap.to(materials.cyan, {
      emissiveIntensity: baseCyan * (active ? 1.1 : 1),
      duration: 0.24,
      ease: 'power2.out',
      onUpdate: render
    });
  };

  const onPointerEnter = () => setHover(true);

  const onPointerLeave = () => {
    targetPointerX = 0;
    targetPointerY = 0;
    setHover(false);
    requestPointerFrame();
  };

  const onVisibilityChange = () => {
    if (document.hidden) animation.timeline?.pause();
    else if (visible) {
      if (started) animation.timeline?.resume();
      playWhenReady();
      render();
    }
  };

  resizeObserver = new ResizeObserver(() => {
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      resize();
    });
  });
  resizeObserver.observe(stage);

  intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) animation.timeline?.pause();
    else {
      if (started) animation.timeline?.resume();
      playWhenReady();
      render();
    }
  }, { threshold: 0.08 });
  intersectionObserver.observe(root);

  if (finePointer && !reducedMotion) {
    root.addEventListener('pointermove', onPointerMove, { passive: true });
    root.addEventListener('pointerenter', onPointerEnter, { passive: true });
    root.addEventListener('pointerleave', onPointerLeave, { passive: true });
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  resize();
  render();
  root.classList.add('is-webgl-ready', 'is-portrait-ready');
  if (metrics) {
    metrics.initMs = performance.now() - startedAt;
    metrics.firstRenderMs = metrics.initMs;
  }

  if (config.environment) {
    const buildEnvironment = () => {
      environmentIdle = 0;
      if (disposed) return;
      environmentSource = new RoomEnvironment();
      pmrem = new THREE.PMREMGenerator(renderer);
      environment = pmrem.fromScene(environmentSource, 0.035).texture;
      scene.environment = environment;
      render();
    };
    environmentIdle = window.requestIdleCallback
      ? window.requestIdleCallback(buildEnvironment, { timeout: 800 })
      : window.setTimeout(buildEnvironment, 80);
  }

  const start = () => {
    startRequested = true;
    playWhenReady();
  };

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    animation.timeline?.kill();
    gsap.killTweensOf([assembly.pieces.rightModule?.position, materials.cyan].filter(Boolean));
    if (pointerFrame) cancelAnimationFrame(pointerFrame);
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    if (environmentIdle) {
      if (window.cancelIdleCallback) window.cancelIdleCallback(environmentIdle);
      else clearTimeout(environmentIdle);
    }
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();
    root.removeEventListener('pointermove', onPointerMove);
    root.removeEventListener('pointerenter', onPointerEnter);
    root.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    scene.environment = null;
    environment?.dispose();
    environmentSource?.dispose();
    pmrem?.dispose();
    partRegistry.dispose();
    disposeAssembly(assembly.world, [...textures, portraitTexture], assembly.sharedGeometries);
    renderer.renderLists.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    root.classList.remove('is-webgl-ready', 'is-portrait-ready', 'is-portrait-revealed');
    root.dataset.state = 'fallback';
    delete root.__profileAssemblyMetrics;
    delete root.dataset.profileMetrics;
  };

  return { start, cleanup, render };
}
