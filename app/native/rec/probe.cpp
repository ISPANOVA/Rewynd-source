// what this PC can do: graphics cards, screens, encoders, sound devices (used to pick the way to record, and for support logs)
#include "base.h"
#include <d3d11.h>
#include <dxgi1_6.h>
#include <mfapi.h>
#include <mftransform.h>
#include <mfidl.h>
#include <initguid.h>
#include <mmdeviceapi.h>
#include <functiondiscoverykeys_devpkey.h>

static const GUID SUB_AV1 = { 0x31305641, 0x0000, 0x0010, { 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71 } };
// the same in a few lines, written to the log each time the engine starts: a log then says which PC it came from
void aboutPc() {
  typedef LONG(WINAPI * RGV)(OSVERSIONINFOEXW*); OSVERSIONINFOEXW v{}; v.dwOSVersionInfoSize = sizeof v; if (auto f = (RGV)(void*)GetProcAddress(GetModuleHandleA("ntdll"), "RtlGetVersion")) f(&v); logf("pc: windows build %lu", v.dwBuildNumber);
  Com<IDXGIFactory1> fac; if (FAILED(CreateDXGIFactory1(__uuidof(IDXGIFactory1), fac.putv()))) return;
  for (UINT i = 0; i < 8; i++) {
    Com<IDXGIAdapter1> ad; if (fac->EnumAdapters1(i, ad.put()) != S_OK) break; DXGI_ADAPTER_DESC1 d; ad->GetDesc1(&d); if (d.Flags & DXGI_ADAPTER_FLAG_SOFTWARE) continue; LARGE_INTEGER uv{}; ad->CheckInterfaceSupport(__uuidof(IDXGIDevice), &uv);
    logf("pc: card %s, %llu MB, driver %u.%u.%u.%u", u8(d.Description).c_str(), (unsigned long long)(d.DedicatedVideoMemory >> 20), HIWORD(uv.HighPart), LOWORD(uv.HighPart), HIWORD(uv.LowPart), LOWORD(uv.LowPart));
    for (UINT o = 0; o < 8; o++) { Com<IDXGIOutput> ou; if (ad->EnumOutputs(o, ou.put()) != S_OK) break; DXGI_OUTPUT_DESC od; ou->GetDesc(&od); Com<IDXGIOutput6> o6; DXGI_OUTPUT_DESC1 d1{}; if (SUCCEEDED(ou.as(o6))) o6->GetDesc1(&d1); DEVMODEW m{}; m.dmSize = sizeof m; EnumDisplaySettingsW(od.DeviceName, ENUM_CURRENT_SETTINGS, &m);
      logf("pc:   its screen %ldx%ld at %ld,%ld, %lu Hz, turned %d, %u bits%s", od.DesktopCoordinates.right - od.DesktopCoordinates.left, od.DesktopCoordinates.bottom - od.DesktopCoordinates.top, od.DesktopCoordinates.left, od.DesktopCoordinates.top, m.dmDisplayFrequency, od.Rotation, d1.BitsPerColor, d1.ColorSpace == DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020 ? ", HDR" : ""); }
  }
}
int probe() {
  CoInitializeEx(nullptr, COINIT_MULTITHREADED); MFStartup(MF_VERSION, MFSTARTUP_LITE);
  typedef LONG(WINAPI * RGV)(OSVERSIONINFOEXW*); OSVERSIONINFOEXW v{}; v.dwOSVersionInfoSize = sizeof v; if (auto f = (RGV)(void*)GetProcAddress(GetModuleHandleA("ntdll"), "RtlGetVersion")) f(&v);
  out("windows %lu.%lu.%lu", v.dwMajorVersion, v.dwMinorVersion, v.dwBuildNumber);
  Com<IDXGIFactory1> fac; CreateDXGIFactory1(__uuidof(IDXGIFactory1), fac.putv());
  for (UINT i = 0;; i++) {
    Com<IDXGIAdapter1> ad; if (fac->EnumAdapters1(i, ad.put()) != S_OK) break; DXGI_ADAPTER_DESC1 d; ad->GetDesc1(&d);
    LARGE_INTEGER uv{}; ad->CheckInterfaceSupport(__uuidof(IDXGIDevice), &uv);
    out("card %u: %s vendor=%04x mem=%lluMB flags=%u driver=%u.%u.%u.%u", i, u8(d.Description).c_str(), d.VendorId, (unsigned long long)(d.DedicatedVideoMemory >> 20), d.Flags, HIWORD(uv.HighPart), LOWORD(uv.HighPart), HIWORD(uv.LowPart), LOWORD(uv.LowPart));
    Com<ID3D11Device> dev; D3D_FEATURE_LEVEL fl{}; HRESULT h = D3D11CreateDevice(ad.get(), D3D_DRIVER_TYPE_UNKNOWN, nullptr, D3D11_CREATE_DEVICE_BGRA_SUPPORT | D3D11_CREATE_DEVICE_VIDEO_SUPPORT, nullptr, 0, D3D11_SDK_VERSION, dev.put(), &fl, nullptr);
    UINT nv = 0, bg = 0; if (dev) { dev->CheckFormatSupport(DXGI_FORMAT_NV12, &nv); dev->CheckFormatSupport(DXGI_FORMAT_B8G8R8A8_UNORM, &bg); }
    out("  d3d11 hr=%08lx level=%x nv12: rt=%d enc=%d", h, fl, !!(nv & D3D11_FORMAT_SUPPORT_RENDER_TARGET), !!(nv & D3D11_FORMAT_SUPPORT_VIDEO_ENCODER));
    for (UINT o = 0;; o++) { Com<IDXGIOutput> ou; if (ad->EnumOutputs(o, ou.put()) != S_OK) break; DXGI_OUTPUT_DESC od; ou->GetDesc(&od); Com<IDXGIOutput6> o6; DXGI_OUTPUT_DESC1 d1{}; if (SUCCEEDED(ou.as(o6))) o6->GetDesc1(&d1);
      DEVMODEW m{}; m.dmSize = sizeof m; EnumDisplaySettingsW(od.DeviceName, ENUM_CURRENT_SETTINGS, &m);
      Com<IDXGIOutput1> o1; ou.as(o1); Com<IDXGIOutputDuplication> du; HRESULT dh = o1 && dev ? o1->DuplicateOutput(dev.get(), du.put()) : E_FAIL;
      out("  screen %s %ld,%ld %ldx%ld @%luHz rot=%d bits=%u space=%d dup=%08lx", u8(od.DeviceName).c_str(), od.DesktopCoordinates.left, od.DesktopCoordinates.top, od.DesktopCoordinates.right - od.DesktopCoordinates.left, od.DesktopCoordinates.bottom - od.DesktopCoordinates.top, m.dmDisplayFrequency, od.Rotation, d1.BitsPerColor, d1.ColorSpace, dh); }
  }
  struct { const char* n; GUID s; } subs[] = { { "h264", MFVideoFormat_H264 }, { "hevc", MFVideoFormat_HEVC }, { "av1", SUB_AV1 } };
  for (auto& s : subs) for (int hw = 1; hw >= 0; hw--) {
    MFT_REGISTER_TYPE_INFO oi{ MFMediaType_Video, s.s }; IMFActivate** list = nullptr; UINT32 n = 0;
    MFTEnumEx(MFT_CATEGORY_VIDEO_ENCODER, hw ? MFT_ENUM_FLAG_HARDWARE | MFT_ENUM_FLAG_SORTANDFILTER : MFT_ENUM_FLAG_SYNCMFT | MFT_ENUM_FLAG_ASYNCMFT | MFT_ENUM_FLAG_SORTANDFILTER, nullptr, &oi, &list, &n);
    for (UINT32 i = 0; i < n; i++) { wchar_t* nm = nullptr; UINT32 l; list[i]->GetAllocatedString(MFT_FRIENDLY_NAME_Attribute, &nm, &l); wchar_t* ve = nullptr; list[i]->GetAllocatedString(MFT_ENUM_HARDWARE_VENDOR_ID_Attribute, &ve, &l); IMFTransform* t = nullptr; HRESULT h = list[i]->ActivateObject(__uuidof(IMFTransform), (void**)&t);
      out("encoder %s %s: %s [%s] open=%08lx", s.n, hw ? "card" : "cpu", u8(nm).c_str(), u8(ve).c_str(), h); if (t) t->Release(); list[i]->ShutdownObject(); list[i]->Release(); CoTaskMemFree(nm); CoTaskMemFree(ve); }
    if (list) CoTaskMemFree(list);
  }
  Com<IMMDeviceEnumerator> en; CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL, __uuidof(IMMDeviceEnumerator), en.putv());
  for (int fl = 0; en && fl < 2; fl++) { Com<IMMDeviceCollection> c; en->EnumAudioEndpoints(fl ? eCapture : eRender, DEVICE_STATE_ACTIVE, c.put()); UINT n = 0; if (c) c->GetCount(&n); for (UINT i = 0; i < n; i++) { Com<IMMDevice> d; c->Item(i, d.put()); Com<IPropertyStore> ps; d->OpenPropertyStore(STGM_READ, ps.put()); PROPVARIANT pv; PropVariantInit(&pv); if (ps) ps->GetValue(PKEY_Device_FriendlyName, &pv); out("sound %s: %s", fl ? "in" : "out", pv.vt == VT_LPWSTR ? u8(pv.pwszVal).c_str() : "?"); PropVariantClear(&pv); } }
  Com<IMFAttributes> at; MFCreateAttributes(at.put(), 1); at->SetGUID(MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE, MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_GUID); IMFActivate** cams = nullptr; UINT32 nc = 0;
  typedef HRESULT(WINAPI * EDS)(IMFAttributes*, IMFActivate***, UINT32*); if (auto f = (EDS)(void*)GetProcAddress(LoadLibraryA("mf.dll"), "MFEnumDeviceSources")) f(at.get(), &cams, &nc);
  for (UINT32 i = 0; i < nc; i++) { wchar_t* nm = nullptr; UINT32 l; cams[i]->GetAllocatedString(MF_DEVSOURCE_ATTRIBUTE_FRIENDLY_NAME, &nm, &l); out("camera: %s", u8(nm).c_str()); CoTaskMemFree(nm); cams[i]->Release(); }
  SYSTEM_INFO si; GetSystemInfo(&si); MEMORYSTATUSEX ms; ms.dwLength = sizeof ms; GlobalMemoryStatusEx(&ms); SYSTEM_POWER_STATUS pw{}; GetSystemPowerStatus(&pw);
  out("cpu threads=%lu ram=%lluMB battery=%d", si.dwNumberOfProcessors, (unsigned long long)(ms.ullTotalPhys >> 20), pw.BatteryFlag);
  return 0;
}
