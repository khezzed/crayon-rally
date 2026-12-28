uniform vec3 lightDir;
uniform vec4 carContacts[6];
uniform vec4 headlightPos;
uniform vec4 headlightDir;
uniform float clock, nightGlow, wetness;
uniform sampler2D shadows;

in vec3 world, nor, pale, deep, coord;
flat in vec4 pen;
in vec4 sunUV;
in vec2 st;
in float dist;

layout(location = 0) out vec4 baseOut;
layout(location = 1) out vec4 pencilOut;
layout(location = 2) out vec4 outlineOut;
layout(location = 3) out vec4 fibreOut;

float shade() {
  vec3 p = sunUV.xyz * 0.5 + 0.5;
  if (any(lessThan(p, vec3(0.01))) || any(greaterThan(p, vec3(0.99)))) return 0.0;
  // Soft fade near the edges of the car-following shadow frustum so shadows never pop in.
  vec2 edgeDist = min(p.xy, 1.0 - p.xy);
  float edgeMask = smoothstep(0.01, 0.09, min(edgeDist.x, edgeDist.y));
  float strength = 0.0;
  for (int i = 0; i < 8; i++) {
    float angle = float(i) * 2.399963;
    vec2 displace = vec2(cos(angle), sin(angle)) * sqrt((float(i) + 0.42) / 8.0) * 3.1 / 2048.0;
    float z = texture(shadows, p.xy + displace).x;
    strength += smoothstep(0.0012, 0.0032, p.z - z);
  }
  return (strength / 8.0) * edgeMask;
}

void main() {
  vec3 n = normalize(nor);
  float f = dot(n, normalize(lightDir));
  float shadow = shade();
  float k = pen.y;

  float s = clamp(0.36 - 0.44 * f + 0.44 * shadow, 0.0, 1.0);
  float ground = st.x;
  float wet = 1.0;
  vec3 color = pale;
  vec3 dark = deep;

  // 1: Stone / distant hills & pebbles
  if (k == 1.0) {
    s = clamp(0.75 - n.y * 0.42 - 0.28 * f + 0.12 * sin(world.x * 0.14 + world.z * 0.11 + pen.w) + 0.32 * shadow, 0.0, 1.0);
  }
  // 2: Porcelain / bright cottages & stripes
  if (k == 2.0) {
    s = clamp(0.08 + 0.16 * (1.0 - max(0.0, n.y)) + 0.22 * (1.0 - max(0.0, f)) + 0.34 * shadow, 0.0, 1.0);
  }
  // 3: Water / coastal cove with sparkling crayon skips
  if (k == 3.0) {
    float wave = pow(abs(sin(world.x * 0.72 + world.z * 1.45 + clock * 1.65)), 7.0);
    float wave2 = pow(abs(sin(world.x * 1.35 - world.z * 0.65 + clock * 1.15)), 9.0);
    s = clamp(0.14 + 0.34 * shadow + 0.24 * wave, 0.0, 1.0);
    color = mix(color, vec3(0.95, 0.92, 0.84), 0.35 * wave2);
  }
  // 4: Ink / tires, grilles, dark mechanical details
  if (k == 4.0) {
    s = clamp(0.22 - 0.20 * f + 0.25 * shadow, 0.0, 1.0);
  }
  // 5: Enamel / bright headlights, glass tint, bunting accents
  if (k == 5.0) {
    s = clamp(0.20 - 0.28 * f + 0.28 * shadow, 0.0, 1.0);
  }
  // 6: Earth / meadow grass with rolling warm patches
  if (k == 6.0) {
    float rough = 0.45 * sin(0.17 * world.x + 0.08 * world.z)
                + 0.30 * sin(0.31 * world.x - 0.29 * world.z)
                + 0.25 * cos(0.49 * world.z + 0.19 * world.x);
    ground = 0.48 + 0.35 * rough;
    s = clamp(0.18 - 0.24 * f + 0.48 * shadow + 0.14 * rough, 0.0, 1.0);
  }
  // 7: Bark / tree trunks
  if (k == 7.0) {
    s = clamp(0.34 - 0.30 * f + 0.22 * sin(4.0 * coord.x + 1.1 * sin(2.1 * coord.y)) + 0.30 * shadow, 0.0, 1.0);
  }
  // 8: Petal / flowers, foliage tufts, pennants
  if (k == 8.0) {
    s = clamp(0.30 - 0.38 * f + 0.40 * shadow + 0.22 * pow(max(0.0, 1.0 - st.y), 2.0), 0.0, 1.0);
  }
  // 9: Wood / fences, gantry beams, grandstands
  if (k == 9.0) {
    float rim = pow(2.0 * abs(fract(st.y) - 0.5), 6.0);
    float seam = pow(2.0 * abs(fract(st.x) - 0.5), 10.0);
    s = clamp(0.22 + 0.10 * (0.5 + 0.5 * cos(pen.w * 43.13)) + 0.16 * seam + 0.26 * shadow + 0.22 * rim - 0.20 * f, 0.0, 1.0);
  }
  // 10: Asphalt / graphite crayon road with subtle racing tire grooves & rich rainy wet-road reflections
  if (k == 10.0) {
    float laneDist = min(abs(st.y - 0.28), abs(st.y - 0.72));
    float groove = smoothstep(0.12, 0.0, laneDist);
    float edgeWear = smoothstep(0.42, 0.50, abs(st.y - 0.5));
    float grainWave = 0.5 + 0.5 * sin(world.x * 0.55 + world.z * 0.47);
    ground = 0.45 + 0.25 * groove + 0.15 * grainWave;
    s = clamp(0.20 + 0.14 * groove + 0.18 * edgeWear + 0.46 * shadow - 0.16 * f + 0.28 * wetness, 0.0, 1.0);
    if (wetness > 0.1) {
      float puddle = smoothstep(0.25, 0.82, sin(world.x * 0.16 + world.z * 0.13) * cos(world.x * 0.08 - world.z * 0.20));
      color = mix(color * 0.84, vec3(0.60, 0.68, 0.76), puddle * wetness * 0.46);
      // Warm ruby taillight reflection trailing on the wet asphalt directly behind the player's car!
      vec3 toFragW = world - headlightPos.xyz;
      float fwdW = dot(toFragW.xz, headlightDir.xz);
      if (fwdW < -1.8 && fwdW > -13.5) {
        float sideW = abs(toFragW.x * (-headlightDir.z) + toFragW.z * headlightDir.x);
        float tailMask = (1.0 - smoothstep(0.4, 2.3, sideW)) * (1.0 - smoothstep(2.0, 13.5, -fwdW));
        color = mix(color, vec3(0.95, 0.30, 0.26), tailMask * wetness * (0.45 + 0.35 * puddle));
      }
    }
  }

  baseOut = vec4(color, s);
  pencilOut = vec4(dark, wet);
  outlineOut = vec4(pen.w, pen.x + 3.0 * k, dist, 0.0);

  // Directional axes bound to object or ground surface
  vec2 axes = vec2(dot(coord.xy, vec2(0.852, -0.526)), dot(coord.xy, vec2(0.526, 0.852)));
  if (k == 9.0) axes = vec2(coord.y, coord.x);
  if (k == 10.0) axes = vec2(st.x * 460.0, st.y * 7.5);
  outlineOut.w = axes.x;

  // Grounded contact shadow penumbra directly beneath each racing car (up to 6 cars)
  float castAO = 0.0;
  if ((k == 10.0 || k == 6.0 || k == 1.0) && n.y > 0.65) {
    for (int i = 0; i < 6; i++) {
      float rad = carContacts[i].w;
      if (rad <= 0.01) continue;
      vec3 rel = world - carContacts[i].xyz;
      if (rel.y < 0.25 && rel.y > -1.3) {
        float d2 = dot(rel.xz, rel.xz);
        float maxR = rad * 1.65;
        if (d2 < maxR * maxR) {
          float rNorm = sqrt(d2) / rad;
          float vGate = smoothstep(-1.1, -0.02, rel.y) * (1.0 - smoothstep(0.06, 0.25, rel.y));
          float blob = (1.0 - smoothstep(0.32, 1.42, rNorm)) * 0.54;
          castAO = max(castAO, blob * vGate);
        }
      }
    }
  }

  // Warm golden player headlight cone projected across road & buildings at Night / Dusk / Rain!
  float headPool = 0.0;
  if (headlightPos.w > 0.01) {
    vec3 toFrag = world - headlightPos.xyz;
    float fwd = dot(toFrag.xz, headlightDir.xz);
    if (fwd > 0.5 && fwd < 46.0 && abs(toFrag.y) < 5.5) {
      float side = abs(toFrag.x * (-headlightDir.z) + toFrag.z * headlightDir.x);
      float coneW = 1.6 + fwd * 0.26;
      float latMask = 1.0 - smoothstep(coneW * 0.45, coneW, side);
      float distMask = smoothstep(0.5, 4.0, fwd) * (1.0 - smoothstep(14.0, 46.0, fwd));
      headPool = latMask * distMask * headlightPos.w;
    }
  }

  fibreOut = vec4(axes.y, castAO, headPool, ground);
}
