in vec3 tint, tone, anchor;
in vec4 info;
uniform mat4 light;

out vec3 world, nor, pale, deep, coord;
flat out vec4 pen;
out vec4 sunUV;
out float dist;
out vec2 st;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  world = wp.xyz;
  nor = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
  pale = tint;
  deep = tone;
  pen = info;
  st = uv;

  vec4 eye = viewMatrix * wp;
  dist = -eye.z;
  sunUV = light * wp;

  // Bind pigment to each moving object (cars, spinning wheels, props)
  // while anchoring large world surfaces (earth, asphalt, water) smoothly in world space.
  float k = info.y;
  if (k == 6.0 || k == 10.0 || k == 3.0) {
    coord = vec3(wp.x * 0.28, -wp.z * 0.28, wp.y * 0.28);
  } else {
    coord = position - anchor;
    coord.xy += vec2(0.33, -0.37) * coord.z;
    if (k == 8.0) coord.xy += vec2(0.112, -0.139) * uv.x;
  }

  gl_Position = projectionMatrix * eye;
}
