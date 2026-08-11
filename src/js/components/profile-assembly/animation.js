function rememberHome(object) {
  return object ? {
    position: object.position.clone(),
    rotation: object.rotation.clone(),
    scale: object.scale.clone()
  } : null;
}

function restore(object, home) {
  if (!object || !home) return;
  object.position.copy(home.position);
  object.rotation.copy(home.rotation);
  object.scale.copy(home.scale);
  object.visible = true;
}

export function createAssemblyTimeline({
  gsap,
  root,
  pieces,
  portraitMaterial,
  glassMaterial,
  emissiveMaterials,
  phase,
  interfaceLabel,
  quality,
  reducedMotion,
  render,
  onLocked
}) {
  const moduleHomes = {
    leftClamp: rememberHome(pieces.leftClamp),
    topRail: rememberHome(pieces.topRail),
    rightModule: rememberHome(pieces.rightModule),
    bottomLock: rememberHome(pieces.bottomLock)
  };
  const ringHomes = pieces.innerRings.map(rememberHome);
  const arcHomes = pieces.outerArcs.map(rememberHome);
  const shutterHomes = pieces.shutters.map(rememberHome);
  const baseCyan = emissiveMaterials[0].emissiveIntensity;
  const baseAmber = emissiveMaterials[1].emissiveIntensity;
  const phaseValue = phase?.querySelector('[data-assembly-phase-value]');
  const setPhase = (value) => { if (phaseValue) phaseValue.textContent = value; };

  const setFinalState = () => {
    Object.entries(moduleHomes).forEach(([name, home]) => restore(pieces[name], home));
    pieces.innerRings.forEach((ring, index) => restore(ring, ringHomes[index]));
    pieces.outerArcs.forEach((arc, index) => restore(arc, arcHomes[index]));
    pieces.shutters.forEach((shutter, index) => {
      restore(shutter, shutterHomes[index]);
      shutter.visible = false;
    });
    portraitMaterial.opacity = 1;
    glassMaterial.opacity = 0.09;
    emissiveMaterials[0].emissiveIntensity = baseCyan;
    emissiveMaterials[1].emissiveIntensity = baseAmber;
    root.classList.add('is-portrait-revealed');
    root.dataset.state = 'locked';
    setPhase('Locked');
    if (interfaceLabel && quality !== 'low') gsap.set(interfaceLabel, { autoAlpha: 1, scale: 1 });
    render();
    onLocked?.();
  };

  if (reducedMotion) {
    setFinalState();
    return { timeline: null, play: setFinalState, setFinalState };
  }

  root.dataset.state = 'ready';
  root.classList.remove('is-portrait-revealed');
  setPhase('Standby');
  portraitMaterial.opacity = 0;
  glassMaterial.opacity = 0.035;
  if (interfaceLabel) gsap.set(interfaceLabel, { autoAlpha: 0, scale: 0.98 });

  pieces.innerRings.forEach((ring, index) => {
    ring.position.z = ringHomes[index].position.z - 0.42 - index * 0.08;
    ring.rotation.z = ringHomes[index].rotation.z + (index % 2 ? -0.31 : 0.28);
  });
  pieces.outerArcs.forEach((arc, index) => {
    const angle = arcHomes[index].rotation.z + index * 0.72;
    const offset = 0.22 + index * 0.025;
    arc.position.x = arcHomes[index].position.x + Math.cos(angle) * offset;
    arc.position.y = arcHomes[index].position.y + Math.sin(angle) * offset;
    arc.position.z = arcHomes[index].position.z - 0.34 - index * 0.04;
    arc.rotation.z = arcHomes[index].rotation.z + (index % 2 ? -0.36 : 0.31);
  });
  if (pieces.leftClamp) {
    pieces.leftClamp.position.x -= 0.92;
    pieces.leftClamp.rotation.z -= 0.035;
  }
  if (pieces.topRail) pieces.topRail.position.y += 0.88;
  if (pieces.rightModule) {
    pieces.rightModule.position.x += 0.96;
    pieces.rightModule.rotation.z += 0.025;
  }
  if (pieces.bottomLock) pieces.bottomLock.position.y -= 0.82;
  render();

  const timeline = gsap.timeline({
    paused: true,
    defaults: { overwrite: 'auto' },
    onStart: () => {
      root.dataset.state = 'assembling';
      setPhase('Assembly');
    },
    onUpdate: render,
    onComplete: setFinalState
  });

  pieces.innerRings.forEach((ring, index) => {
    timeline.to(ring.position, { z: ringHomes[index].position.z, duration: 0.48, ease: 'power4.out' }, 0.1 + index * 0.035);
    timeline.to(ring.rotation, { z: ringHomes[index].rotation.z, duration: 0.55, ease: 'power4.out' }, 0.1 + index * 0.035);
  });
  pieces.outerArcs.forEach((arc, index) => {
    timeline.to(arc.position, {
      x: arcHomes[index].position.x,
      y: arcHomes[index].position.y,
      z: arcHomes[index].position.z,
      duration: 0.58,
      ease: 'power4.out'
    }, 0.25 + index * 0.045);
    timeline.to(arc.rotation, {
      z: arcHomes[index].rotation.z,
      duration: 0.64,
      ease: 'power4.out'
    }, 0.25 + index * 0.045);
  });

  if (pieces.leftClamp) {
    timeline.to(pieces.leftClamp.position, { x: moduleHomes.leftClamp.position.x + 0.055, duration: 0.43, ease: 'power4.out' }, 0.45);
    timeline.to(pieces.leftClamp.rotation, { z: moduleHomes.leftClamp.rotation.z, duration: 0.38, ease: 'power3.out' }, 0.45);
    timeline.to(pieces.leftClamp.position, { x: moduleHomes.leftClamp.position.x, duration: 0.13, ease: 'power2.inOut' }, 0.88);
  }
  if (pieces.topRail) {
    timeline.to(pieces.topRail.position, { y: moduleHomes.topRail.position.y - 0.035, duration: 0.46, ease: 'power4.out' }, 0.55);
    timeline.to(pieces.topRail.position, { y: moduleHomes.topRail.position.y, duration: 0.12, ease: 'power2.inOut' }, 1.01);
  }
  if (pieces.rightModule) {
    timeline.to(pieces.rightModule.position, { x: moduleHomes.rightModule.position.x - 0.045, duration: 0.5, ease: 'power4.out' }, 0.7);
    timeline.to(pieces.rightModule.rotation, { z: moduleHomes.rightModule.rotation.z, duration: 0.46, ease: 'power3.out' }, 0.7);
    timeline.to(pieces.rightModule.position, { x: moduleHomes.rightModule.position.x, duration: 0.13, ease: 'power2.inOut' }, 1.2);
  }
  if (pieces.bottomLock) {
    timeline.to(pieces.bottomLock.position, { y: moduleHomes.bottomLock.position.y + 0.04, duration: 0.43, ease: 'power4.out' }, 0.85);
    timeline.to(pieces.bottomLock.position, { y: moduleHomes.bottomLock.position.y, duration: 0.12, ease: 'power2.inOut' }, 1.28);
  }

  timeline.call(() => setPhase('Aligning'), [], 0.95);
  timeline.to(pieces.outerArcs.map((arc) => arc.rotation), {
    z: (index) => arcHomes[index].rotation.z + (index % 2 ? -0.012 : 0.012),
    duration: 0.09,
    yoyo: true,
    repeat: 1,
    ease: 'power2.inOut'
  }, 1.25);

  if (pieces.shutters.length) {
    pieces.shutters.forEach((shutter, index) => {
      const direction = index * Math.PI / 2 + Math.PI / 4;
      timeline.to(shutter.position, {
        x: Math.cos(direction) * 0.34,
        y: Math.sin(direction) * 0.34,
        duration: 0.28,
        ease: 'power3.inOut'
      }, 1.35);
      timeline.to(shutter.rotation, {
        z: shutterHomes[index].rotation.z + (index % 2 ? -0.16 : 0.16),
        duration: 0.28,
        ease: 'power3.inOut'
      }, 1.35);
    });
    timeline.call(() => pieces.shutters.forEach((shutter) => { shutter.visible = false; }), [], 1.63);
  }

  timeline.call(() => {
    root.classList.add('is-portrait-revealed');
    setPhase('Locking');
  }, [], 1.42);
  timeline.to(portraitMaterial, { opacity: 1, duration: 0.24, ease: 'power2.out' }, 1.45);
  timeline.to(glassMaterial, { opacity: 0.09, duration: 0.22, ease: 'power2.out' }, 1.48);
  timeline.to(emissiveMaterials, { emissiveIntensity: 2.65, duration: 0.08, ease: 'power2.out' }, 1.6);
  timeline.to(emissiveMaterials, {
    emissiveIntensity: (index) => index === 0 ? baseCyan : baseAmber,
    duration: 0.23,
    ease: 'power2.out'
  }, 1.68);
  timeline.to(pieces.core.position, { z: '+=0.018', duration: 0.055, yoyo: true, repeat: 1, ease: 'none' }, 1.82);
  timeline.to({}, { duration: quality === 'low' ? 0.08 : 0.2 }, 1.92);

  const play = () => timeline.play(0);
  return { timeline, play, setFinalState };
}
