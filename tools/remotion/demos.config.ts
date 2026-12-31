import {Config} from '@remotion/cli/config';
import fs from 'node:fs';
import path from 'node:path';

// The shared three.js modules in demos/<name>/three import 'three' and
// 'three/addons/...' with bare specifiers. They live outside this package, so
// the bundler also looks for modules here (docs: /docs/config, overrideBundlerConfig).
Config.overrideBundlerConfig((config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    modules: [path.resolve(process.cwd(), 'node_modules'), 'node_modules'],
  },
}));

// three.js needs WebGL. Remotion's three.js documentation recommends the angle
// backend for local renders (/docs/three, "Note on server-side rendering");
// angle-egl reaches an NVIDIA GPU on Linux (/docs/gl-options), angle is the
// macOS backend, and swangle is the documented software renderer for machines
// without a GPU. gpu-check.sh says whether angle-egl reached the GPU.
// REMOTION_GL overrides all of this.
const checked = (() => {
  try {
    return fs.readFileSync(path.resolve(process.cwd(), 'node_modules/.remotion/gl-backend'), 'utf8').trim();
  } catch {
    return null;
  }
})();
const byPlatform = process.platform === 'linux' ? 'angle-egl' : process.platform === 'darwin' ? 'angle' : 'swangle';
Config.setChromiumOpenGlRenderer(
  process.env.REMOTION_GL ??
    (checked === 'null'
      ? process.platform === 'linux'
        ? 'swangle'
        : byPlatform
      : (checked ?? byPlatform)),
);