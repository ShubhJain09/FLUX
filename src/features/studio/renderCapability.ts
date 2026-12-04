/**
 * Decides whether the 3D map can run usably. Measured on the production build: with a GPU the
 * map is interactive in ~0.85 s, but with software-rasterised WebGL (SwiftShader / llvmpipe, as
 * in headless browsers, VMs and GPU-blocklisted machines) MapLibre + deck.gl initialisation is a
 * single ~4.2 s main-thread task followed by ~590 ms per frame, which freezes the whole Studio.
 * Those environments get the schematic, which runs every calculation identically.
 * `?map=force` overrides the check for testing.
 */
export type MapCapability = { ok: true } | { ok: false; reason: string };

const SOFTWARE_RENDERERS = /swiftshader|llvmpipe|softpipe|software|basic render/i;

export function mapCapability(search = window.location.search): MapCapability {
  const forced = new URLSearchParams(search).get('map') === 'force';
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null;
  try {
    const canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
  } catch {
    gl = null;
  }
  if (!gl) return { ok: false, reason: 'WebGL is not available in this browser.' };
  if (forced) return { ok: true };
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (SOFTWARE_RENDERERS.test(renderer)) {
    return { ok: false, reason: 'only software WebGL is available, which is too slow for the 3D map' };
  }
  return { ok: true };
}
