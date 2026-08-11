import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PROFILE_ASSEMBLY_CONFIG as CONFIG } from './config.js';
import { createAssemblyMaterials } from './materials.js';
import { createMechanicalAssembly, disposeAssembly } from './geometry.js';
import { createAssemblyTimeline } from './animation.js';

function getPixelRatio(width) {
  const limit = width <= 520
    ? CONFIG.renderer.mobileDpr
    : width <= 960
      ? CONFIG.renderer.tabletDpr
      : CONFIG.renderer.desktopDpr;
  return Math.min(window.devicePixelRatio || 1, limit);
}

function createLighting(scene, mobile) {
  scene.add(new THREE.HemisphereLight(0xd8c9aa, 0x061010, mobile ? 0.42 : 0.52));

  const key = new THREE.DirectionalLight(0xffe4bd, mobile ? 1.25 : 1.55);
  key.position.set(-3.8, 5.5, 7.5);
  key.castShadow = !mobile;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  scene.add(key);

  const rim = new THREE.SpotLight(CONFIG.colors.cyan, mobile ? 8 : 10, 16, Math.PI * 0.24, 0.72, 1.6);
  rim.position.set(5.4, 2.8, 5.5);
  rim.target.position.set(0.6, 0, 0);
  scene.add(rim, rim.target);

  const warm = new THREE.PointLight(CONFIG.colors.amber, mobile ? 3.5 : 4.8, 9, 1.7);
  warm.position.set(-3.4, -2.5, 3.1);
  scene.add(warm);

  return { rim, warm };
}

export function createProfileAssemblyScene(root) {
  const canvas = root.querySelector('[data-assembly-canvas]');
  const stage = root.querySelector('[data-assembly-stage]');
  const labels = Array.from(root.querySelectorAll('[data-assembly-label]'));
  const interfaceLabel = root.querySelector('[data-assembly-interface]');
  const status = root.querySelector('[data-assembly-status]');
  const gsap = window.gsap;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const mobile = window.matchMedia('(max-width: 767px)').matches;

  if (!canvas || !stage || !gsap) throw new Error('Profile assembly prerequisites unavailable');

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !mobile,
    powerPreference: 'high-performance',
    stencil: false,
    preserveDrawingBuffer: false
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = CONFIG.renderer.exposure;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    CONFIG.camera.fov,
    1,
    CONFIG.camera.near,
    CONFIG.camera.far
  );
  camera.position.set(0, 0, CONFIG.camera.z + (mobile ? 0.8 : 0));

  const environmentSource = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(environmentSource, 0.04).texture;
  scene.environment = environment;

  const { materials, textures } = createAssemblyMaterials(CONFIG.colors);
  const assembly = createMechanicalAssembly(materials, { mobile });
  scene.add(assembly.world);
  const lights = createLighting(scene, mobile);

  let portraitTexture = null;
  let resizeObserver = null;
  let intersectionObserver = null;
  let animationFrame = 0;
  let visible = true;
  let disposed = false;
  let pointerX = 0;
  let pointerY = 0;
  let targetPointerX = 0;
  let targetPointerY = 0;
  let hover = 0;
  let targetHover = 0;
  let elapsed = 0;
  let lastTime = performance.now();

  const render = () => renderer.render(scene, camera);

  const resize = () => {
    if (disposed) return;
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setPixelRatio(getPixelRatio(width));
    renderer.setSize(Math.round(width), Math.round(height), false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render();
  };

  const textureLoader = new THREE.TextureLoader();
  textureLoader.load(
    CONFIG.portraitUrl,
    (texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }
      portraitTexture = texture;
      portraitTexture.colorSpace = THREE.SRGBColorSpace;
      portraitTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      assembly.portraitMaterial.map = portraitTexture;
      assembly.portraitMaterial.needsUpdate = true;
      root.classList.add('is-portrait-ready');
      render();
    },
    undefined,
    () => root.classList.add('is-portrait-error')
  );

  const { timeline } = createAssemblyTimeline({
    gsap,
    root,
    pieces: assembly.pieces,
    portraitMaterial: assembly.portraitMaterial,
    glassMaterial: assembly.glassMaterial,
    emissiveMaterials: assembly.emissiveMaterials,
    labels,
    interfaceLabel,
    status,
    mobile,
    reducedMotion
  });

  const frame = (time) => {
    animationFrame = 0;
    if (disposed || !visible || document.hidden || reducedMotion) return;

    const delta = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;
    elapsed += delta;
    pointerX += (targetPointerX - pointerX) * Math.min(1, delta * 5.8);
    pointerY += (targetPointerY - pointerY) * Math.min(1, delta * 5.8);
    hover += (targetHover - hover) * Math.min(1, delta * 5.5);

    assembly.world.rotation.x = THREE.MathUtils.degToRad(pointerY * -CONFIG.motion.maxRotationX);
    assembly.world.rotation.y = THREE.MathUtils.degToRad(pointerX * CONFIG.motion.maxRotationY);
    assembly.world.position.z = hover * CONFIG.motion.hoverLift;
    assembly.idleArc.rotation.z += delta * CONFIG.motion.idleArcSpeed;
    lights.rim.intensity = (mobile ? 8 : 10) + Math.sin(elapsed * 0.85) * 0.35;
    assembly.emissiveMaterials[0].emissiveIntensity = 2.15 + hover * 0.34;
    assembly.emissiveMaterials[1].emissiveIntensity = 2 + hover * 0.18;

    render();
    animationFrame = requestAnimationFrame(frame);
  };

  const startRendering = () => {
    if (animationFrame || disposed || reducedMotion || !visible || document.hidden) return;
    lastTime = performance.now();
    animationFrame = requestAnimationFrame(frame);
  };

  const stopRendering = () => {
    if (!animationFrame) return;
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  };

  const onPointerMove = (event) => {
    if (!finePointer || reducedMotion || root.dataset.state !== 'locked') return;
    const rect = root.getBoundingClientRect();
    targetPointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    targetPointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
  };

  const onPointerEnter = () => {
    if (finePointer && !reducedMotion && root.dataset.state === 'locked') targetHover = 1;
  };

  const onPointerLeave = () => {
    targetPointerX = 0;
    targetPointerY = 0;
    targetHover = 0;
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      stopRendering();
      timeline?.pause();
    } else if (visible) {
      timeline?.resume();
      startRendering();
    }
  };

  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);

  intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) {
      timeline?.resume();
      startRendering();
    } else {
      timeline?.pause();
      stopRendering();
    }
  }, { threshold: 0.05 });
  intersectionObserver.observe(root);

  if (finePointer && !reducedMotion) {
    root.addEventListener('pointermove', onPointerMove, { passive: true });
    root.addEventListener('pointerenter', onPointerEnter, { passive: true });
    root.addEventListener('pointerleave', onPointerLeave, { passive: true });
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  root.classList.add('is-webgl-ready');
  resize();
  if (reducedMotion) render();
  else startRendering();

  return () => {
    if (disposed) return;
    disposed = true;
    stopRendering();
    timeline?.kill();
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();
    root.removeEventListener('pointermove', onPointerMove);
    root.removeEventListener('pointerenter', onPointerEnter);
    root.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    scene.environment = null;
    environment.dispose();
    environmentSource.dispose();
    pmrem.dispose();
    disposeAssembly(assembly.world, [...textures, portraitTexture].filter(Boolean));
    renderer.renderLists.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    root.classList.remove('is-webgl-ready', 'is-portrait-ready');
    root.dataset.state = 'idle';
  };
}
