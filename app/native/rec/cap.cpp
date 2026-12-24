#include <algorithm>
#include <cmath>
#include "wgc.h"
#include "cap.h"
#include <dwmapi.h>
#include <roapi.h>
#include <winstring.h>
#include <mfapi.h>
#include <mfidl.h>
#include <mfreadwrite.h>
#include <mferror.h>

// ---------------- screens ----------------
static float paperWhite(const std::wstring& dev) { // how bright this PC shows ordinary white on an HDR screen (80 nits = 1)
  UINT32 np = 0, nm = 0; if (GetDisplayConfigBufferSizes(QDC_ONLY_ACTIVE_PATHS, &np, &nm)) return 1.f; std::vector<DISPLAYCONFIG_PATH_INFO> p(np); std::vector<DISPLAYCONFIG_MODE_INFO> m(nm); if (QueryDisplayConfig(QDC_ONLY_ACTIVE_PATHS, &np, p.data(), &nm, m.data(), nullptr)) return 1.f;
  for (UINT32 i = 0; i < np; i++) { DISPLAYCONFIG_SOURCE_DEVICE_NAME s{}; s.header.type = DISPLAYCONFIG_DEVICE_INFO_GET_SOURCE_NAME; s.header.size = sizeof s; s.header.adapterId = p[i].sourceInfo.adapterId; s.header.id = p[i].sourceInfo.id; if (DisplayConfigGetDeviceInfo(&s.header) || dev != s.viewGdiDeviceName) continue;
    struct { DISPLAYCONFIG_DEVICE_INFO_HEADER header; ULONG level; } w{}; w.header.type = (DISPLAYCONFIG_DEVICE_INFO_TYPE)11; w.header.size = sizeof w; w.header.adapterId = p[i].targetInfo.adapterId; w.header.id = p[i].targetInfo.id; if (!DisplayConfigGetDeviceInfo(&w.header) && w.level >= 1000) return w.level / 1000.f; }
  return 1.f;
}
static std::vector<Monitor> monitors() {
  std::vector<Monitor> v; Com<IDXGIFactory1> f; if (FAILED(CreateDXGIFactory1(__uuidof(IDXGIFactory1), f.putv()))) return v;
  for (UINT i = 0;; i++) { Com<IDXGIAdapter1> a; if (f->EnumAdapters1(i, a.put()) != S_OK) break; DXGI_ADAPTER_DESC1 ad; a->GetDesc1(&ad);
    for (UINT o = 0;; o++) { Com<IDXGIOutput> u; if (a->EnumOutputs(o, u.put()) != S_OK) break; DXGI_OUTPUT_DESC d; u->GetDesc(&d); if (!d.AttachedToDesktop) continue; Monitor m; m.h = d.Monitor; m.card = ad.AdapterLuid; m.x = d.DesktopCoordinates.left; m.y = d.DesktopCoordinates.top; m.w = d.DesktopCoordinates.right - m.x; m.h2 = d.DesktopCoordinates.bottom - m.y; m.name = d.DeviceName;
      Com<IDXGIOutput6> u6; DXGI_OUTPUT_DESC1 d1; if (SUCCEEDED(u.as(u6)) && SUCCEEDED(u6->GetDesc1(&d1)) && d1.ColorSpace == DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020) { m.hdr = true; m.white = paperWhite(m.name); } v.push_back(m); } }
  return v;
}
Monitor findMonitor(int x, int y, int index) { auto v = monitors(); for (auto& m : v) if (m.x == x && m.y == y) return m; if (index >= 0 && index < (int)v.size()) return v[index]; for (auto& m : v) if (!m.x && !m.y) return m; return v.empty() ? Monitor() : v[0]; }
Monitor monitorOf(HWND w) { HMONITOR h = MonitorFromWindow(w, MONITOR_DEFAULTTONEAREST); for (auto& m : monitors()) if (m.h == h) return m; return Monitor(); }

std::unique_ptr<ScreenCap> ScreenCap::open(std::shared_ptr<Gpu> g, const Monitor& m, HRESULT* why) {
  std::unique_ptr<ScreenCap> s(new ScreenCap); s->g = g; s->mon = m; HRESULT h = E_FAIL; if (why) *why = h;
  for (UINT o = 0;; o++) { Com<IDXGIOutput> u; if (g->adapter->EnumOutputs(o, u.put()) != S_OK) break; DXGI_OUTPUT_DESC d; u->GetDesc(&d); if (d.Monitor != m.h) continue;
    Com<IDXGIOutput5> u5; Com<IDXGIOutput1> u1; if (SUCCEEDED(u.as(u5))) { DXGI_FORMAT hdr[] = { DXGI_FORMAT_R16G16B16A16_FLOAT, DXGI_FORMAT_B8G8R8A8_UNORM }, sdr[] = { DXGI_FORMAT_B8G8R8A8_UNORM }; h = u5->DuplicateOutput1(g->dev.get(), 0, m.hdr ? 2 : 1, m.hdr ? hdr : sdr, s->d.put()); }
    if (FAILED(h) && h != E_ACCESSDENIED && h != DXGI_ERROR_SESSION_DISCONNECTED && SUCCEEDED(u.as(u1))) h = u1->DuplicateOutput(g->dev.get(), s->d.put()); break; }
  if (why) *why = h; if (FAILED(h) || !s->d) return nullptr;
  s->ok = true; s->im.white = m.white; return s;
}
ScreenCap::~ScreenCap() { if (held && d) d->ReleaseFrame(); }
bool ScreenCap::tick() {
  if (!ok) return false; bool changed = false;
  for (int k = 0; k < 4; k++) { // everything that is waiting, the newest wins
    DXGI_OUTDUPL_FRAME_INFO i{}; Com<IDXGIResource> r; HRESULT h = d->AcquireNextFrame(!k && lastNew && now100() - lastNew < 500000 ? 3 : 0, &i, r.put()); // while things move, a picture that is a moment late is waited for
    if (h == DXGI_ERROR_WAIT_TIMEOUT) break; if (FAILED(h)) { ok = false; end = h; return changed; } held = true;
    if (i.LastPresentTime.QuadPart && r) { Com<ID3D11Texture2D> t; if (SUCCEEDED(r.as(t))) { D3D11_TEXTURE2D_DESC td; t->GetDesc(&td); im.set(*g, td.Width, td.Height, td.Format); DXGI_OUTDUPL_DESC dd; d->GetDesc(&dd); im.rot = dd.Rotation > 1 ? dd.Rotation - 1 : 0; im.white = mon.white; if (im.tex) { g->ctx->CopyResource(im.tex.get(), t.get()); changed = true; lastNew = now100(); frames++; } } }
    if (i.LastMouseUpdateTime.QuadPart) { pointer(i); changed = true; }
    // let go at once: Windows gets the next picture ready meanwhile (kept until the next look, every second picture was missed: measured)
    HRESULT rl = d->ReleaseFrame(); held = false; if (FAILED(rl)) { ok = false; end = rl; return changed; } if (i.LastPresentTime.QuadPart) break;
  }
  return changed;
}
void ScreenCap::pointer(const DXGI_OUTDUPL_FRAME_INFO& i) {
  ptr.on = i.PointerPosition.Visible; ptr.x = i.PointerPosition.Position.x; ptr.y = i.PointerPosition.Position.y; if (!i.PointerShapeBufferSize) return;
  shape.resize(i.PointerShapeBufferSize); DXGI_OUTDUPL_POINTER_SHAPE_INFO s{}; UINT need; if (FAILED(d->GetFramePointerShape((UINT)shape.size(), shape.data(), &need, &s))) return;
  bool mono = s.Type == DXGI_OUTDUPL_POINTER_SHAPE_TYPE_MONOCHROME, masked = s.Type == DXGI_OUTDUPL_POINTER_SHAPE_TYPE_MASKED_COLOR; int w = s.Width, h = mono ? s.Height / 2 : s.Height; if (w < 1 || h < 1 || w > 512 || h > 512) return;
  std::vector<uint32_t> a((size_t)w * h), b((size_t)w * h); bool anyA = false, anyB = false;
  for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { uint32_t &A = a[(size_t)y * w + x], &B = b[(size_t)y * w + x]; A = B = 0;
    if (mono) { int an = shape[(size_t)y * s.Pitch + x / 8] >> (7 - x % 8) & 1, xo = shape[(size_t)(y + h) * s.Pitch + x / 8] >> (7 - x % 8) & 1; if (!an) A = xo ? 0xFFFFFFFF : 0xFF000000; else if (xo) B = 0xFFFFFFFF; }
    else { uint32_t c; memcpy(&c, &shape[(size_t)y * s.Pitch + x * 4], 4); if (!masked) A = c; else if (!(c >> 24)) A = c | 0xFF000000; else if (c & 0xFFFFFF) B = 0xFFFFFFFF; }
    anyA |= A != 0; anyB |= B != 0; }
  ptr.hasLook = anyA; ptr.hasInvert = anyB; if (anyA) { ptr.look.set(*g, w, h, DXGI_FORMAT_B8G8R8A8_UNORM); if (ptr.look.tex) g->ctx->UpdateSubresource(ptr.look.tex.get(), 0, nullptr, a.data(), w * 4, 0); }
  if (anyB) { ptr.invert.set(*g, w, h, DXGI_FORMAT_B8G8R8A8_UNORM); if (ptr.invert.tex) g->ctx->UpdateSubresource(ptr.invert.tex.get(), 0, nullptr, b.data(), w * 4, 0); }
}

// ---------------- one window ----------------
int64_t WindowCap::minStep = 10000, WindowCap::due = 0, WindowCap::every = 0; std::atomic<bool> WindowCap::framed{ false }; static std::atomic<bool> granted{ true };
static HRESULT factory(const wchar_t* cls, REFIID id, void** p) { HSTRING h; HRESULT r = WindowsCreateString(cls, (UINT32)wcslen(cls), &h); if (FAILED(r)) return r; r = RoGetActivationFactory(h, id, p); WindowsDeleteString(h); return r; }
// A program from the Store may only leave the yellow frame out after Windows said yes (Windows may put the question to the person, once). Until then the
// frame is counted as there, so the plain copy of the screen comes first; when the yes arrives everything changes over by itself.
void WindowCap::askBare(int pretend) {
  typedef LONG(WINAPI * PF)(UINT32*, PWSTR); PF pf = (PF)(void*)GetProcAddress(GetModuleHandleA("kernel32"), "GetCurrentPackageFullName"); UINT32 n = 0; bool store = pretend || (pf && pf(&n, nullptr) != 15700 /* no package */); if (store) { granted = false; framed = true; }
  auto done = std::make_shared<std::atomic<bool>>(false); std::thread([store, done, pretend] { CoInitializeEx(nullptr, COINIT_MULTITHREADED); int32_t st = 0, r = -1; HRESULT h, e = S_OK; {
      Com<ICapAccess> ac; Com<IUnknown> op; Com<IAsyncInfoRt> ai; h = factory(L"Windows.Graphics.Capture.GraphicsCaptureAccess", __uuidof(ICapAccess), ac.putv()); if (SUCCEEDED(h)) h = ac->RequestAccessAsync(0 /* no frame */, op.put());
      if (SUCCEEDED(h) && op && SUCCEEDED(op.as(ai))) { for (int i = 0; i < 12000 && SUCCEEDED(ai->get_Status(&st)) && !st; i++) { if (i == 40) logf("yellow frame: Windows is asking"); Sleep(i < 40 ? 5 : 50); } if (st == 1) ((IAsyncAnswerRt*)op.get())->GetResults(&r); else ai->get_ErrorCode(&e); } }
    if (pretend) { Sleep(6000); r = pretend == 1 ? 4 : 2; } logf("yellow frame: %s, asked %08lx, answer %d (4 = may be left out), %08lx", store ? "Store package" : "no package", h, r, e); if (store && r == 4) { granted = true; framed = false; } *done = true; CoUninitialize(); }).detach();
  for (int i = 0; store && !pretend && i < 30 && !*done; i++) Sleep(10);
}
extern "C" HRESULT WINAPI CreateDirect3D11DeviceFromDXGIDevice(IDXGIDevice*, IInspectable**);
std::unique_ptr<WindowCap> WindowCap::open(std::shared_ptr<Gpu> g, HWND w, const Monitor* m, bool cursor, int fps, bool hdr, float white) {
  std::unique_ptr<WindowCap> s(new WindowCap); s->g = g; s->wnd = w; s->white = white; s->fmt = hdr ? 10 /*RGBA16F*/ : 87 /*BGRA8*/; s->born = now100();
  Com<ICapItemInterop> io; HRESULT h = factory(L"Windows.Graphics.Capture.GraphicsCaptureItem", __uuidof(ICapItemInterop), io.putv()); if (FAILED(h)) { logf("window capture is not in this Windows (%08lx)", h); return nullptr; }
  h = w ? io->CreateForWindow(w, __uuidof(ICapItem), s->item.putv()) : io->CreateForMonitor(m->h, __uuidof(ICapItem), s->item.putv()); if (FAILED(h)) { logf("window can't be captured (%08lx)", h); return nullptr; }
  Com<IDXGIDevice> xd; g->dev.as(xd); Com<IInspectable> in; CreateDirect3D11DeviceFromDXGIDevice(xd.get(), in.put()); if (!in || FAILED(in.as(s->rt))) return nullptr;
  Com<ICapPoolStatics2> ps; h = factory(L"Windows.Graphics.Capture.Direct3D11CaptureFramePool", __uuidof(ICapPoolStatics2), ps.putv()); if (FAILED(h)) { logf("window capture: no pool (%08lx)", h); return nullptr; }
  s->item->get_Size(&s->size); if (s->size.w < 1 || s->size.h < 1) return nullptr;
  h = ps->CreateFreeThreaded(s->rt.get(), s->fmt, 4, s->size, s->pool.put()); if (FAILED(h)) { logf("window capture pool %08lx", h); return nullptr; }
  h = s->pool->CreateCaptureSession(s->item.get(), s->ses.put()); if (FAILED(h)) { logf("window capture session %08lx", h); return nullptr; }
  Com<ICapSession2> s2; if (SUCCEEDED(s->ses.as(s2))) s2->put_Cursor(cursor); if (SUCCEEDED(s->ses.as(s->look3))) { s->bare = granted; h = s->look3->put_Border(FALSE); if (FAILED(h)) { framed = true; logf("window capture keeps Windows' border (%08lx)", h); } }
  Com<ICapSession5> s5; if (minStep && SUCCEEDED(s->ses.as(s5))) s5->put_MinInterval(minStep); // every picture of the window: thinning them out here made the pace uneven
  h = s->ses->StartCapture(); if (FAILED(h)) { logf("window capture start %08lx", h); return nullptr; } s->ok = true; return s;
}
WindowCap::~WindowCap() { Com<IClosableRt> c; if (ses && SUCCEEDED(ses.as(c))) c->Close(); c.reset(); if (pool && SUCCEEDED(pool.as(c))) c->Close(); }
void WindowCap::crop() { // the window's inside only: no title bar, no frame, no shadow
  if (wnd && IsIconic(wnd) && inner.w > 8) return; /* being put away: as it was */ inner = { 0, 0, (float)size.w, (float)size.h }; if (!wnd) return; RECT f, c, r; POINT o{ 0, 0 }; if (FAILED(DwmGetWindowAttribute(wnd, DWMWA_EXTENDED_FRAME_BOUNDS, &f, sizeof f)) || !GetClientRect(wnd, &c) || !ClientToScreen(wnd, &o)) return;
  // the picture of a maximized window begins where the window really does, a few points outside the screen, but is cut as if it began at the screen's edge: those few points are missing at its bottom
  bool over = IsZoomed(wnd) && GetWindowRect(wnd, &r) && r.top < f.top && r.left < f.left; if (over) { f.top = r.top; f.left--; }
  int x = o.x - f.left, y = o.y - f.top, w = c.right, h = c.bottom, more = over ? 40 : 2; if (x < 0 || y < 0 || w < 8 || h < 8 || x + w > size.w + more || y + h > size.h + more) return; inner = { (float)x, (float)y, (float)std::min(w, size.w - x), (float)std::min(h, size.h - y) };
}
// Which moment to look at. A game or a video that runs at our own pace gives its pictures a little early or late, because the screen only changes every
// few milliseconds. Taking "the newest" then doubles one picture and loses the next, again and again (up to a third of them: measured). So it is learned
// in which part of our step its pictures come, and the recording looks at the middle of the part where none do. Pictures all over: simply the newest.
void WindowCap::learn(int64_t at) { double x = std::fmod((double)(at - due) / every, 1.); if (x < 0) x += 1; for (auto& w : when) w *= 1 - 1 / 64.f; when[std::min(PARTS - 1, (int)(x * PARTS))] += 1; all = all * (1 - 1 / 64.f) + 1; }
int64_t WindowCap::choose() {
  if (!every || all < 12) return INT64_MAX; const int W = 9; /* a bit more than a third of the step */ auto sum = [&](int i) { float t = 0; for (int k = 0; k < W; k++) t += when[(i + k) % PARTS]; return t / all; };
  int best = 0; float least = 9; for (int i = 0; i < PARTS; i++) { float t = sum(i) + 0.0001f * i; if (t < least) { least = t; best = i; } } if (gap < 0 || sum(gap) > least + 0.08f) gap = least < 0.14f ? best : -1; if (gap < 0) return INT64_MAX;
  double x = (gap + W * 0.6) / PARTS; x -= std::ceil(x); return due + (int64_t)(x * every); // somewhere in the step that just ended
}
bool WindowCap::tick() {
  if (!ok) return false; if (!bare && granted) { bare = true; if (look3) look3->put_Border(FALSE); } Com<ICapFrame> last; for (int i = 0; i < 5; i++) { Got n; if (FAILED(pool->TryGetNextFrame(n.f.put()))) { ok = false; return false; } if (!n.f) break; n.at = 0; n.f->get_SystemRelativeTime(&n.at); if (every) { learn(n.at + 20000); } got.push_back(std::move(n)); }
  if (got.empty()) { if (wnd && !IsWindow(wnd)) ok = false; return false; }
  int64_t upto = choose(); size_t pick = got.size(); for (size_t i = 0; i < got.size(); i++) if (got[i].at <= upto) pick = i; if (pick == got.size()) { if (got.size() < 3) return false; /* its turn is the next step */ pick = 0; } last = std::move(got[pick].f); got.erase(got.begin(), got.begin() + pick + 1);
  SizeI cs{}; last->get_ContentSize(&cs); Com<ID3DSurfaceRt> su; Com<IDxgiAccessRt> ac; Com<ID3D11Texture2D> t; if (FAILED(last->get_Surface(su.put())) || FAILED(su.as(ac)) || FAILED(ac->GetInterface(__uuidof(ID3D11Texture2D), t.putv()))) return false;
  D3D11_TEXTURE2D_DESC d; t->GetDesc(&d); im.set(*g, d.Width, d.Height, d.Format); im.white = white; if (!im.tex) return false; g->ctx->CopyResource(im.tex.get(), t.get()); lastNew = now100(); frames++;
  bool resized = cs.w != size.w || cs.h != size.h; SizeI use{ std::min(cs.w, (int32_t)d.Width), std::min(cs.h, (int32_t)d.Height) }; size = use; crop();
  if (resized && cs.w > 0 && cs.h > 0) { size = cs; last.reset(); got.clear(); if (FAILED(pool->Recreate(rt.get(), fmt, 4, cs))) ok = false; } return true;
}

// ---------------- cameras and capture cards ----------------
static void camList(std::vector<Com<IMFActivate>>& v, std::vector<std::string>& n) {
  Com<IMFAttributes> a; MFCreateAttributes(a.put(), 1); a->SetGUID(MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE, MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_GUID); IMFActivate** l = nullptr; UINT32 c = 0; if (FAILED(MFEnumDeviceSources(a.get(), &l, &c))) return;
  for (UINT32 i = 0; i < c; i++) { wchar_t* s = nullptr; UINT32 k; l[i]->GetAllocatedString(MF_DEVSOURCE_ATTRIBUTE_FRIENDLY_NAME, &s, &k); n.push_back(u8(s)); CoTaskMemFree(s); v.push_back(Com<IMFActivate>(l[i])); } CoTaskMemFree(l);
}
std::vector<std::string> cameraNames() { std::vector<Com<IMFActivate>> v; std::vector<std::string> n; camList(v, n); return n; }
static std::string plain(const std::string& s) { std::string o; for (char c : s) if (isalnum((unsigned char)c)) o += (char)tolower(c); return o; }
std::unique_ptr<CamCap> CamCap::start(const std::string& name, int w, int h, int fps, bool card) { std::unique_ptr<CamCap> c(new CamCap); c->want = name; c->ww = w; c->wh = h; c->wf = fps; c->card = card; c->th = std::thread([p = c.get()] { p->run(); }); return c; }
CamCap::~CamCap() { stop = true; if (th.joinable()) th.join(); }
void CamCap::run() {
  CoInitializeEx(nullptr, COINIT_MULTITHREADED); int fails = 0, mode = 0;
  while (!stop) {
    if (paused) { Sleep(100); continue; }
    std::vector<Com<IMFActivate>> v; std::vector<std::string> n; camList(v, n); int pick = -1; std::string w = plain(want); // electron adds "(1234:abcd)" to a camera's name
    size_t br = want.rfind(" ("); std::string w2 = br != std::string::npos ? plain(want.substr(0, br)) : w;
    for (size_t i = 0; i < n.size() && pick < 0; i++) if (n[i] == want || plain(n[i]) == w || plain(n[i]) == w2) pick = (int)i;
    for (size_t i = 0; i < n.size() && pick < 0; i++) { std::string q = plain(n[i]); if (w2.size() > 3 && (q.find(w2) != std::string::npos || w2.find(q) != std::string::npos)) pick = (int)i; } if (pick < 0 && card && n.size() == 1) pick = 0;
    if (pick < 0) { if (fails++ % 20 == 0) { std::string all; for (auto& x : n) all += x + "; "; logf("camera not found: %s (there are: %s)", want.c_str(), all.c_str()); } for (int i = 0; i < 20 && !stop; i++) Sleep(100); continue; }
    found = n[pick]; Com<IMFMediaSource> src; HRESULT h = v[pick]->ActivateObject(__uuidof(IMFMediaSource), src.putv()); Com<IMFAttributes> at; MFCreateAttributes(at.put(), 2); at->SetUINT32(MF_SOURCE_READER_ENABLE_VIDEO_PROCESSING, TRUE); Com<IMFSourceReader> rd; if (SUCCEEDED(h)) h = MFCreateSourceReaderFromMediaSource(src.get(), at.get(), rd.put());
    const DWORD ST = (DWORD)MF_SOURCE_READER_FIRST_VIDEO_STREAM; bool got = false; int stride = 0, W = 0, H = 0;
    if (SUCCEEDED(h)) { // the mode nearest to what is needed (a camera in a corner doesn't need 4K; a capture card gives its best up to the picture's size)
      struct M { DWORD i; int w, h; double f; double cost; std::string n; }; std::vector<M> ms; for (DWORD i = 0;; i++) { Com<IMFMediaType> t; if (FAILED(rd->GetNativeMediaType(ST, i, t.put()))) break; UINT32 a = 0, b = 0, c = 0, d = 1; MFGetAttributeSize(t.get(), MF_MT_FRAME_SIZE, &a, &b); MFGetAttributeRatio(t.get(), MF_MT_FRAME_RATE, &c, &d); GUID g{}; t->GetGUID(MF_MT_SUBTYPE, &g); if (!a || !b) continue; double f = d ? (double)c / d : 30; char cc[5] = { (char)g.Data1, (char)(g.Data1 >> 8), (char)(g.Data1 >> 16), (char)(g.Data1 >> 24), 0 };
        double cost = std::fabs(std::log2((double)a * b / ((double)ww * wh))) * 10 + (f + 1 < wf ? (wf - f) : 0) + ((double)a * b < 0.9 * ww * wh ? 6 : 0) + (g == MFVideoFormat_MJPG ? 1.5 : g == MFVideoFormat_H264 ? 4 : 0); ms.push_back({ i, (int)a, (int)b, f, cost, cc }); }
      std::sort(ms.begin(), ms.end(), [](const M& a, const M& b) { return a.cost < b.cost; });
      for (size_t k = 0; k < ms.size() && !got; k++) { auto& q = ms[(k + mode) % ms.size()]; Com<IMFMediaType> nt; rd->GetNativeMediaType(ST, q.i, nt.put()); if (FAILED(rd->SetCurrentMediaType(ST, nullptr, nt.get()))) continue; Com<IMFMediaType> o; MFCreateMediaType(o.put()); o->SetGUID(MF_MT_MAJOR_TYPE, MFMediaType_Video); o->SetGUID(MF_MT_SUBTYPE, MFVideoFormat_RGB32); if (FAILED(rd->SetCurrentMediaType(ST, nullptr, o.get()))) continue; got = true; W = q.w; H = q.h; logf("camera %s: %dx%d %s %.0f fps", found.c_str(), q.w, q.h, q.n.c_str(), q.f); }
      Com<IMFMediaType> c; if (got && SUCCEEDED(rd->GetCurrentMediaType(ST, c.put()))) { UINT32 a, b; if (SUCCEEDED(MFGetAttributeSize(c.get(), MF_MT_FRAME_SIZE, &a, &b))) { W = a; H = b; } UINT32 s = 0; stride = SUCCEEDED(c->GetUINT32(MF_MT_DEFAULT_STRIDE, &s)) ? (int)s : W * 4; } }
    if (!got) { if (fails++ % 10 == 0) logf("camera %s did not open (%08lx): in use by another program?", found.c_str(), h); if (src) src->Shutdown(); for (int i = 0; i < 15 && !stop; i++) Sleep(100); continue; }
    int64_t begun = now100(); bool any = false; int empty = 0;
    while (!stop && !paused) { DWORD fl = 0; LONGLONG ts; Com<IMFSample> sm; h = rd->ReadSample(ST, 0, nullptr, &fl, &ts, sm.put()); if (FAILED(h) || (fl & (MF_SOURCE_READERF_ERROR | MF_SOURCE_READERF_ENDOFSTREAM))) { logf("camera %s stopped (%08lx)", found.c_str(), h); break; }
      if (!sm) { if (++empty > 200 && !any && now100() - begun > 50000000) break; continue; } empty = 0; Com<IMFMediaBuffer> b; if (FAILED(sm->ConvertToContiguousBuffer(b.put()))) continue; BYTE* p; DWORD len; if (FAILED(b->Lock(&p, nullptr, &len))) continue; int as = std::abs(stride);
      if (len >= (DWORD)as * H) { std::lock_guard<std::mutex> g(m); px.resize((size_t)W * H * 4); for (int y = 0; y < H; y++) { const uint8_t* s = p + (size_t)(stride < 0 ? H - 1 - y : y) * as; uint8_t* o = &px[(size_t)y * W * 4]; memcpy(o, s, (size_t)W * 4); } pw = W; ph = H; stamp = now100(); if (!any) { any = true; logf("camera picture %dx%d", W, H); } } b->Unlock(); }
    if (!any) mode++; rd.reset(); src->Shutdown(); fails++; for (int i = 0; i < 10 && !stop; i++) Sleep(100);
  }
  CoUninitialize();
}
bool CamCap::tick(Gpu& g) { std::lock_guard<std::mutex> l(m); if (stamp == shown || px.empty()) return false; shown = stamp; im.set(g, pw, ph, DXGI_FORMAT_B8G8R8X8_UNORM); if (!im.tex) return false; g.ctx->UpdateSubresource(im.tex.get(), 0, nullptr, px.data(), pw * 4, 0); return true; }
