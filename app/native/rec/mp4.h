// The replay's pieces: small complete MP4 files, one after the other, each beginning with a full picture.
// A piece is put together in memory and written to the drive in ONE go when it is finished (two seconds of video at a time).
// Every sound has its real offset inside the piece, so joined pieces keep picture and sound exactly where they were.
// Format: ISO/IEC 14496-12 / -14 / -15 (public standards). No Windows code here (tested on its own).
#pragma once
#include <algorithm>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>
#include <deque>
#include <functional>

namespace mp4 {
typedef std::vector<uint8_t> Bytes;
enum { VTS = 90000, ATS = 48000, MTS = 720000 }; // picture, sound and movie clocks (the movie's divides evenly into both)

struct W { // boxes are built from the inside out
  Bytes b;
  void u8(uint32_t v) { b.push_back((uint8_t)v); } void u16(uint32_t v) { u8(v >> 8); u8(v); } void u24(uint32_t v) { u8(v >> 16); u16(v); } void u32(uint32_t v) { u16(v >> 16); u16(v); } void u64(uint64_t v) { u32((uint32_t)(v >> 32)); u32((uint32_t)v); }
  void str(const char* s) { while (*s) u8((uint8_t)*s++); } void raw(const Bytes& x) { b.insert(b.end(), x.begin(), x.end()); } void zero(int n) { b.insert(b.end(), n, 0); }
  template <class F> void box(const char* t, F f) { size_t at = b.size(); u32(0); str(t); f(); uint32_t n = (uint32_t)(b.size() - at); b[at] = n >> 24; b[at + 1] = n >> 16; b[at + 2] = n >> 8; b[at + 3] = n; }
  template <class F> void full(const char* t, int ver, uint32_t flags, F f) { box(t, [&] { u8(ver); u24(flags); f(); }); }
};

// ---- the encoder's stream -> the shape MP4 wants (lengths instead of start codes; the headers kept apart) ----
struct Nal { const uint8_t* p; size_t n; };
inline std::vector<Nal> nals(const uint8_t* p, size_t n) {
  std::vector<Nal> v; size_t i = 0, start = (size_t)-1;
  auto close = [&](size_t end) { if (start != (size_t)-1) { while (end > start && p[end - 1] == 0) end--; if (end > start) v.push_back({ p + start, end - start }); } };
  while (i + 2 < n) { if (p[i + 2] > 1) { i += 3; continue; } if (p[i] == 0 && p[i + 1] == 0 && p[i + 2] == 1) { close(i); i += 3; start = i; } else i++; }
  close(n); return v;
}
struct Codec { std::string kind; /* h264 | hevc | av1 */ Bytes vps, sps, pps; int w = 0, h = 0; bool ready() const { return kind == "av1" ? !sps.empty() : !sps.empty() && !pps.empty() && (kind != "hevc" || !vps.empty()); } bool same(const Codec& o) const { return kind == o.kind && vps == o.vps && sps == o.sps && pps == o.pps; } };

// one coded picture -> its MP4 bytes; headers found on the way go into c. returns true when it is a full picture (a clip can begin here)
inline bool sample(const uint8_t* p, size_t n, Codec& c, Bytes& o) {
  o.clear(); o.reserve(n + 16); bool key = false;
  if (c.kind == "av1") { // OBUs: temporal delimiters are left out, a sequence header marks a full picture
    size_t i = 0; while (i < n) { size_t at = i; uint8_t h = p[i++]; int type = (h >> 3) & 15; if (h & 4) i++; size_t len = n - i; if (h & 2) { len = 0; for (int k = 0; k < 8 && i < n; k++) { uint8_t x = p[i++]; len |= (size_t)(x & 127) << (7 * k); if (!(x & 128)) break; } } if (i + len > n) break; if (type == 1) { key = true; c.sps.assign(p + at, p + i + len); } if (type != 2) o.insert(o.end(), p + at, p + i + len); i += len; }
    return key;
  }
  bool hevc = c.kind == "hevc";
  for (auto& x : nals(p, n)) {
    int t = hevc ? (x.p[0] >> 1) & 63 : x.p[0] & 31;
    if (hevc ? t == 32 : false) { c.vps.assign(x.p, x.p + x.n); continue; }
    if (t == (hevc ? 33 : 7)) { c.sps.assign(x.p, x.p + x.n); continue; }
    if (t == (hevc ? 34 : 8)) { c.pps.assign(x.p, x.p + x.n); continue; }
    if (t == (hevc ? 35 : 9)) continue; // access unit delimiter: MP4 has its own
    if (hevc ? (t >= 16 && t <= 21) : t == 5) key = true;
    uint32_t l = (uint32_t)x.n; o.push_back(l >> 24); o.push_back(l >> 16); o.push_back(l >> 8); o.push_back(l); o.insert(o.end(), x.p, x.p + x.n);
  }
  return key;
}
inline Bytes unescape(const Bytes& a) { Bytes o; for (size_t i = 0; i < a.size(); i++) { if (i >= 2 && a[i] == 3 && a[i - 1] == 0 && a[i - 2] == 0) continue; o.push_back(a[i]); } return o; }
inline void config(W& w, const Codec& c) {
  if (c.kind == "h264") w.box("avcC", [&] { w.u8(1); w.u8(c.sps[1]); w.u8(c.sps[2]); w.u8(c.sps[3]); w.u8(0xFF); w.u8(0xE1); w.u16((uint32_t)c.sps.size()); w.raw(c.sps); w.u8(1); w.u16((uint32_t)c.pps.size()); w.raw(c.pps); if (c.sps[1] >= 100) { w.u8(0xFD); w.u8(0xF8); w.u8(0xF8); w.u8(0); } });
  else if (c.kind == "hevc") w.box("hvcC", [&] { Bytes s = unescape(c.sps); s.resize(s.size() < 15 ? 15 : s.size()); // profile, tier and level: 12 bytes from byte 3 of the SPS
      w.u8(1); for (int i = 3; i < 15; i++) w.u8(s[i]); w.u16(0xF000); w.u8(0xFC); w.u8(0xFD); w.u8(0xF8); w.u8(0xF8); w.u16(0); w.u8(0x0F); w.u8(3);
      const Bytes* a[3] = { &c.vps, &c.sps, &c.pps }; for (int i = 0; i < 3; i++) { w.u8(0x80 | (32 + i)); w.u16(1); w.u16((uint32_t)a[i]->size()); w.raw(*a[i]); } });
  else w.box("av1C", [&] { // main profile, level from the sequence header (written by the encoder), 8 bit 4:2:0
      const Bytes& s = c.sps; size_t i = 1; if (s[0] & 4) i++; if (s[0] & 2) while (i < s.size() && (s[i++] & 128)) {} uint8_t b0 = i < s.size() ? s[i] : 0, b1 = i + 1 < s.size() ? s[i + 1] : 0, b2 = i + 2 < s.size() ? s[i + 2] : 0, b3 = i + 3 < s.size() ? s[i + 3] : 0;
      // seq_profile(3) still(1) reduced(1) timing_info(1) [0] initial_display_delay(1) op_cnt(5) op_idc(12) level(5) tier?
      uint32_t bits = (uint32_t)b0 << 24 | b1 << 16 | b2 << 8 | b3; int level = (b0 & 4) ? 13 : (int)((bits >> (32 - 24 - 5)) & 31) , tier = 0; w.u8(0x81); w.u8((s.size() > i ? (b0 >> 5) << 5 : 0) | level); w.u8((tier << 7) | 0x0C); w.u8(0); w.raw(s); });
}

struct AudioTrack { std::string name; Bytes asc; int kbps = 160; };
struct VSamp { Bytes d; int64_t pts; bool key; uint32_t n = 0; };
struct ASamp { Bytes d; int64_t pos; uint32_t n = 0; };
struct Ch { int tr; size_t from, n; uint64_t off; }; // a run of samples of one track inside the file (tr 0 = picture)

inline Bytes opening(const Codec& c) { W f; f.box("ftyp", [&] { f.str("isom"); f.u32(512); f.str("isom"); f.str("iso2"); f.str(c.kind == "av1" ? "av01" : c.kind == "hevc" ? "hvc1" : "avc1"); f.str("mp41"); }); f.u32(0); f.str("mdat"); return f.b; } // the data's size is filled in when the piece is finished: until then it reads as unfinished
// the index of one finished piece (it follows the data). t0/t1: the piece's beginning and end on the picture clock
inline Bytes index(const Codec& c, const std::vector<AudioTrack>& at, const std::vector<VSamp>& v, const std::vector<std::vector<ASamp>>& a, const std::vector<Ch>& ch, int64_t t0, int64_t t1, uint32_t unixTime) {
  std::vector<int64_t> when(v.size()); bool mixed = false; for (size_t i = 0; i < v.size(); i++) { when[i] = v[i].pts; mixed |= i && v[i].pts < v[i - 1].pts; } if (mixed) std::sort(when.begin(), when.end()); // decoding order and showing order differ only if the encoder makes B pictures
  uint32_t dur = (uint32_t)((t1 - t0) * (MTS / VTS)), mac = unixTime + 2082844800u;
  auto matrix = [](W& w) { static const uint32_t m[9] = { 0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000 }; for (uint32_t x : m) w.u32(x); };
  W w; w.box("moov", [&] {
    w.full("mvhd", 0, 0, [&] { w.u32(mac); w.u32(mac); w.u32(MTS); w.u32(dur); w.u32(0x10000); w.u16(0x100); w.zero(10); matrix(w); w.zero(24); w.u32((uint32_t)a.size() + 2); });
    for (int t = 0; t <= (int)a.size(); t++) {
      bool vid = t == 0; if (!vid && a[t - 1].empty()) continue; size_t n = vid ? v.size() : a[t - 1].size();
      int64_t lead = vid ? (v[0].pts - t0) * (MTS / VTS) : a[t - 1][0].pos * (MTS / ATS) - t0 * (MTS / VTS); if (lead < 0) lead = 0;
      uint32_t media = vid ? (uint32_t)(t1 - v[0].pts) : (uint32_t)(n * 1024), shown = media * (vid ? MTS / VTS : MTS / ATS);
      w.box("trak", [&] {
        w.full("tkhd", 0, vid || t == 1 ? 3 : 2, [&] { w.u32(mac); w.u32(mac); w.u32(t + 1); w.u32(0); w.u32((uint32_t)lead + shown); w.zero(8); w.u16(0); w.u16(vid ? 0 : 1); w.u16(vid ? 0 : 0x100); w.u16(0); matrix(w); w.u32(vid ? c.w << 16 : 0); w.u32(vid ? c.h << 16 : 0); });
        if (lead > 0) w.box("edts", [&] { w.full("elst", 0, 0, [&] { w.u32(2); w.u32((uint32_t)lead); w.u32(0xFFFFFFFF); w.u32(0x10000); w.u32(shown); w.u32(0); w.u32(0x10000); }); });
        w.box("mdia", [&] {
          w.full("mdhd", 0, 0, [&] { w.u32(mac); w.u32(mac); w.u32(vid ? VTS : ATS); w.u32(media); w.u16(0x55C4); w.u16(0); });
          w.full("hdlr", 0, 0, [&] { w.u32(0); w.str(vid ? "vide" : "soun"); w.zero(12); w.str(vid ? "Video" : at[t - 1].name.c_str()); w.u8(0); });
          w.box("minf", [&] {
            if (vid) w.full("vmhd", 0, 1, [&] { w.zero(8); }); else w.full("smhd", 0, 0, [&] { w.zero(4); });
            w.box("dinf", [&] { w.full("dref", 0, 0, [&] { w.u32(1); w.full("url ", 0, 1, [&] {}); }); });
            w.box("stbl", [&] {
              w.full("stsd", 0, 0, [&] { w.u32(1);
                if (vid) w.box(c.kind == "h264" ? "avc1" : c.kind == "hevc" ? "hvc1" : "av01", [&] { w.zero(6); w.u16(1); w.zero(16); w.u16(c.w); w.u16(c.h); w.u32(0x480000); w.u32(0x480000); w.u32(0); w.u16(1); w.zero(32); w.u16(24); w.u16(0xFFFF); config(w, c);
                    w.box("colr", [&] { w.str("nclx"); w.u16(1); w.u16(1); w.u16(1); w.u8(0); }); w.box("pasp", [&] { w.u32(1); w.u32(1); }); });
                else w.box("mp4a", [&] { const AudioTrack& x = at[t - 1]; w.zero(6); w.u16(1); w.zero(8); w.u16(2); w.u16(16); w.u32(0); w.u32((uint32_t)ATS << 16);
                    w.full("esds", 0, 0, [&] { int al = (int)x.asc.size(); w.u8(3); w.u8(23 + al); w.u16(t + 1); w.u8(0); w.u8(4); w.u8(13 + 2 + al); w.u8(0x40); w.u8(0x15); w.u24(6144); w.u32(x.kbps * 1000); w.u32(x.kbps * 1000); w.u8(5); w.u8(al); w.raw(x.asc); w.u8(6); w.u8(1); w.u8(2); }); }); });
              // times: runs of equal lengths
              w.full("stts", 0, 0, [&] { std::vector<std::pair<uint32_t, uint32_t>> r; if (vid) for (size_t i = 0; i < n; i++) { uint32_t d = (uint32_t)((i + 1 < n ? when[i + 1] : t1) - when[i]); if (r.empty() || r.back().second != d) r.push_back({ 1, d }); else r.back().first++; } else r.push_back({ (uint32_t)n, 1024 }); w.u32((uint32_t)r.size()); for (auto& x : r) { w.u32(x.first); w.u32(x.second); } });
              if (vid && mixed) w.full("ctts", 1, 0, [&] { w.u32((uint32_t)n); for (size_t i = 0; i < n; i++) { w.u32(1); w.u32((uint32_t)(int32_t)(v[i].pts - when[i])); } });
              if (vid) w.full("stss", 0, 0, [&] { std::vector<uint32_t> k; for (size_t i = 0; i < n; i++) if (v[i].key) k.push_back((uint32_t)i + 1); w.u32((uint32_t)k.size()); for (uint32_t x : k) w.u32(x); });
              std::vector<const Ch*> mine; for (auto& x : ch) if (x.tr == t) mine.push_back(&x);
              w.full("stsc", 0, 0, [&] { std::vector<std::pair<uint32_t, uint32_t>> r; for (size_t i = 0; i < mine.size(); i++) if (r.empty() || r.back().second != mine[i]->n) r.push_back({ (uint32_t)i + 1, (uint32_t)mine[i]->n }); w.u32((uint32_t)r.size()); for (auto& x : r) { w.u32(x.first); w.u32(x.second); w.u32(1); } });
              w.full("stsz", 0, 0, [&] { w.u32(0); w.u32((uint32_t)n); for (size_t i = 0; i < n; i++) w.u32((uint32_t)(vid ? v[i].n : a[t - 1][i].n)); });
              w.full("stco", 0, 0, [&] { w.u32((uint32_t)mine.size()); for (auto* x : mine) w.u32((uint32_t)x->off); });
            }); }); }); }); } }); return w.b;
}

// Cuts the stream into pieces. open() is called the moment a piece begins (its file is made then), part() with its data every half second, done() with its index at the end.
class Cutter {
public:
  std::vector<AudioTrack> tracks; Codec codec; int64_t minLen = VTS * 19 / 10;
  std::function<void*(int64_t t0)> open; std::function<void(void* file, Bytes&& data)> part; std::function<void(void* file, Bytes&& index, uint32_t mdat)> done; /* mdat: the data's size, to be written at byte 32 */ std::function<uint32_t()> clock;
  void video(Bytes&& d, int64_t pts, bool key, const Codec& c) { // pictures arrive in order
    if (key && (q.empty() || pts - q.back().t0 >= minLen || !c.same(codec))) { if (!q.empty()) q.back().t1 = pts; codec = c; q.emplace_back(); P& p = q.back(); p.t0 = pts; p.c = c; p.a.resize(tracks.size()); p.file = open ? open(pts) : nullptr; place(); }
    if (q.empty()) return; // nothing before the first full picture
    if (first.kind.empty()) first = c; else if (key && c.kind == first.kind && c.kind != "av1" && !c.same(first)) { // another encoder took over: its settings travel with its full pictures, so pieces of both play in one clip
      Bytes b; for (const Bytes* n : { &c.vps, &c.sps, &c.pps }) if (!n->empty()) { uint32_t l = (uint32_t)n->size(); for (int i = 24; i >= 0; i -= 8) b.push_back((uint8_t)(l >> i)); b.insert(b.end(), n->begin(), n->end()); } b.insert(b.end(), d.begin(), d.end()); d = std::move(b); }
    uint32_t n = (uint32_t)d.size(); q.back().v.push_back({ std::move(d), pts, key, n });
  }
  void audio(int track, Bytes&& d, int64_t pos) { uint32_t n = (uint32_t)d.size(); wait.push_back({ track, { std::move(d), pos, n } }); place(); }
  // everything of the sound up to this place has arrived (all tracks): pieces that end before it can be closed
  void soundUpTo(int64_t pos) { heard = pos; while (q.size() > 1 && q.front().t1 >= 0 && (tracks.empty() || heard * 15 >= q.front().t1 * 8)) close(); if (!q.empty() && !q.front().v.empty()) hand(q.front(), std::min(tracks.empty() ? INT64_MAX : heard * 15 / 8, q.front().v.back().pts), false); }
  void finish(int64_t end) { if (!q.empty()) { if (q.back().v.empty()) q.pop_back(); else q.back().t1 = std::max(end, q.back().v.back().pts + 1); } while (!q.empty()) close(); }
  size_t waiting() const { return q.size(); } int64_t since() const { return q.empty() ? -1 : q.back().t0; } // when the piece being filled began
private:
  struct P { int64_t t0 = 0, t1 = -1; Codec c; std::vector<VSamp> v; std::vector<std::vector<ASamp>> a; void* file = nullptr; std::vector<Ch> ch; size_t vi = 0; std::vector<size_t> ai; int64_t next = 0; uint64_t off = 0; };
  Codec first; std::deque<P> q; std::deque<std::pair<int, ASamp>> wait; int64_t heard = 0;
  void place() { // sound goes in the piece its beginning belongs to (90000/48000 = 15/8)
    while (!wait.empty()) { auto& x = wait.front(); int64_t t = x.second.pos * 15; P* to = nullptr; for (auto& p : q) if (t >= p.t0 * 8 && (p.t1 < 0 || t < p.t1 * 8)) { to = &p; break; }
      if (!to) { if (q.empty() ? wait.size() > 4000 : t < q.front().t0 * 8) { wait.pop_front(); continue; } return; }
      to->a[x.first].push_back(std::move(x.second)); wait.pop_front(); }
  }
  // half a second of picture, then of each sound: reading a piece from its start never jumps back and forth, and little is kept in memory
  void hand(P& p, int64_t upTo, bool last) {
    if (!p.next) { p.next = p.t0 + VTS / 2; p.ai.assign(p.a.size(), 0); } if (!last && p.next > upTo) return; Bytes o; if (!p.off) { o = opening(p.c); p.off = o.size(); }
    for (; last || p.next <= upTo; p.next += VTS / 2) { bool end = last && p.next >= p.t1; auto put = [&](int tr, size_t f, size_t e, auto& l) { if (e <= f) return; p.ch.push_back({ tr, f, e - f, p.off }); for (size_t i = f; i < e; i++) { p.off += l[i].d.size(); o.insert(o.end(), l[i].d.begin(), l[i].d.end()); Bytes().swap(l[i].d); } };
      size_t f = p.vi; while (p.vi < p.v.size() && (end || p.v[p.vi].pts < p.next)) p.vi++; put(0, f, p.vi, p.v); for (size_t t = 0; t < p.a.size(); t++) { auto& l = p.a[t]; f = p.ai[t]; while (p.ai[t] < l.size() && (end || l[p.ai[t]].pos * 15 < p.next * 8)) p.ai[t]++; put((int)t + 1, f, p.ai[t], l); } if (end) break; }
    if (part) part(p.file, std::move(o)); }
  void close() { P p = std::move(q.front()); q.pop_front(); if (p.v.empty()) { if (done) done(p.file, {}, 0); return; } hand(p, 0, true); Bytes b = index(p.c, tracks, p.v, p.a, p.ch, p.t0, p.t1, clock ? clock() : 0); if (done) done(p.file, std::move(b), (uint32_t)(p.off - 32)); }
};
} // namespace mp4
