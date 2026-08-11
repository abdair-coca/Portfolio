import { createProfileAssemblyScene } from './profile-assembly/scene.js';

const noop = () => {};

/**
 * Creates the isolated Three.js portrait mechanism once per Astro page mount.
 * Returns a complete cleanup function for navigation and hot reload.
 */
export function initProfileAssembly(root = document.querySelector('[data-profile-assembly]')) {
  if (!root) return noop;
  if (root.__profileAssemblyCleanup) return root.__profileAssemblyCleanup;

  let destroyScene = noop;
  try {
    destroyScene = createProfileAssemblyScene(root);
  } catch (error) {
    root.dataset.state = 'locked';
    root.classList.add('is-webgl-unavailable');
    console.warn('Profile assembly WebGL fallback active.', error);
  }

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    destroyScene();
    document.removeEventListener('astro:before-swap', cleanup);
    delete root.__profileAssemblyCleanup;
  };

  root.__profileAssemblyCleanup = cleanup;
  document.addEventListener('astro:before-swap', cleanup, { once: true });
  return cleanup;
}
