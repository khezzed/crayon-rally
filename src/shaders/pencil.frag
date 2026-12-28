// Real-time print pass: wax crayon rubbed across warm sketchbook paper tooth,
// with ray-based horizon atmospheric scattering, true solar/lunar sunset bloom,
// directional golden-hour color grading, headlight pools, and broken colored-pencil contours.
uniform sampler2D base, details, lines, fibre, waxField;
uniform vec4 lens;
uniform vec2 viewport;
uniform vec3 paperTint, penTint;
uniform vec3 zenithTint, midSkyTint, horizonTint, sunGlowTint, sunDiscTint;
uniform vec3 worldTint, shadowTint, lightDir;
uniform vec3 camRight, camUp, camFwd;
uniform vec2 camLens; // x = tan(fov/2), y = aspect
uniform float presence, nightGlow, wetness, clock, celestialMode, sunRadius, inkScale;

out vec4 image;

float H(vec2 p) {
  vec3 a = fract(p.xyx * vec3(0.1093, 0.11369, 0.1327));
  a += dot(a, a.yzx + 31.319);
  return fract((a.x + a.z) * a.y);
}

float grain(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(H(i), H(i + vec2(1.0, 0.0)), f.x),
    mix(H(i + vec2(0.0, 1.0)), H(i + 1.0), f.x),
    f.y
  );
}

// Compute physically grounded, crayon-textured horizon atmosphere color along any world ray `rd`
vec3 computeAtmosphere(vec3 rd, vec3 sunDir, vec2 pix, float tooth, float micro, bool drawDisc) {
  float elev = clamp(rd.y, -0.08, 1.0);
  float sunDot = dot(rd, sunDir);
  float sunPos = max(0.0, sunDot);
  float lowSun = 1.0 - smoothstep(0.06, 0.42, sunDir.y); // High near sunrise / sunset!

  // Horizontal crayon sky strokes blended with fixed paper tooth
  float chalkA = texture(waxField, pix * vec2(0.00075, 0.0021)).r;
  float chalkB = texture(waxField, pix * vec2(0.0014, 0.0032) + vec2(0.3, 0.1)).g;
  float skyGrain = 0.055 * (chalkA - 0.5) + 0.035 * (chalkB - 0.5) + 0.042 * (tooth - 0.5) + 0.025 * (micro - 0.5);

  // 3-stop vertical sky gradient: glowing horizon -> warm/blush mid-band -> rich zenith
  float midMix = smoothstep(-0.02, 0.24, elev);
  float zenMix = smoothstep(0.16, 0.72, elev);
  vec3 sky = mix(horizonTint, midSkyTint, midMix);
  sky = mix(sky, zenithTint, zenMix);

  // Opposite-side twilight cooling (classic painter's trick: warm gold toward sun, cool mauve-blue away!)
  float antiSun = smoothstep(0.25, -0.75, sunDot);
  sky = mix(sky, mix(midSkyTint, zenithTint, 0.55), antiSun * 0.32 * (0.35 + 0.65 * lowSun));

  // Broad directional horizon afterglow hugging the horizon band toward the sun!
  float horizonBelt = exp(-max(0.0, elev) * (5.2 - 1.6 * lowSun));
  float forwardScatter = pow(sunPos, 2.2) * (0.45 + 0.75 * lowSun);
  float wideGlow = pow(sunPos, 6.0) * (0.35 + 0.55 * lowSun);
  sky = mix(sky, sunGlowTint, clamp(horizonBelt * (0.28 + 0.62 * forwardScatter), 0.0, 0.88));
  sky += sunGlowTint * wideGlow * (0.26 + 0.36 * lowSun) * (1.0 - 0.45 * smoothstep(0.35, 0.85, elev));

  // Painterly multi-layered crayon sky clouds across ALL atmospheres:
  // Soft cream/golden backlit wisps by day/sunset, stormy slate-silver cloud decks in rain,
  // and luminous silver-indigo moonlit wisps at Night (ZERO dark floating rock blobs!)
  if (elev > 0.015 && elev < 0.62) {
    float az = atan(rd.x, rd.z);
    float drift = clock * (0.008 + wetness * 0.012);
    float b1 = grain(vec2(az * 5.8 + drift, elev * 20.0));
    float b2 = grain(vec2(az * 12.4 - drift * 0.6, elev * 38.0 + 7.3));
    float b3 = grain(vec2(az * 24.0 + drift * 0.3, elev * 64.0 - 3.1));
    float shape = b1 * 0.56 + b2 * 0.30 + b3 * 0.14;
    float threshLo = mix(0.54, 0.40, wetness);
    float threshHi = mix(0.78, 0.68, wetness);
    float cloudMask = smoothstep(threshLo, threshHi, shape)
                    * smoothstep(0.015, 0.10, elev)
                    * (1.0 - smoothstep(0.32, 0.62, elev));

    if (celestialMode > 1.5) {
      // MOONLIT NIGHT CLOUDS: soft translucent silver-blue wisps glowing gently near the Full Moon!
      vec3 moonCloudLit = mix(vec3(0.46, 0.54, 0.74), sunDiscTint * 0.92, pow(sunPos, 2.6) * 0.72);
      vec3 moonCloudSoft = mix(midSkyTint * 1.18, vec3(0.28, 0.35, 0.54), 0.55);
      vec3 moonCloud = mix(moonCloudSoft, moonCloudLit, smoothstep(0.42, 0.85, b2) * (0.45 + 0.55 * sunPos));
      sky = mix(sky, moonCloud, cloudMask * (0.46 + 0.24 * pow(sunPos, 2.0)));
    } else if (wetness > 0.45) {
      // STORMY RAINCLOUDS: dramatic high-contrast layered slate & silver-edge storm deck!
      vec3 stormUnder = zenithTint * 0.78;
      vec3 stormHighlight = mix(midSkyTint * 1.12, horizonTint, 0.42);
      vec3 stormCol = mix(stormUnder, stormHighlight, smoothstep(0.38, 0.82, b2));
      sky = mix(sky, stormCol, cloudMask * 0.68);
    } else {
      // DAYLIGHT / SUNRISE / SUNSET: sunlit paper-cream & golden-apricot painterly clouds!
      vec3 cloudLit = mix(mix(paperTint, horizonTint, 0.40), sunDiscTint, 0.38 + 0.56 * pow(sunPos, 2.8));
      vec3 cloudShade = mix(midSkyTint * 0.90, horizonTint * 0.94, pow(sunPos, 2.0));
      vec3 cloudCol = mix(cloudShade, cloudLit, smoothstep(0.44, 0.84, b2) * (0.48 + 0.52 * sunPos));
      sky = mix(sky, cloudCol, cloudMask * (0.50 + 0.24 * lowSun));
    }
  }

  // Sharp celestial Sun or Cratered Moon + Concentric Crayon Corona & Chalk Stars!
  if (drawDisc) {
    if (celestialMode > 0.5 && celestialMode < 1.5) {
      // SUN: tight glowing inner corona + crisp hand-drawn sun disc
      float angleDist = acos(clamp(sunDot, -1.0, 1.0));
      float corona = exp(-angleDist / (sunRadius * 3.8)) * (0.48 + 0.35 * lowSun);
      float rim = smoothstep(sunRadius * 1.18, sunRadius * 0.88, angleDist);
      sky += sunGlowTint * corona * 0.68;
      // Subtle paper-tooth warmth inside the solar disc so it feels drawn on the page!
      vec3 discCol = sunDiscTint + 0.025 * (tooth - 0.5);
      sky = mix(sky, discCol, rim * 0.96);
    } else if (celestialMode > 1.5) {
      // MOONLIT NIGHT: twinkling hand-drawn chalk stars + luminous cratered Full Moon!
      if (elev > 0.06) {
        float az = atan(rd.x, rd.z);
        vec2 starUV = vec2(az * 24.0, asin(clamp(elev, 0.0, 1.0)) * 24.0);
        vec2 cell = floor(starUV);
        vec2 local = fract(starUV) - 0.5;
        float rSeed = H(cell * 1.73 + 7.1);
        if (rSeed > 0.935) {
          vec2 off = vec2(H(cell + 13.7), H(cell + 29.1)) - 0.5;
          float sd = length(local - off * 0.52);
          float twinkle = 0.72 + 0.28 * sin(clock * 2.4 + rSeed * 85.0);
          float star = smoothstep(0.16, 0.02, sd) * smoothstep(0.06, 0.24, elev) * twinkle;
          sky = mix(sky, vec3(0.98, 0.94, 0.80), star * 0.92);
        }
      }
      float angleDist = acos(clamp(sunDot, -1.0, 1.0));
      float halo = exp(-angleDist / (sunRadius * 3.6)) * 0.42;
      float disc = smoothstep(sunRadius * 1.06, sunRadius * 0.92, angleDist);
      sky += sunGlowTint * halo;
      if (disc > 0.01) {
        // Subtle hand-drawn crater texture across the moon disc
        vec3 rightM = normalize(cross(vec3(0.0, 1.0, 0.0), sunDir));
        vec3 upM = cross(sunDir, rightM);
        vec2 mUV = vec2(dot(rd, rightM), dot(rd, upM)) / max(0.001, sunRadius);
        float cr = grain(mUV * 2.8 + 4.2) * 0.65 + grain(mUV * 5.6 + 1.1) * 0.35;
        vec3 moonCol = mix(sunDiscTint * 0.84, sunDiscTint, smoothstep(0.32, 0.72, cr));
        // Subtle dark ink rim around the storybook moon
        float edgeRing = smoothstep(sunRadius * 0.82, sunRadius * 0.98, angleDist) * disc;
        moonCol = mix(moonCol, penTint, edgeRing * 0.42);
        sky = mix(sky, moonCol, disc);
      }
    }
  }

  return clamp(sky + skyGrain, 0.0, 1.0);
}

void main() {
  vec2 uv = gl_FragCoord.xy / viewport;
  vec2 ndc = uv * 2.0 - 1.0;
  vec2 pix = gl_FragCoord.xy / max(0.35, lens.w);
  vec3 rd = normalize(camFwd + camRight * (ndc.x * camLens.x * camLens.y) + camUp * (ndc.y * camLens.x));
  vec3 sunDir = normalize(lightDir);

  // Paper tooth stays fixed on the sheet so the frame never shimmers while driving.
  float micro = grain(pix * 1.02);
  float tooth = grain(pix * 0.52 + 1.0);
  float wash = grain(pix * 0.16) * 0.5 + grain(pix * 0.058) * 0.32 + grain(pix * 0.021) * 0.18;
  vec3 paper = paperTint + (
    0.048 * (micro - 0.5) +
    0.046 * (tooth - 0.5) +
    0.050 * (wash - 0.5) +
    0.020 * (grain(pix * 0.009) - 0.5)
  );

  // Organic paper-tooth micro-warp so straight digital edges feel hand-drawn.
  vec2 warp = vec2(grain(pix / 16.0), grain(pix / 22.0 + 91.0)) - 0.5;
  vec2 uvp = uv + (0.95 * warp + 0.30 * vec2(micro - 0.5, tooth - 0.5)) * lens.w / viewport;
  uvp = clamp(uvp, vec2(0.001), vec2(0.999));

  vec4 a = texture(lines, uvp);
  vec4 b = texture(base, uvp);
  vec4 q = texture(details, uvp);

  // Empty sky: full ray-based crayon atmosphere with directional horizon sun/moon bloom!
  if (a.r == 0.0) {
    vec3 skyCol = computeAtmosphere(rd, sunDir, pix, tooth, micro, true);
    image = vec4(skyCol, 1.0);
    return;
  }

  float k = floor(a.g / 3.0 + 0.001);
  float weight = a.g - 3.0 * k;
  float depth = a.b;

  float depthFade = smoothstep(125.0, 435.0, depth);
  float fog = 0.88 * depthFade * presence;

  vec4 fib = texture(fibre, uvp);
  vec2 paperMark = vec2(a.w, fib.r);
  float key = mod(a.r, 257.0) * 0.646311;
  float angle = 0.207 * sin(key);
  if (k == 9.0) angle = 0.067 * sin(4.0 * key);
  if (k == 8.0) angle = 0.364 * sin(key);
  if (k == 10.0) angle = 0.03;

  mat2 twist = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  float waxScale = (k == 6.0) ? 0.28 : (k == 10.0 ? 0.22 : (k == 9.0 ? 0.32 : 0.36));
  vec2 uvWax = twist * paperMark * waxScale + vec2(0.36, 0.47) * key;
  vec2 uvCross = mat2(0.884, 0.468, -0.468, 0.884) * uvWax;
  if (k == 9.0) uvCross = mat2(0.622, -0.783, 0.783, 0.622) * uvWax;

  vec4 x = texture(waxField, uvWax);
  vec4 y = texture(waxField, uvCross * 1.247 + 0.06);
  vec4 chalk = texture(waxField, uvWax * 2.014 - 0.14);
  vec4 toothMap = texture(waxField, pix * (1.0 / 857.0));
  float tooth2 = 0.285 * micro + 0.25 * tooth + 0.188 * grain(pix * 1.96) + 0.167 * toothMap.a + 0.11 * wash;

  float baseLayer = 0.43 * x.r + 0.205 * y.r + 0.24 * chalk.r + 0.125 * toothMap.r;
  float marks = 0.421 * x.g + 0.154 * y.g + 0.166 * chalk.g + 0.14 * x.a + 0.119 * y.a;
  float toothDepth = 0.552 * tooth2 + 0.26 * chalk.a + 0.188 * x.a;
  float paperSkip = min(1.0, x.b * 0.726 + chalk.b * 0.583 + toothMap.b * 0.414);
  float pressure = 0.34 * baseLayer + 0.31 * marks + 0.35 * toothDepth;
  float coat = clamp(0.842 + (pressure - 0.5) * 2.12 + (marks - 0.5) * 0.41 - 0.78 * paperSkip, 0.06, 1.0);
  float tone = clamp(b.a, 0.0, 1.0);
  float pigment = 0.94;

  if (k == 8.0) pigment = 0.97;
  if (k == 1.0) {
    pigment = 0.64;
    float rub = smoothstep(0.38, 0.62, 0.35 * x.g + 0.19 * x.a + 0.24 * x.r + 0.22 * toothDepth);
    tone = clamp(tone * (0.58 + 0.74 * rub), 0.0, 1.0);
    coat *= 0.74 + 0.26 * rub;
  }
  if (k == 2.0) pigment = 0.80;
  if (k == 3.0) pigment = 0.86;
  if (k == 6.0) {
    pigment = 0.74 + 0.17 * fib.a;
    coat = clamp(coat - 0.21 * x.b + 0.48 * (x.r - 0.5) + 0.25 * (x.g - 0.5), 0.0, 1.0);
    tone = clamp(tone + 0.28 * (x.r - 0.5) + 0.22 * (y.g - 0.5), 0.0, 1.0);
  }
  if (k == 7.0) {
    pigment = 0.78;
    coat = clamp(coat + 0.58 * (x.r - 0.5), 0.0, 1.0);
  }
  if (k == 9.0) {
    pigment = 0.82;
    float knot = sin(key * 22.0 + uvWax.y * 53.0);
    float fibreNoise = grain(vec2((a.w + 0.013 * sin(fib.x * 8.0 + key) + 0.002 * knot) * 191.0, fib.x * 3.47 + key));
    float streak = fibreNoise - 0.5;
    tone = clamp(tone * 0.92 + 0.29 * streak, 0.0, 1.0);
    coat = clamp(coat + 0.17 * streak - 0.083 * y.b, 0.0, 1.0);
  }
  if (k == 10.0) {
    pigment = 0.80 + 0.12 * fib.a;
    coat = clamp(coat - 0.15 * x.b + 0.36 * (x.r - 0.5) + 0.22 * (x.g - 0.5), 0.15, 1.0);
    tone = clamp(tone + 0.22 * (x.r - 0.5) + 0.16 * (y.g - 0.5), 0.0, 1.0);
  }

  float shadowLayer = smoothstep(0.14, 0.88, tone + (baseLayer - 0.5) * 0.58 + (marks - 0.5) * 0.80 + (toothDepth - 0.5) * 0.88);
  float darken = clamp(0.24 * tone + 0.78 * shadowLayer, 0.0, 1.0);
  if (k == 6.0 || k == 10.0) darken *= 0.90;

  // Apply atmospheric daylight / golden-hour / sunset / moonlit color temperature to lit & shadowed pigment!
  vec3 litPigment = b.rgb * mix(vec3(1.0), worldTint, 0.78);
  vec3 darkPigment = mix(q.rgb, q.rgb * shadowTint * 1.18, 0.42);
  vec3 under = mix(litPigment, darkPigment, darken);
  vec3 c = mix(paper, under, clamp(pigment * coat + 0.052 * tone, 0.0, 1.0));

  float scratch = 0.18 * (micro - 0.5) + 0.15 * (tooth - 0.5) + 0.23 * (chalk.a - 0.5) + 0.12 * (x.g - 0.5) + 0.09 * (y.g - 0.5);
  c += scratch * mix(0.36, 1.0, coat) * (0.46 + 0.52 * min(1.0, length(b.rgb - paperTint) * 2.0 + darken));

  if (k == 0.0 || k == 8.0 || k == 3.0) c = mix(c, c * (0.926 + 0.048 * chalk.r), darken * 0.80);
  if (k == 4.0) c = mix(b.rgb, q.rgb, b.a * 0.5) + 0.045 * (micro - 0.5);
  if (k == 5.0) c = mix(b.rgb, q.rgb, b.a * 0.6) + 0.042 * (micro - 0.5);

  // Broken brown/plum pencil contour scaled by user's Settings outline weight!
  vec3 e = vec3(0.0);
  float depthAtten = 1.0 - 0.64 * smoothstep(22.0, 175.0, depth);
  float nib = (1.02 + 0.66 * depthAtten) * weight * inkScale * (1.0 + 0.28 * (grain(pix * 0.037) - 0.5));
  vec2 stepPx = nib * lens.w / viewport;

  for (int j = 0; j < 8; j++) {
    float th = float(j) * 0.78539816;
    vec2 dir = vec2(cos(th), sin(th)) * stepPx;
    vec4 l = textureLod(lines, uvp + dir * 0.92, 0.0);
    vec4 m = textureLod(lines, uvp + dir * 1.56, 0.0);
    vec4 w = textureLod(lines, uvp + dir * 2.30, 0.0);

    vec3 idDiff = step(vec3(0.35), abs(vec3(l.r, m.r, w.r) - a.r));
    float dThresh = max(1.6, depth * 0.22);
    vec3 depthDiff = step(vec3(dThresh), abs(vec3(l.b, m.b, w.b) - depth));
    e += max(idDiff, depthDiff * 0.65);
  }

  float inside = clamp(e.r * 0.62, 0.0, 1.0);
  float mid = clamp(e.g * 0.48, 0.0, 1.0);
  float outer = clamp(e.b * 0.26, 0.0, 1.0);
  float edge = 0.54 * inside + 0.26 * mid + 0.20 * outer;

  vec3 inkCol = mix(penTint, penTint * vec3(0.68, 0.55, 0.62), clamp(0.55 + weight * 0.14 - 0.75 * (k == 1.0 ? 1.0 : 0.0), 0.0, 1.0));
  c = mix(c, inkCol, clamp(1.18 * edge * (0.82 + 0.20 * tooth + 0.14 * (baseLayer - 0.5)), 0.0, 0.96));

  // Grounded contact shadow under each car
  float castAO = fib.g;
  c = mix(c, vec3(0.14, 0.11, 0.16), castAO * 0.74);

  // Night & Dusk grading: cool moonlit tint while warm lights/windows/pickups/taillights GLOW!
  float isEmissive = 0.0;
  if (k == 5.0) {
    bool warmGlow = (b.r > 0.76 && b.g > 0.64) || (b.r > 0.72 && b.g < 0.35);
    if (warmGlow) isEmissive = 1.0;
  }
  if (nightGlow > 0.01) {
    vec3 nightLit = mix(c * vec3(0.54, 0.60, 0.82), c * 1.15 + vec3(0.10, 0.08, 0.02), isEmissive);
    c = mix(c, nightLit, nightGlow);
  }

  // Warm illuminated headlight pool + wet-road specular sky/headlight sheen on Rainy Day & Night!
  float headPool = fib.b;
  if (headPool > 0.005) {
    float wetBoost = 1.0 + wetness * 0.45;
    c = mix(c, c * 1.48 + vec3(0.38, 0.32, 0.17) * wetBoost, clamp(headPool * 0.88, 0.0, 0.86));
  }
  if (k == 10.0 && wetness > 0.1) {
    // Grazing-angle wet-asphalt rain sheen reflecting the stormy horizon mist & streaking crayon highlights!
    float graze = pow(clamp(1.0 - abs(rd.y) * 2.2, 0.0, 1.0), 2.2);
    float wetRipple = 0.55 + 0.45 * grain(vec2(uv.x * 48.0, uv.y * 12.0 - clock * 1.4));
    vec3 wetSky = mix(midSkyTint, horizonTint, 0.65);
    c = mix(c, mix(c * 0.84, wetSky, 0.46), graze * wetness * wetRipple * 0.48);
  }

  // True directional atmospheric perspective! Distant skyscrapers & mountains dissolve cleanly
  // into the exact horizon/solar glow behind them (warm golden mist toward sun, cool violet away!).
  vec3 atmosFog = computeAtmosphere(normalize(vec3(rd.x, max(0.015, rd.y), rd.z)), sunDir, pix, tooth, micro, false);
  c = mix(c, atmosFog, clamp(fog * (1.0 - isEmissive * 0.75), 0.0, 0.92));

  image = vec4(c, 1.0);
}
