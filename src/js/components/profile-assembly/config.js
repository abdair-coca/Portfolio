export const PROFILE_ASSEMBLY_CONFIG = Object.freeze({
  portraitUrl: '/assets/images/profile.png',
  colors: Object.freeze({
    graphite: 0x171a19,
    gunmetal: 0x2a2d2b,
    steel: 0x3f423e,
    blackMetal: 0x090d0d,
    cyan: 0x54d8ff,
    amber: 0xd6923d,
    warmWhite: 0x82796a,
    glass: 0x9cc6c8
  }),
  camera: Object.freeze({
    fov: 34,
    near: 0.1,
    far: 60,
    z: 10.2
  }),
  renderer: Object.freeze({
    desktopDpr: 1.7,
    tabletDpr: 1.45,
    mobileDpr: 1.2,
    exposure: 0.88
  }),
  motion: Object.freeze({
    maxRotationX: 1.35,
    maxRotationY: 1.85,
    idleArcSpeed: 0.006,
    hoverLift: 0.055
  })
});
