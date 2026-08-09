/**
 * Background Initialization Script
 * Initializes the WebGL liquid gradient with the warm-gold hero palette
 */

function initBackgroundApp() {
  const container = document.getElementById('webgl-background');
  if (!container) return;

  if (window.gradientApp) {
    if (typeof window.gradientApp.destroy === 'function') {
      window.gradientApp.destroy();
    }
    window.gradientApp = null;
  }

  const app = new LiquidGradientApp(container);

  if (app.gradientBackground) {
    app.setColorScheme(6);
    // Keep the homepage background interactive, but prevent widgets from
    // swapping the hero into unrelated Spotify colors.
    app.lockColorPalette = true;
  }

  window.gradientApp = app;
}

window.initBackgroundApp = initBackgroundApp;
