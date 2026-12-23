#include "enc.h"
#include <mferror.h>
#include <codecapi.h>
#include <initguid.h>
#include <wmcodecdsp.h>
#include <mmreg.h>
DEFINE_GUID(K_ADAPTER_LUID, 0x1d39518c, 0xe220, 0x4da8, 0xa0, 0x7f, 0xba, 0x17, 0x25, 0x52, 0xd6, 0xb1); // MFT_ENUM_ADAPTER_LUID
DEFINE_GUID(K_CODECAPI, 0x901db4c7, 0x31ce, 0x41a2, 0x85, 0xdc, 0x8f, 0xa0, 0xbf, 0x41, 0xb8, 0xda);
static const GUID F_AV1 = { 0x31305641, 0, 0x10, { 0x80, 0, 0, 0xaa, 0, 0x38, 0x9b, 0x71 } };
static const char* famOf(UINT v) { return v == 0x10DE ? "nvenc" : (v == 0x1002 || v == 0x1022) ? "amf" : v == 0x8086 ? "qsv" : "hw"; }

std::unique_ptr<VideoEnc> VideoEnc::make(std::shared_ptr<Gpu> g, const EncSet& s, Sink sink) {
  if (s.family != "cpu" && s.family != "windows" && g->vendor == 0x10DE && s.nv[0] != 0) if (auto e = nvDirect(g, s, sink)) return e; return MfEnc::find(g, s, sink); }
std::unique_ptr<VideoEnc> MfEnc::find(std::shared_ptr<Gpu> g, const EncSet& s, Sink sink) {
  GUID sub = s.codec == "hevc" ? MFVideoFormat_HEVC : s.codec == "av1" ? F_AV1 : MFVideoFormat_H264; MFT_REGISTER_TYPE_INFO oi{ MFMediaType_Video, sub }, ii{ MFMediaType_Video, MFVideoFormat_NV12 }; bool hw = s.family != "cpu"; IMFActivate** l = nullptr; UINT32 n = 0; HRESULT h = E_FAIL;
  UINT32 fl = hw ? MFT_ENUM_FLAG_HARDWARE | MFT_ENUM_FLAG_SORTANDFILTER : MFT_ENUM_FLAG_SYNCMFT | MFT_ENUM_FLAG_SORTANDFILTER;
  if (hw) { typedef HRESULT(WINAPI * E2)(GUID, UINT32, const MFT_REGISTER_TYPE_INFO*, const MFT_REGISTER_TYPE_INFO*, IMFAttributes*, IMFActivate***, UINT32*); static E2 e2 = (E2)(void*)GetProcAddress(LoadLibraryA("mfplat.dll"), "MFTEnum2"); Com<IMFAttributes> a; MFCreateAttributes(a.put(), 1); a->SetBlob(K_ADAPTER_LUID, (const UINT8*)&g->luid, sizeof(LUID)); if (e2) h = e2(MFT_CATEGORY_VIDEO_ENCODER, fl, &ii, &oi, a.get(), &l, &n); }
  if (FAILED(h) || !n) h = MFTEnumEx(MFT_CATEGORY_VIDEO_ENCODER, fl, &ii, &oi, &l, &n);
  std::unique_ptr<MfEnc> r; char ven[16]; snprintf(ven, sizeof ven, "VEN_%04X", g->vendor);
  for (UINT32 i = 0; i < n; i++) { Com<IMFActivate> a(l[i]); if (r) continue; wchar_t* w = nullptr; UINT32 k; std::string v, nm; if (SUCCEEDED(a->GetAllocatedString(MFT_ENUM_HARDWARE_VENDOR_ID_Attribute, &w, &k))) { v = u8(w); CoTaskMemFree(w); } w = nullptr; if (SUCCEEDED(a->GetAllocatedString(MFT_FRIENDLY_NAME_Attribute, &w, &k))) { nm = u8(w); CoTaskMemFree(w); }
    if (hw && !v.empty() && _stricmp(v.c_str(), ven)) continue; // an encoder of another card in this PC
    std::unique_ptr<MfEnc> e(new MfEnc); e->g = g; e->set = s; e->sink = sink; e->name = nm; e->codec.kind = s.codec; e->codec.w = s.w; e->codec.h = s.h; e->id = std::string("qumrh_") + (hw ? famOf(g->vendor) : "cpu") + "_" + s.codec; if (e->open(a.get(), hw)) r = std::move(e); else { e->stop = true; a->ShutdownObject(); } }
  if (l) CoTaskMemFree(l); if (!r) logf("no %s encoder for %s (%s)", s.codec.c_str(), hw ? g->name.c_str() : "the processor", n ? "it would not start" : "none in this Windows"); return r;
}
bool MfEnc::api(const GUID& k, uint32_t v, bool b) { auto* c = (ICodecAPI*)capi.get(); if (!c) return false; VARIANT x; VariantInit(&x); if (b) { x.vt = VT_BOOL; x.boolVal = v ? VARIANT_TRUE : VARIANT_FALSE; } else { x.vt = VT_UI4; x.ulVal = v; } return SUCCEEDED(c->SetValue(&k, &x)); }
bool MfEnc::open(IMFActivate* a, bool hw) {
  hwMode = hw; HRESULT h = a->ActivateObject(__uuidof(IMFTransform), t.putv()); if (FAILED(h)) { logf("encoder %s: %08lx", name.c_str(), h); return false; }
  Com<IMFAttributes> at; if (SUCCEEDED(t->GetAttributes(at.put()))) { UINT32 as = 0; at->GetUINT32(MF_TRANSFORM_ASYNC, &as); if (as) at->SetUINT32(MF_TRANSFORM_ASYNC_UNLOCK, TRUE); else if (hw) hwMode = false; at->SetUINT32(MF_LOW_LATENCY, set.t[5] != 0); }
  if (hw) { UINT tok; MFCreateDXGIDeviceManager(&tok, mgr.put()); mgr->ResetDevice(g->dev.get(), tok); h = t->ProcessMessage(MFT_MESSAGE_SET_D3D_MANAGER, (ULONG_PTR)mgr.get()); if (FAILED(h)) { logf("encoder %s: card refused %08lx", name.c_str(), h); return false; } }
  DWORD ic = 1, oc = 1; if (FAILED(t->GetStreamIDs(1, &inId, 1, &outId))) inId = outId = 0; (void)ic; (void)oc; t->QueryInterface(K_CODECAPI, capi.putv());
  // The replay runs for hours beside games: the fastest way of working, no pictures that wait for later ones, a full picture every 2 seconds.
  // The rate is what a busy picture gets; a quiet one takes only what it needs.
  uint32_t bps = (uint32_t)set.kbps * 1000; const int rc = set.t[1], bf = std::max(0, set.t[2]), buf = set.t[3], refs = set.t[4], ll = set.t[5]; /* tried out by our own tests */ bool vbr = api(CODECAPI_AVEncCommonRateControlMode, rc >= 0 ? rc : eAVEncCommonRateControlMode_PeakConstrainedVBR); if (!vbr) api(CODECAPI_AVEncCommonRateControlMode, eAVEncCommonRateControlMode_CBR);
  api(CODECAPI_AVEncCommonMeanBitRate, bps); api(CODECAPI_AVEncCommonMaxBitRate, bps + bps / 4); api(CODECAPI_AVEncMPVGOPSize, set.fps * 2); bool okB = api(CODECAPI_AVEncMPVDefaultBPictureCount, bf), okL = api(CODECAPI_AVLowLatencyMode, ll != 0, true), okS = buf < 0 || api(CODECAPI_AVEncCommonBufferSize, bps / 100 * buf), okR = refs < 0 || api(CODECAPI_AVEncVideoMaxNumRefFrame, refs); if (set.t[0]) logf("settings taken: B %d low latency %d buffer %d references %d", okB, okL, okS, okR); api(CODECAPI_AVEncCommonQualityVsSpeed, hw ? set.quality : 0); if (!hw) api(CODECAPI_AVEncNumWorkerThreads, 0); if (set.codec == "h264") api(CODECAPI_AVEncH264CABACEnable, 1, true);
  auto type = [&](bool out) { Com<IMFMediaType> m; MFCreateMediaType(m.put()); m->SetGUID(MF_MT_MAJOR_TYPE, MFMediaType_Video); m->SetGUID(MF_MT_SUBTYPE, !out ? MFVideoFormat_NV12 : set.codec == "hevc" ? MFVideoFormat_HEVC : set.codec == "av1" ? F_AV1 : MFVideoFormat_H264); MFSetAttributeSize(m.get(), MF_MT_FRAME_SIZE, set.w, set.h); MFSetAttributeRatio(m.get(), MF_MT_FRAME_RATE, set.fps, 1); MFSetAttributeRatio(m.get(), MF_MT_PIXEL_ASPECT_RATIO, 1, 1); m->SetUINT32(MF_MT_INTERLACE_MODE, MFVideoInterlace_Progressive);
    m->SetUINT32(MF_MT_VIDEO_PRIMARIES, MFVideoPrimaries_BT709); m->SetUINT32(MF_MT_TRANSFER_FUNCTION, MFVideoTransFunc_709); m->SetUINT32(MF_MT_YUV_MATRIX, MFVideoTransferMatrix_BT709); m->SetUINT32(MF_MT_VIDEO_NOMINAL_RANGE, MFNominalRange_16_235);
    if (out) { m->SetUINT32(MF_MT_AVG_BITRATE, bps); if (set.codec == "h264") m->SetUINT32(MF_MT_MPEG2_PROFILE, eAVEncH264VProfile_High); else m->SetUINT32(MF_MT_MPEG2_PROFILE, 1 /*main*/); } else m->SetUINT32(MF_MT_DEFAULT_STRIDE, set.w); return m; };
  auto o = type(true); h = t->SetOutputType(outId, o.get(), 0); if (FAILED(h)) { o->DeleteItem(MF_MT_MPEG2_PROFILE); h = t->SetOutputType(outId, o.get(), 0); } if (FAILED(h)) { logf("encoder %s: %dx%d@%d refused %08lx", name.c_str(), set.w, set.h, set.fps, h); return false; }
  auto i = type(false); h = t->SetInputType(inId, i.get(), 0); if (FAILED(h)) { logf("encoder %s: picture format refused %08lx", name.c_str(), h); return false; }
  api(CODECAPI_AVEncMPVGOPSize, set.fps * 2); header(); t->GetOutputStreamInfo(outId, &osi);
  if (hwMode && FAILED(t->QueryInterface(__uuidof(IMFMediaEventGenerator), ev.putv()))) return false;
  if (!hw) { stage.resize(4); stageBusy.assign(4, false); D3D11_TEXTURE2D_DESC d{ (UINT)set.w, (UINT)set.h, 1, 1, DXGI_FORMAT_NV12, { 1, 0 }, D3D11_USAGE_STAGING, 0, D3D11_CPU_ACCESS_READ, 0 }; for (auto& x : stage) if (FAILED(g->dev->CreateTexture2D(&d, nullptr, x.put()))) return false; }
  t->ProcessMessage(MFT_MESSAGE_COMMAND_FLUSH, 0); h = t->ProcessMessage(MFT_MESSAGE_NOTIFY_BEGIN_STREAMING, 0); if (FAILED(h)) { logf("encoder %s: start %08lx", name.c_str(), h); return false; } t->ProcessMessage(MFT_MESSAGE_NOTIFY_START_OF_STREAM, 0);
  lastOut = now100(); th = std::thread([this] { if (hwMode) events(); else cpu(); }); logf("encoder %s: %dx%d@%d %d kbps %s", name.c_str(), set.w, set.h, set.fps, set.kbps, vbr ? "variable" : "steady"); return true;
}
void MfEnc::header() { Com<IMFMediaType> m; UINT8* b = nullptr; UINT32 n = 0; if (SUCCEEDED(t->GetOutputCurrentType(outId, m.put())) && SUCCEEDED(m->GetAllocatedBlob(MF_MT_MPEG_SEQUENCE_HEADER, &b, &n)) && n) { mp4::Bytes o; mp4::sample(b, n, codec, o); } if (b) CoTaskMemFree(b); }

bool MfEnc::put(ID3D11Texture2D* tx, int64_t pts) {
  if (bad || stop) return false; std::unique_lock<std::mutex> l(m); if (q.size() >= 4) return false; In x; x.pts = pts; x.stage = -1; x.tex = Com<ID3D11Texture2D>(tx); tx->AddRef();
  if (!stage.empty()) { for (size_t i = 0; i < stage.size(); i++) if (!stageBusy[i]) { x.stage = (int)i; break; } if (x.stage < 0) return false; stageBusy[x.stage] = true; l.unlock(); g->ctx->CopyResource(stage[x.stage].get(), tx); g->ctx->Flush(); l.lock(); done = pts; x.tex.reset(); }
  q.push_back(std::move(x)); if (hwMode) { while (credits > 0 && !q.empty()) if (!feed()) break; } else cv.notify_one(); return !bad;
}
static int64_t ts100(int64_t pts) { return (pts * 1000 + 4) / 9; }
bool MfEnc::feed() { // one picture to the card's encoder (m is held)
  In x = std::move(q.front()); q.pop_front(); credits--; Com<IMFMediaBuffer> b; HRESULT h = MFCreateDXGISurfaceBuffer(__uuidof(ID3D11Texture2D), x.tex.get(), 0, FALSE, b.put()); Com<IMFSample> s; if (SUCCEEDED(h)) { Com<IMF2DBuffer> b2; DWORD len = (DWORD)(set.w * set.h * 3 / 2); if (SUCCEEDED(b.as(b2))) b2->GetContiguousLength(&len); b->SetCurrentLength(len); MFCreateSample(s.put()); s->AddBuffer(b.get()); s->SetSampleTime(ts100(x.pts)); s->SetSampleDuration(10000000LL / set.fps); }
  if (wantKey.exchange(false)) api(CODECAPI_AVEncVideoForceKeyFrame, 1); if (SUCCEEDED(h)) h = t->ProcessInput(inId, s.get(), 0); if (FAILED(h)) { logf("encoder %s: picture refused %08lx", name.c_str(), h); bad = true; return false; } sent.push_back(x.pts); return true;
}
bool MfEnc::pull() { // one finished picture; false = nothing ready
  MFT_OUTPUT_DATA_BUFFER o{}; o.dwStreamID = outId; Com<IMFSample> mine; if (!(osi.dwFlags & (MFT_OUTPUT_STREAM_PROVIDES_SAMPLES | MFT_OUTPUT_STREAM_CAN_PROVIDE_SAMPLES))) { Com<IMFMediaBuffer> b; MFCreateSample(mine.put()); MFCreateMemoryBuffer(osi.cbSize ? osi.cbSize : set.w * set.h * 2, b.put()); mine->AddBuffer(b.get()); o.pSample = mine.get(); }
  DWORD st = 0; HRESULT h = t->ProcessOutput(0, 1, &o, &st); if (o.pEvents) o.pEvents->Release();
  if (h == MF_E_TRANSFORM_NEED_MORE_INPUT) return false; if (h == MF_E_TRANSFORM_STREAM_CHANGE) { Com<IMFMediaType> mt; if (SUCCEEDED(t->GetOutputAvailableType(outId, 0, mt.put()))) t->SetOutputType(outId, mt.get(), 0); header(); t->GetOutputStreamInfo(outId, &osi); return true; }
  if (FAILED(h)) { if (!stop && !ending) logf("encoder %s: output %08lx", name.c_str(), h); bad = !ending; return false; }
  Com<IMFSample> s; if (o.pSample) { s = Com<IMFSample>(o.pSample); if (mine) o.pSample->AddRef(); } Com<IMFMediaBuffer> b; BYTE* p; DWORD n; if (!s || FAILED(s->ConvertToContiguousBuffer(b.put())) || FAILED(b->Lock(&p, nullptr, &n))) return true; LONGLONG ts = 0; s->GetSampleTime(&ts);
  int64_t pts = -1; { std::lock_guard<std::mutex> l(m); size_t at = sent.size(); for (size_t i = 0; i < sent.size(); i++) if (std::llabs(ts100(sent[i]) - ts) <= 20000) { at = i; break; }
    if (at == sent.size() && at) at = 0; /* an encoder with its own idea of the time: one after the other */ if (at < sent.size()) { pts = sent[at]; sent.erase(sent.begin() + at); } while (sent.size() > 40) sent.pop_front(); } // (a picture the encoder skipped is passed over)
  mp4::Bytes d; if (codec.sps.empty()) header(); bool k = mp4::sample(p, n, codec, d); b->Unlock(); if (pts < 0) return true; if (!d.empty() && codec.ready()) { outPics++; sink(std::move(d), pts, k, codec); } lastOut = now100(); if (stage.empty()) done = pts; return true;
}
void MfEnc::events() {
  CoInitializeEx(nullptr, COINIT_MULTITHREADED); while (!stop) { Com<IMFMediaEvent> e; HRESULT h = ev->GetEvent(0, e.put()); if (FAILED(h)) { if (!stop) { logf("encoder %s: events %08lx", name.c_str(), h); bad = true; } break; } MediaEventType ty = 0; e->GetType(&ty);
    if (ty == METransformNeedInput) { std::lock_guard<std::mutex> l(m); credits++; while (credits > 0 && !q.empty()) if (!feed()) break; if (q.empty()) cv.notify_all(); } else if (ty == METransformHaveOutput) pull(); else if (ty == METransformDrainComplete) { std::lock_guard<std::mutex> l(m); drained = true; cv.notify_all(); if (stop) break; } else if (ty == MEError) { HRESULT s = 0; e->GetStatus(&s); logf("encoder %s: error %08lx", name.c_str(), s); bad = true; } }
  CoUninitialize();
}
void MfEnc::cpu() {
  CoInitializeEx(nullptr, COINIT_MULTITHREADED); SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_ABOVE_NORMAL); DWORD sz = (DWORD)(set.w * set.h * 3 / 2);
  for (;;) { In x; { std::unique_lock<std::mutex> l(m); cv.wait(l, [&] { return stop || ending || !q.empty(); }); if (q.empty()) { if (ending) { l.unlock(); t->ProcessMessage(MFT_MESSAGE_COMMAND_DRAIN, 0); while (pull()) {} l.lock(); drained = true; cv.notify_all(); return; } if (stop) return; continue; } x = std::move(q.front()); q.pop_front(); }
    Com<IMFMediaBuffer> b; MFCreateMemoryBuffer(sz, b.put()); BYTE* p; if (b && SUCCEEDED(b->Lock(&p, nullptr, nullptr))) { D3D11_MAPPED_SUBRESOURCE mp; HRESULT h; while ((h = g->ctx->Map(stage[x.stage].get(), 0, D3D11_MAP_READ, D3D11_MAP_FLAG_DO_NOT_WAIT, &mp)) == DXGI_ERROR_WAS_STILL_DRAWING && !stop) Sleep(1);
      if (SUCCEEDED(h)) { const uint8_t* s = (const uint8_t*)mp.pData; for (int y = 0; y < set.h * 3 / 2; y++) memcpy(p + (size_t)y * set.w, s + (size_t)y * mp.RowPitch, set.w); g->ctx->Unmap(stage[x.stage].get(), 0); } b->Unlock(); b->SetCurrentLength(sz); if (FAILED(h) && !stop) { bad = true; } }
    { std::lock_guard<std::mutex> l(m); stageBusy[x.stage] = false; sent.push_back(x.pts); } if (bad || stop) continue; Com<IMFSample> s; MFCreateSample(s.put()); s->AddBuffer(b.get()); s->SetSampleTime(ts100(x.pts)); s->SetSampleDuration(10000000LL / set.fps); if (wantKey.exchange(false)) api(CODECAPI_AVEncVideoForceKeyFrame, 1);
    HRESULT h = t->ProcessInput(inId, s.get(), 0); if (h == MF_E_NOTACCEPTING) { while (pull()) {} h = t->ProcessInput(inId, s.get(), 0); } if (FAILED(h)) { logf("encoder %s: picture refused %08lx", name.c_str(), h); bad = true; } while (pull()) {} }
}
void MfEnc::finish() { // the last pictures come out before it closes
  if (bad || !th.joinable()) return; { std::unique_lock<std::mutex> l(m); if (hwMode) cv.wait_for(l, std::chrono::milliseconds(500), [&] { return q.empty() || bad.load(); }); ending = true; cv.notify_all(); } if (hwMode) { t->ProcessMessage(MFT_MESSAGE_NOTIFY_END_OF_STREAM, 0); t->ProcessMessage(MFT_MESSAGE_COMMAND_DRAIN, 0); } std::unique_lock<std::mutex> l(m); cv.wait_for(l, std::chrono::milliseconds(700), [&] { return drained || bad.load(); });
}
MfEnc::~MfEnc() {
  stop = true; cv.notify_all(); if (t && hwMode) { t->ProcessMessage(MFT_MESSAGE_COMMAND_FLUSH, 0); Com<IMFShutdown> sd; if (SUCCEEDED(t.as(sd))) sd->Shutdown(); } // ends the wait for events
  if (th.joinable()) th.join(); if (t && mgr) t->ProcessMessage(MFT_MESSAGE_SET_D3D_MANAGER, 0);
}

bool AacEnc::make(int kbps) {
  rate = kbps;   static const GUID AAC = { 0x93AF0C51, 0x2275, 0x45d2, { 0xa3, 0x5b, 0xf2, 0xba, 0x21, 0xca, 0xed, 0x00 } }; HRESULT h = CoCreateInstance(AAC, nullptr, CLSCTX_INPROC_SERVER, __uuidof(IMFTransform), t.putv()); if (FAILED(h)) { logf("no sound encoder in this Windows (%08lx)", h); return false; }
  Com<IMFMediaType> i, o; MFCreateMediaType(i.put()); i->SetGUID(MF_MT_MAJOR_TYPE, MFMediaType_Audio); i->SetGUID(MF_MT_SUBTYPE, MFAudioFormat_PCM); i->SetUINT32(MF_MT_AUDIO_BITS_PER_SAMPLE, 16); i->SetUINT32(MF_MT_AUDIO_SAMPLES_PER_SECOND, 48000); i->SetUINT32(MF_MT_AUDIO_NUM_CHANNELS, 2); i->SetUINT32(MF_MT_AUDIO_BLOCK_ALIGNMENT, 4); i->SetUINT32(MF_MT_AUDIO_AVG_BYTES_PER_SECOND, 192000);
  MFCreateMediaType(o.put()); o->SetGUID(MF_MT_MAJOR_TYPE, MFMediaType_Audio); o->SetGUID(MF_MT_SUBTYPE, MFAudioFormat_AAC); o->SetUINT32(MF_MT_AUDIO_BITS_PER_SAMPLE, 16); o->SetUINT32(MF_MT_AUDIO_SAMPLES_PER_SECOND, 48000); o->SetUINT32(MF_MT_AUDIO_NUM_CHANNELS, 2); o->SetUINT32(MF_MT_AUDIO_AVG_BYTES_PER_SECOND, kbps * 125); o->SetUINT32(MF_MT_AAC_PAYLOAD_TYPE, 0);
  if (FAILED(h = t->SetInputType(0, i.get(), 0)) || FAILED(h = t->SetOutputType(0, o.get(), 0))) { logf("sound encoder %08lx", h); return false; }
  Com<IMFMediaType> c; UINT8* b = nullptr; UINT32 n = 0; if (SUCCEEDED(t->GetOutputCurrentType(0, c.put())) && SUCCEEDED(c->GetAllocatedBlob(MF_MT_USER_DATA, &b, &n)) && n > 12) asc.assign(b + 12, b + n); if (b) CoTaskMemFree(b); if (asc.empty()) asc = { 0x11, 0x90 }; if (asc.size() > 5) asc.resize(5);
  MFT_OUTPUT_STREAM_INFO si{}; t->GetOutputStreamInfo(0, &si); MFCreateSample(os.put()); MFCreateMemoryBuffer(si.cbSize > 4096 ? si.cbSize : 4096, ob.put()); os->AddBuffer(ob.get()); t->ProcessMessage(MFT_MESSAGE_NOTIFY_BEGIN_STREAMING, 0); t->ProcessMessage(MFT_MESSAGE_NOTIFY_START_OF_STREAM, 0); return true;
}
void AacEnc::put(const int16_t* s, bool quiet, const std::function<void(mp4::Bytes&&, int64_t)>& sink) {
  // most tracks are silent most of the time: after a while of pure silence the packet no longer changes, so it is used again without any
  // work, and after ten seconds the encoder itself is let go (each one holds several MB)
  still = quiet ? still + 1 : 0; if (still > 12 && !hush.empty()) { if (t && still > 470) { t.reset(); os.reset(); ob.reset(); } in += 1024; sink(mp4::Bytes(hush), base + out - DELAY); out += 1024; return; }
  if (!t) { // a sound again: a new encoder, given the silence the old one still held first, so every packet keeps its place
    if (!make(rate)) { in += 1024; if (!hush.empty()) { sink(mp4::Bytes(hush), base + out - DELAY); out += 1024; } return; }
    static const int16_t zero[2048] = {}; int held = (int)((in - out) / 1024); in = out; for (int k = 0; k < held; k++) take(zero, sink); }
  take(s, sink);
}
void AacEnc::take(const int16_t* s, const std::function<void(mp4::Bytes&&, int64_t)>& sink) {
  Com<IMFMediaBuffer> b; Com<IMFSample> sm; if (FAILED(MFCreateMemoryBuffer(4096, b.put()))) return; BYTE* p; b->Lock(&p, nullptr, nullptr); memcpy(p, s, 4096); b->Unlock(); b->SetCurrentLength(4096); MFCreateSample(sm.put()); sm->AddBuffer(b.get()); sm->SetSampleTime(in * 10000000LL / 48000); sm->SetSampleDuration(1024 * 10000000LL / 48000); in += 1024; if (FAILED(t->ProcessInput(0, sm.get(), 0))) return;
  for (;;) { MFT_OUTPUT_DATA_BUFFER o{}; o.pSample = os.get(); ob->SetCurrentLength(0); DWORD st; HRESULT h = t->ProcessOutput(0, 1, &o, &st); if (o.pEvents) o.pEvents->Release(); if (FAILED(h)) break; DWORD n = 0; if (SUCCEEDED(ob->Lock(&p, nullptr, &n))) { mp4::Bytes d(p, p + n); ob->Unlock(); if (n) { if (still > 10) hush = d; else if (!still) hush.clear(); sink(std::move(d), base + out - DELAY); out += 1024; } } }
}
