// qumrh-capture.exe - Qumrh's own capture engine.
//   qumrh-capture.exe <run file>     the run file holds key=value lines (written by src/recorder.js)
//   qumrh-capture.exe --probe        what this PC can do
// stdout: STARTED <encoder> pictures=<n> tracks=<names> | ERROR <text> | LOG <text>.   stdin: commands, "stop" or its end finishes.
// A never-ending recording is cut into two-second MP4 pieces; Qumrh joins the ones a clip needs.
#include "cap.h"
#include "enc.h"
#include "aud.h"
#include "mp4.h"
#include "mix.h"
#include <fstream>
#include <sstream>
#include <tlhelp32.h>
#include <shellapi.h>
#include <avrt.h>
#include <timeapi.h>
#include <ctime>

int probe();
void aboutPc();
static std::mutex outM; static HANDLE outH;
void out(const char* f, ...) { char b[1700]; va_list a; va_start(a, f); int n = vsnprintf(b, sizeof b - 2, f, a); va_end(a); if (n < 0) return; n = std::min(n, (int)sizeof b - 3); b[n++] = '\n'; std::lock_guard<std::mutex> g(outM); DWORD w; WriteFile(outH, b, n, &w, nullptr); }

static std::map<std::string, std::string> cfg;
static std::string S(const char* k, const std::string& d = "") { auto i = cfg.find(k); return i == cfg.end() || i->second.empty() ? d : i->second; }
static int64_t I(const char* k, int64_t d) { auto s = S(k); return s.empty() ? d : atoll(s.c_str()); }
static std::vector<std::string> split(const std::string& s, char c) { std::vector<std::string> v; std::string x; for (char q : s) if (q == c) { v.push_back(x); x.clear(); } else x += q; v.push_back(x); return v; }
static std::atomic<bool> running{ true };
static std::atomic<int64_t> T0{ 0 }; // the moment of picture 0 and sound sample 0
static std::atomic<int64_t> beat{ 0 }; // counts the turns of the picture loop: when it stands still, a driver has hung

// ---------------- writing pieces: on its own thread, so a slow drive never holds a picture up ----------------
class Drive {
public:
  std::string dir; std::atomic<int> behind{ 0 };
  struct File { HANDLE h; std::wstring path; bool bad = false; };
  struct Job { File* f; mp4::Bytes b; bool last; uint32_t mdat; };
  void start() { th = std::thread([this] { run(); }); }
  void* open(const std::string& prefix, int64_t t0pic) { // made the moment its first picture was taken, and stamped with exactly that moment (clips find it by that)
    FILETIME now; GetSystemTimePreciseAsFileTime(&now); ULARGE_INTEGER u; u.LowPart = now.dwLowDateTime; u.HighPart = now.dwHighDateTime; u.QuadPart -= now100() - (T0 + t0pic * 1000 / 9); FILETIME at{ u.LowPart, u.HighPart }, lt; SYSTEMTIME st; FileTimeToLocalFileTime(&at, &lt); FileTimeToSystemTime(&lt, &st);
    long long id = ((((st.wYear * 100LL + st.wMonth) * 100 + st.wDay) * 100 + st.wHour) * 100 + st.wMinute) * 100 + st.wSecond; { std::lock_guard<std::mutex> g(m); long long& l = last[prefix]; if (id <= l) id = l + 1; l = id; }
    std::wstring p = w16(dir + "\\" + prefix + "_" + std::to_string(id) + ".mp4"); HANDLE h = CreateFileW(p.c_str(), GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_DELETE, nullptr, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr); if (h == INVALID_HANDLE_VALUE) { logf("piece can't be made: %lu", GetLastError()); return nullptr; } SetFileTime(h, &at, nullptr, nullptr); return new File{ h, p }; }
  void write(void* f, mp4::Bytes&& b, bool last = false, uint32_t mdat = 0) { if (!f) return; std::lock_guard<std::mutex> g(m); q.push_back({ (File*)f, std::move(b), last, mdat }); behind = (int)q.size(); cv.notify_one(); }
  void finish() { { std::lock_guard<std::mutex> g(m); end = true; cv.notify_one(); } if (th.joinable()) th.join(); }
private:
  void run() { for (;;) { Job x; { std::unique_lock<std::mutex> l(m); cv.wait(l, [&] { return end || !q.empty(); }); if (q.empty()) return; x = std::move(q.front()); q.pop_front(); behind = (int)q.size(); }
      File* f = x.f; DWORD w = 0; auto put = [&](const void* p, size_t n) { if (f->bad || !n) return; if (!WriteFile(f->h, p, (DWORD)n, &w, nullptr) || w != n) { DWORD e = GetLastError(); f->bad = true; if (fails++ % 30 == 0) out("LOG the drive refused a piece (%lu)%s", e, e == ERROR_DISK_FULL ? ": it is full" : ""); } }; put(x.b.data(), x.b.size());
      if (x.last) { if (x.mdat && !f->bad) { uint8_t z[4] = { (uint8_t)(x.mdat >> 24), (uint8_t)(x.mdat >> 16), (uint8_t)(x.mdat >> 8), (uint8_t)x.mdat }; SetFilePointer(f->h, 32, nullptr, FILE_BEGIN); put(z, 4); } CloseHandle(f->h); if (f->bad || !x.mdat) DeleteFileW(f->path.c_str()); delete f; } } }
  std::mutex m; std::condition_variable cv; std::deque<Job> q; bool end = false; std::thread th; std::map<std::string, long long> last; int fails = 0;
};
static Drive drive;

// ---------------- windows and games ----------------
static std::string unspec(std::string s) { size_t p; while ((p = s.find("#3A")) != std::string::npos) s.replace(p, 3, ":"); while ((p = s.find("#22")) != std::string::npos) s.replace(p, 3, "#"); return s; }
static std::string lower(std::string s) { for (auto& c : s) c = (char)tolower((unsigned char)c); return s; }
static std::string exeOf(DWORD pid) { std::string r; HANDLE h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid); if (!h) return r; wchar_t p[600]; DWORD n = 600; if (QueryFullProcessImageNameW(h, 0, p, &n)) { r = u8(p); size_t b = r.rfind('\\'); if (b != std::string::npos) r = r.substr(b + 1); } CloseHandle(h); return lower(r); }
struct Find { std::string title, cls, exe; HWND best = nullptr; double score = 0; std::map<DWORD, std::string> seen; };
static BOOL CALLBACK findCb(HWND h, LPARAM l) {
  Find& f = *(Find*)l; if (!IsWindowVisible(h)) return TRUE; LONG ex = GetWindowLongW(h, GWL_EXSTYLE); if (ex & WS_EX_TOOLWINDOW) return TRUE; DWORD pid; GetWindowThreadProcessId(h, &pid); auto& e = f.seen[pid]; if (e.empty()) { e = exeOf(pid); if (e.empty()) e = "?"; } if (!f.exe.empty() && e != f.exe) return TRUE;
  wchar_t c[256] = L"", t[512] = L""; GetClassNameW(h, c, 256); GetWindowTextW(h, t, 512); RECT r; GetClientRect(h, &r); double area = (double)r.right * r.bottom; bool mini = IsIconic(h); if (area < 100 * 100 && !mini) return TRUE; double s = 1 + std::min(area / 1e7, 0.9) + (u8(c) == f.cls ? 4 : 0) + (u8(t) == f.title ? 2 : 0); if (s > f.score) { f.score = s; f.best = h; } return TRUE; }
static HWND findWindow(const std::string& spec) { size_t b = spec.rfind(':'); if (b == std::string::npos) return nullptr; Find f; f.exe = lower(unspec(spec.substr(b + 1))); size_t a = spec.rfind(':', b - 1); if (a != std::string::npos && b) { f.cls = unspec(spec.substr(a + 1, b - a - 1)); f.title = unspec(spec.substr(0, a)); } EnumWindows(findCb, (LPARAM)&f); return f.best; }

template <class C> struct Opening { // things that take a moment to open are opened aside; the picture keeps going meanwhile
  std::future<std::unique_ptr<C>> f; bool busy() const { return f.valid(); }
  template <class F> void go(F fn) { f = std::async(std::launch::async, [fn] { CoInitializeEx(nullptr, COINIT_MULTITHREADED); auto r = fn(); CoUninitialize(); return r; }); }
  std::unique_ptr<C> ready() { if (f.valid() && f.wait_for(std::chrono::seconds(0)) == std::future_status::ready) return f.get(); return nullptr; } bool finished() { return f.valid() && f.wait_for(std::chrono::seconds(0)) == std::future_status::ready; }
};

// Windows 10 draws a yellow frame around whatever its capture shows: there the plain copy of the screen comes first
static bool framed() { static int v = -1; if (v < 0) { typedef LONG(WINAPI * RV)(OSVERSIONINFOW*); OSVERSIONINFOW o{ sizeof o }; RV f = (RV)(void*)GetProcAddress(GetModuleHandleA("ntdll"), "RtlGetVersion"); v = f && !f(&o) && o.dwBuildNumber < 22000; } return v == 1 || WindowCap::framed; }

// Two ways to see a full-screen program. Windows' capture gives the cleaner picture (some laptops sharpen every movement for their panel, and a plain
// copy of the screen has those halos in it: 26 dB against 44 measured), but a few programs (OpenGL full screen) stand still in it, and some slow down
// when both ways are open. So: Windows' capture first; when it stands still while the program fills the screen, the copy is looked at instead, and
// kept if things do move there.
struct Judge {
  static const int64_t SEC = 10000000, FIRST = 4000000, LATER = 15000000; HWND key = nullptr; bool second = false, sure = false, healthy = false, tried = false; int64_t last = 0, base = 0, in = 0, sureAt = 0, rest = 20 * SEC, wait = FIRST; int n = 0, still = 0; std::string who;
  void one(int64_t now, int64_t w) { second = false; last = now; n = still = 0; wait = w; }
  void two(int64_t now) { second = true; base = in = now; n = 0; }
  void reset(HWND k, int64_t now) { key = k; sure = healthy = tried = false; rest = 20 * SEC; one(now, FIRST); }
  bool curious() const { return key && !sure; } // worth looking at the picture often
  // k: the program that fills the screen and is in front (nullptr = none); open: the way in use is running; moved: 1 = the picture is another one than a moment ago, 0 = the same, -1 = not looked at. true = use the copy
  bool tick(int64_t now, HWND k, bool open, int moved) {
    if (!k) { if (!sure) key = nullptr; healthy = tried = false; one(now, FIRST); return false; } if (k != key) reset(k, now); if (sure && !second) two(now); n += moved == 1;
    if (!second) { if (moved == 1 || !open) { last = now; still = 0; } still += moved == 0; if (n >= 5) { healthy = true; tried = false; n = 0; wait = LATER; } if (now - last > wait && still > 2) two(now); return second; }
    if (sure) { if (healthy && now - sureAt > rest) { rest = std::min(rest * 2, 600 * SEC); sure = false; tried = true; one(now, FIRST); } return second; } // it did work before: looked at again now and then
    if (!open) base = in = now;
    if (n >= 4) { if (tried || now - in < SEC) { sure = true; sureAt = now; logf("%s: Windows' capture stands still here -> the copy of the screen is used", who.c_str()); } else { tried = true; one(now, FIRST); } } // things began to move just now: one more look at the first way before deciding
    else if (now - base > SEC) { base = now; n = 0; if (healthy) { int64_t w = std::min(wait * 2, 30 * SEC); one(now, w); } } // both stand still: so does the program
    return second; }
};

// one screen, whatever happens to it: a new resolution, full-screen games taking it, the lock screen, a cable pulled out
struct ScreenSrc {
  int x = 0, y = 0, index = -1; std::shared_ptr<Gpu> g; int fps = 60; bool cursor = true, copyOnly = false; // copyOnly: the plain copy, unless it can't be had
  std::unique_ptr<ScreenCap> cap; std::unique_ptr<WindowCap> other; Opening<ScreenCap> op; Opening<WindowCap> op2; Image keep; Monitor mon; int64_t next = 0, next2 = 0, lost = 0, failing = 0, saidAt = 0, noCopy = 0, noCap = 0, frontAt = 0; HRESULT lastEnd = S_OK; int tries = 0, tries2 = 0; HRESULT why = S_OK; std::shared_ptr<HRESULT> w = std::make_shared<HRESULT>(S_OK); std::shared_ptr<Monitor> mm = std::make_shared<Monitor>(); Judge judge; HWND full = nullptr; int seen = 0; bool copying = false;
  void aim(int nx, int ny, int ni) { x = nx; y = ny; index = ni; drop(); keep = Image(); mon = Monitor(); }
  void drop() { cap.reset(); other.reset(); next = next2 = 0; failing = 0; tries = tries2 = 0; noCopy = noCap = 0; }
  static HWND filler(const Monitor& m) { HWND f = GetForegroundWindow(); if (!f || !m.ok()) return nullptr; wchar_t c[32] = L""; GetClassNameW(f, c, 32); if (!wcscmp(c, L"Progman") || !wcscmp(c, L"WorkerW") || !wcscmp(c, L"Shell_TrayWnd")) return nullptr; RECT r; if (!GetWindowRect(f, &r)) return nullptr; return r.left <= m.x && r.top <= m.y && r.right >= m.x + m.w && r.bottom >= m.y + m.h2 ? f : nullptr; }
  bool tick(int moved = -1) {
    int64_t now = now100(); bool ch = false;
    if (op.finished()) { cap = op.ready(); if (cap && !copying) cap.reset(); else if (cap) { mon = *mm; if (lost && now - lost > 500000) logf("screen picture back after %lld ms", (long long)((now - lost) / 10000)); lost = 0; failing = 0; tries = 0; seen = 0; } else { why = *w; if (!failing) failing = now; tries++; next = now + (tries < 20 ? 200000 : 2500000); if (tries == 1 || tries % 40 == 0) logf("screen %d,%d not given (%08lx)", x, y, why); } }
    if (op2.finished()) { other = op2.ready(); if (other && copying) other.reset(); else if (other) { mon = *mm; tries2 = 0; seen = 0; } else { tries2++; next2 = now + 10000000; if (tries2 == 2) { logf("Windows' capture can't show this screen"); noCap = now + 600000000; } } }
    if (cap) { ch = cap->tick(); if (cap->im.tex) keep = cap->im; if (!cap->alive()) { lost = now; HRESULT e = cap->end; int fr = cap->frames; if (e != lastEnd || now - saidAt > 20000000) { logf("screen picture ended (%08lx) after %d pictures", e, fr); lastEnd = e; saidAt = now; } cap.reset(); next = now; } }
    if (other) { if (other->tick()) { keep = other->im; ch = true; } if (!other->alive()) { other.reset(); next2 = now + 1000000; } }
    if (now >= frontAt) { frontAt = now + 1000000; full = copyOnly ? nullptr : filler(mon); }
    bool copy = copyOnly || framed() || now < noCap || judge.tick(now, full, copying ? (bool)cap : (bool)other, moved); if (copy && now < noCopy) copy = false;
    if (copy != copying) { copying = copy; if (copy) { other.reset(); next = now; } else { cap.reset(); next2 = now; lost = 0; } failing = 0; }
    auto G = g; auto W = w; auto MM = mm; int X = x, Y = y, N = index, F = fps; bool C = cursor;
    if (copy && !cap && !op.busy() && now >= next) { op.go([=] { Monitor m = findMonitor(X, Y, N); *MM = m; if (!m.ok()) { *W = DXGI_ERROR_NOT_FOUND; return std::unique_ptr<ScreenCap>(); } auto c = ScreenCap::open(G, m, W.get()); return c; }); next = now + 50000000; }
    if (!copy && !other && !op2.busy() && now >= next2) { op2.go([=] { Monitor m = findMonitor(X, Y, N); *MM = m; return m.ok() ? WindowCap::open(G, nullptr, &m, C, F, m.hdr, m.white) : std::unique_ptr<WindowCap>(); }); next2 = now + 10000000; }
    // some PCs (a laptop whose screen hangs on the other graphics card) never give a copy: Windows' capture is used
    if (copy && !cap && failing && now - failing > (why == DXGI_ERROR_UNSUPPORTED ? 2000000 : 30000000) && why != E_ACCESSDENIED) { logf("no copy of this screen -> Windows' capture"); noCopy = now + 600000000; failing = 0; }
    return ch;
  }
  bool has() const { return (bool)keep.srv; }
  float sw() const { return (float)((keep.rot & 1) ? keep.h : keep.w); } float sh() const { return (float)((keep.rot & 1) ? keep.w : keep.h); }
  void draw(Canvas& c, Rectf src, Rectf dst) { // src: the part of the screen that is shown
    c.draw(keep, src, dst); if (!cursor || !cap || !cap->ptr.on) return; auto& p = cap->ptr; float kx = dst.w / src.w, ky = dst.h / src.h;
    for (int i = 0; i < 2; i++) { const Image& im = i ? p.invert : p.look; if (!(i ? p.hasInvert : p.hasLook)) continue; Rectf s{ 0, 0, (float)im.w, (float)im.h }, d{ (float)p.x, (float)p.y, (float)im.w, (float)im.h }; float l = std::max(d.x, src.x), t = std::max(d.y, src.y), r = std::min(d.x + d.w, src.x + src.w), b = std::min(d.y + d.h, src.y + src.h); if (r <= l || b <= t) continue; s = { l - d.x, t - d.y, r - l, b - t }; c.draw(im, s, { dst.x + (l - src.x) * kx, dst.y + (t - src.y) * ky, (r - l) * kx, (b - t) * ky }, i ? INVERT : ALPHA); } }
};

// The game. Nothing is ever put inside it (safe with every anti-cheat). Its own window is recorded (nothing that lies over it, nor other windows
// it is behind); the part of the screen it is on only while that stands still or gives nothing (see Judge), and only while it is in front.
// Between the two the last picture stays: never black.
struct GameSrc {
  std::shared_ptr<Gpu> g; int fps = 60; bool cursor = true; ScreenSrc scr; bool scrOn = false; std::unique_ptr<WindowCap> win; Opening<WindowCap> op; std::string spec; HWND wnd = nullptr; DWORD pid = 0; bool isGame = true;
  struct Look { HWND wnd = nullptr; DWORD pid = 0; RECT client{}; int mx = 0, my = 0, mw = 0, mh = 0; bool front = false, big = false, full = false, mini = false; bool hdr = false; float white = 1; DWORD guard = 0; }; std::mutex m; Look look; std::thread th; std::atomic<bool> stop{ false }; std::string want; bool changed = true;
  enum Way { NONE, WIN, SCR }; Way shown = NONE, now_ = NONE; int64_t openAt = 0, badWin = 0, badScr = 0, since = 0, frontAt = 0, darkAt = 0; int dark = 0, fails = 0, darkTimes = 0; Way darkWay = NONE; Image last; Rectf part{}; bool live = false; RECT client{}; int mw = 1, mh = 1;
  void start() { th = std::thread([this] { watch(); }); } ~GameSrc() { stop = true; if (th.joinable()) th.join(); }
  void aim(const std::string& s) { std::lock_guard<std::mutex> l(m); if (s == want) return; want = s; changed = true; logf("game target %s", s.empty() ? "none (waiting for a game)" : s.c_str()); }
  // for the logs: what kind of window it is, so that a problem with one game can be understood without that game
  static void about(HWND h, const Monitor& mon) {
    wchar_t c[80] = L""; GetClassNameW(h, c, 80); RECT r{}; GetClientRect(h, &r); DWORD pid = 0; GetWindowThreadProcessId(h, &pid); const char* admin = "?"; HANDLE p = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid), t = nullptr;
    if (p) { if (OpenProcessToken(p, TOKEN_QUERY, &t)) { TOKEN_ELEVATION e{}; DWORD n = 0; if (GetTokenInformation(t, TokenElevation, &e, sizeof e, &n)) admin = e.TokenIsElevated ? "yes" : "no"; CloseHandle(t); } else admin = "closed to us"; CloseHandle(p); } else admin = "closed to us";
    logf("about the window: class %s, inside %ldx%ld, style %08lx/%08lx, screen %dx%d hdr %d, as administrator: %s", u8(c).c_str(), r.right, r.bottom, (DWORD)GetWindowLongW(h, GWL_STYLE), (DWORD)GetWindowLongW(h, GWL_EXSTYLE), mon.w, mon.h2, (int)mon.hdr, admin);
  }
  void watch() { // which window it is, where it is, is it in front: ten times a second, away from the pictures
    Monitor mon; HMONITOR mh = nullptr; HWND h = nullptr; std::string w; int64_t findAt = 0; HWND told = nullptr; DWORD guard = 0; while (!stop) { { std::lock_guard<std::mutex> l(m); if (changed) { changed = false; w = want; h = nullptr; findAt = 0; } } Look k; int64_t now = now100();
      if (!w.empty()) { if (h && !IsWindow(h)) { h = nullptr; findAt = 0; } if (now >= findAt) { HWND n = findWindow(w); if (n && n != h) { wchar_t t[200] = L""; GetWindowTextW(n, t, 200); logf("%s window: %s", isGame ? "game" : "chosen", u8(t).c_str()); } if (n || !h) h = n; findAt = now + (h ? 10000000 : 3000000); DWORD a = 0; if (h && GetWindowDisplayAffinity(h, &a) && a != guard) logf(a ? "! this program keeps its window out of recordings (%lu): it will be black" : "this program allows recording again (%lu)", a); guard = h ? a : 0; } }
      if (h) { k.wnd = h; GetWindowThreadProcessId(h, &k.pid); k.mini = IsIconic(h); POINT o{ 0, 0 }; RECT c; HMONITOR q = MonitorFromWindow(h, MONITOR_DEFAULTTONEAREST); MONITORINFO mi{ sizeof mi }; GetMonitorInfoW(q, &mi); if (q != mh || !mon.ok() || mon.w != mi.rcMonitor.right - mi.rcMonitor.left) { mh = q; mon = monitorOf(h); } k.mx = mi.rcMonitor.left; k.my = mi.rcMonitor.top; k.mw = mi.rcMonitor.right - k.mx; k.mh = mi.rcMonitor.bottom - k.my; k.hdr = mon.hdr; k.white = mon.white; k.guard = guard; if (h != told && !k.mini) { told = h; about(h, mon); }
        if (!k.mini && GetClientRect(h, &c) && ClientToScreen(h, &o)) { RECT r{ std::max(0L, o.x - k.mx), std::max(0L, o.y - k.my), std::min((LONG)k.mw, o.x - k.mx + c.right), std::min((LONG)k.mh, o.y - k.my + c.bottom) }; if (r.right > r.left && r.bottom > r.top) { k.client = r; int64_t a = (int64_t)(r.right - r.left) * (r.bottom - r.top), all = (int64_t)k.mw * k.mh; k.big = a * 5 > all; k.full = a * 100 >= all * 97; } }
        k.front = inFront(k.pid); }
      { std::lock_guard<std::mutex> l(m); look = k; } Sleep(100); } }
  static bool inFront(DWORD pid) { HWND f = GetForegroundWindow(); DWORD p = 0; if (f) GetWindowThreadProcessId(f, &p); return p && p == pid; }
  Judge judge;
  bool uncovered(const Look& k) const { for (int y = 0; y < 9; y++) for (int x = 0; x < 16; x++) { HWND h = WindowFromPoint({ k.mx + (2 * x + 1) * k.mw / 32, k.my + (2 * y + 1) * k.mh / 18 }); if (!h || GetAncestor(h, GA_ROOT) != wnd) return false; } return true; } // it fills the screen and nothing lies over it, though another program has the keyboard
  void closeWin() { win.reset(); if (op.busy()) late.push_back(std::move(op.f)); op = Opening<WindowCap>(); openAt = 0; } std::vector<std::future<std::unique_ptr<WindowCap>>> late;
  void closeScr() { if (scrOn) { scrOn = false; scr.drop(); scr.keep = Image(); } }
  bool tick(int bright, int moved) { // bright: how bright the picture that went out was (-1 = not known); moved: see Judge
    int64_t now = now100(); Look k; { std::lock_guard<std::mutex> l(m); k = look; } bool ch = false, wNew = false, sNew = false; for (size_t i = 0; i < late.size();) if (late[i].wait_for(std::chrono::seconds(0)) == std::future_status::ready) { late[i].get(); late.erase(late.begin() + i); } else i++;
    if (k.wnd != wnd) { bool had = (bool)last.srv; wnd = k.wnd; pid = k.pid; closeWin(); closeScr(); badWin = badScr = frontAt = darkAt = 0; dark = darkTimes = fails = 0; shown = now_ = NONE; judge.reset(nullptr, now); judge.who = "game"; if (!wnd && had) logf("game window gone: its last picture stays"); if (wnd && had) { last = Image(); ch = true; } }
    if (!wnd) return ch; bool front = !k.mini && (inFront(pid) || (k.full && !k.front && uncovered(k))), byScreen = front && k.big && framed(); if (!front) frontAt = 0; else if (!frontAt) frontAt = now;
    if (win) { wNew = win->tick(); if (!win->alive()) { win.reset(); openAt = now + 2000000; } } if (scrOn && front) sNew = scr.tick();
    bool copy = judge.tick(now, front && k.full ? wnd : nullptr, now_ == SCR ? (bool)scr.cap : (bool)win, moved); static const std::string only = S("way"); /* our own tests */ Way w = only == "win" ? WIN : only == "scr" ? SCR : byScreen || copy ? SCR : WIN; if (w == SCR && now < badScr) w = WIN; else if (w == WIN && now < badWin && front && k.big) w = SCR; if (w == SCR && !front) w = WIN;
    if (w != now_) { now_ = w; since = now; fails = 0; if (w == SCR) { closeWin(); scrOn = true; scr.g = g; scr.fps = fps; scr.cursor = cursor; scr.copyOnly = true; scr.aim(k.mx, k.my, -1); } else closeScr(); }
    if (w == SCR) { if (scr.x != k.mx || scr.y != k.my) scr.aim(k.mx, k.my, -1); live = scr.has() && (scr.other || (scr.cap && scr.cap->frames > 0)); if (live && sNew) { float kx = scr.sw() / k.mw, ky = scr.sh() / k.mh; last = scr.keep; part = { k.client.left * kx, k.client.top * ky, (k.client.right - k.client.left) * kx, (k.client.bottom - k.client.top) * ky }; ch = true; }
      if (live) since = now; else if (now - since > 20000000) { logf("the screen gives nothing -> the game's window is tried"); badScr = now + 150000000; } }
    else { live = false; if (op.finished()) { auto x = op.ready(); if (x && x->wnd == wnd) win = std::move(x); else { openAt = now + 10000000; fails++; } }
      if (!win && !op.busy() && now >= openAt && !k.mini) { auto G = g; HWND h = wnd; bool C = cursor; int F = fps; bool H = k.hdr; float W = k.white; openAt = now + 10000000; op.go([=] { return WindowCap::open(G, h, nullptr, C, F, H, W); }); }
      if (win) { if (wNew && win->im.srv) { last = win->im; part = win->inner; since = now; live = true; ch = true; } else live = win->frames > 0; }
      if (front && k.big && (fails > 1 || (win && !win->frames && now - since > 15000000))) { logf("the game's window gives nothing -> the screen's is tried"); badWin = now + 300000000; fails = 0; } }
    // a black picture: is the other way black too?
    if (bright >= 0 && isGame && front && k.big && live && now > darkAt) { dark = bright <= 24 ? dark + 1 : 0; if (!dark) { darkTimes = 0; darkWay = NONE; } if (dark >= 2) { dark = 0; if (darkWay == NONE) { logf("black by the %s -> the other way is tried", w == SCR ? "screen" : "window"); darkWay = w; (w == SCR ? badScr : badWin) = now + 600000000; darkAt = now + 10000000; } else if (darkWay != w) { logf("both are black: a dark scene"); badScr = badWin = 0; darkWay = NONE; darkAt = now + 300000000LL * (1LL << std::min(darkTimes++, 5)); } } }
    if (live && ch && w != shown) { logf("game picture: %s", w == WIN ? "its window" : "the screen it is on"); shown = w; } client = k.client; mw = k.mw; mh = k.mh; return ch;
  }
  void draw(Canvas& c, Rectf d) {
    if (!last.srv) return; Rectf at = Canvas::fit(part.w, part.h, d); if (now_ == SCR && live && scrOn && scr.has()) scr.draw(c, part, at); else c.draw(last, part, at); }
};

// ---------------- one outgoing picture (a screen, a window, the game...) with its encoder and its pieces ----------------
struct Picture {
  std::string prefix, kind; int x = 0, y = 0, bw = 0, bh = 0, ow = 0, oh = 0, index = -1, no = 0; std::string mons; std::shared_ptr<Gpu> g; Canvas canvas; std::unique_ptr<VideoEnc> enc; mp4::Cutter cut; std::mutex cm; int fps = 60;
  std::vector<std::unique_ptr<ScreenSrc>> screens; std::vector<Rectf> places; std::unique_ptr<GameSrc> game; std::unique_ptr<CamCap> dev, cam; Rectf camAt; std::vector<std::string> order; std::string codec = "h264"; size_t way = 0; int kbps = 0, kbpsFmt = 0;
  int cur = -1; bool dirty = true; int64_t made = 0, left = 0, sameN = 0, brightAt = 0, blackAt = 0; std::vector<uint32_t> sums, was; std::atomic<int64_t> firstOut{ 0 }; int restarts = 0; int64_t restartAt = 0; bool dead = false;
  // how the recording is doing, for the logs (see health)
  int looks = 0, darks = 0, stills = 0, topMax = 0; std::atomic<int64_t> bytes{ 0 }; int64_t hMade = 0, hSame = 0, hLeft = 0, hBytes = 0, hAt = 0, saidH = 0, blackSince = 0, slowSince = 0; std::string state = "-";

  bool begin() {
    LUID card; bool have = false; if (kind != "device") { Monitor m = findMonitor(x, y, index); if (m.ok()) { card = m.card; have = true; } } g = gpuFor(have ? &card : nullptr); if (!g) g = gpuFor(nullptr); if (!g) return false; // the card the screen hangs on: the picture never has to travel between cards
    int w = ow & ~1, h = oh & ~1; if (w > 4096 && codec == "h264") { h = (int)(h * 4096LL / w) & ~1; w = 4096; logf("picture narrowed to 4096 (this format's limit)"); } if (!canvas.make(g, w, h, bw, bh)) return false; sources(); waitPic = now100() + 5000000; return encoder();
  }
  void sources() {
    screens.clear(); places.clear(); bool cur = I("cursor", 1) != 0; auto add = [&](int X, int Y, int N, Rectf r) { std::unique_ptr<ScreenSrc> s(new ScreenSrc); s->g = g; s->x = X; s->y = Y; s->index = N; s->fps = fps; s->cursor = cur; s->copyOnly = S("way") == "scr"; s->judge.who = "screen"; screens.push_back(std::move(s)); places.push_back(r); };
    if (kind == "screen") add(x, y, index, { 0, 0, (float)bw, (float)bh });
    else if (kind == "combined") { float at = 0; for (auto& q : split(mons, ',')) { auto p = split(q, ':'); if (p.size() < 4) continue; float w = (float)atof(p[2].c_str()), h = (float)atof(p[3].c_str()), sw = w * bh / h; add(atoi(p[0].c_str()), atoi(p[1].c_str()), p.size() > 4 ? atoi(p[4].c_str()) : -1, { at, 0, sw, (float)bh }); at += sw; } }
    else if (kind == "game" || kind == "window") { std::string t = game ? game->want : kind == "game" ? S("game") : S("window"); game.reset(); game.reset(new GameSrc); game->g = g; game->fps = fps; game->cursor = cur; game->isGame = kind == "game"; if (!t.empty()) game->aim(t); game->start(); }
    else if (kind == "device" && !dev) dev = CamCap::start(S("device"), ow, oh, fps, true);
    std::string c = S("cam"); if (!no && !c.empty() && !cam) { auto p = split(c, '|'); float pct = p.size() > 2 ? (float)atof(p[2].c_str()) : 24.f; std::string co = p.size() > 1 ? p[1] : "br"; float w = bw * pct / 100, h = w * 9 / 16, mg = bw * 0.02f; camAt = { co.size() > 1 && co[1] == 'r' ? bw - w - mg : mg, co[0] == 'b' ? bh - h - mg : mg, w, h }; cam = CamCap::start(p[0], std::max(640, (int)(w * ow / bw)), std::max(360, (int)(h * oh / bh)), 30, false); }
  }
  bool encoder() {
    enc.reset(); for (; way < order.size(); way++) { EncSet s; s.family = order[way]; s.codec = codec; s.w = canvas.W; s.h = canvas.H; s.fps = fps; s.kbps = codec == "h264" ? kbps : kbpsFmt; s.quality = (int)I("quality", 33); { auto q = split(S("enctest"), ','); for (size_t i = 0; i < 6 && i < q.size(); i++) if (!q[i].empty()) s.t[i] = atoi(q[i].c_str()); q = split(S("nvtest"), ','); for (size_t i = 0; i < 10 && i < q.size(); i++) if (!q[i].empty()) s.nv[i] = atoi(q[i].c_str()); }
      auto mk = [&] { return VideoEnc::make(g, s, [this](mp4::Bytes&& d, int64_t pts, bool key, const mp4::Codec& c) { bytes += (int64_t)d.size(); std::lock_guard<std::mutex> l(cm); cut.video(std::move(d), pts, key, c); if (!firstOut) firstOut = now100(); }); };
      enc = mk(); if (!enc && codec != "h264") { logf("%s not possible here -> h264", codec.c_str()); codec = "h264"; s.codec = codec; s.kbps = kbps; enc = mk(); } if (enc) { enc->key(); return true; } }
    return false;
  }
  bool tickSources() {
    bool ch = false; int top = -1; std::vector<Rectf> parts = places; if (parts.empty()) parts.push_back({ 0, 0, (float)bw, (float)bh }); bool saw = canvas.seen(parts, cam ? camAt : Rectf{}, sums, top); if (!saw) top = -1; else { looks++; darks += top <= 24; stills += was == sums; topMax = std::max(topMax, top); }
    auto moved = [&](size_t k) { return !saw || was.size() != sums.size() || k >= sums.size() ? -1 : sums[k] != was[k] ? 1 : 0; }; for (size_t k = 0; k < screens.size(); k++) ch |= screens[k]->tick(moved(k)); if (game) { int64_t t = now100(); bool b = saw && t - blackAt > 9000000; if (b) blackAt = t; ch |= game->tick(b ? top : -1, moved(0)); } if (saw) was = sums; if (dev) ch |= dev->tick(*g); if (cam) ch |= cam->tick(*g); return ch;
  }
  void paint(int i) {
    canvas.begin(i); Rectf all{ 0, 0, (float)bw, (float)bh }; for (size_t k = 0; k < screens.size(); k++) if (screens[k]->has()) { Rectf s{ 0, 0, screens[k]->sw(), screens[k]->sh() }; screens[k]->draw(canvas, s, Canvas::fit(s.w, s.h, places[k])); }
    if (game) game->draw(canvas, all); if (dev && dev->im.srv) canvas.draw(dev->im, { 0, 0, (float)dev->im.w, (float)dev->im.h }, Canvas::fit((float)dev->im.w, (float)dev->im.h, all));
    if (cam && cam->im.srv) { float w = (float)cam->im.w, h = (float)cam->im.h, a = camAt.w / camAt.h; Rectf s = w / h > a ? Rectf{ (w - h * a) / 2, 0, h * a, h } : Rectf{ 0, (h - w / a) / 2, w, w / a }; canvas.draw(cam->im, s, camAt); } canvas.end();
  }
  // everything on the card again: the driver restarted, was updated, or the encoder gave up. The pieces already made stay, the clock goes on
  void again(const char* why) {
    int64_t now = now100(); bool tired = enc && enc->tired; if (now < restartAt && !tired) return; if (!tired) { restarts++; restartAt = now + 10000000LL * std::min(restarts, 10); } logf("%s -> the picture is set up again (%d)", why, restarts); bool cardGone = !g || g->lost(); enc.reset(); cur = -1; dirty = true;
    if (cardGone) { gpuForget(); auto o = std::move(game); std::string t = o ? o->want : ""; screens.clear(); o.reset(); if (!t.empty()) cfg[kind == "game" ? "game" : "window"] = t; canvas = Canvas(); g.reset(); if (begin()) logf("graphics back"); else restartAt = now + 10000000; }
    else { if (!tired && restarts % 2 == 0 && way + 1 < order.size()) { way++; logf("next encoder: %s", order[way].c_str()); } if (!encoder()) { way = 0; restartAt = now + 20000000; } } firstOut = 0; canvas.freeAll(); if (cardGone) waitPic = now100() + 10000000; }
  bool hasAny() const { if (kind == "game" || kind == "window") return !game || !game->wnd || (bool)game->last.srv; if (dev) return (bool)dev->im.srv; for (auto& s : screens) if (s->has()) return true; return screens.empty(); }
  int64_t waitPic = 0, keyAt = -1;
  void step(int64_t n) { // picture number n
    if (!enc || enc->bad || !g || g->lost()) { again(!g || g->lost() ? "the graphics card was reset" : "the encoder stopped"); if (!enc || enc->bad) { left++; return; } }
    if (n * mp4::VTS / fps - keyAt >= 2 * mp4::VTS || keyAt < 0) { keyAt = n * mp4::VTS / fps; enc->key(); } // a full picture every two seconds, whatever the encoder makes of its settings
    { std::unique_lock<std::mutex> l(cm); int64_t b = cut.since(); if (b >= 0 && enc->outPics > fps * 3 && n * mp4::VTS / fps - b > 8 * mp4::VTS) { l.unlock(); restarts |= 1; again("the encoder makes no full pictures"); left++; return; } }
    if (made > fps && now100() - enc->lastOut > 40000000) { again("the encoder is silent"); left++; return; }
    bool ch = tickSources() || dirty; if (waitPic) { if (!hasAny() && now100() < waitPic) { dirty = true; return; } waitPic = 0; } /* the first picture is a real one, not black */ if (ch || cur < 0) { int i = canvas.pick(enc->done); if (i < 0) { left++; dirty = true; return; } paint(i); cur = i; dirty = false; } else sameN++;
    int64_t pts = n * mp4::VTS / fps; if (enc->put(canvas.tex(cur), pts)) { if (!made) logf("first picture %.3f", pts / 90.0); canvas.used(cur, pts); made++; } else left++;
    bool often = game && game->judge.curious(); for (auto& s : screens) often |= s->judge.curious(); if (often) brightAt = std::min(brightAt, now100() + 1200000); if (now100() > brightAt) { brightAt = now100() + (often ? 1200000 : game ? 10000000 : 20000000); canvas.look(cur); }
  }
  // Every ten seconds: is there a picture, does it move, does it keep pace? One line when that changes, one a minute otherwise. A line that starts
  // with "!" is a problem, so a log says by itself what went wrong and when.
  void health(int64_t now, const std::string& rest, bool minute) {
    if (!hAt) hAt = now - 100000000;
    double sec = std::max(1.0, (now - hAt) / 1e7); int64_t nw = (made - sameN) - (hMade - hSame), lo = left - hLeft; double mbps = (bytes - hBytes) * 8 / sec / 1e6; hAt = now; hMade = made; hSame = sameN; hLeft = left; hBytes = bytes;
    std::string way = "screen", win; if (game) { GameSrc::Look k; { std::lock_guard<std::mutex> l(game->m); k = game->look; } way = !k.wnd ? "nothing yet" : game->now_ == GameSrc::SCR ? "the game's screen" : "the game's window"; char b[160]; snprintf(b, sizeof b, ", game %ldx%ld at %ld,%ld%s%s%s%s", k.client.right - k.client.left, k.client.bottom - k.client.top, k.client.left, k.client.top, k.full ? " full" : k.big ? " big" : " small", k.front ? " in front" : " behind", k.mini ? " minimised" : "", k.guard ? " LOCKED" : ""); if (k.wnd) win = b; }
    else if (dev) way = "capture card"; else if (!screens.empty()) way = screens[0]->copying ? "screen (copy)" : "screen (Windows)";
    bool wait = game && !game->wnd, black = looks >= 3 && darks == looks && !wait, slow = lo > fps * sec / 10; std::string st = way + (black ? " black" : "") + (slow ? " slow" : "") + (looks >= 3 && stills >= looks - 1 ? " still" : "");
    if (black && !blackSince) { blackSince = now; logf("! black picture from %s", way.c_str()); } else if (!black && blackSince && looks) { logf("! the picture is back after %.0f s of black", (now - blackSince) / 1e7); blackSince = 0; }
    if (slow && !slowSince) { slowSince = now; logf("! pictures are being left out (%lld in %.0f s): the card or the encoder can't keep up", (long long)lo, sec); } else if (!slow && slowSince) { logf("! it keeps pace again after %.0f s", (now - slowSince) / 1e7); slowSince = 0; }
    if (st != state || minute || now - saidH > 590000000) { state = st; saidH = now; logf("health %s: from %s, new %.1f/s, left out %lld, brightest %d, black %d/%d, still %d/%d, %.1f Mbps, %s%s%s", prefix.c_str(), way.c_str(), nw / sec, (long long)lo, topMax, darks, looks, stills, looks, mbps, enc ? enc->id.c_str() : "NO ENCODER", win.c_str(), rest.c_str()); }
    looks = darks = stills = topMax = 0;
  }
};

static std::vector<std::unique_ptr<Picture>> pics; static std::mutex cmdM; static std::vector<std::string> cmds;
static std::atomic<int64_t> fakeSleep{ 0 }; static int64_t awake() { ULONGLONG t = 0; QueryUnbiasedInterruptTime(&t); return (int64_t)t; } // the time this PC was on, without its sleep
static void ioLow(DWORD pid) { typedef LONG(NTAPI * SI)(HANDLE, int, void*, ULONG); static SI f = (SI)(void*)GetProcAddress(GetModuleHandleA("ntdll"), "NtSetInformationProcess"); HANDLE h = OpenProcess(PROCESS_SET_INFORMATION, FALSE, pid); if (!h) return; ULONG v = 1; if (f) f(h, 33 /*reading and writing*/, &v, sizeof v); CloseHandle(h); } // a clip being put together reads and writes only when nobody else needs the drive
static Sounds* sounds = nullptr;
static void command(const std::string& c) { // on the picture thread
  if (c.rfind("game ", 0) == 0 || c == "game") { std::string s = c.size() > 5 ? c.substr(5) : ""; for (auto& p : pics) if (p->kind == "game" && p->game) p->game->aim(s); }
  else if (c.rfind("screen ", 0) == 0) { auto q = split(c.substr(7), '|'); if (q.size() > 1 && pics.size() == 1 && pics[0]->screens.size() == 1) { pics[0]->x = atoi(q[0].c_str()); pics[0]->y = atoi(q[1].c_str()); pics[0]->index = q.size() > 2 ? atoi(q[2].c_str()) : -1; Monitor m = findMonitor(pics[0]->x, pics[0]->y, pics[0]->index); auto& s = *pics[0]->screens[0]; s.aim(pics[0]->x, pics[0]->y, pics[0]->index); (void)m; logf("screen now %s", c.c_str() + 7); } }
  else if (c == "dev off" || c == "dev on") { for (auto& p : pics) if (p->dev) { p->dev->hold(c == "dev off"); logf("capture card %s", c == "dev off" ? "released for the preview" : "back"); } }
  else if (c.rfind("voice ", 0) == 0) { if (sounds) sounds->voice(atoi(c.c_str() + 6)); }
  else if (c.rfind("vol ", 0) == 0) { auto q = split(c.substr(4), ' '); if (q.size() > 1 && sounds) logf("volume %s -> %s%s", q[0].c_str(), q[1].c_str(), sounds->vol(q[0], (float)atof(q[1].c_str())) ? "" : " (not recorded)"); }
  else if (c.rfind("iolow ", 0) == 0) ioLow((DWORD)atoi(c.c_str() + 6));
  else if (c.rfind("test sleep ", 0) == 0) { int64_t n = atoll(c.c_str() + 11) * 10000000LL; T0 -= n; fakeSleep = n; }
  else if (c.rfind("test stall ", 0) == 0) Sleep(atoi(c.c_str() + 11) * 1000); // our own tests: the PC slept, a driver hung
  else if (c == "test encoder") { for (auto& p : pics) if (p->enc) p->enc->bad = true; } else if (c == "test card") { gpuForget(); for (auto& p : pics) { p->restartAt = 0; if (p->enc) p->enc->bad = true; p->g.reset(); } } // used by our own tests: act as if it broke
}

// where does a click put in at sample 48000 come out? (how late this Windows' sound encoder is)
static int aacTest(const wchar_t* to) { CoInitializeEx(nullptr, COINIT_MULTITHREADED); MFStartup(MF_VERSION, MFSTARTUP_LITE); AacEnc e; if (!e.make(160)) return 1; HANDLE h = CreateFileW(to, GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS, 0, nullptr); std::vector<int16_t> s(2048); int n = 0; int64_t first = -99999; for (int k = 0; k < 141; k++) { for (int i = 0; i < 1024; i++) { int64_t p = k * 1024 + i; s[i * 2] = s[i * 2 + 1] = p >= 48000 && p < 48480 ? (int16_t)(12000 * std::sin((p - 48000) * 6.2831853 / 48)) : 0; } e.put(s.data(), false, [&](mp4::Bytes&& d, int64_t pos) { if (first == -99999) first = pos; int l = (int)d.size() + 7; uint8_t a[7] = { 0xFF, 0xF1, 0x4C, (uint8_t)(0x80 | l >> 11), (uint8_t)(l >> 3), (uint8_t)(l << 5 | 0x1F), 0xFC }; DWORD w; WriteFile(h, a, 7, &w, nullptr); WriteFile(h, d.data(), (DWORD)d.size(), &w, nullptr); n++; }); } CloseHandle(h); out("packets %d of 141, first place %lld, header %02x%02x", n, (long long)first, e.asc[0], e.asc[1]); return 0; }
static int run() {
  SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2); CoInitializeEx(nullptr, COINIT_MULTITHREADED); if (FAILED(MFStartup(MF_VERSION, MFSTARTUP_LITE))) { out("ERROR Windows' media parts are missing (Media Feature Pack)"); return 2; } WindowCap::askBare((int)I("bordertest", 0));
  int fps = (int)I("fps", 60), n = (int)I("pics", 1); drive.dir = S("dir"); drive.start(); std::vector<SoundLine> lines; std::vector<std::string> names; std::vector<mp4::AudioTrack> tracks; tracks.push_back({ "Mix", {}, 192 }); std::vector<std::unique_ptr<AacEnc>> aac;
  for (const char* k : { "game", "voice", "mic", "app1", "app2", "app3", "app4" }) { std::string v = S((std::string("audio.") + k).c_str()); if (v.empty()) continue; auto p = split(v, '|'); if (names.size() >= 6) { logf("audio %s skipped: 7 tracks at most", k); continue; } SoundLine l; l.kind = k; l.mode = p[0]; l.arg = p.size() > 1 ? p[1] : ""; l.vol = p.size() > 2 && !p[2].empty() ? (float)atof(p[2].c_str()) : 1.f; names.push_back(k); l.track = (int)names.size(); lines.push_back(l); tracks.push_back({ k, {}, 160 }); }
  bool isDev = false; for (int i = 0; i < n; i++) { auto p = split(S(("pic." + std::to_string(i)).c_str(), "s_m0|screen|0|0|1920|1080|1920|1080||-1"), '|'); if (p.size() < 8) continue; std::unique_ptr<Picture> q(new Picture); q->no = i; q->prefix = p[0]; q->kind = p[1]; q->x = atoi(p[2].c_str()); q->y = atoi(p[3].c_str()); q->bw = atoi(p[4].c_str()); q->bh = atoi(p[5].c_str()); q->ow = atoi(p[6].c_str()); q->oh = atoi(p[7].c_str()); if (p.size() > 8) q->mons = p[8]; if (p.size() > 9) q->index = atoi(p[9].c_str()); q->fps = fps; isDev |= q->kind == "device"; pics.push_back(std::move(q)); }
  if (isDev) { int t = 0; for (auto& l : lines) if (l.kind == "game") t = l.track; SoundLine l; l.kind = "card"; l.mode = "card"; l.arg = S("device.audio"); l.track = t; lines.push_back(l); }
  for (size_t i = 0; i < tracks.size(); i++) { std::unique_ptr<AacEnc> a(new AacEnc); if (!a->make(tracks[i].kbps) && !a->make(160)) { out("ERROR this Windows has no sound encoder (Media Feature Pack)"); return 2; } tracks[i].asc = a->asc; aac.push_back(std::move(a)); }
  std::string e = S("encoder", "auto"), fam = S("gpu", "auto"), codec = e.find("hevc") != std::string::npos || e.find("h265") != std::string::npos ? "hevc" : e.find("av1") != std::string::npos ? "av1" : "h264"; bool cpuOnly = fam == "x264" || fam == "cpu" || e.find("x264") != std::string::npos;
  WindowCap::minStep = I("minstep", I("fps", 60) > 60 ? 3000 : 5000) * 10; /* of a game that makes hundreds of pictures a second, no more than are needed are fetched (every one of them costs the game something) */ T0 = now100() + 1000000; Mixer mx((int)tracks.size()); std::string started; bool any = false;
  for (auto& p : pics) { p->order = cpuOnly ? std::vector<std::string>{ "cpu", "hw", "windows" } : std::vector<std::string>{ "hw", "windows", "cpu" }; if (!S("order").empty()) p->order = split(S("order"), ','); /* Qumrh starts again after a driver took the engine down: without the way that did it */ p->codec = cpuOnly ? "h264" : codec; p->kbps = (int)I("kbps", 16000); p->kbpsFmt = (int)I("kbps_fmt", p->kbps); p->cut.tracks = tracks; p->cut.open = [q = p.get()](int64_t t) { return drive.open(q->prefix, t); }; p->cut.part = [](void* f, mp4::Bytes&& b) { drive.write(f, std::move(b)); }; p->cut.done = [](void* f, mp4::Bytes&& b, uint32_t n) { drive.write(f, std::move(b), true, n); }; p->cut.clock = [] { return (uint32_t)time(nullptr); }; if (p->begin()) any = true; else logf("picture %d could not start", p->no); }
  if (!any) { out("ERROR no video encoder could start"); return 3; } if (now100() > T0 - 200000) T0 = now100() + 500000;
  std::thread(aboutPc).detach(); logf("clock %.3f", (int64_t)T0 / 10000.0); Sounds snd; sounds = &snd; std::string cv; for (auto& p : pics) if (p->dev) cv = S("device"); snd.start(&mx, &T0, lines, I("noise", 1) != 0, S("device.audio"), cv);
  std::vector<std::atomic<int>> peak(tracks.size()); for (auto& x : peak) x = 0; std::thread sound([&] { CoInitializeEx(nullptr, COINIT_MULTITHREADED); SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_ABOVE_NORMAL); std::vector<int16_t> b(tracks.size() * 2048); const int64_t LAT = 9600; // 200 ms: every source has handed its sound over by then
    while (running) { int64_t upto = (now100() - T0) * 48 / 10000 - LAT; for (int w = 0; upto - mx.at() > 96000 && w < 40 && running; w++) { Sleep(50); upto = (now100() - T0) * 48 / 10000 - LAT; } /* the PC slept: the picture loop puts the clock right first */ while (mx.at() + 1024 <= upto) { uint32_t quiet = 0; mx.take(1024, b.data(), quiet); for (size_t t = 0; t < aac.size(); t++) if (!(quiet >> t & 1)) { int v = 0; const int16_t* q = &b[t * 2048]; for (int i = 0; i < 2048; i += 4) v = std::max(v, abs((int)q[i])); if (v > peak[t]) peak[t] = v; } for (size_t t = 0; t < aac.size(); t++) aac[t]->put(&b[t * 2048], quiet >> t & 1, [&](mp4::Bytes&& d, int64_t pos) { for (size_t i = 0; i < pics.size(); i++) { std::lock_guard<std::mutex> l(pics[i]->cm); pics[i]->cut.audio((int)t, i + 1 < pics.size() ? mp4::Bytes(d) : std::move(d), pos); } }); } for (auto& p : pics) { std::lock_guard<std::mutex> l(p->cm); p->cut.soundUpTo(mx.at() - AacEnc::HOLDS * 1024); } Sleep(40); } CoUninitialize(); });
  // a graphics driver can hang inside a call and never come back: the engine then ends itself, and Qumrh starts it again
  std::thread([] { int64_t last = -1; int same = 0; while (running) { Sleep(1000); int64_t b = beat; same = b == last ? same + 1 : 0; last = b; if (same >= 12) { out("ERROR the graphics driver stopped answering"); TerminateProcess(GetCurrentProcess(), 5); } } }).detach();
  DWORD ti = 0; HANDLE mm = AvSetMmThreadCharacteristicsW(L"Capture", &ti); HANDLE tm = CreateWaitableTimerExW(nullptr, nullptr, 2 /*high resolution*/, TIMER_ALL_ACCESS); if (!tm) { timeBeginPeriod(1); tm = CreateWaitableTimerW(nullptr, FALSE, nullptr); }
  int64_t k = 0, late = 0, worst = 0, statAt = now100() + 100000000, bornAt = now100(), lastNow = now100(), lastAwake = awake(); bool told = false; int mins = 0;
  while (running) {
    int64_t due = T0 + k * 10000000LL / fps, now = now100(); if (due > now) { LARGE_INTEGER d; d.QuadPart = -(due - now); SetWaitableTimer(tm, &d, 0, nullptr, nullptr, FALSE); WaitForSingleObject(tm, 200); now = now100(); }
    { int64_t u = awake(), slept = (now - lastNow) - (u - lastAwake) + fakeSleep.exchange(0); lastNow = now; lastAwake = u; if (slept > 10000000) { T0 += slept; logf("the PC slept for %.0f s: the recording goes on from now", slept / 1e7); for (auto& p : pics) if (p->enc) { p->enc->lastOut = now; p->enc->key(); } } } beat++;
    int64_t real = (now - T0) * fps / 10000000LL;
    if (real > k + 1) { late += real - k; k = real; } // the PC stood still for a moment: go on with the present, not the past
    { std::vector<std::string> c; { std::lock_guard<std::mutex> g(cmdM); c.swap(cmds); } for (auto& x : c) command(x); }
    WindowCap::every = 10000000LL / fps; WindowCap::due = T0 + k * 10000000LL / fps; int64_t a = now100(); for (auto& p : pics) if (!p->dead) p->step(k); int64_t took = now100() - a; worst = std::max(worst, took); k++;
    if (!told) { bool all = true; for (auto& p : pics) if (!p->firstOut) all = false; if (all) { told = true; std::string tr; for (auto& x : names) tr += (tr.empty() ? "" : ",") + x; out("STARTED %s pictures=%d tracks=%s", pics[0]->enc ? pics[0]->enc->id.c_str() : "?", (int)pics.size(), tr.c_str()); } else if (now - bornAt > 150000000) { out("ERROR no video encoder gave a picture"); running = false; } }
    if (now > statAt) { // every ten seconds
      statAt = now + 100000000; std::string r = ", sound"; for (size_t t = 1; t < tracks.size(); t++) { int v = peak[t].exchange(0); char x[60]; if (v) snprintf(x, sizeof x, " %s %.0f dB", names[t - 1].c_str(), 20 * log10(v / 32767.0)); else snprintf(x, sizeof x, " %s -", names[t - 1].c_str()); r += x; } peak[0] = 0;
      FILETIME a, b, kt, ut; static int64_t cpu = 0; static int64_t cpuAt = bornAt; double use = 0; if (GetProcessTimes(GetCurrentProcess(), &a, &b, &kt, &ut)) { int64_t c = ((int64_t)kt.dwHighDateTime << 32) + kt.dwLowDateTime + ((int64_t)ut.dwHighDateTime << 32) + ut.dwLowDateTime; SYSTEM_INFO si; GetSystemInfo(&si); use = 100.0 * (c - cpu) / std::max<int64_t>(1, now - cpuAt) / si.dwNumberOfProcessors; cpu = c; cpuAt = now; }
      char x[200]; snprintf(x, sizeof x, ", late %lld, slowest %.1f ms, pieces waiting %d, sound late %lld, cpu %.1f%%", (long long)late, worst / 10000.0, drive.behind.load(), (long long)mx.late, use); worst = 0; bool minute = ++mins % 6 == 1; for (auto& p : pics) p->health(now, r + x, minute);
    }
  }
  if (mm) AvRevertMmThreadCharacteristics(mm); sound.join(); for (auto& p : pics) if (p->enc) p->enc->finish(); { for (auto& p : pics) { std::lock_guard<std::mutex> l(p->cm); p->cut.finish(k * mp4::VTS / fps); } } drive.finish(); logf("pictures %lld, unchanged %lld, left out %lld, late %lld", (long long)pics[0]->made, (long long)pics[0]->sameN, (long long)pics[0]->left, (long long)late);
  return 0;
}

// a stop nobody asked for says where it was: the part (a driver's file, or ours) and the place in it
static LONG WINAPI fell(EXCEPTION_POINTERS* e) {
  static LONG once = 0; if (InterlockedExchange(&once, 1)) return EXCEPTION_EXECUTE_HANDLER; void* at = e->ExceptionRecord->ExceptionAddress; HMODULE m = nullptr; char f[MAX_PATH] = "?"; GetModuleHandleExA(GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT, (LPCSTR)at, &m); if (m) GetModuleFileNameA(m, f, MAX_PATH); const char* n = strrchr(f, '\\');
  char b[400]; int k = snprintf(b, sizeof b, "ERROR fell over: %08lx in %s+%llx\n", e->ExceptionRecord->ExceptionCode, n ? n + 1 : f, (unsigned long long)((char*)at - (char*)m)); DWORD w; WriteFile(outH, b, k, &w, nullptr); TerminateProcess(GetCurrentProcess(), 6); return EXCEPTION_EXECUTE_HANDLER;
}
int WINAPI wWinMain(HINSTANCE, HINSTANCE, LPWSTR, int) {
  outH = GetStdHandle(STD_OUTPUT_HANDLE); SetUnhandledExceptionFilter(fell); std::set_terminate([] { out("ERROR fell over: an error nobody caught"); TerminateProcess(GetCurrentProcess(), 6); }); int n; LPWSTR* a = CommandLineToArgvW(GetCommandLineW(), &n); if (n < 2) return 1; if (!wcscmp(a[1], L"--fall")) *(volatile int*)(size_t)n = 1; if (!wcscmp(a[1], L"--probe")) return probe(); if (!wcscmp(a[1], L"--aac") && n > 2) return aacTest(a[2]);
  std::ifstream f(std::string(u8(a[1])).c_str()); { HANDLE h = CreateFileW(a[1], GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING, 0, nullptr); if (h == INVALID_HANDLE_VALUE) { out("ERROR no run file"); return 1; } std::string all; char b[4096]; DWORD r; while (ReadFile(h, b, sizeof b, &r, nullptr) && r) all.append(b, r); CloseHandle(h); for (auto& l : split(all, '\n')) { size_t e = l.find('='); if (e == std::string::npos || !e) continue; std::string v = l.substr(e + 1); while (!v.empty() && (v.back() == '\r' || v.back() == ' ')) v.pop_back(); cfg[l.substr(0, e)] = v; } }
  std::thread([] { HANDLE in = GetStdHandle(STD_INPUT_HANDLE); std::string s; char b[512]; DWORD r; while (ReadFile(in, b, sizeof b, &r, nullptr) && r) { s.append(b, r); size_t p; while ((p = s.find('\n')) != std::string::npos) { std::string l = s.substr(0, p); s.erase(0, p + 1); while (!l.empty() && (l.back() == '\r' || l.back() == ' ')) l.pop_back(); if (l == "stop") { running = false; return; } std::lock_guard<std::mutex> g(cmdM); cmds.push_back(l); } } running = false; }).detach();
  int r = 1; r = run(); fflush(nullptr); TerminateProcess(GetCurrentProcess(), r); return r; // Windows takes everything back at once
}
