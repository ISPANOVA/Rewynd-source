#include "aud.h"
#include <set>
#include <audioclient.h>
#include <audiopolicy.h>
#include <avrt.h>
#include <tlhelp32.h>
#include <initguid.h>
#include <mmdeviceapi.h>
#include <functiondiscoverykeys_devpkey.h>
extern "C" {
#include "rnnoise/rnnoise.h"
}
static std::string low(std::string s) { for (auto& c : s) c = (char)tolower((unsigned char)c); return s; }
static std::string bare(const std::string& e) { std::string l = low(e); return l.size() > 4 && l.substr(l.size() - 4) == ".exe" ? e.substr(0, e.size() - 4) : e; }
static Com<IMMDeviceEnumerator> devices() { Com<IMMDeviceEnumerator> e; CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL, __uuidof(IMMDeviceEnumerator), e.putv()); return e; }
static std::wstring idOf(IMMDevice* d) { LPWSTR w = nullptr; std::wstring s; if (d && SUCCEEDED(d->GetId(&w)) && w) { s = w; CoTaskMemFree(w); } return s; }
static std::string nameOf(IMMDevice* d) { Com<IPropertyStore> p; PROPVARIANT v; PropVariantInit(&v); std::string s; if (SUCCEEDED(d->OpenPropertyStore(STGM_READ, p.put())) && SUCCEEDED(p->GetValue(PKEY_Device_FriendlyName, &v)) && v.vt == VT_LPWSTR) s = u8(v.pwszVal); PropVariantClear(&v); return s; }

// one app's sound (or all but one app's): Windows 10 2004 and later
struct ActParams { int type; DWORD pid; int mode; }; // AUDIOCLIENT_ACTIVATION_PARAMS
class Done : public IActivateAudioInterfaceCompletionHandler, public IAgileObject {
  std::atomic<ULONG> r{ 1 };
public:
  HANDLE ev = CreateEventW(nullptr, TRUE, FALSE, nullptr); virtual ~Done() { CloseHandle(ev); }
  HRESULT __stdcall QueryInterface(REFIID i, void** p) override { if (i == __uuidof(IUnknown) || i == __uuidof(IActivateAudioInterfaceCompletionHandler)) *p = static_cast<IActivateAudioInterfaceCompletionHandler*>(this); else if (i == __uuidof(IAgileObject)) *p = static_cast<IAgileObject*>(this); else { *p = nullptr; return E_NOINTERFACE; } AddRef(); return S_OK; }
  ULONG __stdcall AddRef() override { return ++r; } ULONG __stdcall Release() override { ULONG n = --r; if (!n) delete this; return n; }
  HRESULT __stdcall ActivateCompleted(IActivateAudioInterfaceAsyncOperation*) override { SetEvent(ev); return S_OK; }
};
static HRESULT openApp(DWORD pid, bool include, Com<IAudioClient>& c) {
  ActParams ap{ 1, pid, include ? 0 : 1 }; PROPVARIANT pv; PropVariantInit(&pv); pv.vt = VT_BLOB; pv.blob.cbSize = sizeof ap; pv.blob.pBlobData = (BYTE*)&ap; Com<Done> d(new Done); Com<IActivateAudioInterfaceAsyncOperation> op;
  HRESULT h = ActivateAudioInterfaceAsync(L"VAD\\Process_Loopback", __uuidof(IAudioClient), &pv, d.get(), op.put()); if (FAILED(h)) return h; if (WaitForSingleObject(d->ev, 5000)) return HRESULT_FROM_WIN32(ERROR_TIMEOUT); HRESULT r = E_FAIL; Com<IUnknown> u; h = op->GetActivateResult(&r, u.put()); if (FAILED(h)) return h; return FAILED(r) ? r : u.as(c); }

struct Opened { Com<IAudioClient> c; std::wstring dev; bool follow = false; int flow = 0; }; // follow: when Windows' default device changes, so does this
static bool openLine(const std::string& mode, const std::string& arg, const std::string& cardVideo, Opened& o) {
  WAVEFORMATEX f{}; f.wFormatTag = WAVE_FORMAT_PCM; f.nChannels = 2; f.nSamplesPerSec = 48000; f.wBitsPerSample = 16; f.nBlockAlign = 4; f.nAvgBytesPerSec = 192000; const DWORD BASE = AUDCLNT_STREAMFLAGS_EVENTCALLBACK | 0x80000000 /*convert*/ | 0x08000000 /*good quality*/;
  if (mode == "include" || mode == "exclude") { HRESULT h = openApp((DWORD)atoi(arg.c_str()), mode == "include", o.c); if (SUCCEEDED(h)) h = o.c->Initialize(AUDCLNT_SHAREMODE_SHARED, BASE | AUDCLNT_STREAMFLAGS_LOOPBACK, 2000000, 0, &f, nullptr); if (FAILED(h)) { logf("app sound (%s %s) %08lx", mode.c_str(), arg.c_str(), h); return false; } return true; }
  auto en = devices(); if (!en) return false; auto init = [&](IMMDevice* d, bool loop) { Com<IAudioClient> c; HRESULT h = d->Activate(__uuidof(IAudioClient), CLSCTX_ALL, nullptr, c.putv()); if (SUCCEEDED(h)) h = c->Initialize(AUDCLNT_SHAREMODE_SHARED, BASE | (loop ? AUDCLNT_STREAMFLAGS_LOOPBACK : 0), 2000000, 0, &f, nullptr); if (SUCCEEDED(h)) { o.c = c; o.dev = idOf(d); return true; } logf("sound device %s: %08lx", nameOf(d).c_str(), h); return false; };
  Com<IMMDevice> d; if (mode == "system") { o.follow = true; o.flow = eRender; return SUCCEEDED(en->GetDefaultAudioEndpoint(eRender, eConsole, d.put())) && init(d.get(), true); }
  Com<IMMDeviceCollection> col; UINT n = 0; if (SUCCEEDED(en->EnumAudioEndpoints(eCapture, DEVICE_STATE_ACTIVE, col.put()))) col->GetCount(&n);
  if (mode == "card") { // the capture card's own sound device: the one the app found, else the one that shares most words with the card's name
    static const std::set<std::string> dull = { "audio", "video", "usb", "device", "digital", "interface", "microphone", "mic", "line", "input", "the", "and", "for", "high", "definition" }; auto words = [](const std::string& s) { std::set<std::string> w; std::string c; for (char x : low(s) + " ") { if (isalnum((unsigned char)x)) c += x; else { if (c.size() > 1 && !dull.count(c)) w.insert(c); c.clear(); } } return w; }; auto flat = [](const std::string& s) { std::string r; for (char x : low(s)) if (isalnum((unsigned char)x)) r += x; return r; };
    int best = 0; Com<IMMDevice> pick; auto vw = words(cardVideo); std::string hint = flat(arg); for (UINT i = 0; i < n; i++) { if (FAILED(col->Item(i, d.put()))) continue; std::string nm = nameOf(d.get()), q = flat(nm); int sc = 0; if (!hint.empty() && (q.find(hint) != std::string::npos || hint.find(q) != std::string::npos)) sc = 100; else for (auto& w : words(nm)) if (vw.count(w)) sc++; if (!sc) for (const char* k : { "digital audio interface", "capture", "hdmi", "cam link", "elgato", "avermedia", "live gamer", "ugreen", "magewell", "usb3" }) if (low(nm).find(k) != std::string::npos) { sc = 1; break; } if (sc > best) { best = sc; pick = d; } }
    if (!pick) { logf("capture card sound: none found"); return false; } logf("capture card sound: from %s", nameOf(pick.get()).c_str()); return init(pick.get(), false); }
  bool wanted = !arg.empty() && arg != "default"; if (wanted) { if (SUCCEEDED(en->GetDevice(w16(arg).c_str(), d.put())) && init(d.get(), false)) return true; } // the chosen microphone, else the default ones, else any that works
  o.follow = true; o.flow = eCapture; if (wanted) logf("MICFALLBACK"); for (ERole r : { eConsole, eCommunications }) if (SUCCEEDED(en->GetDefaultAudioEndpoint(eCapture, r, d.put())) && init(d.get(), false)) return true; for (UINT i = 0; i < n; i++) if (SUCCEEDED(col->Item(i, d.put())) && init(d.get(), false)) return true; return false;
}

bool Sounds::listen(const std::string& mode, const std::string& arg, std::atomic<uint32_t>* mask, const std::atomic<float>* vol, bool noise, std::function<bool()> keep, std::function<void()> heard) {
  Opened o; if (!openLine(mode, arg, cardVideo, o)) return false; HANDLE ev = CreateEventW(nullptr, FALSE, FALSE, nullptr); Com<IAudioCaptureClient> cap; HRESULT h = o.c->SetEventHandle(ev); if (SUCCEEDED(h)) h = o.c->GetService(__uuidof(IAudioCaptureClient), cap.putv()); if (SUCCEEDED(h)) h = o.c->Start(); if (FAILED(h)) { logf("sound start %08lx", h); CloseHandle(ev); return false; }
  Feed feed; std::vector<float> s; DenoiseState* dn = noise ? rnnoise_create() : nullptr; std::vector<float> mono; int64_t monoAt = 0; int64_t check = now100(); unsigned k = 0; bool fine = true, app = mode == "include" || mode == "exclude"; unsigned seen = 0; float gain = *vol;
  while (keep() && fine) {
    WaitForSingleObject(ev, 50); UINT32 n = 0; while (fine && SUCCEEDED(h = cap->GetNextPacketSize(&n)) && n) { BYTE* p; UINT32 fr; DWORD fl; UINT64 dp, q; if (FAILED(h = cap->GetBuffer(&p, &fr, &fl, &dp, &q))) break; int64_t at = q && !(fl & AUDCLNT_BUFFERFLAGS_TIMESTAMP_ERROR) ? (int64_t)q : now100() - (int64_t)fr * 10000000LL / 48000; if (app) at += 30000; /* one app's sound is stamped a little before it is heard (measured: 3 ms, give or take 10) */ int64_t pos = (at - *t0) * 48 / 10000; bool quiet = fl & AUDCLNT_BUFFERFLAGS_SILENT; const int16_t* in = (const int16_t*)p; s.resize((size_t)fr * 2);
      if (quiet) std::fill(s.begin(), s.end(), 0.f); else { float to = *vol, st = (to - gain) / std::max(1u, fr); for (UINT32 i = 0; i < fr; i++) { gain += st; s[i * 2] = in[i * 2] * (gain / 32768.f); s[i * 2 + 1] = in[i * 2 + 1] * (gain / 32768.f); } gain = to; if (heard && !(k++ & 7)) { int top = 0; for (UINT32 i = 0; i < fr; i += std::max(1u, fr / 32)) top = std::max(top, std::abs((int)in[i * 2])); if (top > 160) heard(); } } cap->ReleaseBuffer(fr); if (seen < 3 || seen == 200) logf("sound %s: packet %u of %u samples, stamped %.1f ms ago", mode.c_str(), seen, fr, (now100() - at) / 10000.0); seen++;
      if (!dn) feed.push(pos, s.data(), (int)fr, *mx, mask->load());
      else { if (mono.empty()) monoAt = pos; for (UINT32 i = 0; i < fr; i++) mono.push_back((s[i * 2] + s[i * 2 + 1]) * 16384.f); while (mono.size() >= 480) { float o2[480]; rnnoise_process_frame(dn, o2, mono.data()); mono.erase(mono.begin(), mono.begin() + 480); float st[960]; for (int i = 0; i < 480; i++) st[i * 2] = st[i * 2 + 1] = o2[i] / 32768.f; feed.push(monoAt - 480, st, 480, *mx, mask->load()); monoAt += 480; } if (std::llabs((long long)(pos + fr - monoAt - (int64_t)mono.size())) > 4800) mono.clear(); } }
    if (FAILED(h)) { logf("sound device went away (%08lx)", h); fine = false; }
    if (o.follow && now100() - check > 15000000) { check = now100(); auto en = devices(); Com<IMMDevice> d; if (en && SUCCEEDED(en->GetDefaultAudioEndpoint((EDataFlow)o.flow, eConsole, d.put()))) { std::wstring id = idOf(d.get()); if (!id.empty() && id != o.dev) { logf("Windows' sound device changed -> %s", nameOf(d.get()).c_str()); fine = false; } } }
  }
  o.c->Stop(); if (dn) rnnoise_destroy(dn); CloseHandle(ev); return true;
}
void Sounds::line(SoundLine l) { CoInitializeEx(nullptr, COINIT_MULTITHREADED); DWORD ix = 0; HANDLE mm = AvSetMmThreadCharacteristicsW(L"Audio", &ix); std::atomic<uint32_t> mask{ 1u | (1u << l.track) }; bool v = l.kind == "voice"; while (run) { int64_t b = now100(); int p = voicePid; if (v) { if (!p) { Sleep(200); continue; } l.arg = std::to_string(p); } listen(l.mode, l.arg, &mask, &vols[l.kind], l.kind == "mic" && noiseOn, [this, v, p] { return run && (!v || voicePid == p); }, nullptr); if (now100() - b < 20000000) for (int i = 0; i < 20 && run; i++) Sleep(100); } if (mm) AvRevertMmThreadCharacteristics(mm); CoUninitialize(); }

void Sounds::start(Mixer* m, std::atomic<int64_t>* t, const std::vector<SoundLine>& lines, bool noise, const std::string& c, const std::string& cv) {
  mx = m; t0 = t; noiseOn = noise; card = c; cardVideo = cv; run = true; for (auto& l : lines) vols[l.kind] = l.vol; for (auto& l : lines) { if (l.mode == "apps") { otherTrack = l.track; voicePid = atoi(l.arg.c_str()); } else if (l.mode == "appsrc") { if (!l.arg.empty()) appTrack[low(bare(l.arg))] = l.track; else slots.push_back(l.track); } else { if (l.kind == "voice") voicePid = atoi(l.arg.c_str()); th.emplace_back([this, l] { line(l); }); } }
  if (otherTrack) { th.emplace_back([this] { sessions(); }); th.emplace_back([this] { apps(); }); }
}
void Sounds::stop() { run = false; for (auto& t : th) if (t.joinable()) t.join(); th.clear(); }

// ---------------- each app on its own track ----------------
// which programs have a sound session on any playback device (sound enhancers move apps to devices Windows hides: those are read too)
void Sounds::sessions() {
  CoInitializeEx(nullptr, COINIT_MULTITHREADED); std::map<std::wstring, Com<IAudioSessionManager2>> mg; while (run) { std::vector<std::pair<int, int>> list; std::map<int, std::string> names; { auto en = devices(); Com<IMMDeviceCollection> col; UINT n = 0; if (en && SUCCEEDED(en->EnumAudioEndpoints(eRender, DEVICE_STATEMASK_ALL, col.put()))) col->GetCount(&n);
      for (UINT i = 0; i < n; i++) { Com<IMMDevice> d; if (FAILED(col->Item(i, d.put()))) continue; DWORD st = 0; d->GetState(&st); if (st == DEVICE_STATE_NOTPRESENT || st == DEVICE_STATE_UNPLUGGED) continue; auto& m = mg[idOf(d.get())]; if (!m && FAILED(d->Activate(__uuidof(IAudioSessionManager2), CLSCTX_ALL, nullptr, m.putv()))) continue; Com<IAudioSessionEnumerator> se; int c = 0; if (FAILED(m->GetSessionEnumerator(se.put())) || FAILED(se->GetCount(&c))) { m.reset(); continue; }
        for (int k = 0; k < c; k++) { Com<IAudioSessionControl> s; Com<IAudioSessionControl2> s2; if (FAILED(se->GetSession(k, s.put())) || FAILED(s.as(s2))) continue; AudioSessionState a; if (FAILED(s->GetState(&a)) || a == AudioSessionStateExpired) continue; DWORD pid = 0; if (s2->GetProcessId(&pid) == S_OK && pid) { list.push_back({ (int)pid, (int)a }); continue; }
          LPWSTR w = nullptr; if (SUCCEEDED(s2->GetSessionIdentifier(&w)) && w) { std::string id = u8(w); CoTaskMemFree(w); size_t e = low(id).find(".exe%b"); if (e != std::string::npos) { size_t b = id.rfind('\\', e); int key = -(int)(list.size() + 1); names[key] = id.substr(b + 1, e - b - 1); list.push_back({ key, (int)a }); } } } } }
    { std::lock_guard<std::mutex> g(sm); ses = std::move(list); byName = std::move(names); } for (int i = 0; i < 30 && run; i++) Sleep(100); } mg.clear(); CoUninitialize(); }

struct Sounds::Live { std::atomic<bool> stop{ false }, over{ false }; std::atomic<uint32_t> mask{ 1 }; std::atomic<int64_t> heard{ 0 }; std::string exe; int track = 0; std::thread th; };
static std::string label(int pid, const std::string& exe) { // the app's own name as Windows shows it
  std::string r = exe; HANDLE h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid); if (h) { wchar_t p[600]; DWORD n = 600; if (QueryFullProcessImageNameW(h, 0, p, &n)) { DWORD z, sz = GetFileVersionInfoSizeW(p, &z); if (sz) { std::vector<BYTE> b(sz); if (GetFileVersionInfoW(p, 0, sz, b.data())) { struct { WORD l, c; }* tr; UINT tn = 0; if (VerQueryValueW(b.data(), L"\\VarFileInfo\\Translation", (void**)&tr, &tn) && tn >= 4) for (const wchar_t* key : { L"FileDescription", L"ProductName" }) { wchar_t q[80]; swprintf(q, 80, L"\\StringFileInfo\\%04x%04x\\%ls", tr->l, tr->c, key); wchar_t* v; UINT vn; if (VerQueryValueW(b.data(), q, (void**)&v, &vn) && vn > 1) { std::string s = u8(v); while (!s.empty() && s.back() == ' ') s.pop_back(); if (!s.empty()) { r = s; break; } } } } } } CloseHandle(h); }
  for (auto& c : r) if (c == '|' || c == '\r' || c == '\n') c = ' '; if (r.size() > 40) { r.resize(40); while (!r.empty() && (r.back() & 0xC0) == 0x80) r.pop_back(); if (!r.empty() && (r.back() & 0x80)) r.pop_back(); } return r; }
struct WinPids { std::set<int> p; };
static BOOL CALLBACK childPid(HWND c, LPARAM l) { DWORD p; GetWindowThreadProcessId(c, &p); ((WinPids*)l)->p.insert((int)p); return TRUE; }
static BOOL CALLBACK topPid(HWND h, LPARAM l) { if (!IsWindowVisible(h) || GetWindow(h, GW_OWNER)) return TRUE; DWORD p; GetWindowThreadProcessId(h, &p); wchar_t c[64]; GetClassNameW(h, c, 64); if (!wcscmp(c, L"ApplicationFrameWindow")) EnumChildWindows(h, childPid, l); else ((WinPids*)l)->p.insert((int)p); return TRUE; }
void Sounds::apps() {
  // programs that only replay other programs' sound (or are Qumrh itself): recording them too would double everything
  static const std::set<std::string> pass = { "rewynd", "rewynd-audio", "rewynd-record", "rewynd-voice", "qumrh", "qumrh-audio", "qumrh-record", "qumrh-capture", "qumrh-voice", "whisper-server", "whisper-cli", "fxsound", "voicemeeter", "voicemeeterpro", "voicemeeter8", "voicemeeter8x64", "voicemeeterpro_x64", "voicemeeter_x64", "wavelink", "wavelinkse", "steelseriessonar", "steelseriesgg", "nahimicsvc64", "nahimicsvc32", "nahimic3", "audiodg", "equalizerapo", "peace", "boom3d", "dolbyaccess", "dtsaudioservice" };
  static const std::set<std::string> shell = { "explorer", "applicationframehost", "textinputhost", "shellexperiencehost", "searchhost", "startmenuexperiencehost", "svchost", "nvidia overlay", "systemsettings", "lockapp", "cmd", "conhost", "powershell", "windowsterminal", "taskmgr" };
  CoInitializeEx(nullptr, COINIT_MULTITHREADED); int self = (int)GetCurrentProcessId(), scans = 0; std::map<int, std::shared_ptr<Live>> live; std::vector<std::shared_ptr<Live>> dead;
  while (run) {
    std::map<int, int> parent; std::map<int, std::string> name; HANDLE sn = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0); if (sn != INVALID_HANDLE_VALUE) { PROCESSENTRY32W e; e.dwSize = sizeof e; if (Process32FirstW(sn, &e)) do { parent[(int)e.th32ProcessID] = (int)e.th32ParentProcessID; name[(int)e.th32ProcessID] = bare(u8(e.szExeFile)); } while (Process32NextW(sn, &e)); CloseHandle(sn); }
    auto root = [&](int pid) { auto it = name.find(pid); if (it == name.end()) return pid; for (int hop = 0; hop < 12; hop++) { auto p = parent.find(pid); if (p == parent.end() || !p->second) break; auto pn = name.find(p->second); if (pn == name.end() || low(pn->second) != low(it->second)) break; pid = p->second; } return pid; }; // a browser's twenty processes are one app
    int skipPid = voicePid; std::string skip = skipPid && name.count(skipPid) ? low(name[skipPid]) : ""; std::map<int, std::string> want; std::set<int> playing; std::vector<std::pair<int, int>> found; std::map<int, std::string> bn; { std::lock_guard<std::mutex> g(sm); found = ses; bn = byName; }
    for (auto& f : found) { int pid = f.first; if (pid < 0) { std::string w = low(bn[pid]); pid = 0; for (auto& x : name) if (low(x.second) == w) { pid = root(x.first); break; } if (!pid) continue; } int r = root(pid); if (r == self || !name.count(r)) continue; std::string l = low(name[r]); if (pass.count(l) || (!skip.empty() && (r == skipPid || l == skip))) continue; want[r] = name[r]; if (f.second == AudioSessionStateActive) playing.insert(r); }
    WinPids wp; EnumWindows(topPid, (LPARAM)&wp); for (int p : wp.p) { int r = root(p); if (r == self || want.count(r) || !name.count(r)) continue; std::string l = low(name[r]); if (pass.count(l) || shell.count(l) || (!skip.empty() && (r == skipPid || l == skip))) continue; want[r] = name[r]; }
    for (auto it = live.begin(); it != live.end();) { if (!name.count(it->first) || it->second->over || (!skip.empty() && low(it->second->exe) == skip) /* the voice chat has a track of its own */) { it->second->stop = true; dead.push_back(it->second); it = live.erase(it); } else ++it; } for (auto it = dead.begin(); it != dead.end();) { if ((*it)->over) { (*it)->th.join(); it = dead.erase(it); } else ++it; }
    for (auto& w : want) { if (live.count(w.first) || live.size() >= 20) continue; auto v = std::make_shared<Live>(); v->exe = w.second; auto a = appTrack.find(low(w.second)); v->track = a != appTrack.end() ? a->second : otherTrack; v->mask = 1u | (1u << v->track); live[w.first] = v; int pid = w.first; logf("app sound + %s (%d) track %d", v->exe.c_str(), pid, v->track);
      v->th = std::thread([this, v, pid] { CoInitializeEx(nullptr, COINIT_MULTITHREADED); DWORD ix = 0; HANDLE mm = AvSetMmThreadCharacteristicsW(L"Audio", &ix); listen("include", std::to_string(pid), &v->mask, &vols["game"], false, [this, v] { return run && !v->stop; }, [v] { v->heard = now100(); }); if (mm) AvRevertMmThreadCharacteristics(mm); CoUninitialize(); for (int i = 0; i < 20 && run && !v->stop; i++) Sleep(100); v->over = true; }); }
    scans++; int64_t recent = now100() - 30000000; for (auto& x : live) { auto& v = *x.second; if (v.stop || (!playing.count(x.first) && v.heard < recent)) continue; auto a = appTrack.find(low(v.exe)); int t; if (a != appTrack.end()) t = a->second; else { if (slots.empty()) continue; t = slots.front(); slots.erase(slots.begin()); appTrack[low(v.exe)] = t; logf("apptrack %d|%s", t, label(x.first, v.exe).c_str()); } if (v.track != t) { v.mask = 1u | (1u << t); v.track = t; } if (scans % 6 == 0) logf("appactive %d", t); } // an app that really plays gets the next free track, named after it
    for (int i = 0; i < 15 && run; i++) Sleep(100);
  }
  for (auto& x : live) { x.second->stop = true; dead.push_back(x.second); } for (auto& d : dead) if (d->th.joinable()) d->th.join(); CoUninitialize();
}
