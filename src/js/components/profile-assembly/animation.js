function rememberHome(object) {
  return {
    position: object.position.clone(),
    rotation: object.rotation.clone(),
    scale: object.scale.clone()
  };
}

export function createAssemblyTimeline({
  gsap,
  root,
  pieces,
  portraitMaterial,
  glassMaterial,
  emissiveMaterials,
  labels,
  interfaceLabel,
  status,
  mobile = false,
  reducedMotion = false
}) {
  const home = Object.fromEntries(
    Object.entries(pieces).map(([name, object]) => [name, rememberHome(object)])
  );
  const activePieces = Object.values(pieces).filter((piece) => piece.visible);

  const setFinalState = () => {
    Object.entries(pieces).forEach(([name, object]) => {
      object.position.copy(home[name].position);
      object.rotation.copy(home[name].rotation);
      object.scale.copy(home[name].scale);
      object.visible = name !== 'rightModule' || !mobile;
    });
    portraitMaterial.opacity = 1;
    glassMaterial.opacity = 0.12;
    labels.forEach((label) => gsap.set(label, { autoAlpha: 1 }));
    gsap.set(interfaceLabel, { autoAlpha: mobile ? 0 : 1 });
    root.dataset.state = 'locked';
    if (status) status.textContent = 'Profile module locked';
  };

  if (reducedMotion) {
    setFinalState();
    return { timeline: null, setFinalState };
  }

  root.dataset.state = 'assembling';
  labels.forEach((label) => gsap.set(label, { autoAlpha: 0, y: 8 }));
  gsap.set(interfaceLabel, { autoAlpha: 0, scale: 0.96 });

  pieces.core.scale.setScalar(0.84);
  pieces.core.position.z = home.core.position.z - 0.55;
  pieces.segments.scale.setScalar(0.82);
  pieces.segments.rotation.z = -0.13;
  pieces.leftClamp.position.x = home.leftClamp.position.x - 4.2;
  pieces.leftClamp.rotation.z = -0.035;
  pieces.topRail.position.y = home.topRail.position.y + 3.7;
  pieces.rightModule.position.x = home.rightModule.position.x + 4.6;
  pieces.rightModule.rotation.z = 0.04;
  pieces.bottomLock.position.y = home.bottomLock.position.y - 3.6;
  portraitMaterial.opacity = 0;
  glassMaterial.opacity = 0;

  const timeline = gsap.timeline({
    defaults: { overwrite: 'auto' },
    onComplete: setFinalState
  });

  timeline
    .to(pieces.core.scale, {
      x: home.core.scale.x,
      y: home.core.scale.y,
      z: home.core.scale.z,
      duration: 0.42,
      ease: 'power4.out'
    }, 0)
    .to(pieces.core.position, {
      z: home.core.position.z,
      duration: 0.42,
      ease: 'power3.out'
    }, 0)
    .to(pieces.segments.scale, {
      x: home.segments.scale.x,
      y: home.segments.scale.y,
      z: home.segments.scale.z,
      duration: 0.68,
      ease: 'expo.out'
    }, 0.18)
    .to(pieces.segments.rotation, {
      z: 0.018,
      duration: 0.58,
      ease: 'power4.out'
    }, 0.18)
    .to(pieces.segments.rotation, {
      z: home.segments.rotation.z,
      duration: 0.16,
      ease: 'power2.inOut'
    }, 0.76)
    .to(pieces.leftClamp.position, {
      x: home.leftClamp.position.x + 0.11,
      duration: 0.62,
      ease: 'expo.out'
    }, 0.44)
    .to(pieces.leftClamp.rotation, {
      z: home.leftClamp.rotation.z,
      duration: 0.52,
      ease: 'power3.out'
    }, 0.44)
    .to(pieces.leftClamp.position, {
      x: home.leftClamp.position.x - 0.035,
      duration: 0.1,
      ease: 'power2.inOut'
    }, 1.06)
    .to(pieces.leftClamp.position, {
      x: home.leftClamp.position.x,
      duration: 0.09,
      ease: 'power2.out'
    }, 1.16)
    .to(pieces.topRail.position, {
      y: home.topRail.position.y - 0.09,
      duration: 0.58,
      ease: 'power4.out'
    }, 0.77)
    .to(pieces.topRail.position, {
      y: home.topRail.position.y + 0.025,
      duration: 0.11,
      ease: 'power2.inOut'
    }, 1.35)
    .to(pieces.topRail.position, {
      y: home.topRail.position.y,
      duration: 0.09,
      ease: 'power2.out'
    }, 1.46)
    .to(pieces.rightModule.position, {
      x: home.rightModule.position.x - 0.12,
      duration: 0.7,
      ease: 'expo.out'
    }, 1.02)
    .to(pieces.rightModule.rotation, {
      z: home.rightModule.rotation.z,
      duration: 0.58,
      ease: 'power3.out'
    }, 1.02)
    .to(pieces.rightModule.position, {
      x: home.rightModule.position.x + 0.035,
      duration: 0.12,
      ease: 'power2.inOut'
    }, 1.72)
    .to(pieces.rightModule.position, {
      x: home.rightModule.position.x,
      duration: 0.1,
      ease: 'power2.out'
    }, 1.84)
    .to(pieces.bottomLock.position, {
      y: home.bottomLock.position.y + 0.1,
      duration: 0.54,
      ease: 'power4.out'
    }, 1.42)
    .to(pieces.bottomLock.position, {
      y: home.bottomLock.position.y - 0.025,
      duration: 0.11,
      ease: 'power2.inOut'
    }, 1.96)
    .to(pieces.bottomLock.position, {
      y: home.bottomLock.position.y,
      duration: 0.09,
      ease: 'power2.out'
    }, 2.07)
    .to(activePieces.map((piece) => piece.position), {
      z: '+=0.025',
      duration: 0.075,
      yoyo: true,
      repeat: 1,
      ease: 'none'
    }, 2.16)
    .to(emissiveMaterials, {
      emissiveIntensity: 4.2,
      duration: 0.08,
      ease: 'power2.out'
    }, 2.18)
    .to(emissiveMaterials, {
      emissiveIntensity: (index) => index === 0 ? 2.15 : 2,
      duration: 0.22,
      ease: 'power2.out'
    }, 2.26)
    .to(portraitMaterial, {
      opacity: 1,
      duration: 0.52,
      ease: 'power3.out'
    }, 2.18)
    .to(glassMaterial, {
      opacity: 0.12,
      duration: 0.42,
      ease: 'power2.out'
    }, 2.32)
    .to(labels, {
      autoAlpha: 1,
      y: 0,
      duration: 0.38,
      stagger: 0.045,
      ease: 'power2.out'
    }, 2.2)
    .to(interfaceLabel, {
      autoAlpha: mobile ? 0 : 1,
      scale: 1,
      duration: 0.3,
      ease: 'power2.out'
    }, 2.42);

  if (mobile) timeline.timeScale(1.18);
  return { timeline, setFinalState };
}
