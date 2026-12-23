// Where sounds come from (WASAPI): everything the PC plays, one app, everything but one app, a microphone.
#pragma once
#include "base.h"
#include "mix.h"
#include <thread>

struct SoundLine { std::string kind, mode, arg; float vol = 1.f; int track = 0; }; // one "audio.<kind>=<mode>|<arg>|<volume>" line of the run file
class Sounds {
public:
  // t0: the moment (now100) that sample 0 stands for. Lines whose mode is "apps"/"appsrc" are served by watching which apps make sound
  void start(Mixer* mx, std::atomic<int64_t>* t0, const std::vector<SoundLine>& lines, bool noise, const std::string& card, const std::string& cardVideo);
  void stop(); ~Sounds() { stop(); }
  void voice(int pid) { voicePid = pid; } // the voice chat was opened, closed or opened again: its track follows it
  bool vol(const std::string& kind, float v) { auto i = vols.find(kind); if (i == vols.end()) return false; i->second = v; return true; } // louder, softer or silent from this moment on: nothing starts again
private:
  struct Live; void line(SoundLine l); bool listen(const std::string& mode, const std::string& arg, std::atomic<uint32_t>* mask, const std::atomic<float>* vol, bool noise, std::function<bool()> keep, std::function<void()> heard); void apps(); void sessions();
  Mixer* mx = nullptr; std::atomic<int64_t>* t0 = nullptr; bool noiseOn = false; std::string card, cardVideo; std::atomic<bool> run{ false }; std::vector<std::thread> th;
  int otherTrack = 0; std::atomic<int> voicePid{ 0 }; std::map<std::string, std::atomic<float>> vols; std::map<std::string, int> appTrack; std::vector<int> slots; std::mutex sm; std::vector<std::pair<int, int>> ses; std::map<int, std::string> byName;
};
