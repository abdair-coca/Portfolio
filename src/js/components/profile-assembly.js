const noop = () => {};

/**
 * Initializes the hero portrait assembly sequence and its restrained idle state.
 * The initializer is idempotent and returns a cleanup function for Astro swaps.
 */
export function initProfileAssembly(root = document.querySelector('[data-profile-assembly]')) {
  if (!root) return noop;
  if (root.__profileAssemblyCleanup) return root.__profileAssemblyCleanup;

  const gsap = window.gsap;
  if (!gsap) {
    root.dataset.state = 'locked';
    return noop;
  }

  const stage = root.querySelector('.profile-assembly__stage');
  const core = root.querySelector('[data-assembly-piece="core"]');
  const arcs = root.querySelector('[data-assembly-piece="arcs"]');
  const leftClamp = root.querySelector('[data-assembly-piece="left-clamp"]');
  const topRail = root.querySelector('[data-assembly-piece="top-rail"]');
  const rightModule = root.querySelector('[data-assembly-piece="right-module"]');
  const bottomLock = root.querySelector('[data-assembly-piece="bottom-lock"]');
  const guides = root.querySelector('[data-assembly-guides]');
  const guidePaths = Array.from(root.querySelectorAll('[data-assembly-guide-path]'));
  const portrait = root.querySelector('[data-assembly-portrait]');
  const lockFlash = root.querySelector('[data-assembly-lock-flash]');
  const primaryPieces = [leftClamp, topRail, rightModule, bottomLock].filter(Boolean);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const mobile = window.matchMedia('(max-width: 767px)').matches;

  let timeline = null;
  let observer = null;
  let pointerFrame = 0;
  let pointerX = 0;
  let pointerY = 0;
  let cleaned = false;

  const context = gsap.context(() => {
    if (reducedMotion) {
      root.dataset.state = 'locked';
      gsap.set([core, arcs, ...primaryPieces, portrait].filter(Boolean), {
        autoAlpha: 1,
        x: 0,
        y: 0,
        rotation: 0,
        scale: 1
      });
      gsap.set(guides, { autoAlpha: 0.1 });
      gsap.set(lockFlash, { autoAlpha: 0 });
      return;
    }

    root.dataset.state = 'assembling';

    guidePaths.forEach((path) => {
      const length = path.getTotalLength();
      gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });
    });

    gsap.set(core, { autoAlpha: 0, scale: 0.94 });
    gsap.set(arcs, { autoAlpha: 0, scale: 0.975, transformOrigin: '50% 50%' });
    gsap.set(guides, { autoAlpha: 0 });
    gsap.set(leftClamp, { autoAlpha: 0, x: -88, rotation: -1.5 });
    gsap.set(topRail, { autoAlpha: 0, y: -64 });
    gsap.set(rightModule, { autoAlpha: 0, x: 96, rotation: 1.8 });
    gsap.set(bottomLock, { autoAlpha: 0, y: 54 });
    gsap.set(portrait, { autoAlpha: 0, scale: 1.07 });
    gsap.set(lockFlash, { autoAlpha: 0, scale: 0.94 });

    timeline = gsap.timeline({
      defaults: { overwrite: 'auto' },
      onComplete: () => {
        root.dataset.state = 'locked';
      }
    });

    timeline
      .to(core, {
        autoAlpha: 1,
        scale: 1,
        duration: 0.18,
        ease: 'power2.out'
      }, 0)
      .to(guides, {
        autoAlpha: 0.8,
        duration: 0.24,
        ease: 'power2.out'
      }, 0.12)
      .to(guidePaths, {
        strokeDashoffset: 0,
        duration: 0.45,
        stagger: 0.025,
        ease: 'power2.out'
      }, 0.12)
      .to(arcs, {
        autoAlpha: 1,
        scale: 1,
        duration: 0.52,
        ease: 'power3.out'
      }, 0.18)
      .to(leftClamp, {
        autoAlpha: 1,
        x: 4,
        rotation: 0,
        duration: 0.54,
        ease: 'expo.out'
      }, 0.35)
      .to(leftClamp, {
        x: 0,
        duration: 0.11,
        ease: 'power2.inOut'
      }, 0.89)
      .to(topRail, {
        autoAlpha: 1,
        y: 4,
        duration: 0.5,
        ease: 'power3.out'
      }, 0.75)
      .to(topRail, {
        y: 0,
        duration: 0.1,
        ease: 'power2.inOut'
      }, 1.25)
      .to(rightModule, {
        autoAlpha: 1,
        x: -5,
        rotation: 0,
        duration: 0.62,
        ease: 'expo.out'
      }, 1.1)
      .to(rightModule, {
        x: 0,
        duration: 0.12,
        ease: 'power2.inOut'
      }, 1.72)
      .to(bottomLock, {
        autoAlpha: 1,
        y: -4,
        duration: 0.45,
        ease: 'power3.out'
      }, 1.55)
      .to(bottomLock, {
        y: 0,
        duration: 0.1,
        ease: 'power2.inOut'
      }, 2)
      .to(primaryPieces, {
        x: '+=1',
        y: '-=1',
        duration: 0.12,
        ease: 'power2.inOut'
      }, 2.05)
      .to(primaryPieces, {
        x: 0,
        y: 0,
        duration: 0.13,
        ease: 'power2.inOut'
      }, 2.17)
      .to(lockFlash, {
        autoAlpha: 0.78,
        scale: 1.02,
        duration: 0.11,
        ease: 'power2.out'
      }, 2.2)
      .to(core, {
        x: 1.5,
        duration: 0.055,
        repeat: 1,
        yoyo: true,
        ease: 'none'
      }, 2.2)
      .to(lockFlash, {
        autoAlpha: 0,
        scale: 1.06,
        duration: 0.22,
        ease: 'power2.out'
      }, 2.31)
      .to(portrait, {
        autoAlpha: 1,
        scale: 1.025,
        duration: 0.6,
        ease: 'power3.out'
      }, 2.3)
      .to(guides, {
        autoAlpha: 0.12,
        duration: 0.4,
        ease: 'power2.out'
      }, 2.75);

    if (mobile) timeline.timeScale(1.3);
  }, root);

  const updatePointer = () => {
    pointerFrame = 0;
    if (!stage || root.dataset.state !== 'locked') return;

    gsap.to(stage, {
      x: pointerX * 2.5,
      y: pointerY * 2,
      rotationY: pointerX * 0.55,
      rotationX: pointerY * -0.45,
      duration: 0.48,
      ease: 'power2.out',
      overwrite: 'auto'
    });
  };

  const onPointerMove = (event) => {
    if (!finePointer || reducedMotion) return;
    const rect = root.getBoundingClientRect();
    pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    pointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    if (!pointerFrame) pointerFrame = requestAnimationFrame(updatePointer);
  };

  const onPointerLeave = () => {
    pointerX = 0;
    pointerY = 0;
    if (pointerFrame) cancelAnimationFrame(pointerFrame);
    pointerFrame = 0;

    if (stage && !reducedMotion) {
      gsap.to(stage, {
        x: 0,
        y: 0,
        rotationX: 0,
        rotationY: 0,
        duration: 0.6,
        ease: 'power3.out',
        overwrite: 'auto'
      });
    }
  };

  if (finePointer && !reducedMotion) {
    root.addEventListener('pointermove', onPointerMove, { passive: true });
    root.addEventListener('pointerleave', onPointerLeave);
  }

  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => {
      root.classList.toggle('is-visible', entry.isIntersecting);
    }, { threshold: 0.12 });
    observer.observe(root);
  } else {
    root.classList.add('is-visible');
  }

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    timeline?.kill();
    observer?.disconnect();
    if (pointerFrame) cancelAnimationFrame(pointerFrame);
    root.removeEventListener('pointermove', onPointerMove);
    root.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('astro:before-swap', cleanup);
    context.revert();
    root.classList.remove('is-visible');
    root.dataset.state = 'idle';
    delete root.__profileAssemblyCleanup;
  };

  root.__profileAssemblyCleanup = cleanup;
  document.addEventListener('astro:before-swap', cleanup, { once: true });
  return cleanup;
}
