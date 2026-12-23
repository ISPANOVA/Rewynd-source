// The sound table: every track is a line of 48 kHz stereo samples on ONE timeline shared with the picture (sample 0 = picture 0).
// Sources write where their real capture time says; the writer takes finished stretches out. No Windows code here (tested on its own).
#pragma once
#include <cstdint>
#include <cmath>
#include <cstring>
#include <vector>
#include <mutex>

class Mixer {
public:
  static const int LEN = 1 << 17, MAXT = 7; // 2.7 s
  Mixer(int tracks) : nt(tracks) { b.assign((size_t)nt * LEN * 2, 0.f); }
  // n stereo samples at place pos, added to every track of the mask
  void add(int64_t pos, const float* s, int n, uint32_t mask) {
    std::lock_guard<std::mutex> g(m);
    if (pos < taken) { int64_t cut = taken - pos; late += cut < n ? cut : n; if (cut >= n) return; s += cut * 2; n -= (int)cut; pos = taken; }
    if (pos + n > taken + LEN) { if (pos >= taken + LEN) return; n = (int)(taken + LEN - pos); }
    for (int t = 0; t < nt; t++) if (mask & (1u << t)) { float* line = &b[(size_t)t * LEN * 2]; for (int i = 0; i < n; i++) { int k = (int)((pos + i) & (LEN - 1)) * 2; line[k] += s[i * 2]; line[k + 1] += s[i * 2 + 1]; } }
  }
  // the next n samples of every track (16-bit, softly limited), then forgotten. out: tracks x n x 2. quiet: bit t set = track t was pure silence
  void take(int n, int16_t* o, uint32_t& quiet) {
    std::lock_guard<std::mutex> g(m); quiet = 0;
    for (int t = 0; t < nt; t++) { float* line = &b[(size_t)t * LEN * 2]; int16_t* q = o + (size_t)t * n * 2; bool any = false;
      for (int i = 0; i < n; i++) for (int c = 0; c < 2; c++) { float& x = line[((taken + i) & (LEN - 1)) * 2 + c]; float v = x; x = 0; if (v != 0.f) any = true; *q++ = lim(v); }
      if (!any) quiet |= 1u << t; }
    taken += n;
  }
  int64_t at() { std::lock_guard<std::mutex> g(m); return taken; }
  int tracks() const { return nt; }
  int64_t late = 0;
private:
  // several sounds added together may pass full scale: above -1.4 dB the curve bends instead of clipping hard
  static int16_t lim(float v) { const float k = 0.85f; float a = std::fabs(v); if (a > k) { float x = (a - k) / (1.f - k); a = k + (1.f - k) * std::tanh(x); v = v < 0 ? -a : a; } return (int16_t)std::lrintf(v * 32767.f); }
  int nt; std::vector<float> b; int64_t taken = 0; std::mutex m;
};

// one sound source on the timeline. Its packets carry their capture time; a sound card's clock is never exactly the PC's, so the
// place slowly slips: one sample is repeated or left out now and then, where it is least audible, and it stays within half a millisecond.
class Feed {
public:
  void push(int64_t want, const float* s, int n, Mixer& mx, uint32_t mask) {
    if (n <= 0) return;
    double d = (double)(want - next);
    if (!on || d > GAP || d < -GAP) { // first packet, or the source stopped for a while and came back
      if (on && d < 0) { int64_t back = next - want; if (back < 48000 * 2) { if (back >= n) { return; } s += back * 2; n -= (int)back; want = next; } }
      if (on) jumps++;
      next = want; on = true; err = 0; d = 0;
    }
    err += (d - err) * 0.03; // timestamps shake a little from packet to packet: only the steady part counts
    if (n > 32 && (err > 20 || err < -20)) {
      int best = 1; float bd = 1e9f; for (int i = 1; i < n - 1; i++) { float q = std::fabs(s[i * 2] - s[i * 2 - 2]) + std::fabs(s[i * 2 + 1] - s[i * 2 - 1]); if (q < bd) { bd = q; best = i; if (q == 0) break; } }
      if (err > 0) { mx.add(next, s, best, mask); mx.add(next + best, s + (best - 1) * 2, 1, mask); mx.add(next + best + 1, s + best * 2, n - best, mask); next += n + 1; err -= 1; }
      else { mx.add(next, s, best, mask); mx.add(next + best, s + (best + 1) * 2, n - best - 1, mask); next += n - 1; err += 1; }
      fixes++; return;
    }
    mx.add(next, s, n, mask); next += n;
  }
  void restart() { on = false; }
  int64_t fixes = 0, jumps = 0; double err = 0;
private:
  static constexpr double GAP = 48000 * 0.07; bool on = false; int64_t next = 0;
};
