// Qumrh's own recording engine — shared bits. Written from Microsoft's public documentation of Windows' own parts
// (Desktop Duplication, Windows.Graphics.Capture, Direct3D 11, Media Foundation, WASAPI). No code from other recorders.
#pragma once
#define WIN32_LEAN_AND_MEAN
#ifndef NOMINMAX
#define NOMINMAX
#endif
#undef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <unknwn.h>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdarg>
#include <cstring>
#include <string>
#include <vector>
#include <map>
#include <mutex>
#include <atomic>
#include <memory>
#include <functional>

template <class T> class Com { // a COM pointer that lets go by itself
  T* p = nullptr;
public:
  Com() {} Com(T* q) : p(q) {} Com(const Com& o) : p(o.p) { if (p) p->AddRef(); } Com(Com&& o) noexcept : p(o.p) { o.p = nullptr; } ~Com() { reset(); }
  Com& operator=(const Com& o) { if (o.p) o.p->AddRef(); reset(); p = o.p; return *this; } Com& operator=(Com&& o) noexcept { if (this != &o) { reset(); p = o.p; o.p = nullptr; } return *this; }
  void reset() { if (p) { T* q = p; p = nullptr; q->Release(); } }
  T* get() const { return p; } T* operator->() const { return p; } explicit operator bool() const { return p != nullptr; }
  T** put() { reset(); return &p; } void** putv() { reset(); return (void**)&p; }
  template <class U> HRESULT as(Com<U>& o) const { return p ? p->QueryInterface(__uuidof(U), o.putv()) : E_POINTER; }
};

void out(const char* fmt, ...);            // one line to the app
inline void logf(const char* fmt, ...) { char b[1500]; va_list a; va_start(a, fmt); vsnprintf(b, sizeof b, fmt, a); va_end(a); out("LOG %s", b); }
inline std::string u8(const wchar_t* w) { if (!w) return ""; int n = WideCharToMultiByte(CP_UTF8, 0, w, -1, nullptr, 0, nullptr, nullptr); std::string s(n > 0 ? n - 1 : 0, 0); if (n > 1) WideCharToMultiByte(CP_UTF8, 0, w, -1, &s[0], n, nullptr, nullptr); return s; }
inline std::wstring w16(const std::string& s) { int n = MultiByteToWideChar(CP_UTF8, 0, s.c_str(), -1, nullptr, 0); std::wstring w(n > 0 ? n - 1 : 0, 0); if (n > 1) MultiByteToWideChar(CP_UTF8, 0, s.c_str(), -1, &w[0], n); return w; }

// one clock for everything: QueryPerformanceCounter in 100 ns units (what WASAPI stamps its packets with)
inline int64_t now100() { static LARGE_INTEGER f = [] { LARGE_INTEGER x; QueryPerformanceFrequency(&x); return x; }(); LARGE_INTEGER c; QueryPerformanceCounter(&c); return (c.QuadPart / f.QuadPart) * 10000000LL + (c.QuadPart % f.QuadPart) * 10000000LL / f.QuadPart; }
