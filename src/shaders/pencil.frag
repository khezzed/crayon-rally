// Gallery-Grade Real-Time Print Pass for Crayon Rally:
// - Fixed screen-space warm sketchbook paper tooth + object-bound directional crayon wax strokes
// - 5-Zone Painterly Atmospheric Scattering (deep zenith -> rich mid-band -> fiery horizon -> Mie corona -> crepuscular sunbeams!)
// - Multi-Layer Volumetric Crayon Cumulus + Sweeping High Cirrus Clouds with Backlit Golden/Silver Rims!
// - Starlit Night with Cratered Full Moon + Subtle Chalk Milky Way Band + Soft Translucent Moonlit Clouds
// - Height-Aware Valley Mist + Golden-Hour Sun-Wrap & Cool Shadow Harmony + Wet-Road Rain Reflections
uniform sampler2D base, details, lines, fibre, waxField;
uniform vec4 lens;
uniform vec2 viewport;
uniform vec3 paperTint, penTint;
uniform vec3 zenithTint, midSkyTint, horizonTint, sunGlowTint, sunDiscTint;
uniform vec3 cloudLitTint, cloudShadeTint;
uniform vec3 worldTint, shadowTint, lightDir;
uniform vec3 camRight, camUp, camFwd;
uniform vec2 camLens; // x = tan(fov/2), y = aspect
uniform float presence, nightGlow, wetness, clock, celestialMode, sunRadius, inkScale, godRayStrength;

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

// Smooth 4-octave FBM for painterly billowing cumulus & cirrus cloud silhouettes
float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    sum += amp * grain(p);
    p = rot * p * 2.04 + vec2(11.3, 7.1);
    amp *= 0.48;
  }
  return sum;
}

// Compute 7-8/10 gallery-grade crayon-on-paper sky atmosphere along any 3D world ray `rd`
// Tuned specifically for the racing camera's cinematic horizon slice (elev 0.00..0.28) AND high angles!
vec3 computeAtmosphere(vec3 rd, vec3 sunDir, vec2 pix, float tooth, float micro, bool drawFullSky) {
  float elev = clamp(rd.y, -0.06, 1.0);
  float sunDot = dot(rd, sunDir);
  float sunPos = max(0.0, sunDot);
  float lowSun = 1.0 - smoothstep(0.06, 0.34, sunDir.y);

  // Subtle horizontal pastel-crayon sky stroke texture anchored to paper tooth
  float chalkA = texture(waxField, pix * vec2(0.00068, 0.0020)).r;
  float chalkB = texture(waxField, pix * vec2(0.00135, 0.0030) + vec2(0.31, 0.14)).g;
  float skyGrain = 0.042 * (chalkA - 0.5) + 0.026 * (chalkB - 0.5) + 0.032 * (tooth - 0.5) + 0.018 * (micro - 0.5);

  // 1. Rich 4-Band Vertical Sky Gradient compressed cleanly so ALL bands shine inside the racing viewport!
  //    (Chase camera top bezel sees elev ~0.23..0.26, so Horizon -> Lower -> Mid -> Zenith all appear in frame!)
  float lowerMix = smoothstep(-0.005, 0.068, elev);
  float midMix   = smoothstep(0.052, 0.148, elev);
  float zenMix   = smoothstep(0.125, 0.285, elev);

  vec3 sky = mix(horizonTint, midSkyTint, lowerMix);
  sky = mix(sky, mix(midSkyTint, zenithTint, 0.28), midMix * 0.58);
  sky = mix(sky, zenithTint, zenMix);

  // Opposite-side painter's twilight depth (warmer glowing air toward sun, cooler indigo/cobalt away!)
  float antiSun = smoothstep(0.40, -0.75, sunDot);
  sky = mix(sky, mix(midSkyTint * 0.86, zenithTint, 0.72), antiSun * (0.28 + 0.32 * lowSun));

  // 2. Focused Incandescent Horizon Ribbon & Anisotropic Mie Solar Scattering (never washes out zenith!)
  float horizonBelt = exp(-max(0.0, elev) * mix(16.5, 11.0, lowSun));
  float azimuthGlow = pow(sunPos, 3.2) * (0.40 + 0.65 * lowSun);
  float tightMie = pow(sunPos, 15.0) * (0.36 + 0.54 * lowSun);
  float broadMie = pow(sunPos, 4.8) * (0.16 + 0.34 * lowSun);

  float nightMask = (celestialMode > 1.5) ? 0.32 : 1.0;
  sky = mix(sky, horizonTint * 1.05, clamp(horizonBelt * (0.32 + 0.44 * lowSun) * nightMask, 0.0, 0.78));
  sky = mix(sky, sunGlowTint, clamp(horizonBelt * azimuthGlow * 0.62 * nightMask, 0.0, 0.80));
  sky += sunGlowTint * (broadMie * 0.22 + tightMie * 0.44) * (1.0 - 0.52 * smoothstep(0.18, 0.45, elev)) * nightMask;

  // 3. Celestial Disc, Multi-Layer Stars, Milky Way & Radial Crepuscular Sunbeams (God-Rays!)
  if (drawFullSky) {
    float angleDist = acos(clamp(sunDot, -1.0, 1.0));
    if (celestialMode > 0.5 && celestialMode < 1.5) {
      // Delicate radial crepuscular light shafts fanning softly out from the sun over the peaks!
      if (godRayStrength > 0.05 && sunDot > 0.35) {
        vec3 sRight = normalize(cross(vec3(0.0, 1.0, 0.0), sunDir));
        vec3 sUp = cross(sunDir, sRight);
        float rayAng = atan(dot(rd, sUp), dot(rd, sRight));
        float shafts = pow(0.5 + 0.5 * sin(rayAng * 10.0 + 0.6), 3.0) * 0.58
                     + pow(0.5 + 0.5 * sin(rayAng * 18.0 - 1.3), 4.0) * 0.42;
        float rayFalloff = exp(-angleDist * 3.0) * smoothstep(0.025, 0.11, angleDist) * smoothstep(-0.005, 0.05, elev);
        sky += sunGlowTint * shafts * rayFalloff * godRayStrength * 0.52;
      }

      // Concentric glowing solar aureole + crisp storybook sun disc!
      float outerCorona = exp(-angleDist / (sunRadius * 4.2)) * (0.38 + 0.34 * lowSun);
      float innerCorona = exp(-angleDist / (sunRadius * 1.55)) * 0.55;
      float disc = smoothstep(sunRadius * 1.08, sunRadius * 0.84, angleDist);
      sky += sunGlowTint * outerCorona * 0.56 + sunDiscTint * innerCorona * 0.44;
      vec3 discCol = sunDiscTint + 0.02 * (tooth - 0.5);
      sky = mix(sky, discCol, disc * 0.98);
    } else if (celestialMode > 1.5) {
      // STARLIT NIGHT: diagonal pastel Milky Way shimmer + crisp multi-scale twinkling stars right into the view!
      if (elev > 0.035) {
        float az = atan(rd.x, rd.z);
        float mwBand = exp(-pow((rd.x * 0.62 - rd.y * 0.78 + 0.14) * 4.2, 2.0));
        float mwDust = fbm(vec2(az * 5.2, elev * 12.0));
        sky += vec3(0.20, 0.28, 0.52) * mwBand * smoothstep(0.30, 0.75, mwDust) * smoothstep(0.04, 0.15, elev) * 0.65;

        // Crisp 2-layer twinkling chalk starfield (visible right down to elev 0.045!)
        for (int layer = 0; layer < 2; layer++) {
          float scale = (layer == 0) ? 26.0 : 48.0;
          vec2 starUV = vec2(az * scale, asin(clamp(elev, 0.0, 1.0)) * scale);
          vec2 cell = floor(starUV);
          vec2 local = fract(starUV) - 0.5;
          float rSeed = H(cell * 1.73 + float(layer) * 31.7 + 7.1);
          float thresh = (layer == 0) ? 0.905 : 0.935;
          if (rSeed > thresh) {
            vec2 off = vec2(H(cell + 13.7), H(cell + 29.1)) - 0.5;
            vec2 dp = local - off * 0.50;
            float sd = length(dp);
            float twinkle = 0.68 + 0.32 * sin(clock * (2.2 + float(layer)) + rSeed * 95.0);
            float sz = (layer == 0) ? 0.18 : 0.12;
            float core = smoothstep(sz, 0.015, sd);
            // Subtle 4-point storybook star sparkle on brightest landmark stars!
            float crossFlare = (layer == 0 && rSeed > 0.965)
              ? exp(-abs(dp.x) * 28.0) * exp(-abs(dp.y) * 5.5) + exp(-abs(dp.y) * 28.0) * exp(-abs(dp.x) * 5.5)
              : 0.0;
            float elevVis = smoothstep(0.038, 0.115, elev);
            float star = clamp(core + crossFlare * 0.65, 0.0, 1.0) * elevVis * twinkle;
            vec3 starTint = mix(vec3(1.0, 0.95, 0.80), vec3(0.82, 0.92, 1.0), H(cell + 5.2));
            sky = mix(sky, starTint, star * (layer == 0 ? 0.96 : 0.78));
          }
        }
      }

      // Luminous Cratered Full Moon + Silvery Corona framed right above the peaks!
      float outerHalo = exp(-angleDist / (sunRadius * 4.5)) * 0.42;
      float innerHalo = exp(-angleDist / (sunRadius * 1.55)) * 0.40;
      float disc = smoothstep(sunRadius * 1.05, sunRadius * 0.90, angleDist);
      sky += sunGlowTint * outerHalo + sunDiscTint * innerHalo * 0.48;
      if (disc > 0.01) {
        vec3 rightM = normalize(cross(vec3(0.0, 1.0, 0.0), sunDir));
        vec3 upM = cross(sunDir, rightM);
        vec2 mUV = vec2(dot(rd, rightM), dot(rd, upM)) / max(0.001, sunRadius);
        float cr = grain(mUV * 2.7 + 4.2) * 0.65 + grain(mUV * 5.8 + 1.1) * 0.35;
        vec3 moonCol = mix(sunDiscTint * 0.80, sunDiscTint, smoothstep(0.28, 0.70, cr));
        float edgeRing = smoothstep(sunRadius * 0.80, sunRadius * 0.98, angleDist) * disc;
        moonCol = mix(moonCol, penTint, edgeRing * 0.34);
        sky = mix(sky, moonCol, disc);
      }
    }

    // 4. Bold Sculpted Multi-Layer Painterly Clouds (Cirrus Streaks + Ghibli-Style Cumulus Banks in view!)
    if (elev > 0.018 && elev < 0.78) {
      // Gentle dome curvature so clouds in elev 0.05..0.26 read as bold, sculptural hand-painted puffs!
      vec2 domP = rd.xz / (elev + 0.25);
      float wind = clock * (0.014 + wetness * 0.022);

      // Keep the sun/moon disc unobstructed with a glowing backlit rim around it
      float discClear = (celestialMode > 0.5) ? smoothstep(sunRadius * 1.05, sunRadius * 2.5, angleDist) : 1.0;

      // Layer A: High wispy cirrus brush-strokes catching sunset rose/gold & afternoon sunlit white!
      vec2 cirUV = domP * vec2(0.45, 1.15) + vec2(wind * 0.65, -wind * 0.22);
      float cirN = fbm(cirUV * 1.35 + vec2(fbm(cirUV * 0.85) * 0.75, 0.0));
      float cirMask = smoothstep(0.50, 0.76, cirN)
                    * smoothstep(0.06, 0.16, elev)
                    * (1.0 - smoothstep(0.36, 0.72, elev))
                    * mix(0.35, 1.0, discClear);
      vec3 cirCol = mix(cloudLitTint, sunGlowTint, 0.28 + 0.48 * pow(sunPos, 2.0) * lowSun);
      float cirStrength = (celestialMode > 1.5) ? 0.24 : mix(0.46, 0.26, wetness);
      sky = mix(sky, cirCol, cirMask * cirStrength);

      // Layer B: Billowing Ghibli-Style Sculpted Cumulus Cloud Banks with directional sunlit rims!
      vec2 cumUV = domP * 0.58 + vec2(wind, wind * 0.28) + vec2(1.4, -0.8);
      float cBase = fbm(cumUV);
      // Sample toward the sun to compute true directional cloud thickness & glowing golden/silver lining!
      vec2 sunStep = normalize(sunDir.xz + vec2(0.0001)) * 0.22;
      float cTowardSun = fbm(cumUV + sunStep);

      float loT = mix(0.44, 0.34, wetness);
      float hiT = mix(0.68, 0.58, wetness);
      float cloudDensity = smoothstep(loT, hiT, cBase)
                         * smoothstep(0.025, 0.085, elev)
                         * (1.0 - smoothstep(0.28, 0.58, elev));

      if (cloudDensity > 0.005) {
        // Directional top/sun-side highlight vs cool shaded base so every cloud has true 3D painterly volume!
        float sunEdge = clamp((cBase - cTowardSun) * 3.1 + 0.50, 0.0, 1.0);
        float topLight = smoothstep(0.04, 0.20, elev) * 0.28;
        float silverLining = pow(sunPos, 3.0) * (1.0 - smoothstep(0.28, 0.90, cloudDensity)) * 0.95;
        float litMix = clamp(sunEdge * (0.48 + 0.42 * sunPos) + topLight + silverLining, 0.0, 1.0);

        vec3 litC = mix(cloudLitTint, sunDiscTint, pow(sunPos, 3.0) * (0.28 + 0.48 * lowSun));
        vec3 colCloud = mix(cloudShadeTint, litC, litMix);

        // Warm glowing underside bounce near sunset/sunrise horizon!
        colCloud = mix(colCloud, mix(horizonTint, sunGlowTint, 0.50), lowSun * (1.0 - smoothstep(0.03, 0.16, elev)) * 0.45);

        // Delicate crayon paper grain inside cloud puffs
        colCloud += 0.030 * (chalkA - 0.5);

        float baseAlpha = (celestialMode > 1.5) ? (0.34 + 0.24 * sunPos) : mix(0.84, 0.88, wetness);
        float cloudAlpha = cloudDensity * baseAlpha * mix(0.22, 1.0, discClear);
        sky = mix(sky, colCloud, clamp(cloudAlpha, 0.0, 0.94));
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

  // Empty sky: full gallery-grade ray-based crayon atmosphere!
  if (a.r == 0.0) {
    vec3 skyCol = computeAtmosphere(rd, sunDir, pix, tooth, micro, true);
    image = vec4(skyCol, 1.0);
    return;
  }

  float k = floor(a.g / 3.0 + 0.001);
  float weight = a.g - 3.0 * k;
  float depth = a.b;

  // Height-aware aerial perspective: luminous mist hugs distant valleys while tall peaks & balloons stand proud!
  float depthFade = smoothstep(115.0, 440.0, depth);
  float lowMist = 1.0 - smoothstep(0.01, 0.20, max(0.0, rd.y));
  float fog = clamp((0.68 + 0.32 * lowMist) * depthFade * presence, 0.0, 0.88);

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
    pigment = 0.66;
    float rub = smoothstep(0.38, 0.62, 0.35 * x.g + 0.19 * x.a + 0.24 * x.r + 0.22 * toothDepth);
    tone = clamp(tone * (0.58 + 0.74 * rub), 0.0, 1.0);
    coat *= 0.74 + 0.26 * rub;
  }
  if (k == 2.0) pigment = 0.82;
  if (k == 3.0) pigment = 0.88;
  if (k == 6.0) {
    pigment = 0.78 + 0.16 * fib.a;
    coat = clamp(coat - 0.19 * x.b + 0.48 * (x.r - 0.5) + 0.25 * (x.g - 0.5), 0.0, 1.0);
    tone = clamp(tone + 0.28 * (x.r - 0.5) + 0.22 * (y.g - 0.5), 0.0, 1.0);
  }
  if (k == 7.0) {
    pigment = 0.80;
    coat = clamp(coat + 0.58 * (x.r - 0.5), 0.0, 1.0);
  }
  if (k == 9.0) {
    pigment = 0.84;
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

  // Painterly warm-light / cool-shadow color grading tying the town directly to the sky atmosphere!
  float lowSunWorld = 1.0 - smoothstep(0.08, 0.38, sunDir.y);
  vec3 litPigment = b.rgb * mix(vec3(1.0), worldTint, 0.86);
  // Subtle golden-hour sunlit sheen on lit surfaces
  litPigment += sunGlowTint * (1.0 - darken) * lowSunWorld * 0.085 * (1.0 - nightGlow);
  vec3 darkPigment = mix(q.rgb, q.rgb * shadowTint * 1.24, 0.52);
  vec3 under = mix(litPigment, darkPigment, darken);
  vec3 c = mix(paper, under, clamp(pigment * coat + 0.052 * tone, 0.0, 1.0));

  float scratch = 0.18 * (micro - 0.5) + 0.15 * (tooth - 0.5) + 0.23 * (chalk.a - 0.5) + 0.12 * (x.g - 0.5) + 0.09 * (y.g - 0.5);
  c += scratch * mix(0.36, 1.0, coat) * (0.46 + 0.52 * min(1.0, length(b.rgb - paperTint) * 2.0 + darken));

  if (k == 0.0 || k == 8.0 || k == 3.0) c = mix(c, c * (0.926 + 0.048 * chalk.r), darken * 0.80);
  if (k == 4.0) c = mix(b.rgb, q.rgb, b.a * 0.5) + 0.045 * (micro - 0.5);
  if (k == 5.0) c = mix(b.rgb, q.rgb, b.a * 0.6) + 0.042 * (micro - 0.5);

  // Broken brown/plum pencil contour scaled by Settings outline weight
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

  // Night & Dusk grading: cool moonlit tint while warm windows/lamps/taillights/balloon burners GLOW!
  float isEmissive = 0.0;
  if (k == 5.0) {
    bool warmGlow = (b.r > 0.76 && b.g > 0.64) || (b.r > 0.72 && b.g < 0.35);
    if (warmGlow) isEmissive = 1.0;
  }
  if (nightGlow > 0.01) {
    vec3 nightLit = mix(c * vec3(0.52, 0.59, 0.84), c * 1.18 + vec3(0.12, 0.09, 0.03), isEmissive);
    c = mix(c, nightLit, nightGlow);
  }

  // Warm illuminated headlight pool + wet-road specular sky/headlight sheen
  float headPool = fib.b;
  if (headPool > 0.005) {
    float wetBoost = 1.0 + wetness * 0.45;
    c = mix(c, c * 1.48 + vec3(0.38, 0.32, 0.17) * wetBoost, clamp(headPool * 0.88, 0.0, 0.86));
  }
  if (k == 10.0 && wetness > 0.1) {
    float graze = pow(clamp(1.0 - abs(rd.y) * 2.2, 0.0, 1.0), 2.2);
    float wetRipple = 0.55 + 0.45 * grain(vec2(uv.x * 48.0, uv.y * 12.0 - clock * 1.4));
    vec3 wetSky = mix(midSkyTint, horizonTint, 0.65);
    c = mix(c, mix(c * 0.84, wetSky, 0.46), graze * wetness * wetRipple * 0.48);
  }

  // True directional aerial perspective dissolving distant mountains into the glowing sky mist behind them!
  vec3 atmosFog = computeAtmosphere(normalize(vec3(rd.x, max(0.015, rd.y), rd.z)), sunDir, pix, tooth, micro, false);
  c = mix(c, atmosFog, clamp(fog * (1.0 - isEmissive * 0.78), 0.0, 0.88));

  // Delicate storybook print-edge vignette (very gentle so center stays bright and vivid)
  float vig = smoothstep(0.68, 1.38, length(ndc * vec2(0.88, 0.95)));
  c = mix(c, c * mix(vec3(0.92, 0.89, 0.88), zenithTint * 0.7 + 0.25, 0.35), vig * 0.24);

  image = vec4(c, 1.0);
}
