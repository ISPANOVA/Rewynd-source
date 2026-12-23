// The graphics side: one graphics card, the pictures drawn on it, and their change into what encoders read (NV12, BT.709).
#pragma once
#include "base.h"
#include <d3d11_4.h>
#include <dxgi1_6.h>

struct Gpu { // one graphics card
  Com<IDXGIAdapter1> adapter; Com<ID3D11Device> dev; Com<ID3D11DeviceContext> ctx; LUID luid{}; UINT vendor = 0; std::string name;
  Com<ID3D11VertexShader> vs; Com<ID3D11PixelShader> psY, psUV; Com<ID3D11Buffer> cb; Com<ID3D11SamplerState> smooth; Com<ID3D11BlendState> mix, flip; Com<ID3D11RasterizerState> rs;
  bool make(IDXGIAdapter1* a); // false = this card can't be used
  bool lost() const { return dev && dev->GetDeviceRemovedReason() != S_OK; }
  bool shaders();
};
std::shared_ptr<Gpu> gpuFor(const LUID* want); // the card with this id (nullptr = the first real one); cards are kept while used
void gpuForget();                              // after a card was lost

struct Image { // a picture source as the drawing code wants it
  Com<ID3D11Texture2D> tex; Com<ID3D11ShaderResourceView> srv; int w = 0, h = 0; int rot = 0; /* quarter turns the screen is mounted at */ bool hdr = false; float white = 1.f; // white: how bright "paper white" is (HDR screens)
  bool set(Gpu& g, int W, int H, DXGI_FORMAT f); // makes the texture when the size or format changed; true = it is a new one
};
struct Rectf { float x = 0, y = 0, w = 0, h = 0; };
enum Blend { SOLID, ALPHA, INVERT };

class Canvas { // the outgoing picture
public:
  bool make(std::shared_ptr<Gpu> g, int outW, int outH, int baseW, int baseH); // base = the size things are placed in
  int pick(int64_t doneUpTo); // a free texture (-1: the encoder still holds them all)
  void begin(int i); void draw(const Image& im, Rectf src, Rectf dst, Blend b = SOLID); void end();
  static Rectf fit(float sw, float sh, Rectf in) { float k = std::min(in.w / sw, in.h / sh), w = sw * k, h = sh * k; return { in.x + (in.w - w) / 2, in.y + (in.h - h) / 2, w, h }; }
  ID3D11Texture2D* tex(int i) const { return s[i].tex.get(); }
  void used(int i, int64_t pts) { s[i].last = pts; } void freeAll() { for (auto& x : s) x.last = INT64_MIN; } // a new encoder holds none of them
  int W = 0, H = 0; float bw = 0, bh = 0; std::shared_ptr<Gpu> gpu;
  bool seen(const std::vector<Rectf>& parts, Rectf skip, std::vector<uint32_t>& sum, int& top); // the last look(): a number for each part (the same number = nothing moved) and the brightest point. false: not known yet
  void look(int i);
private:
  struct Slot { Com<ID3D11Texture2D> tex; Com<ID3D11RenderTargetView> y, uv; int64_t last = INT64_MIN; }; std::vector<Slot> s; int cur = 0;
  Com<ID3D11Texture2D> tinyRead; bool asked = false;
};
