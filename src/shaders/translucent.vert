in vec3 tint, tone, anchor;
in vec4 info;

out vec3 vWorldNor, vViewNor, vViewPos, vPale, vDeep, vCoord;
out float vDist;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldNor = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
  vViewNor = normalize(normalMatrix * normal);
  vec4 eye = viewMatrix * wp;
  vViewPos = eye.xyz;
  vDist = -eye.z;
  vPale = tint;
  vDeep = tone;
  vCoord = position - anchor;
  vCoord.xy += vec2(0.33, -0.37) * vCoord.z;
  gl_Position = projectionMatrix * eye;
}
