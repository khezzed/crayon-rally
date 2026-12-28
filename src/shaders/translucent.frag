// Semi-transparent hand-colored crayon overlay shader (for Pickups, Shields, Jet Cones, Shockwaves & Starbursts!)
// Uses exact eye-depth from the main G-buffer (`lines.b`) for pixel-accurate occlusion behind cars & buildings!
uniform sampler2D lines, waxField;
uniform vec2 viewport;
uniform vec3 lightDir, penTint;
uniform float uOpacity, uGlow, uUseUniformCol;
uniform vec3 uTint, uTone;

in vec3 vWorldNor, vViewNor, vViewPos, vPale, vDeep, vCoord;
in float vDist;

out vec4 fragColor;

void main() {
  if (uOpacity <= 0.005) discard;

  vec2 uv = gl_FragCoord.xy / viewport;
  vec4 sceneLine = texture(lines, uv);
  // Pixel-exact occlusion against opaque world (buildings, cars, road, bridges)
  if (sceneLine.r > 0.0 && vDist > sceneLine.b + 0.14) {
    discard;
  }

  vec3 wn = normalize(vWorldNor);
  vec3 vn = normalize(vViewNor);
  vec3 viewDir = normalize(-vViewPos);
  float f = dot(wn, normalize(lightDir));
  float rim = 1.0 - abs(dot(vn, viewDir));

  vec3 pale = mix(vPale, uTint, uUseUniformCol);
  vec3 deep = mix(vDeep, uTone, uUseUniformCol);

  // Hand-rubbed crayon texture anchored to the object geometry
  vec4 wx = texture(waxField, vCoord.xy * 0.48 + 0.25);
  float tone = clamp(0.32 - 0.36 * f + 0.28 * (wx.r - 0.5), 0.0, 1.0);
  vec3 col = mix(pale, deep, tone);
  col += (wx.g - 0.5) * 0.09;

  // Vivid sunlit-marker / glowing-crayon lift for active power-ups & explosive impacts!
  vec3 glowCol = clamp(pale * 1.24 + vec3(0.08), 0.0, 1.0);
  col = mix(col, glowCol, clamp(uGlow * 0.65, 0.0, 0.85));

  // Crisp colored-pencil contour rim (shifts from warm ink to luminous rim on high-glow VFX)
  float inkRim = smoothstep(0.58, 0.90, rim);
  vec3 rimCol = mix(penTint, clamp(pale * 1.32 + vec3(0.12), 0.0, 1.0), clamp(uGlow * 0.78, 0.0, 0.88));
  col = mix(col, rimCol, inkRim * 0.66);

  // Softly translucent interior with firmer silhouette rim so it pops vividly at 300+ km/h!
  float alpha = clamp(uOpacity * (0.86 + 0.34 * inkRim), 0.0, 0.96);
  fragColor = vec4(col, alpha);
}
