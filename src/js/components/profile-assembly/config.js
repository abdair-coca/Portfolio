export const PROFILE_ASSEMBLY_CONFIG = Object.freeze({
  colors: Object.freeze({
    graphite: 0x303736,
    gunmetal: 0x48504c,
    machined: 0x797d76,
    anodized: 0x151c1d,
    cyan: 0x54d8ff,
    amber: 0xd6923d,
    glass: 0x78999d
  }),
  camera: Object.freeze({
    fov: 33,
    near: 0.1,
    far: 60,
    padding: Object.freeze({ high: 1.2, medium: 1.24, low: 1.3 })
  }),
  quality: Object.freeze({
    high: Object.freeze({ dpr: 1.5, torusSegments: 48, circleSegments: 64, bevelSegments: 2, shadows: true, environment: true }),
    medium: Object.freeze({ dpr: 1.25, torusSegments: 36, circleSegments: 48, bevelSegments: 2, shadows: false, environment: false }),
    low: Object.freeze({ dpr: 1, torusSegments: 24, circleSegments: 36, bevelSegments: 1, shadows: false, environment: false })
  }),
  motion: Object.freeze({
    maxRotationX: 1.5,
    maxRotationY: 2,
    layerFactors: Object.freeze({ rear: 0.12, core: 0.15, outer: 0.3, front: 0.4 }),
    hoverLift: 0.045
  })
});

export function selectAssemblyQuality() {
  const localDevelopment = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const forcedQuality = localDevelopment
    ? new URLSearchParams(window.location.search).get('assemblyQuality')
    : null;
  if (['high', 'medium', 'low'].includes(forcedQuality)) return forcedQuality;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = window.matchMedia('(max-width: 767px)').matches;
  const tablet = window.matchMedia('(max-width: 1199px)').matches;
  const memory = navigator.deviceMemory;
  const cores = navigator.hardwareConcurrency;
  const saveData = navigator.connection?.saveData === true;

  if (mobile || saveData || (memory && memory <= 4) || (cores && cores <= 4)) return 'low';
  if (tablet || (memory && memory <= 8)) return 'medium';
  return reducedMotion ? 'medium' : 'high';
}
