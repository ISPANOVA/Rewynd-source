#include <algorithm>
#include "gpu.h"

typedef HRESULT(WINAPI* CompileFn)(LPCVOID, SIZE_T, LPCSTR, const void*, void*, LPCSTR, LPCSTR, UINT, UINT, ID3D10Blob**, ID3D10Blob**);
static const char HLSL[] = R"(
cbuffer C : register(b0) { float4 dst; float4 u; float4 v; float4 px; float4 opt; } // dst: place (-1..1); u,v: source place (with turning); px: one source pixel, step of one outgoing pixel; opt: hdr, 1/white, plain
Texture2D t : register(t0); SamplerState s : register(s0);
struct V { float4 p : SV_Position; float2 c : TEXCOORD0; };
V vs(uint i : SV_VertexID) { float2 q = float2(i & 1, i >> 1); V o; o.p = float4(dst.x + q.x * dst.z, dst.y - q.y * dst.w, 0, 1); o.c = float2(u.x + q.x * u.y + q.y * u.z, v.x + q.x * v.y + q.y * v.z); return o; }
float3 srgb(float3 l) { l = saturate(l); return l <= 0.0031308 ? l * 12.92 : 1.055 * pow(l, 1 / 2.4) - 0.055; }
float4 one(float2 c) { float4 x = t.Sample(s, c); if (opt.x > 0) { float3 l = max(0, x.rgb * opt.y); float m = max(l.r, max(l.g, l.b)); if (m > 0.8) l *= (0.8 + 0.2 * (1 - exp(-(m - 0.8) / 0.6))) / m; x.rgb = srgb(l); } return x; } // brighter than paper white: bent down, colours kept
float4 at(float2 c) { if (px.z <= 0) return one(c); float2 a = float2(px.z, 0), b = float2(0, px.w); return 0.25 * (one(c - a - b) + one(c + a - b) + one(c - a + b) + one(c + a + b)); }
static const float3 K = float3(0.2126, 0.7152, 0.0722);
float4 psY(V i) : SV_Target { float4 c = at(i.c); if (opt.z > 0) return c.aaaa; return float4((16 + 219 * dot(c.rgb, K)) / 255, 0, 0, c.a); }
float4 psUV(V i) : SV_Target { float2 h = px.xy; float4 c = 0.5 * (at(i.c - h) + at(i.c)); if (opt.z > 0) return c.aaaa; float y = dot(c.rgb, K); return float4((128 + 224 * (c.b - y) / 1.8556) / 255, (128 + 224 * (c.r - y) / 1.5748) / 255, 0, c.a); }
)";

bool Gpu::shaders() {
  HMODULE m = LoadLibraryExA("d3dcompiler_47.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32); if (!m) { logf("no shader compiler"); return false; }
  CompileFn cf = (CompileFn)(void*)GetProcAddress(m, "D3DCompile"); bool ok = cf != nullptr;
  auto comp = [&](const char* fn, const char* pr) { Com<ID3D10Blob> b, e; HRESULT h = cf(HLSL, sizeof HLSL - 1, nullptr, nullptr, nullptr, fn, pr, 1 << 15, 0, b.put(), e.put()); if (FAILED(h)) { logf("shader %s: %s", fn, e ? (const char*)e->GetBufferPointer() : "?"); ok = false; } return b; };
  if (ok) { auto a = comp("vs", "vs_4_0"), b = comp("psY", "ps_4_0"), c = comp("psUV", "ps_4_0"); if (ok) { dev->CreateVertexShader(a->GetBufferPointer(), a->GetBufferSize(), nullptr, vs.put()); dev->CreatePixelShader(b->GetBufferPointer(), b->GetBufferSize(), nullptr, psY.put()); dev->CreatePixelShader(c->GetBufferPointer(), c->GetBufferSize(), nullptr, psUV.put()); } }
  FreeLibrary(m); if (!ok || !vs || !psY || !psUV) return false;
  D3D11_BUFFER_DESC bd{ 80, D3D11_USAGE_DYNAMIC, D3D11_BIND_CONSTANT_BUFFER, D3D11_CPU_ACCESS_WRITE, 0, 0 }; dev->CreateBuffer(&bd, nullptr, cb.put());
  D3D11_SAMPLER_DESC sd{}; sd.Filter = D3D11_FILTER_MIN_MAG_LINEAR_MIP_POINT; sd.AddressU = sd.AddressV = sd.AddressW = D3D11_TEXTURE_ADDRESS_CLAMP; sd.MaxLOD = 0; sd.ComparisonFunc = D3D11_COMPARISON_NEVER; dev->CreateSamplerState(&sd, smooth.put());
  D3D11_BLEND_DESC b{}; auto& r = b.RenderTarget[0]; r.BlendEnable = TRUE; r.SrcBlend = D3D11_BLEND_SRC_ALPHA; r.DestBlend = D3D11_BLEND_INV_SRC_ALPHA; r.BlendOp = D3D11_BLEND_OP_ADD; r.SrcBlendAlpha = D3D11_BLEND_ONE; r.DestBlendAlpha = D3D11_BLEND_ZERO; r.BlendOpAlpha = D3D11_BLEND_OP_ADD; r.RenderTargetWriteMask = 15; dev->CreateBlendState(&b, mix.put());
  // "invert what is under it" (the thin text cursor): new = 1 - old where the cursor is, untouched elsewhere
  r.SrcBlend = D3D11_BLEND_INV_DEST_COLOR; r.DestBlend = D3D11_BLEND_INV_SRC_COLOR; dev->CreateBlendState(&b, flip.put());
  D3D11_RASTERIZER_DESC rd{}; rd.FillMode = D3D11_FILL_SOLID; rd.CullMode = D3D11_CULL_NONE; rd.DepthClipEnable = TRUE; dev->CreateRasterizerState(&rd, rs.put());
  return cb && smooth && mix && flip && rs;
}

bool Gpu::make(IDXGIAdapter1* a) {
  adapter = Com<IDXGIAdapter1>(a); a->AddRef(); DXGI_ADAPTER_DESC1 d; a->GetDesc1(&d); luid = d.AdapterLuid; vendor = d.VendorId; name = u8(d.Description);
  D3D_FEATURE_LEVEL want[] = { D3D_FEATURE_LEVEL_11_1, D3D_FEATURE_LEVEL_11_0, D3D_FEATURE_LEVEL_10_1, D3D_FEATURE_LEVEL_10_0 }, got; HRESULT h = E_FAIL;
  for (UINT fl : { (UINT)(D3D11_CREATE_DEVICE_BGRA_SUPPORT | D3D11_CREATE_DEVICE_VIDEO_SUPPORT), (UINT)D3D11_CREATE_DEVICE_BGRA_SUPPORT }) { h = D3D11CreateDevice(a, D3D_DRIVER_TYPE_UNKNOWN, nullptr, fl, want, 4, D3D11_SDK_VERSION, dev.put(), &got, ctx.put()); if (SUCCEEDED(h)) break; }
  if (FAILED(h)) { logf("card %s: no device %08lx", name.c_str(), h); return false; }
  Com<ID3D10Multithread> mt; if (SUCCEEDED(dev.as(mt))) mt->SetMultithreadProtected(TRUE);
  // the recorder does very little work, but it must happen on time even when a game keeps the card busy
  Com<IDXGIDevice1> xd; if (SUCCEEDED(dev.as(xd))) { HRESULT p = xd->SetGPUThreadPriority(7); xd->SetMaximumFrameLatency(1); if (FAILED(p)) logf("card priority %08lx", p); }
  if (!shaders()) return false;
  logf("card %s ready (%04x, level %x)", name.c_str(), vendor, got); return true;
}
static std::vector<std::shared_ptr<Gpu>> cards; static std::mutex cardsM;
void gpuForget() { std::lock_guard<std::mutex> g(cardsM); cards.clear(); }
std::shared_ptr<Gpu> gpuFor(const LUID* want) {
  std::lock_guard<std::mutex> g(cardsM);
  for (auto& c : cards) if ((!want || !memcmp(want, &c->luid, sizeof(LUID))) && !c->lost()) return c;
  static bool prio = false; if (!prio) { prio = true; // documented in the driver kit: the whole process' turn on the card
    typedef LONG(WINAPI * SP)(HANDLE, int); auto f = (SP)(void*)GetProcAddress(LoadLibraryA("gdi32.dll"), "D3DKMTSetProcessSchedulingPriorityClass"); if (f) { LONG r = f(GetCurrentProcess(), 4 /*high*/); if (r) logf("card turn priority %08lx", r); } }
  Com<IDXGIFactory1> fac; if (FAILED(CreateDXGIFactory1(__uuidof(IDXGIFactory1), fac.putv()))) return nullptr;
  for (int soft = 0; soft < 2; soft++) for (UINT i = 0;; i++) {
    Com<IDXGIAdapter1> a; if (fac->EnumAdapters1(i, a.put()) != S_OK) break; DXGI_ADAPTER_DESC1 d; a->GetDesc1(&d);
    if (want ? memcmp(want, &d.AdapterLuid, sizeof(LUID)) != 0 : ((d.Flags & DXGI_ADAPTER_FLAG_SOFTWARE) != 0) != (soft == 1)) continue;
    auto c = std::make_shared<Gpu>(); if (c->make(a.get())) { cards.push_back(c); return c; } }
  return nullptr;
}

bool Image::set(Gpu& g, int W, int H, DXGI_FORMAT f) {
  if (tex) { D3D11_TEXTURE2D_DESC d; tex->GetDesc(&d); if ((int)d.Width == W && (int)d.Height == H && d.Format == f) return false; }
  D3D11_TEXTURE2D_DESC d{ (UINT)W, (UINT)H, 1, 1, f, { 1, 0 }, D3D11_USAGE_DEFAULT, D3D11_BIND_SHADER_RESOURCE | D3D11_BIND_RENDER_TARGET, 0, 0 };
  srv.reset(); w = W; h = H; if (FAILED(g.dev->CreateTexture2D(&d, nullptr, tex.put()))) { tex.reset(); w = h = 0; return false; }
  g.dev->CreateShaderResourceView(tex.get(), nullptr, srv.put()); hdr = f == DXGI_FORMAT_R16G16B16A16_FLOAT; return true;
}

bool Canvas::make(std::shared_ptr<Gpu> g, int outW, int outH, int baseW, int baseH) {
  gpu = g; W = outW & ~1; H = outH & ~1; bw = (float)baseW; bh = (float)baseH; s.clear(); s.resize(6);
  for (auto& x : s) {
    D3D11_TEXTURE2D_DESC d{ (UINT)W, (UINT)H, 1, 1, DXGI_FORMAT_NV12, { 1, 0 }, D3D11_USAGE_DEFAULT, D3D11_BIND_RENDER_TARGET | D3D11_BIND_SHADER_RESOURCE, 0, 0 };
    HRESULT h = g->dev->CreateTexture2D(&d, nullptr, x.tex.put()); if (FAILED(h)) { d.BindFlags = D3D11_BIND_RENDER_TARGET; h = g->dev->CreateTexture2D(&d, nullptr, x.tex.put()); } if (FAILED(h)) { logf("outgoing picture %dx%d: %08lx", W, H, h); return false; }
    D3D11_RENDER_TARGET_VIEW_DESC v{}; v.ViewDimension = D3D11_RTV_DIMENSION_TEXTURE2D; v.Format = DXGI_FORMAT_R8_UNORM; h = g->dev->CreateRenderTargetView(x.tex.get(), &v, x.y.put()); v.Format = DXGI_FORMAT_R8G8_UNORM; if (SUCCEEDED(h)) h = g->dev->CreateRenderTargetView(x.tex.get(), &v, x.uv.put()); if (FAILED(h)) { logf("outgoing planes: %08lx", h); return false; }
  }
  return true;
}
int Canvas::pick(int64_t done) { int n = (int)s.size(); for (int k = 1; k <= n; k++) { int i = (cur + k) % n; if (s[i].last <= done) { cur = i; return i; } } return -1; }
void Canvas::begin(int i) {
  cur = i; auto* c = gpu->ctx.get(); float black[4] = { 16 / 255.f, 0, 0, 1 }, grey[4] = { 128 / 255.f, 128 / 255.f, 0, 1 };
  c->ClearRenderTargetView(s[i].y.get(), black); c->ClearRenderTargetView(s[i].uv.get(), grey);
  c->IASetInputLayout(nullptr); c->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP); c->VSSetShader(gpu->vs.get(), nullptr, 0); c->RSSetState(gpu->rs.get());
  ID3D11Buffer* b = gpu->cb.get(); c->VSSetConstantBuffers(0, 1, &b); c->PSSetConstantBuffers(0, 1, &b); ID3D11SamplerState* sm = gpu->smooth.get(); c->PSSetSamplers(0, 1, &sm);
}
void Canvas::draw(const Image& im, Rectf a, Rectf d, Blend bl) {
  if (!im.srv || a.w <= 0 || a.h <= 0 || d.w <= 0 || d.h <= 0) return; auto* c = gpu->ctx.get();
  float kx = W / bw, ky = H / bh; Rectf o{ d.x * kx, d.y * ky, d.w * kx, d.h * ky }; // in outgoing pixels
  if (bl == SOLID && std::fabs(o.w - a.w) < 1.01f && std::fabs(o.h - a.h) < 1.01f) { o.x = std::round(o.x); o.y = std::round(o.y); o.w = a.w; o.h = a.h; } // same size: pixel for pixel, no softening
  float tw = (float)((im.rot & 1) ? im.h : im.w), th = (float)((im.rot & 1) ? im.w : im.h); // the size as it is seen
  float x0 = a.x / tw, x1 = (a.x + a.w) / tw, y0 = a.y / th, y1 = (a.y + a.h) / th; float u[4] = { 0, 0, 0, 0 }, v[4] = { 0, 0, 0, 0 };
  switch (im.rot & 3) { // where a seen point is in the picture Windows hands over
    case 0: u[0] = x0; u[1] = x1 - x0; v[0] = y0; v[2] = y1 - y0; break;
    case 1: u[0] = y0; u[2] = y1 - y0; v[0] = 1 - x0; v[1] = x0 - x1; break;
    case 2: u[0] = 1 - x0; u[1] = x0 - x1; v[0] = 1 - y0; v[2] = y0 - y1; break;
    default: u[0] = 1 - y0; u[2] = y0 - y1; v[0] = x0; v[1] = x1 - x0; }
  float stepU = 1.f / im.w * ((im.rot & 1) ? a.h / o.h : a.w / o.w), stepV = 1.f / im.h * ((im.rot & 1) ? a.w / o.w : a.h / o.h); // one outgoing pixel, in the source
  bool shrink = a.w / o.w > 1.02f || a.h / o.h > 1.02f;
  for (int pl = 0; pl < 2; pl++) {
    float w = pl ? W / 2.f : W, h = pl ? H / 2.f : H, k = pl ? 0.5f : 1.f; D3D11_VIEWPORT vp{ 0, 0, w, h, 0, 1 }; c->RSSetViewports(1, &vp);
    float ch[20] = { o.x * k / w * 2 - 1, 1 - o.y * k / h * 2, o.w * k / w * 2, o.h * k / h * 2, u[0], u[1], u[2], u[3], v[0], v[1], v[2], v[3],
      pl && !(im.rot & 1) ? (im.rot == 2 ? -stepU : stepU) : 0, pl && (im.rot & 1) ? (im.rot == 1 ? -stepV : stepV) : 0, // colour is sampled a pixel to the side: where players expect it
      shrink ? stepU * 0.25f : 0, shrink ? stepV * 0.25f : 0, im.hdr ? 1.f : 0.f, 1.f / im.white, bl == INVERT ? 1.f : 0.f, 0 };
    D3D11_MAPPED_SUBRESOURCE m; if (FAILED(c->Map(gpu->cb.get(), 0, D3D11_MAP_WRITE_DISCARD, 0, &m))) return; memcpy(m.pData, ch, sizeof ch); c->Unmap(gpu->cb.get(), 0);
    ID3D11RenderTargetView* rt = pl ? s[cur].uv.get() : s[cur].y.get(); c->OMSetRenderTargets(1, &rt, nullptr); c->OMSetBlendState(bl == ALPHA ? gpu->mix.get() : bl == INVERT ? gpu->flip.get() : nullptr, nullptr, ~0u);
    c->PSSetShader(pl ? gpu->psUV.get() : gpu->psY.get(), nullptr, 0); ID3D11ShaderResourceView* sr = im.srv.get(); c->PSSetShaderResources(0, 1, &sr); c->Draw(4, 0);
  }
}
void Canvas::end() { auto* c = gpu->ctx.get(); ID3D11RenderTargetView* n = nullptr; ID3D11ShaderResourceView* z = nullptr; c->OMSetRenderTargets(1, &n, nullptr); c->PSSetShaderResources(0, 1, &z); c->Flush(); }

// is it black, does anything move: a net of points of the picture that went out, read a moment later (nothing waits for it)
void Canvas::look(int i) {
  auto* g = gpu.get(); if (!tinyRead) { D3D11_TEXTURE2D_DESC d{ (UINT)W, (UINT)H, 1, 1, DXGI_FORMAT_NV12, { 1, 0 }, D3D11_USAGE_STAGING, 0, D3D11_CPU_ACCESS_READ, 0 }; if (FAILED(g->dev->CreateTexture2D(&d, nullptr, tinyRead.put()))) return; }
  g->ctx->CopyResource(tinyRead.get(), s[i].tex.get()); asked = true;
}
bool Canvas::seen(const std::vector<Rectf>& parts, Rectf skip, std::vector<uint32_t>& sum, int& top) { // parts and skip in base units
  if (!asked) return false; D3D11_MAPPED_SUBRESOURCE m; HRESULT h = gpu->ctx->Map(tinyRead.get(), 0, D3D11_MAP_READ, D3D11_MAP_FLAG_DO_NOT_WAIT, &m); if (h == DXGI_ERROR_WAS_STILL_DRAWING) return false; asked = false; if (FAILED(h)) return false;
  top = 0; sum.assign(parts.size(), 2166136261u); const uint8_t* p = (const uint8_t*)m.pData; float kx = bw / (float)W, ky = bh / (float)H; for (int y = H / 108; y < H; y += std::max(1, H / 54)) for (int x = W / 192; x < W; x += std::max(1, W / 96)) { int v = p[(size_t)y * m.RowPitch + x]; float X = x * kx, Y = y * ky; if (X >= skip.x && X < skip.x + skip.w && Y >= skip.y && Y < skip.y + skip.h) continue; top = std::max(top, v); for (size_t k = 0; k < parts.size(); k++) if (X >= parts[k].x && X < parts[k].x + parts[k].w) sum[k] = (sum[k] ^ (uint32_t)v) * 16777619u; }
  gpu->ctx->Unmap(tinyRead.get(), 0); return true;
}
