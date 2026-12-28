// Real-time 4-buffer WebGL2 Crayon-on-Paper deferred renderer adapted for 60 FPS racing.
import { T, pi, sin, cos, v, lerp, makeRng } from './math.js';
import { waxTexture } from './wax.js';

export { T, pi, sin, cos, v, lerp };
export const rand = makeRng(72653);

export const kind = Object.freeze({
  wax: 0,
  stone: 1,
  porcelain: 2,
  water: 3,
  ink: 4,
  enamel: 5,
  earth: 6,
  bark: 7,
  petal: 8,
  wood: 9,
  asphalt: 10,
});

export function rgb(col) {
  if (!/^#?[0-9a-fA-F]{6}$/.test(col)) throw Error('Use six hex digits per colour: ' + col);
  const n = parseInt(col.replace('#', ''), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export async function createInkEngine(canvas) {
  const load = async rel => {
    const r = await fetch(new URL(rel, import.meta.url));
    if (!r.ok) throw Error('Failed to load shader: ' + rel);
    return r.text();
  };

  const [poseVert, poseFrag, pencilFrag, transVert, transFrag] = await Promise.all([
    load('./shaders/pose.vert'),
    load('./shaders/pose.frag'),
    load('./shaders/pencil.frag'),
    load('./shaders/translucent.vert'),
    load('./shaders/translucent.frag'),
  ]);

  const gl = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  });

  const ctx = gl.getContext();
  if (!ctx.getExtension('EXT_color_buffer_float') || ctx.getParameter(ctx.MAX_DRAW_BUFFERS) < 4) {
    throw Error('WebGL2 requires EXT_color_buffer_float and at least 4 draw buffers.');
  }

  gl.setClearColor(0, 0);
  gl.sortObjects = false;

  const scene = new T.Scene();
  const overlayScene = new T.Scene();
  const camera = new T.PerspectiveCamera(46, 16 / 9, 0.25, 2800);

  const shadowSize = 2048;
  const shadowSpan = 48;
  const lightCam = new T.OrthographicCamera(-shadowSpan, shadowSpan, shadowSpan, -shadowSpan, 0.5, 220);
  const shadow = new T.WebGLRenderTarget(shadowSize, shadowSize, {
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    depthTexture: new T.DepthTexture(shadowSize, shadowSize, T.UnsignedIntType),
  });

  const depthMat = new T.MeshDepthMaterial({ side: T.DoubleSide });
  depthMat.colorWrite = false;

  const carContacts = Array.from({ length: 6 }, () => new T.Vector4(0, -100, 0, 0));

  const uni = {
    lightDir: { value: v(-0.46, 0.88, 0.44).normalize() },
    carContacts: { value: carContacts },
    headlightPos: { value: new T.Vector4(0, -100, 0, 0) },
    headlightDir: { value: new T.Vector4(0, 0, -1, 0) },
    shadows: { value: shadow.depthTexture },
    light: { value: new T.Matrix4() },
    clock: { value: 0 },
    nightGlow: { value: 0 },
    wetness: { value: 0 },
    lens: { value: new T.Vector4(1280, 12, 1, 1) },
  };

  let target = null;
  let W = 1280;
  let H = 720;
  let dprScale = 1;
  let qualityScale = 1.0;

  const postUniforms = {
    ...uni,
    viewport: { value: new T.Vector2(W, H) },
    paperTint: { value: v(...rgb('f4ead5')) },
    penTint: { value: v(...rgb('423134')) },
    zenithTint: { value: v(...rgb('7cb2cf')) },
    midSkyTint: { value: v(...rgb('b9d9e4')) },
    horizonTint: { value: v(...rgb('f7e8cc')) },
    sunGlowTint: { value: v(...rgb('fff0b8')) },
    sunDiscTint: { value: v(...rgb('fff6cf')) },
    cloudLitTint: { value: v(...rgb('fffaf0')) },
    cloudShadeTint: { value: v(...rgb('8da8c9')) },
    worldTint: { value: v(...rgb('fffaf0')) },
    shadowTint: { value: v(...rgb('95a0b8')) },
    camRight: { value: v(1, 0, 0) },
    camUp: { value: v(0, 1, 0) },
    camFwd: { value: v(0, 0, -1) },
    camLens: { value: new T.Vector2(Math.tan((pi * 44) / 360), 16 / 9) },
    presence: { value: 0.70 },
    celestialMode: { value: 1.0 },
    sunRadius: { value: 0.048 },
    godRayStrength: { value: 0.25 },
    inkScale: { value: 1.0 },
    waxField: { value: waxTexture(512) },
    base: { value: null },
    details: { value: null },
    lines: { value: null },
    fibre: { value: null },
  };

  const layout = { glslVersion: T.GLSL3, side: T.DoubleSide };
  const material = new T.ShaderMaterial({
    ...layout,
    uniforms: uni,
    vertexShader: poseVert,
    fragmentShader: poseFrag,
  });

  const postMat = new T.ShaderMaterial({
    ...layout,
    uniforms: postUniforms,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: pencilFrag,
    depthTest: false,
    depthWrite: false,
  });

  const plateScene = new T.Scene();
  const plateCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const plate = new T.Mesh(new T.PlaneGeometry(2, 2), postMat);
  plate.frustumCulled = false;
  plateScene.add(plate);

  // Semi-transparent crayon overlay material factory (shares live G-buffer lines/wax uniforms, supports per-VFX opacity, glow & color!)
  function createTranslucentMat({ opacity = 0.60, glow = 0.12, col = null, additive = false } = {}) {
    const uniforms = {
      lines: postUniforms.lines,
      waxField: postUniforms.waxField,
      viewport: postUniforms.viewport,
      lightDir: uni.lightDir,
      penTint: postUniforms.penTint,
      uOpacity: { value: opacity },
      uGlow: { value: glow },
      uUseUniformCol: { value: col ? 1.0 : 0.0 },
      uTint: { value: new T.Vector3(1, 0.9, 0.4) },
      uTone: { value: new T.Vector3(0.85, 0.5, 0.15) },
    };
    const mat = new T.ShaderMaterial({
      glslVersion: T.GLSL3,
      side: T.DoubleSide,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
      uniforms,
      vertexShader: transVert,
      fragmentShader: transFrag,
    });
    mat.setColors = colPair => {
      const [a, b] = colPair.split('/');
      const c = rgb(a);
      const s = b ? rgb(b) : c.map(x => x * 0.72);
      uniforms.uTint.value.set(c[0], c[1], c[2]);
      uniforms.uTone.value.set(s[0], s[1], s[2]);
      uniforms.uUseUniformCol.value = 1.0;
    };
    if (col) mat.setColors(col);
    return mat;
  }

  const translucentMat = createTranslucentMat({ opacity: 0.60, glow: 0.14 });

  function resize(cssW, cssH, qScale = qualityScale) {
    qualityScale = qScale;
    const rawDpr = Math.min(window.devicePixelRatio || 1, 1.5) * qualityScale;
    W = Math.max(320, Math.round(cssW * rawDpr));
    H = Math.max(240, Math.round(cssH * rawDpr));
    dprScale = Math.min(W, H) / 1080;

    gl.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();

    if (target) target.dispose();
    const nearest = T.NearestFilter;
    target = new T.WebGLRenderTarget(W, H, {
      count: 4,
      type: T.HalfFloatType,
      minFilter: nearest,
      magFilter: nearest,
    });
    target.textures[0].type = T.UnsignedByteType;
    target.textures[2].type = T.FloatType;

    postUniforms.viewport.value.set(W, H);
    postUniforms.base.value = target.textures[0];
    postUniforms.details.value = target.textures[1];
    postUniforms.lines.value = target.textures[2];
    postUniforms.fibre.value = target.textures[3];
    uni.lens.value.set(W, 12, 2 * Math.tan((pi * camera.fov) / 360), dprScale);
  }

  function style({
    paper = 'f4ead5',
    pen = '423134',
    zenith = '7cb2cf',
    midSky = 'b9d9e4',
    horizonGlow = 'f7e8cc',
    sunGlow = 'fff0b8',
    sunDisc = 'fff6cf',
    cloudLit = 'fffaf0',
    cloudShade = '8da8c9',
    worldTint = 'fffaf0',
    shadowTint = '95a0b8',
    haze = 0.70,
    nightGlow = 0.0,
    wetness = 0.0,
    celestialMode = 1,
    sunRadius = 0.048,
    godRayStrength = 0.24,
    sun = v(-0.42, 0.44, -0.79),
  } = {}) {
    postUniforms.paperTint.value.fromArray(rgb(paper));
    postUniforms.penTint.value.fromArray(rgb(pen));
    postUniforms.zenithTint.value.fromArray(rgb(zenith));
    postUniforms.midSkyTint.value.fromArray(rgb(midSky));
    postUniforms.horizonTint.value.fromArray(rgb(horizonGlow));
    postUniforms.sunGlowTint.value.fromArray(rgb(sunGlow));
    postUniforms.sunDiscTint.value.fromArray(rgb(sunDisc));
    postUniforms.cloudLitTint.value.fromArray(rgb(cloudLit));
    postUniforms.cloudShadeTint.value.fromArray(rgb(cloudShade));
    postUniforms.worldTint.value.fromArray(rgb(worldTint));
    postUniforms.shadowTint.value.fromArray(rgb(shadowTint));
    postUniforms.presence.value = haze;
    postUniforms.celestialMode.value = celestialMode;
    postUniforms.sunRadius.value = sunRadius;
    postUniforms.godRayStrength.value = godRayStrength;
    uni.nightGlow.value = nightGlow;
    uni.wetness.value = wetness;
    uni.lightDir.value.copy(sun).normalize();
    updateSunTarget(v(0, 0, 0));
  }

  function setOutlineScale(scale) {
    postUniforms.inkScale.value = scale;
  }

  // Snap shadow frustum to shadow-texel grid around focus point so shadows stay sharp and shimmer-free.
  const _lightCenter = v();
  const _lightRight = v();
  const _lightUp = v();
  const _worldUp = v(0, 1, 0);

  function updateSunTarget(centre) {
    const dir = uni.lightDir.value;
    _lightRight.crossVectors(_worldUp, dir).normalize();
    _lightUp.crossVectors(dir, _lightRight).normalize();

    const texelWorld = (shadowSpan * 2) / shadowSize;
    const rx = Math.round(centre.dot(_lightRight) / texelWorld) * texelWorld;
    const ry = Math.round(centre.dot(_lightUp) / texelWorld) * texelWorld;
    const rz = centre.dot(dir);

    _lightCenter
      .set(0, 0, 0)
      .addScaledVector(_lightRight, rx)
      .addScaledVector(_lightUp, ry)
      .addScaledVector(dir, rz);

    lightCam.position.copy(_lightCenter).addScaledVector(dir, shadowSpan * 1.9);
    lightCam.lookAt(_lightCenter);
    lightCam.updateProjectionMatrix();
    lightCam.updateMatrixWorld();
    uni.light.value.multiplyMatrices(lightCam.projectionMatrix, lightCam.matrixWorldInverse);
  }

  function setCameraLook(pos, targetPos, fov = 44, roll = 0) {
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.position.copy(pos);
    camera.lookAt(targetPos);
    if (roll !== 0) camera.rotateZ(roll);
    camera.updateMatrixWorld();
    const dist = pos.distanceTo(targetPos);
    const tanHalf = Math.tan((pi * camera.fov) / 360);
    uni.lens.value.set(W, dist, 2 * tanHalf, dprScale);

    // Extract camera basis vectors for exact ray-based horizon atmosphere & sun/moon disc!
    const m = camera.matrixWorld.elements;
    postUniforms.camRight.value.set(m[0], m[1], m[2]).normalize();
    postUniforms.camUp.value.set(m[4], m[5], m[6]).normalize();
    postUniforms.camFwd.value.set(-m[8], -m[9], -m[10]).normalize();
    postUniforms.camLens.value.set(tanHalf, W / H);
  }

  function setCarContact(index, pos, radius) {
    if (index < 0 || index >= 6) return;
    carContacts[index].set(pos.x, pos.y, pos.z, radius);
  }

  function setHeadlight(pos, dirX, dirZ, strength = 0) {
    uni.headlightPos.value.set(pos.x, pos.y + 0.9, pos.z, strength);
    uni.headlightDir.value.set(dirX, 0, dirZ, 0);
  }

  function render(t) {
    uni.clock.value = t;
    scene.updateMatrixWorld();
    overlayScene.updateMatrixWorld();

    scene.overrideMaterial = depthMat;
    gl.setRenderTarget(shadow);
    gl.render(scene, lightCam);
    scene.overrideMaterial = null;

    gl.setRenderTarget(target);
    gl.render(scene, camera);

    gl.setRenderTarget(null);
    gl.autoClear = true;
    gl.render(plateScene, plateCam);

    // Render semi-transparent Chromatic Star-Core pickups cleanly over the finished crayon print!
    if (overlayScene.children.length > 0) {
      gl.autoClear = false;
      gl.render(overlayScene, camera);
      gl.autoClear = true;
    }
  }

  // ---- Geometry builders with crayon attributes ----
  let nextId = 0;
  function allocId() {
    return ++nextId;
  }

  function group(parent = scene, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  function paint(geo, col, parent = scene, weight = 1, matKind = 0, explicitId = null, translucent = false) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) {
      geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    }
    const mat = translucent === true ? translucentMat : translucent ? translucent : material;
    const mesh = new T.Mesh(geo, mat);
    const [a, b] = col.split('/');
    const c = rgb(a);
    const s = b ? rgb(b) : c.map((x, i) => Math.min(x * 0.85, x * x * 0.79 + [0.14, 0.082, 0.11][i]));

    const count = geo.attributes.position.count;
    geo.setAttribute('anchor', new T.BufferAttribute(new Float32Array(count * 3), 3));
    const data = new Float32Array(count * 10);
    const key = explicitId !== null ? explicitId : ++nextId;
    const fields = [...c, ...s, Math.min(2.95, Math.max(0, weight)), matKind, 0, key];
    for (let i = 0; i < count; i++) data.set(fields, i * 10);

    const inter = new T.InterleavedBuffer(data, 10);
    geo.setAttribute('tint', new T.InterleavedBufferAttribute(inter, 3, 0));
    geo.setAttribute('tone', new T.InterleavedBufferAttribute(inter, 3, 3));
    geo.setAttribute('info', new T.InterleavedBufferAttribute(inter, 4, 6));

    if (parent) parent.add(mesh);
    return mesh;
  }

  // Paint a mesh with per-vertex tint & tone colors (for rich multi-biome crayon terrain: grass, white pavements, cobble & clay!)
  function paintBiome(geo, tintArr, toneArr, parent = scene, weight = 0.24, matKind = kind.earth, explicitId = null) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) {
      geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    }
    const mesh = new T.Mesh(geo, material);
    const count = geo.attributes.position.count;
    geo.setAttribute('anchor', new T.BufferAttribute(new Float32Array(count * 3), 3));
    const data = new Float32Array(count * 10);
    const key = explicitId !== null ? explicitId : ++nextId;
    const wClamped = Math.min(2.95, Math.max(0, weight));
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const base = i * 10;
      data[base + 0] = tintArr[i3 + 0];
      data[base + 1] = tintArr[i3 + 1];
      data[base + 2] = tintArr[i3 + 2];
      data[base + 3] = toneArr[i3 + 0];
      data[base + 4] = toneArr[i3 + 1];
      data[base + 5] = toneArr[i3 + 2];
      data[base + 6] = wClamped;
      data[base + 7] = matKind;
      data[base + 8] = 0;
      data[base + 9] = key;
    }
    const inter = new T.InterleavedBuffer(data, 10);
    geo.setAttribute('tint', new T.InterleavedBufferAttribute(inter, 3, 0));
    geo.setAttribute('tone', new T.InterleavedBufferAttribute(inter, 3, 3));
    geo.setAttribute('info', new T.InterleavedBufferAttribute(inter, 4, 6));
    if (parent) parent.add(mesh);
    return mesh;
  }

  function box(p, col, x, y, z, w, h, d, pen = 0.9, matKind = 0, id = null, translucent = false) {
    const m = paint(new T.BoxGeometry(w, h, d), col, p, pen, matKind, id, translucent);
    m.position.set(x, y, z);
    return m;
  }

  function cyl(p, col, x, y, z, rTop, rBot, h, segs = 16, pen = 0.9, matKind = 0, id = null, translucent = false) {
    const m = paint(new T.CylinderGeometry(rTop, rBot, h, segs), col, p, pen, matKind, id, translucent);
    m.position.set(x, y, z);
    return m;
  }

  function oval(p, col, x, y, z, w, h = w, d = w, pen = 1, deform = null, matKind = 0, N = 0, id = null, translucent = false) {
    const n = N || (Math.max(w, h, d) > 0.5 ? 20 : 12);
    const geo = new T.SphereGeometry(1, n, Math.max(7, (n * 0.68) | 0));
    if (deform) {
      const ar = geo.attributes.position;
      const q = v();
      for (let i = 0; i < ar.count; i++) {
        q.fromBufferAttribute(ar, i);
        deform(q);
        ar.setXYZ(i, q.x, q.y, q.z);
      }
      geo.computeVertexNormals();
    }
    geo.scale(w, h, d);
    const m = paint(geo, col, p, pen, matKind, id, translucent);
    m.position.set(x, y, z);
    return m;
  }

  function lathe(p, col, x, y, z, profile, pen = 0.95, n = 18, matKind = 0, id = null) {
    const pts = profile.map(a => new T.Vector2(a[0], a[1]));
    const m = paint(new T.LatheGeometry(pts, n), col, p, pen, matKind, id);
    m.position.set(x, y, z);
    return m;
  }

  function geom(xyz, ix, uv = null) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    if (ix) g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  }

  // Merge static scenery groups into minimal draw calls for locked 60 FPS
  function join(g, frustumCulled = false) {
    g.updateWorldMatrix(true, true);
    const inv = g.matrixWorld.clone().invert();
    const items = [];
    g.traverse(o => {
      if (o.isMesh) items.push(o);
    });
    if (!items.length) return g;

    const N = items.reduce((n, o) => n + o.geometry.attributes.position.count, 0);
    const I = items.reduce((n, o) => n + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count), 0);

    const outGeo = new T.BufferGeometry();
    const ind = new Uint32Array(I);
    const names = { position: 3, normal: 3, tint: 3, tone: 3, info: 4, uv: 2, anchor: 3 };
    for (const key in names) {
      outGeo.setAttribute(key, new T.BufferAttribute(new Float32Array(N * names[key]), names[key]));
    }

    let at = 0;
    let it = 0;
    const mat = new T.Matrix4();

    for (const o of items) {
      const z = o.geometry;
      mat.multiplyMatrices(inv, o.matrixWorld);
      z.applyMatrix4(mat);
      const count = z.attributes.position.count;
      z.computeBoundingBox();
      const anchor = z.boundingBox.getCenter(v());
      for (let i = 0; i < count; i++) {
        z.attributes.anchor.setXYZ(i, anchor.x, anchor.y, anchor.z);
      }

      for (const key in names) {
        const att = z.attributes[key];
        if (!att) continue;
        const a = outGeo.attributes[key].array;
        const d = names[key];
        if (!att.isInterleavedBufferAttribute) {
          a.set(att.array, at * d);
        } else {
          for (let i = 0; i < count; i++) {
            for (let j = 0; j < d; j++) {
              a[(at + i) * d + j] = att.data.array[10 * i + att.offset + j];
            }
          }
        }
      }

      if (z.index) {
        for (let i = 0; i < z.index.count; i++) ind[it++] = z.index.array[i] + at;
      } else {
        for (let i = 0; i < count; i++) ind[it++] = i + at;
      }
      at += count;
      z.dispose();
    }

    outGeo.setIndex(new T.BufferAttribute(ind, 1));
    outGeo.computeBoundingSphere();
    g.clear();
    const merged = new T.Mesh(outGeo, material);
    merged.frustumCulled = frustumCulled;
    g.add(merged);
    return g;
  }

  style();
  resize(window.innerWidth, window.innerHeight, 1.0);

  return {
    gl,
    scene,
    overlayScene,
    camera,
    material,
    createTranslucentMat,
    kind,
    resize,
    style,
    setOutlineScale,
    updateSunTarget,
    setCameraLook,
    setCarContact,
    setHeadlight,
    render,
    allocId,
    group,
    paint,
    paintBiome,
    box,
    cyl,
    oval,
    lathe,
    geom,
    join,
    get size() {
      return { W, H, dpr: dprScale };
    },
  };
}
