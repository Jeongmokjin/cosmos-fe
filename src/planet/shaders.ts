/**
 * 해시에 sin()을 쓰지 않아 GPU마다 지형이 달라지지 않는다 (pcg3d).
 *
 * uOne은 항상 1이다. 반복 횟수가 상수면 Windows의 Direct3D 컴파일러가 반복문을 모두 펼쳐
 * 지형 셰이더 하나를 컴파일하는 데 25초가 걸렸다. 유니폼을 곱해 두면 펼치지 못한다.
 */
const NOISE = /* glsl */ `
uniform int uOne;
uvec3 pcg(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 hash3(ivec3 p) { return vec3(pcg(uvec3(p + 32768))) * (1.0 / 4294967295.0); }
float corner(ivec3 i, vec3 f, ivec3 o) { return dot(hash3(i + o) * 2.0 - 1.0, f - vec3(o)); }
float noise(vec3 p) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(mix(corner(i, f, ivec3(0,0,0)), corner(i, f, ivec3(1,0,0)), u.x),
        mix(corner(i, f, ivec3(0,1,0)), corner(i, f, ivec3(1,1,0)), u.x), u.y),
    mix(mix(corner(i, f, ivec3(0,0,1)), corner(i, f, ivec3(1,0,1)), u.x),
        mix(corner(i, f, ivec3(0,1,1)), corner(i, f, ivec3(1,1,1)), u.x), u.y), u.z);
}
float fbm(vec3 p, int octaves) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < octaves * uOne; i++) { sum += amp * noise(p); p = p * 2.03 + 11.7; amp *= 0.5; }
  return sum;
}
`

const COMMON_VERTEX = /* glsl */ `
varying vec3 vDir;
varying vec3 vWorld;
void main() {
  vDir = position;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`
export const planetVertex = COMMON_VERTEX

const OUTPUT = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`

/** 지층을 볼 때 도려내는 쐐기. 행성이 돌아도 단면은 고정되도록 월드 좌표로 계산한다. */
const CUT = /* glsl */ `
uniform float uCutYaw;
uniform float uCutHalf;
void cutWedge(vec3 p) {
  if (uCutHalf <= 0.001) return;
  float a = atan(p.x, p.z) - uCutYaw;
  a = abs(atan(sin(a), cos(a)));
  if (a < uCutHalf) discard;
}
`

/**
 * 지형을 큐브맵에 한 번만 굽는다.
 * R 높이(가스 행성은 띠), G 색 변화용 노이즈, B 구름, A 크레이터(가스 행성은 폭풍)
 */
export const bakeFragment = /* glsl */ `
precision highp float;
precision highp int;
varying vec3 vDir;
uniform float uSeed;
uniform bool uGas;
uniform int uCount;
uniform vec4 uRegions[8];
${NOISE}
float ridged(vec3 p) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 6 * uOne; i++) {
    float n = 1.0 - abs(noise(p)) * 2.0;
    sum += amp * n * n; p = p * 2.1 + 5.3; amp *= 0.5;
  }
  return sum;
}
float craterField(vec3 d) {
  float sum = 0.0, freq = 2.6, amp = 1.0;
  for (int o = 0; o < 4 * uOne; o++) {
    vec3 p = d * freq + uSeed;
    ivec3 cell = ivec3(floor(p));
    for (int x = -1; x <= uOne; x++) for (int y = -1; y <= uOne; y++) for (int z = -1; z <= uOne; z++) {
      ivec3 c = cell + ivec3(x, y, z);
      vec3 h = hash3(c);
      float size = 0.18 + 0.3 * h.x * h.y;
      float r = distance(p, vec3(c) + h) / size;
      if (r < 1.6) sum += amp * (r < 1.0 ? (r * r - 1.0) * 0.8 : 0.0) + amp * 0.4 * exp(-14.0 * (r - 1.0) * (r - 1.0));
    }
    freq *= 2.2; amp *= 0.55;
  }
  return sum;
}
vec4 rocky(vec3 d, vec3 off) {
  vec3 warp = vec3(fbm(d * 2.2 + off, 5), fbm(d * 2.2 + off + 31.0, 5), fbm(d * 2.2 + off + 57.0, 5));
  float base = fbm(d * 1.7 + off + warp * 0.8, 8);
  float ridge = ridged(d * 2.6 + off + warp * 0.6);
  float height;
  if (uCount > 0) {
    float land = 0.0;
    for (int i = 0; i < uCount; i++) {
      float a = acos(clamp(dot(d, uRegions[i].xyz), -1.0, 1.0)) + warp.x * 0.75 + warp.y * 0.35;
      land = max(land, 1.0 - smoothstep(uRegions[i].w * 0.35, uRegions[i].w * 1.15, a));
    }
    height = 0.27 + land * 0.38 + base * 0.2 + (ridge - 0.35) * 0.3 * land;
  } else {
    height = 0.41 + base * 0.62 + (ridge - 0.35) * 0.22;
  }
  float cloud = fbm(d * vec3(2.2, 3.4, 2.2) + off * 1.3 + warp * 1.6, 7) + 0.5;
  return vec4(height, fbm(d * 5.0 + off, 6) + 0.5, cloud, craterField(d));
}
vec4 gas(vec3 d, vec3 off) {
  float storm = 0.0;
  vec3 q = d;
  for (int i = 0; i < uCount; i++) {
    vec3 c = uRegions[i].xyz;
    vec3 delta = d - c;
    delta.y *= 1.9;
    float r = length(delta) / (uRegions[i].w * 0.62);
    float pull = exp(-r * r * 1.6);
    float s = sin(pull * 5.0), k = cos(pull * 5.0);
    vec3 rel = q - c;
    q = c + rel * k + cross(c, rel) * s + c * dot(c, rel) * (1.0 - k);
    storm = max(storm, 1.0 - smoothstep(0.55, 1.0, r + noise(d * 9.0 + off) * 0.12));
  }
  vec3 stretched = q * vec3(1.6, 7.0, 1.6) + off;
  float flow = fbm(stretched + fbm(q * vec3(4.0, 9.0, 4.0) + off, 5) * 1.4, 6);
  float band = 0.5 + 1.15 * noise(vec3(q.y * 7.0 + flow * 0.7, uSeed, 3.1)) + flow * 0.3;
  return vec4(band, fbm(q * vec3(7.0, 22.0, 7.0) + off, 6) + 0.5, 0.0, storm);
}
void main() {
  vec3 d = normalize(vDir);
  vec3 off = vec3(uSeed * 1.37, uSeed * 0.71, uSeed * 2.11);
  gl_FragColor = uGas ? gas(d, off) : rocky(d, off);
}
`

const RING_PROFILE = /* glsl */ `
uniform vec2 uRing;
float ringNoise(float x) {
  float i = floor(x), f = fract(x);
  float a = fract(float(pcg(uvec3(uint(i), 7u, 3u)).x) / 4294967295.0);
  float b = fract(float(pcg(uvec3(uint(i) + 1u, 7u, 3u)).x) / 4294967295.0);
  return mix(a, b, f * f * (3.0 - 2.0 * f));
}
float ringDensity(float r) {
  float t = (r - uRing.x) / max(uRing.y - uRing.x, 0.001);
  if (t < 0.0 || t > 1.0) return 0.0;
  float d = 0.35 + 0.4 * ringNoise(t * 14.0 + 2.0) + 0.3 * ringNoise(t * 70.0 + 9.0);
  d *= 1.0 - 0.85 * smoothstep(0.02, 0.0, abs(t - 0.66) - 0.015);
  return clamp(d, 0.0, 1.0) * smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.94, t);
}
`

export const surfaceFragment = /* glsl */ `
precision highp float;
precision highp int;
varying vec3 vDir;
varying vec3 vWorld;
uniform mat4 modelMatrix;
uniform samplerCube uMap;
uniform float uTexel;
uniform bool uGas;
uniform vec3 uLow, uMid, uHigh, uSea, uAir, uCloudColor, uSun, uAccent, uRingNormal;
uniform float uSeaLevel, uRelief, uIce, uCraters, uAirDensity, uClouds, uCloudSpin, uRadius, uRingOn, uFocusAmount;
uniform int uCount, uFocus;
uniform vec4 uRegions[8];
${NOISE}
${CUT}
${RING_PROFILE}
float heightAt(vec3 d) {
  vec4 t = textureCube(uMap, d);
  return uGas ? t.r * 0.12 + t.g * 0.05 : t.r + t.a * uCraters * 0.05;
}
vec3 spinY(vec3 d, float a) { float s = sin(a), c = cos(a); return vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z); }
void main() {
  cutWedge(vWorld);
  vec3 d = normalize(vDir);
  vec4 tex = textureCube(uMap, d);
  float h = heightAt(d);
  vec3 geoN = normalize(mat3(modelMatrix) * d);
  vec3 view = normalize(cameraPosition - vWorld);

  vec3 t = normalize(cross(abs(d.y) < 0.95 ? vec3(0, 1, 0) : vec3(1, 0, 0), d));
  vec3 b = cross(d, t);
  float e = uTexel;
  vec2 slope = vec2(heightAt(normalize(d + t * e)) - h, heightAt(normalize(d + b * e)) - h) / e;

  // 0이면 바다 없음. 그 외에는 대륙이 완전히 잠기지 않는 범위로 옮긴다.
  float sea = uSeaLevel < 0.01 || uGas ? -10.0 : mix(0.3, 0.56, uSeaLevel);
  float water = 1.0 - smoothstep(sea - 0.002, sea + 0.002, h);
  float ice = 0.0;
  vec3 color;
  if (uGas) {
    float band = clamp(mix(0.5, tex.r, 0.35 + uRelief), 0.0, 1.0);
    color = mix(uLow, uMid, smoothstep(0.15, 0.5, band));
    color = mix(color, uHigh, smoothstep(0.5, 0.85, band));
    color *= 0.9 + 0.2 * mix(0.5, tex.g, 0.4 + uRelief * 0.6);
    color = mix(color, uSea * (0.75 + 0.5 * tex.g), tex.a * 0.85);
    water = 0.0;
  } else {
    float ground = sea > 0.0 ? (h - sea) / (0.86 - sea) : (h - 0.22) / 0.6;
    float mottled = ground + (tex.g - 0.5) * 0.45;
    color = mix(uLow, uMid, smoothstep(0.12, 0.5, mottled));
    color = mix(color, uHigh, smoothstep(0.55, 0.95, mottled));
    color *= 0.82 + 0.36 * tex.g;
    float depth = clamp((sea - h) * 7.0, 0.0, 1.0);
    vec3 ocean = mix(uSea * 1.7 + vec3(0.0, 0.04, 0.04), uSea * 0.55, sqrt(depth));
    color = mix(color, ocean, water);
    float cap = abs(d.y) + (tex.g - 0.5) * 0.22 + max(h - 0.5, 0.0) * 0.1;
    float edge = 1.02 - uIce * 0.62;
    ice = uIce < 0.01 ? 0.0 : smoothstep(edge, edge + 0.04, cap);
    color = mix(color, vec3(0.82, 0.88, 0.93), ice);
  }

  float bump = (uGas ? 0.03 : 0.55) * uRelief * (1.0 - water * (1.0 - ice * 0.3));
  vec3 n = normalize(mat3(modelMatrix) * normalize(d - (t * slope.x + b * slope.y) * bump));

  float sunGeo = dot(geoN, uSun);
  float light = max(dot(n, uSun), 0.0) * smoothstep(-0.08, 0.12, sunGeo);
  // 대기가 짙을수록 낮과 밤의 경계가 부드러워진다.
  light = mix(light, smoothstep(-0.25, 1.0, sunGeo), uAirDensity * 0.35);

  if (uClouds > 0.01 && !uGas) {
    vec3 toward = normalize(d + inverse(mat3(modelMatrix)) * uSun * uRadius * 0.02);
    float c = textureCube(uMap, spinY(toward, uCloudSpin)).b;
    light *= 1.0 - 0.55 * smoothstep(0.78 - uClouds * 0.6, 1.02 - uClouds * 0.6, c);
  }
  if (uRingOn > 0.5) {
    float along = -dot(vWorld, uRingNormal) / dot(uSun, uRingNormal);
    if (along > 0.0) light *= 1.0 - 0.8 * ringDensity(length(vWorld + uSun * along) / uRadius);
  }

  vec3 lit = color * (light * 1.45 + 0.012);
  vec3 halfway = normalize(view + uSun);
  lit += water * (1.0 - ice) * light * vec3(1.0, 0.93, 0.82) * pow(max(dot(geoN, halfway), 0.0), 260.0) * 0.55;

  float rim = pow(1.0 - max(dot(geoN, view), 0.0), 3.0);
  lit = mix(lit, uAir * smoothstep(-0.2, 0.7, sunGeo) * 0.95, rim * uAirDensity * 0.75);

  if (uFocus >= 0 && uFocus < uCount) {
    int nearest = 0; float best = -2.0;
    for (int i = 0; i < uCount; i++) { float k = dot(d, uRegions[i].xyz); if (k > best) { best = k; nearest = i; } }
    if (nearest == uFocus) {
      float line;
      if (uGas) line = smoothstep(0.08, 0.4, tex.a) * smoothstep(0.95, 0.6, tex.a);
      else if (sea > 0.0) line = smoothstep(0.03, 0.0, abs(h - sea));
      else { float a = acos(clamp(best, -1.0, 1.0)); line = smoothstep(0.025, 0.0, abs(a - uRegions[nearest].w * 0.9)); }
      lit += uAccent * line * uFocusAmount * 0.9;
    }
  }
  gl_FragColor = vec4(lit, 1.0);
  ${OUTPUT}
}
`

export const cloudFragment = /* glsl */ `
precision highp float;
varying vec3 vDir;
varying vec3 vWorld;
uniform mat4 modelMatrix;
uniform samplerCube uMap;
uniform vec3 uCloudColor, uSun;
uniform float uClouds;
${CUT}
void main() {
  cutWedge(vWorld);
  vec3 d = normalize(vDir);
  float c = textureCube(uMap, d).b;
  float alpha = smoothstep(0.78 - uClouds * 0.6, 1.02 - uClouds * 0.6, c);
  vec3 n = normalize(mat3(modelMatrix) * d);
  float toward = textureCube(uMap, normalize(d + inverse(mat3(modelMatrix)) * uSun * 0.012)).b;
  float shade = clamp(1.0 + (c - toward) * 5.0, 0.55, 1.25);
  float light = smoothstep(-0.12, 0.9, dot(n, uSun)) * shade;
  gl_FragColor = vec4(uCloudColor * (light * 1.25 + 0.006), alpha * 0.92);
  ${OUTPUT}
}
`

/** 시선이 대기층을 지나는 구간을 8번 샘플링해 밀도를 누적한다. 행성 중심은 항상 원점이다. */
export const airFragment = /* glsl */ `
precision highp float;
varying vec3 vWorld;
uniform vec3 uAir, uSun;
uniform float uAirDensity, uRadius, uShell, uFade;
void main() {
  vec3 ro = cameraPosition / uRadius;
  vec3 rd = normalize(vWorld - cameraPosition);
  float b = dot(ro, rd);
  float outer = b * b - dot(ro, ro) + uShell * uShell;
  if (outer < 0.0) discard;
  float near = -b - sqrt(outer), far = -b + sqrt(outer);
  float ground = b * b - dot(ro, ro) + 1.0;
  if (ground > 0.0) far = min(far, -b - sqrt(ground));
  float stepLength = (far - near) / 8.0;
  float glow = 0.0, dusk = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 p = ro + rd * (near + (float(i) + 0.5) * stepLength);
    float r = length(p);
    float density = exp(-(r - 1.0) / ((uShell - 1.0) * 0.28)) * stepLength;
    float sun = dot(p / r, uSun);
    glow += density * smoothstep(-0.25, 0.45, sun);
    dusk += density * smoothstep(-0.3, 0.0, sun) * smoothstep(0.35, 0.0, sun);
  }
  vec3 color = uAir * glow * 1.7 + vec3(1.0, 0.42, 0.18) * dusk * 0.55;
  float amount = 1.0 - exp(-(glow + dusk * 0.4) * 3.2 * uAirDensity);
  gl_FragColor = vec4(color * uAirDensity * uFade, amount * 0.35 * uFade);
  ${OUTPUT}
}
`

export const ringFragment = /* glsl */ `
precision highp float;
precision highp int;
varying vec3 vDir;
varying vec3 vWorld;
uniform vec3 uRingColor, uSun, uRingNormal;
uniform float uRadius, uFade;
${NOISE}
${RING_PROFILE}
void main() {
  float r = length(vDir.xy);
  float density = ringDensity(r);
  vec3 p = vWorld / uRadius;
  float along = dot(p, uSun);
  float miss = length(p - uSun * along);
  float shadow = along < 0.0 ? smoothstep(0.97, 1.03, miss) : 1.0;
  float light = 0.45 + 0.75 * abs(dot(uRingNormal, uSun));
  vec3 color = uRingColor * (0.75 + 0.5 * density) * light * mix(0.04, 1.35, shadow);
  gl_FragColor = vec4(color, density * 0.92 * uFade);
  ${OUTPUT}
}
`

export const strataFragment = /* glsl */ `
precision highp float;
precision highp int;
varying vec3 vDir;
varying vec3 vWorld;
uniform vec3 uColors[8];
uniform vec3 uCrust;
uniform int uCount, uFocus;
uniform float uCore, uTop, uTime;
${NOISE}
void main() {
  float r = length(vDir.xy);
  vec3 p = vec3(vDir.xy, 4.0);
  float wave = (noise(p * 5.0) * 0.022 + noise(p * 14.0) * 0.008) * smoothstep(1.0, 0.9, r);
  float q = r + wave;
  vec3 color;
  if (q < uCore) {
    float heat = 1.0 - q / uCore;
    color = mix(vec3(2.2, 0.55, 0.08), vec3(3.2, 2.2, 0.9), smoothstep(0.0, 0.7, heat + noise(p * 9.0 + uTime * 0.15) * 0.3));
  } else if (q > uTop || uCount == 0) {
    color = uCrust * 0.7;
  } else {
    float depth = (uTop - q) / (uTop - uCore) * float(uCount);
    int layer = clamp(int(floor(depth)), 0, uCount - 1);
    float inside = fract(depth);
    float angle = atan(vDir.y, vDir.x);
    float bed = fbm(vec3(r * 46.0, angle * 3.0, float(layer) * 7.0), 4);
    float grit = noise(p * 90.0);
    color = uColors[layer] * (0.95 + bed * 0.9 + grit * 0.25);
    color *= 0.62 + 0.38 * smoothstep(0.0, 0.1, inside) * smoothstep(1.0, 0.94, inside);
    if (uFocus >= 0) color *= layer == uFocus ? 1.75 : 0.45;
    color += vec3(0.9, 0.2, 0.03) * 0.5 * smoothstep(uCore + 0.18, uCore, q);
  }
  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT}
}
`

/** 은하의 행성 전부(와 위성)를 드로우콜 한 번으로 그리는 간략 셰이더 */
export const farVertex = /* glsl */ `
attribute vec3 aLow, aMid, aHigh, aSea;
attribute vec4 aAir, aLook;
varying vec3 vDir, vWorld, vNormalW, vCenter, vLow, vMid, vHigh, vSea;
varying vec4 vAir, vLook;
void main() {
  vDir = position;
  mat4 m = modelMatrix * instanceMatrix;
  vec4 world = m * vec4(position, 1.0);
  vWorld = world.xyz;
  vCenter = m[3].xyz;
  vNormalW = normalize(mat3(m) * position);
  vLow = aLow; vMid = aMid; vHigh = aHigh; vSea = aSea; vAir = aAir; vLook = aLook;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`
export const farFragment = /* glsl */ `
precision highp float;
precision highp int;
varying vec3 vDir, vWorld, vNormalW, vCenter, vLow, vMid, vHigh, vSea;
varying vec4 vAir, vLook;
uniform vec3 uSun;
uniform float uCentral;
${NOISE}
void main() {
  vec3 d = normalize(vDir), n = normalize(vNormalW);
  vec3 sun = uCentral > 0.5 ? normalize(-vCenter + vec3(0.0, 9.0, 0.0)) : uSun;
  float seed = vLook.x;
  vec3 color;
  if (vLook.z > 0.5) {
    float flow = fbm(d * vec3(2.0, 7.0, 2.0) + seed, 3);
    float band = 0.5 + 0.9 * noise(vec3(d.y * 5.5 + flow, seed, 3.1)) + flow * 0.3;
    color = mix(mix(vLow, vMid, smoothstep(0.15, 0.5, band)), vHigh, smoothstep(0.5, 0.85, band));
  } else {
    float h = 0.47 + fbm(d * 1.7 + seed * 1.37, 3) * 0.8;
    color = mix(mix(vLow, vMid, smoothstep(0.45, 0.58, h)), vHigh, smoothstep(0.6, 0.75, h));
    if (vLook.y > 0.01) color = mix(vSea, color, smoothstep(-0.01, 0.01, h - mix(0.3, 0.56, vLook.y)));
    if (vLook.w > 0.01) color = mix(color, vec3(0.85, 0.9, 0.95), smoothstep(0.0, 0.05, abs(d.y) - 1.02 + vLook.w * 0.62));
  }
  float light = max(dot(n, sun), 0.0);
  float rim = pow(1.0 - max(dot(n, normalize(cameraPosition - vWorld)), 0.0), 2.5);
  vec3 lit = color * (light * 1.6 + (uCentral > 0.5 ? 0.12 : 0.02));
  lit += vAir.rgb * rim * vAir.a * (0.25 + light) * 1.4;
  gl_FragColor = vec4(lit, 1.0);
  ${OUTPUT}
}
`
