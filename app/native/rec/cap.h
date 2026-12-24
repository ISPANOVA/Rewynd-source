// Where pictures come from: a screen, one window, a camera or capture card.
#pragma once
#include "gpu.h"
#include "wgc.h"
#include <thread>
#include <future>

struct Pointer { bool on = false; int x = 0, y = 0; Image look, invert; bool hasInvert = false, hasLook = false; }; // the mouse as Windows draws it

struct Monitor { HMONITOR h = nullptr; LUID card{}; int x = 0, y = 0, w = 0, h2 = 0; bool hdr = false; float white = 1.f; std::wstring name; bool ok() const { return h != nullptr; } };
Monitor findMonitor(int x, int y, int index); Monitor monitorOf(HWND w);

class ScreenCap { // Desktop Duplication: the whole screen as it is shown, whatever draws it (works with full-screen games too)
public:
  static std::unique_ptr<ScreenCap> open(std::shared_ptr<Gpu> g, const Monitor& m, HRESULT* why);
  bool tick();          // takes the newest picture if there is one; true = something changed
  bool alive() const { return ok; } // false: Windows ended it (full-screen switch, new resolution, lock screen...): open again
  Image im; Pointer ptr; Monitor mon; int64_t lastNew = 0; int frames = 0; HRESULT end = S_OK; // why it ended
  ~ScreenCap();
private:
  std::shared_ptr<Gpu> g; Com<IDXGIOutputDuplication> d; bool ok = false; std::vector<uint8_t> shape; bool held = false; void pointer(const DXGI_OUTDUPL_FRAME_INFO& i);
};

class WindowCap { // Windows.Graphics.Capture: one window (even with others in front of it), or a screen when duplication is refused
public:
  static int64_t minStep; // the least time between two pictures
  static int64_t due, every; // the moment this picture of the recording stands for, and the time between two of them
  static std::atomic<bool> framed; // Windows would not leave out its yellow frame
  static void askBare(int pretend = 0); // asks Windows, once, to leave it out
  static std::unique_ptr<WindowCap> open(std::shared_ptr<Gpu> g, HWND w, const Monitor* m, bool cursor, int fps, bool hdr, float white);
  bool tick(); bool alive() const { return ok; } Image im; Rectf inner; /* the part inside its frame */ HWND wnd = nullptr; int64_t lastNew = 0, born = 0; int frames = 0; float white = 1.f;
  ~WindowCap();
private:
  std::shared_ptr<Gpu> g; Com<ICapItem> item; Com<ICapPool> pool; Com<ICapSession> ses; Com<ICapSession3> look3; bool bare = false; Com<ID3DDeviceRt> rt; SizeI size{}; int fmt = 87; bool ok = false; void crop(); struct Got { Com<ICapFrame> f; int64_t at; }; std::vector<Got> got; /* come, not used yet */ static const int PARTS = 24; float when[PARTS] = {}, all = 0; int gap = -1; void learn(int64_t at); int64_t choose();
};

class CamCap { // a camera or a capture card, through Windows' own camera system; its pictures are read on their own thread
public:
  static std::unique_ptr<CamCap> start(const std::string& name, int wantW, int wantH, int fps, bool card); // never waits: the picture comes when it comes
  bool tick(Gpu& g); Image im; bool mirror = false; std::string found; void hold(bool on) { paused = on; }
  ~CamCap();
private:
  void run(); std::string want; int ww = 0, wh = 0, wf = 30; bool card = false; std::thread th; std::atomic<bool> stop{ false }, paused{ false }; std::mutex m; std::vector<uint8_t> px; int pw = 0, ph = 0; int64_t stamp = 0, shown = 0;
};
std::vector<std::string> cameraNames();
