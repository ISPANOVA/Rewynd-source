// A flight over a rough landscape with snow, fast turns and a still foreground: what game footage asks of an encoder. The picture depends only on its number k (60 a second), so the same k in two recordings is the same picture.
#pragma once
static const char WORLD[] = R"(
cbuffer C : register(b0) { float T; float K; float2 R; float4 X; }; // X.x: no snow
float h1(uint n) { n = (n << 13) ^ n; n = n * (n * n * 15731u + 789221u) + 1376312589u; return float(n & 0x7fffffffu) / 2147483647.0; }
float h2(int2 p) { return h1(uint(p.x) * 1973u + uint(p.y) * 9277u + 26699u); }
float vn(float2 p) { int2 i = int2(floor(p)); float2 f = frac(p); f = f * f * (3 - 2 * f); return lerp(lerp(h2(i), h2(i + int2(1, 0)), f.x), lerp(h2(i + int2(0, 1)), h2(i + int2(1, 1)), f.x), f.y); }
float fbm(float2 p, int o) { float a = 0.5, s = 0; for (int i = 0; i < o; i++) { s += a * vn(p); p = float2(p.x * 1.6 - p.y * 1.2, p.x * 1.2 + p.y * 1.6); a *= 0.5; } return s; }
float height(float2 p) { return 9 * fbm(p * 0.05, 4) + 0.6 * vn(p * 0.9); }
void vs(uint i : SV_VertexID, out float4 o : SV_Position) { o = float4(i == 2 ? 3 : -1, i == 1 ? 3 : -1, 0, 1); }
float4 ps(float4 sp : SV_Position) : SV_Target {
  float2 uv = (sp.xy - R * 0.5) / R.y; float yaw = 0.9 * sin(T * 0.7) + 0.5 * sin(T * 1.9), pitch = -0.18 + 0.12 * sin(T * 1.3); float3 ro = float3(T * 9, 0, 4 * sin(T * 0.4)); ro.y = height(ro.xz) * 0.4 + 9.5;
  float3 rd = normalize(float3(1.1, -uv.y, uv.x)); float cp = cos(pitch), s = sin(pitch); rd = float3(rd.x * cp - rd.y * s, rd.x * s + rd.y * cp, rd.z); float cy = cos(yaw), sy = sin(yaw); rd = float3(rd.x * cy - rd.z * sy, rd.y, rd.x * sy + rd.z * cy);
  float3 sun = normalize(float3(0.6, 0.45, 0.3)), sky = lerp(float3(0.75, 0.82, 0.9), float3(0.25, 0.45, 0.8), saturate(rd.y * 2.2)); if (rd.y > 0.01) sky = lerp(sky, 1, 0.75 * smoothstep(0.45, 0.8, fbm(rd.xz / rd.y * 1.3 + T * 0.05, 5))); sky += 0.4 * pow(saturate(dot(rd, sun)), 60);
  float t = 0.3, last = 0; bool hit = false; for (int i = 0; i < 90 && t < 130; i++) { float3 p = ro + rd * t; float d = p.y - height(p.xz); if (d < 0.01 * t) { hit = true; break; } last = t; t += max(0.06, d * 0.45); }
  float3 c = sky; if (hit) { for (int j = 0; j < 5; j++) { float m = (last + t) * 0.5; float3 p = ro + rd * m; if (p.y - height(p.xz) < 0) t = m; else last = m; } float3 p = ro + rd * t; float2 e = float2(0.02 + 0.002 * t, 0); float3 n = normalize(float3(height(p.xz - e.xy) - height(p.xz + e.xy), 2 * e.x, height(p.xz - e.yx) - height(p.xz + e.yx)));
    float g = fbm(p.xz * 3.1, 5), f = vn(p.xz * 23), rock = smoothstep(0.75, 0.6, n.y); float3 al = lerp(lerp(float3(0.16, 0.3, 0.08), float3(0.4, 0.42, 0.15), g), float3(0.42, 0.38, 0.34) * (0.6 + 0.8 * g), rock) * (0.65 + 0.7 * f); if (vn(p.xz * 1.7) > 0.78) al = float3(0.75, 0.3, 0.2) * (0.5 + f);
    float l = saturate(dot(n, sun)); c = al * (0.35 * float3(0.6, 0.7, 0.9) + 1.5 * l * float3(1, 0.93, 0.8)); c = lerp(sky, c, exp(-t * 0.018)); }
  if (X.x == 0) for (int L = 1; L < 4; L++) { float2 q = uv * (5.0 + 5 * L) + float2(yaw * 14 + T * (1.2 + L * 0.4), -T * (5.0 + L) - pitch * 14); int2 id = int2(floor(q)); float2 o = float2(h2(id + L * 71), h2(id + L * 171)) * 0.7 + 0.15; float r = length(frac(q) - o); c = lerp(c, 1, 0.75 * smoothstep(0.09, 0.03, r)); }
  float2 w = uv - float2(0.38, 0.34) - 0.01 * float2(sin(T * 5), abs(cos(T * 5))); if (w.x + w.y * 0.25 > 0 && w.x - w.y * 0.2 < 0.2 && w.y > -0.05) c = float3(0.12, 0.12, 0.14) * (0.7 + 0.6 * vn(w * 160)) + 0.25 * smoothstep(0.02, 0, abs(w.x - 0.1));
  if (length(uv) < 0.012 && min(abs(uv.x), abs(uv.y)) < 0.0015) c = 1; // crosshair
  if (abs(uv.x + 0.65) < 0.2 && abs(uv.y - 0.42) < 0.02) c = lerp(c * 0.3, float3(0.2, 0.9, 0.3), step(uv.x + 0.65, 0.12)); // health bar
  c = pow(saturate(c), 0.8); int2 cell = int2(sp.xy) / int2(34, 54); if (sp.y < 108) { c = 0.5; if (sp.y >= 54 / 2 * 1 && sp.y < 54 * 2.5 - 54 && cell.x >= 1 && cell.x < 33) c = (uint(K) >> (32 - cell.x)) & 1 ? 1 : 0; }
  return float4(c, 1); }
)";
