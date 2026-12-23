// A busy picture that can be made again exactly elsewhere: the test compares every recorded frame with the original
#pragma once
#include <cstdint>
#include <vector>
#include <cmath>
static const int DW = 2880, DH = 1620;
inline std::vector<uint32_t> detail() { // 0xAABBGGRR
  std::vector<uint32_t> p((size_t)DW * DH); uint32_t s = 12345; auto rnd = [&] { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return s; }; std::vector<int> ch[3]; for (auto& c : ch) c.assign((size_t)DW * DH, 60);
  for (int o = 0; o < 6; o++) { int step = 320 >> o, gw = DW / step + 2, gh = DH / step + 2, amp = 110 >> o; for (auto& c : ch) { std::vector<int> g((size_t)gw * gh); for (auto& v : g) v = (int)(rnd() % (uint32_t)amp); for (int y = 0; y < DH; y++) for (int x = 0; x < DW; x++) { int gx = x / step, gy = y / step, fx = x % step, fy = y % step; int a = g[(size_t)gy * gw + gx] * (step - fx) + g[(size_t)gy * gw + gx + 1] * fx, b = g[(size_t)(gy + 1) * gw + gx] * (step - fx) + g[(size_t)(gy + 1) * gw + gx + 1] * fx; c[(size_t)y * DW + x] += (int)(((int64_t)a * (step - fy) + (int64_t)b * fy) / ((int64_t)step * step)); } } }
  for (int k = 0; k < 900; k++) { int x = rnd() % (DW - 200), y = rnd() % (DH - 120), w = 6 + rnd() % 190, h = 4 + rnd() % 110, r = rnd() % 256, g = rnd() % 256, b = rnd() % 256, kind = rnd() % 3; for (int j = y; j < y + h; j++) for (int i = x; i < x + w; i++) { bool on = kind == 0 || (kind == 1 ? ((i - x) / 3 + (j - y) / 3) % 2 == 0 : (i - x) % 7 < 2 || (j - y) % 9 < 2); if (on) { size_t q = (size_t)j * DW + i; ch[0][q] = r; ch[1][q] = g; ch[2][q] = b; } } }
  for (size_t i = 0; i < p.size(); i++) { int n = (int)(rnd() % 9) - 4; auto c = [&](int k) { int v = ch[k][i] + n; return (uint32_t)(v < 0 ? 0 : v > 255 ? 255 : v); }; p[i] = 0xFF000000u | c(2) << 16 | c(1) << 8 | c(0); } return p; }
inline void detailAt(int64_t t, int& x, int& y) { double a = (double)(t % 1000000); x = (int)(480 + 479 * std::sin(a / 700)); y = (int)(270 + 269 * std::sin(a / 910)); }
