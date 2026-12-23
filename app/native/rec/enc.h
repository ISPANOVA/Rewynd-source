// Compression. NVIDIA cards are spoken to directly (nv.cpp: more picture for the same size); everything else, and NVIDIA too if that
// doesn't work, goes through Windows' own encoder system (Media Foundation), in which every card maker ships its encoder. The
// processor is the last resort.
#pragma once
#include "gpu.h"
#include "mp4.h"
#include <thread>
#include <condition_variable>
#include <mftransform.h>
#include <mfidl.h>
#include <mfapi.h>

struct EncSet { std::string family = "auto"; /* nvenc amf qsv cpu */ std::string codec = "h264"; int w = 0, h = 0, fps = 60, kbps = 16000, quality = 33; int t[6] = { 0, -1, 0, -1, -1, 1 }; /* tests: talk, rate control, B, buffer %, references, low latency */ int nv[10] = { -1, -1, -1, -1, -1, -1, -1, -1, -1, -1 }; /* tests of the direct NVIDIA way: use it, preset, passes, AQ, least quantizer, low latency, buffer %, constant quantizer, results kept, most rate % */ };
class VideoEnc {
public:
  typedef std::function<void(mp4::Bytes&&, int64_t pts, bool key, const mp4::Codec&)> Sink;
  static std::unique_ptr<VideoEnc> make(std::shared_ptr<Gpu> g, const EncSet& s, Sink sink);
  virtual bool put(ID3D11Texture2D* t, int64_t pts) = 0; // false = it can't keep up right now (this picture is left out)
  void key() { wantKey = true; }
  virtual void finish() = 0; virtual ~VideoEnc() {}
  std::atomic<int64_t> done{ INT64_MIN }; /* pictures up to here are no longer read */ std::atomic<bool> bad{ false }, tired{ false }; /* tired: nothing broke, it only has to begin again with less work per picture */ std::atomic<int64_t> lastOut{ 0 }; std::string id, name; EncSet set; std::atomic<int64_t> outPics{ 0 };
protected:
  std::shared_ptr<Gpu> g; Sink sink; mp4::Codec codec; std::atomic<bool> wantKey{ false };
};
std::unique_ptr<VideoEnc> nvDirect(std::shared_ptr<Gpu> g, const EncSet& s, VideoEnc::Sink sink); // nv.cpp
class MfEnc : public VideoEnc {
public:
  static std::unique_ptr<VideoEnc> find(std::shared_ptr<Gpu> g, const EncSet& s, Sink sink);
  bool put(ID3D11Texture2D* t, int64_t pts) override; void finish() override; ~MfEnc() override;
private:
  bool open(IMFActivate* a, bool hw); void events(); void cpu(); bool feed(); bool pull(); void header(); bool api(const GUID& k, uint32_t v, bool isBool = false);
  Com<IMFTransform> t; Com<IMFMediaEventGenerator> ev; Com<IMFDXGIDeviceManager> mgr; Com<IUnknown> capi; DWORD inId = 0, outId = 0; MFT_OUTPUT_STREAM_INFO osi{};
  struct In { Com<ID3D11Texture2D> tex; int64_t pts; int stage; }; std::deque<In> q; std::deque<int64_t> sent; std::vector<Com<ID3D11Texture2D>> stage; std::vector<bool> stageBusy; std::mutex m; std::condition_variable cv; int credits = 0; bool hwMode = false, ending = false, drained = false; std::atomic<bool> stop{ false }; std::thread th;
};
class AacEnc { // one sound track (Windows' own AAC encoder)
public:
  static const int DELAY = 0, HOLDS = 4; // measured: a click comes out of a decoder at the very sample it went in; the encoder keeps two or three packets back
  bool make(int kbps); void put(const int16_t* s1024, bool quiet, const std::function<void(mp4::Bytes&&, int64_t pos)>& sink); mp4::Bytes asc; int64_t base = 0; // base: where the first sample is on the timeline
private:
  void take(const int16_t* s1024, const std::function<void(mp4::Bytes&&, int64_t)>& sink); Com<IMFTransform> t; int64_t in = 0, out = 0; Com<IMFSample> os; Com<IMFMediaBuffer> ob; int still = 0, rate = 160; mp4::Bytes hush; // hush: this encoder's own packet for silence
};
