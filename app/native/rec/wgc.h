// Windows.Graphics.Capture as plain COM (names, order and ids from Microsoft's public metadata)
#pragma once
#include "base.h"
#include <inspectable.h>
struct SizeI { int32_t w, h; };
struct ID3DSurfaceRt : public IInspectable {};
struct ID3DDeviceRt : public IInspectable {};
struct IDxgiAccessRt : public IUnknown { virtual HRESULT __stdcall GetInterface(REFIID, void**) = 0; };
struct IClosableRt : public IInspectable { virtual HRESULT __stdcall Close() = 0; };
struct ICapItem : public IInspectable { virtual HRESULT __stdcall get_DisplayName(HSTRING*) = 0; virtual HRESULT __stdcall get_Size(SizeI*) = 0; virtual HRESULT __stdcall add_Closed(void*, int64_t*) = 0; virtual HRESULT __stdcall remove_Closed(int64_t) = 0; };
struct ICapItemInterop : public IUnknown { virtual HRESULT __stdcall CreateForWindow(HWND, REFIID, void**) = 0; virtual HRESULT __stdcall CreateForMonitor(HMONITOR, REFIID, void**) = 0; };
struct ICapFrame : public IInspectable { virtual HRESULT __stdcall get_Surface(ID3DSurfaceRt**) = 0; virtual HRESULT __stdcall get_SystemRelativeTime(int64_t*) = 0; virtual HRESULT __stdcall get_ContentSize(SizeI*) = 0; };
struct ICapSession : public IInspectable { virtual HRESULT __stdcall StartCapture() = 0; };
struct ICapSession2 : public IInspectable { virtual HRESULT __stdcall get_Cursor(boolean*) = 0; virtual HRESULT __stdcall put_Cursor(boolean) = 0; };
struct ICapSession3 : public IInspectable { virtual HRESULT __stdcall get_Border(boolean*) = 0; virtual HRESULT __stdcall put_Border(boolean) = 0; };
struct ICapSession5 : public IInspectable { virtual HRESULT __stdcall get_MinInterval(int64_t*) = 0; virtual HRESULT __stdcall put_MinInterval(int64_t) = 0; };
struct ICapPool : public IInspectable { virtual HRESULT __stdcall Recreate(ID3DDeviceRt*, int32_t, int32_t, SizeI) = 0; virtual HRESULT __stdcall TryGetNextFrame(ICapFrame**) = 0; virtual HRESULT __stdcall add_FrameArrived(void*, int64_t*) = 0; virtual HRESULT __stdcall remove_FrameArrived(int64_t) = 0; virtual HRESULT __stdcall CreateCaptureSession(ICapItem*, ICapSession**) = 0; virtual HRESULT __stdcall get_DispatcherQueue(void**) = 0; };
struct ICapPoolStatics2 : public IInspectable { virtual HRESULT __stdcall CreateFreeThreaded(ID3DDeviceRt*, int32_t, int32_t, SizeI, ICapPool**) = 0; };
struct IAsyncInfoRt : public IInspectable { virtual HRESULT __stdcall get_Id(UINT32*) = 0; virtual HRESULT __stdcall get_Status(int32_t*) = 0; virtual HRESULT __stdcall get_ErrorCode(HRESULT*) = 0; virtual HRESULT __stdcall Cancel() = 0; virtual HRESULT __stdcall Close() = 0; };
struct IAsyncAnswerRt : public IInspectable { virtual HRESULT __stdcall put_Completed(IUnknown*) = 0; virtual HRESULT __stdcall get_Completed(IUnknown**) = 0; virtual HRESULT __stdcall GetResults(int32_t*) = 0; }; // IAsyncOperation of an enum
struct ICapAccess : public IInspectable { virtual HRESULT __stdcall RequestAccessAsync(int32_t, IUnknown**) = 0; };
// their ids
__CRT_UUID_DECL(ID3DSurfaceRt, 0x0bf4a146, 0x13c1, 0x4694, 0xbe, 0xe3, 0x7a, 0xbf, 0x15, 0xea, 0xf5, 0x86)
__CRT_UUID_DECL(ID3DDeviceRt, 0xa37624ab, 0x8d5f, 0x4650, 0x9d, 0x3e, 0x9e, 0xae, 0x3d, 0x9b, 0xc6, 0x70)
__CRT_UUID_DECL(IDxgiAccessRt, 0xa9b3d012, 0x3df2, 0x4ee3, 0xb8, 0xd1, 0x86, 0x95, 0xf4, 0x57, 0xd3, 0xc1)
__CRT_UUID_DECL(IClosableRt, 0x30d5a829, 0x7fa4, 0x4026, 0x83, 0xbb, 0xd7, 0x5b, 0xae, 0x4e, 0xa9, 0x9e)
__CRT_UUID_DECL(ICapItem, 0x79c3f95b, 0x31f7, 0x4ec2, 0xa4, 0x64, 0x63, 0x2e, 0xf5, 0xd3, 0x07, 0x60)
__CRT_UUID_DECL(ICapItemInterop, 0x3628e81b, 0x3cac, 0x4c60, 0xb7, 0xf4, 0x23, 0xce, 0x0e, 0x0c, 0x33, 0x56)
__CRT_UUID_DECL(ICapFrame, 0xfa50c623, 0x38da, 0x4b32, 0xac, 0xf3, 0xfa, 0x97, 0x34, 0xad, 0x80, 0x0e)
__CRT_UUID_DECL(ICapSession, 0x814e42a9, 0xf70f, 0x4ad7, 0x93, 0x9b, 0xfd, 0xdc, 0xc6, 0xeb, 0x88, 0x0d)
__CRT_UUID_DECL(ICapSession2, 0x2c39ae40, 0x7d2e, 0x5044, 0x80, 0x4e, 0x8b, 0x67, 0x99, 0xd4, 0xcf, 0x9e)
__CRT_UUID_DECL(ICapSession3, 0xf2cdd966, 0x22ae, 0x5ea1, 0x95, 0x96, 0x3a, 0x28, 0x93, 0x44, 0xc3, 0xbe)
__CRT_UUID_DECL(ICapSession5, 0x67c0ea62, 0x1f85, 0x5061, 0x92, 0x5a, 0x23, 0x9b, 0xe0, 0xac, 0x09, 0xcb)
__CRT_UUID_DECL(ICapPool, 0x24eb6d22, 0x1975, 0x422e, 0x82, 0xe7, 0x78, 0x0d, 0xbd, 0x8d, 0xdf, 0x24)
__CRT_UUID_DECL(ICapPoolStatics2, 0x589b103f, 0x6bbc, 0x5df5, 0xa9, 0x91, 0x02, 0xe2, 0x8b, 0x3b, 0x66, 0xd5)
__CRT_UUID_DECL(IAsyncInfoRt, 0x00000036, 0x0000, 0x0000, 0xc0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46)
__CRT_UUID_DECL(ICapAccess, 0x743ed370, 0x06ec, 0x5040, 0xa5, 0x8a, 0x90, 0x1f, 0x0f, 0x75, 0x70, 0x95)
