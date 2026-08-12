import { selectAssemblyQuality } from './profile-assembly/config.js';

const noop = () => {};

function waitForPortrait(image) {
  const loaded = image.complete && image.naturalWidth > 0
    ? Promise.resolve()
    : new Promise((resolve, reject) => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', () => reject(new Error('Portrait image failed to load')), { once: true });
      });
  return loaded.then(async () => {
    if (typeof image.decode === 'function') {
      try { await image.decode(); } catch { /* Decoded pixels may already be available. */ }
    }
    if (!image.naturalWidth) throw new Error('Portrait image unavailable');
    return image;
  });
}

function getAssemblyAssetMode() {
  if (!['localhost', '127.0.0.1'].includes(window.location.hostname)) return 'auto';
  const requested = new URLSearchParams(window.location.search).get('assemblyAssets');
  return ['auto', 'glb', 'procedural'].includes(requested) ? requested : 'auto';
}

/**
 * Loads and creates the isolated portrait mechanism once per Astro page mount.
 * Resolves with a complete cleanup function.
 */
export function initProfileAssembly(root = document.querySelector('[data-profile-assembly]')) {
  if (!root) return Promise.resolve(noop);
  if (root.__profileAssemblyPromise) return root.__profileAssemblyPromise;

  let experience = null;
  let cleaned = false;
  const startedAt = performance.now();
  root.dataset.state = 'loading';

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    experience?.cleanup();
    document.removeEventListener('astro:before-swap', cleanup);
    delete root.__profileAssemblyCleanup;
    delete root.__profileAssemblyPromise;
  };
  root.__profileAssemblyCleanup = cleanup;
  document.addEventListener('astro:before-swap', cleanup, { once: true });

  root.__profileAssemblyPromise = (async () => {
    try {
      const portrait = await waitForPortrait(root.querySelector('[data-assembly-portrait-source]'));
      if (cleaned || !root.isConnected) return cleanup;
      const quality = selectAssemblyQuality();
      root.dataset.quality = quality;
      const { createProfileAssemblyScene } = await import('./profile-assembly/scene.js');
      if (cleaned || !root.isConnected) return cleanup;
      experience = await createProfileAssemblyScene(
        root,
        portrait,
        quality,
        startedAt,
        { assetMode: getAssemblyAssetMode() }
      );
      experience.start();
    } catch (error) {
      if (!cleaned) {
        root.dataset.state = 'error';
        root.classList.add('is-webgl-unavailable');
        if (import.meta.env.DEV) console.warn('Profile assembly fallback active.', error);
      }
    }
    return cleanup;
  })();

  return root.__profileAssemblyPromise;
}
