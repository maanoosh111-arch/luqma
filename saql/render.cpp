// SAQL C++17 Studio Software Rasterizer for Luqayma
// Reads mesh<i>.bin produced by luqayma.cpp and renders straight-alpha RGBA8
// studio thumbnails with softbox lighting, PCF shadow map, and 2x supersampling.
#include "engine/saql.hpp"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>

using namespace saql;

struct Vec3f {
  float x = 0, y = 0, z = 0;
  Vec3f operator+(const Vec3f& b) const { return {x + b.x, y + b.y, z + b.z}; }
  Vec3f operator-(const Vec3f& b) const { return {x - b.x, y - b.y, z - b.z}; }
  Vec3f operator*(float k) const { return {x * k, y * k, z * k}; }
  Vec3f operator*(const Vec3f& b) const { return {x * b.x, y * b.y, z * b.z}; }
};

struct RVert {
  V p, n;
  float ao;
  uint16_t mat;
};

struct Tri {
  RVert a, b, c;
};

static Vec3f getMatColor(int flavor, int mat, V p, float& polish, float& rough, float& scatter, Vec3f& glow) {
  Vec3f glazes[4] = {{1.06f, .304f, .465f}, {.415f, .199f, .105f}, {.676f, .795f, .259f}, {.562f, .315f, .849f}};
  Vec3f fills[4]  = {{.968f, .045f, .147f}, {.415f, .165f, .093f}, {.611f, .763f, .149f}, {.404f, .074f, .571f}};
  double f = fbm(p.x * 3.1, p.y * 3.1, p.z * 3.1);
  double f2 = fbm(p.x * 9.3 + 4.1, p.y * 9.3, p.z * 9.3 + 1.7);
  polish = 0.14f; rough = 0.50f; scatter = 0.10f; glow = {0, 0, 0};

  if (mat == 0) {
    float t = float(smoothstep(0.18, 0.85, 0.65 * f + 0.35 * f2));
    polish = 0.45f; rough = 0.24f; scatter = 0.24f; glow = {0.06f, 0.012f, 0.002f};
    return {lerp(0.64f, 1.18f, t), lerp(0.24f, 0.74f, t), lerp(0.05f, 0.27f, t)};
  }
  if (mat == 17) {
    float t = float(smoothstep(0.25, 0.85, f2));
    polish = 0.03f; rough = 0.88f; scatter = 0.35f;
    return {float(lerp(0.95, 1.12, t)), float(lerp(0.75, 0.92, t)), float(lerp(0.49, 0.67, t))};
  }
  if (mat == 18) {
    polish = (flavor == 0 || flavor == 3) ? 0.74f : 0.52f;
    rough = (flavor == 0 || flavor == 3) ? 0.12f : 0.19f;
    scatter = (flavor == 0 || flavor == 3) ? 0.36f : 0.18f;
    glow = (flavor == 0) ? Vec3f{0.08f, 0.003f, 0.005f} :
           (flavor == 3) ? Vec3f{0.03f, 0.002f, 0.05f} : Vec3f{0.006f, 0.002f, 0};
    return fills[flavor] * float(0.85 + 0.28 * f);
  }
  if (mat == 19) {
    polish = 0.34f; rough = 0.36f; scatter = 0.28f;
    Vec3f g = glazes[flavor];
    if (flavor == 1) {
      return {lerp(g.x, 0.94f, 0.34f), lerp(g.y, 0.68f, 0.34f), lerp(g.z, 0.48f, 0.34f)};
    }
    float mixF = (flavor == 0 || flavor == 3) ? 0.68f : 0.20f;
    return {lerp(g.x, 1.05f, mixF), lerp(g.y, 0.95f, mixF), lerp(g.z, 0.80f, mixF)};
  }
  if (mat == 1) {
    polish = 0.64f; rough = 0.17f; scatter = 0.18f;
    return glazes[flavor] * float(0.96 + 0.10 * f);
  }
  if (mat == 2) {
    polish = 0.42f; rough = 0.22f; scatter = 0.26f; glow = {0.07f, 0.002f, 0.001f};
    return {lerp(0.80f, 1.08f, float(f)), lerp(0.03f, 0.14f, float(f)), lerp(0.05f, 0.11f, float(f))};
  }
  if (mat == 3) {
    polish = 0.18f; rough = 0.52f;
    return {lerp(0.11f, 0.45f, float(f)), lerp(0.32f, 0.72f, float(f)), lerp(0.03f, 0.12f, float(f))};
  }
  if (mat == 4) { polish = 0.15f; rough = 0.48f; return {0.96f, 0.72f, 0.32f}; }
  if (mat == 5) { polish = 0.58f; rough = 0.20f; scatter = 0.12f; glow = {0.012f, 0.003f, 0.001f}; return Vec3f{0.44f, 0.205f, 0.105f} * float(0.94 + 0.10 * f); }
  if (mat == 7) {
    polish = 0.12f; rough = 0.50f;
    return {lerp(0.32f, 0.78f, float(f)), lerp(0.36f, 0.85f, float(f)), lerp(0.05f, 0.21f, float(f))};
  }
  if (mat == 9) {
    polish = 0.14f; rough = 0.46f;
    return {lerp(0.88f, 1.08f, float(f)), lerp(0.68f, 0.96f, float(f)), lerp(0.42f, 0.78f, float(f))};
  }
  if (mat == 10) {
    float bloom = float(smoothstep(0.28, 0.78, f));
    polish = 0.22f - 0.11f * bloom; rough = 0.28f + 0.32f * bloom;
    return {lerp(0.10f, 0.32f, bloom), lerp(0.05f, 0.41f, bloom), lerp(0.22f, 0.64f, bloom)};
  }
  if (mat == 11) { polish = 0.12f; rough = 0.58f; return {0.14f, 0.10f, 0.22f}; }
  if (mat == 15) { polish = 0.78f; rough = 0.12f; return {1.06f, 0.78f, 0.28f}; }
  return {0.9f, 0.9f, 0.9f};
}

static inline float panel(const V& r, const V& axis, float sx, float sy, float blur) {
  V z = axis.unit();
  V x = V{0, 1, 0}.cross(z).unit();
  V y = z.cross(x);
  float d = float(r.dot(z));
  float denom = std::max(0.1f, d);
  float qx = std::fabs(float(r.dot(x))) / denom - sx;
  float qy = std::fabs(float(r.dot(y))) / denom - sy;
  float dist = std::hypot(std::max(qx, 0.0f), std::max(qy, 0.0f)) + std::min(std::max(qx, qy), 0.0f);
  return float(smoothstep(0.35, 0.70, d) * (1.0 - smoothstep(-blur, blur, dist + 0.022)));
}

static void renderFlavor(int flavor, const std::string& binPath, const std::string& ppmPath, int outSize) {
  FILE* fp = std::fopen(binPath.c_str(), "rb");
  if (!fp) { std::perror(binPath.c_str()); std::exit(1); }
  uint32_t gridCount = 0, vertCount = 0, faceCount = 0;
  std::fread(&gridCount, 4, 1, fp);
  std::fread(&vertCount, 4, 1, fp);
  std::fread(&faceCount, 4, 1, fp);
  struct GInfo { uint16_t nu, nv, mat, grp; };
  std::vector<GInfo> ginfo(gridCount);
  for (uint32_t i = 0; i < gridCount; ++i) {
    uint16_t h[4];
    std::fread(h, 2, 4, fp);
    ginfo[i] = {h[0], h[1], h[2], h[3]};
  }
  std::vector<Tri> tris;
  tris.reserve(faceCount);
  for (uint32_t g = 0; g < gridCount; ++g) {
    int nu = ginfo[g].nu, nv = ginfo[g].nv;
    uint16_t mat = ginfo[g].mat;
    std::vector<RVert> gv(size_t(nu + 1) * size_t(nv + 1));
    for (size_t k = 0; k < gv.size(); ++k) {
      int16_t p[3]; int8_t n[3]; uint8_t ao;
      std::fread(p, 2, 3, fp);
      std::fread(n, 1, 3, fp);
      std::fread(&ao, 1, 1, fp);
      gv[k] = {{p[0] / 8192.0, p[1] / 8192.0, p[2] / 8192.0},
               V{n[0] / 127.0, n[1] / 127.0, n[2] / 127.0}.unit(),
               ao / 255.0f, mat};
    }
    for (int iu = 0; iu < nu; ++iu) {
      for (int iv = 0; iv < nv; ++iv) {
        size_t a = size_t(iu) * (nv + 1) + iv;
        size_t b = a + 1;
        size_t c = a + (nv + 1);
        size_t d = c + 1;
        tris.push_back({gv[a], gv[c], gv[d]});
        tris.push_back({gv[a], gv[d], gv[b]});
      }
    }
  }
  std::fclose(fp);

  const int AA = 2;
  const int W = outSize * AA, H = outSize * AA;
  const float scale = 0.345f * 0.5f * W;
  const V keyDir = V{-0.73, 0.93, 0.66}.unit();
  const V rimDir = V{0.63, 0.71, -0.53}.unit();
  const V fillDir = V{0.84, 0.19, 0.58}.unit();
  Vec3f reflections[4] = {{1.31f, .71f, .75f}, {1.23f, .82f, .63f}, {1.05f, 1.f, .68f}, {1.f, .80f, 1.13f}};
  Vec3f bounceColor = reflections[flavor];

  // Shadow map pass
  const int SM = 640;
  V across = V{0, 1, 0}.cross(keyDir).unit();
  V lUp = keyDir.cross(across);
  std::vector<float> sbuf(SM * SM, -1e9f);
  auto toShadow = [&](const V& p) -> V {
    return {(p.dot(across) * 0.278 * 0.5 + 0.5) * SM,
            (p.dot(lUp) * 0.278 * 0.5 + 0.5) * SM,
            -p.dot(keyDir) * 0.278};
  };
  for (const auto& t : tris) {
    V sa = toShadow(t.a.p), sb = toShadow(t.b.p), sc = toShadow(t.c.p);
    double det = (sb.x - sa.x) * (sc.y - sa.y) - (sc.x - sa.x) * (sb.y - sa.y);
    if (std::fabs(det) < 1e-6) continue;
    int x0 = std::max(0, int(std::floor(std::min({sa.x, sb.x, sc.x}))));
    int x1 = std::min(SM - 1, int(std::ceil(std::max({sa.x, sb.x, sc.x}))));
    int y0 = std::max(0, int(std::floor(std::min({sa.y, sb.y, sc.y}))));
    int y1 = std::min(SM - 1, int(std::ceil(std::max({sa.y, sb.y, sc.y}))));
    for (int y = y0; y <= y1; ++y) {
      for (int x = x0; x <= x1; ++x) {
        double dx = x + 0.5 - sa.x, dy = y + 0.5 - sa.y;
        double u = (dx * (sc.y - sa.y) - dy * (sc.x - sa.x)) / det;
        double v = ((sb.x - sa.x) * dy - (sb.y - sa.y) * dx) / det;
        double w = 1.0 - u - v;
        if (w >= -1e-4 && u >= -1e-4 && v >= -1e-4) {
          float z = float(w * sa.z + u * sb.z + v * sc.z);
          if (z > sbuf[y * SM + x]) sbuf[y * SM + x] = z;
        }
      }
    }
  }

  std::vector<float> zbuf(W * H, -1e9f);
  std::vector<float> colBuf(W * H * 4, 0.0f);

  auto finish = [](float x) -> float {
    float c = std::sqrt(std::max(0.0f, x));
    float over = std::max(c - 0.81f, 0.0f);
    return clampd(std::min(c, 0.81f) + 0.19f * (1.0f - std::exp(-over / 0.19f)), 0.0, 1.0);
  };

  for (const auto& t : tris) {
    auto proj = [&](const V& p) -> V {
      double depth = 1.0 - p.z * 0.039;
      double inv = 1.0 / depth;
      return {W * 0.5 + p.x * inv * scale, H * 0.5 - p.y * inv * scale, p.z};
    };
    V pa = proj(t.a.p), pb = proj(t.b.p), pc = proj(t.c.p);
    double det = (pb.x - pa.x) * (pc.y - pa.y) - (pc.x - pa.x) * (pb.y - pa.y);
    if (std::fabs(det) < 1e-6) continue;
    int x0 = std::max(0, int(std::floor(std::min({pa.x, pb.x, pc.x}))));
    int x1 = std::min(W - 1, int(std::ceil(std::max({pa.x, pb.x, pc.x}))));
    int y0 = std::max(0, int(std::floor(std::min({pa.y, pb.y, pc.y}))));
    int y1 = std::min(H - 1, int(std::ceil(std::max({pa.y, pb.y, pc.y}))));
    for (int y = y0; y <= y1; ++y) {
      for (int x = x0; x <= x1; ++x) {
        double dx = x + 0.5 - pa.x, dy = y + 0.5 - pa.y;
        double u = (dx * (pc.y - pa.y) - dy * (pc.x - pa.x)) / det;
        double v = ((pb.x - pa.x) * dy - (pb.y - pa.y) * dx) / det;
        double w = 1.0 - u - v;
        if (w < -1e-4 || u < -1e-4 || v < -1e-4) continue;
        float z = float(w * pa.z + u * pb.z + v * pc.z);
        size_t pi = size_t(y) * W + x;
        if (z <= zbuf[pi]) continue;
        zbuf[pi] = z;
        V P = t.a.p * w + t.b.p * u + t.c.p * v;
        V N = (t.a.n * w + t.b.n * u + t.c.n * v).unit();
        float ao = float(w * t.a.ao + u * t.b.ao + v * t.c.ao);
        V eye = V{-P.x * 0.039, -P.y * 0.039, 1.0 - P.z * 0.039}.unit();
        if (N.dot(eye) < 0) N = -N;

        float polish, rough, scatter;
        Vec3f glow;
        Vec3f base = getMatColor(flavor, t.a.mat, P, polish, rough, scatter, glow);
        float nl = float(N.dot(keyDir));
        float ndv = float(clampd(N.dot(eye), 0.0, 1.0));
        // Soft shadow visibility
        float vis = 1.0f;
        if (nl > 0) {
          V sq = toShadow(P);
          float bias = 0.008f + 0.015f * (1.0f - nl);
          int lit = 0;
          for (int sy = -1; sy <= 1; ++sy) for (int sx = -1; sx <= 1; ++sx) {
            int ix = int(sq.x) + sx, iy = int(sq.y) + sy;
            if (ix < 0 || ix >= SM || iy < 0 || iy >= SM || sbuf[iy * SM + ix] <= sq.z + bias) lit++;
          }
          vis = lit / 9.0f;
        }
        float wrap = std::max(0.0f, (nl + scatter) / (1.0f + scatter));
        float key = wrap * (0.22f + 0.78f * vis);
        float rim = std::max(0.0f, float(N.dot(rimDir)));
        float fill = std::max(0.0f, float(N.dot(fillDir)));
        float occ = 0.18f + 0.82f * ao;
        float hy = 0.5f + 0.5f * float(N.y);
        Vec3f hemi = {lerp(0.14f * bounceColor.x, 0.30f, hy),
                      lerp(0.14f * bounceColor.y, 0.29f, hy),
                      lerp(0.14f * bounceColor.z, 0.32f, hy)};
        Vec3f indirect = hemi + Vec3f{0.09f, 0.08f, 0.08f} * ndv + Vec3f{0.94f, 0.956f, 1.f} * (0.20f * fill);
        Vec3f light = indirect * occ + Vec3f{1.06f, 1.0f, 0.94f} * (key * (0.45f + 0.55f * ao))
                    + Vec3f{1.f, 0.83f, 0.65f} * ((0.52f * rim * rim + 0.12f * rim) * ao);
        float grazing = std::pow(1.0f - ndv, 3.0f);
        Vec3f color = base * base * light + glow * (0.55f + 0.42f * ndv + 0.80f * rim) * occ;
        color = color + base * base * Vec3f{0.47f, 0.26f, 0.13f} * (scatter * rim * grazing * ao);

        V refl = (N * (2.0 * N.dot(eye)) - eye).unit();
        float blur = 0.042f + 0.71f * rough * rough;
        float studio = panel(refl, keyDir, 0.435f, 0.27f, blur);
        float strip = panel(refl, V{0.90, 0.32, 0.10}, 0.093f, 0.56f, blur);
        float edge = panel(refl, V{0.42, 0.79, -0.72}, 0.68f, 0.136f, blur);
        float flash = polish * (1.0f - 0.78f * rough) * (1.0f - 0.78f * rough);
        Vec3f spec = Vec3f{1.f, 0.97f, 0.92f} * (1.30f * studio * flash * (0.20f + 0.80f * vis))
                   + Vec3f{1.f, 0.95f, 0.90f} * (0.60f * strip * flash)
                   + Vec3f{1.f, 0.91f, 0.79f} * (1.12f * edge * flash)
                   + bounceColor * (polish * (0.08f * fill * fill + 0.11f * grazing));
        color = color + spec * ((0.83f + 2.45f * grazing) * ao);
        colBuf[pi * 4 + 0] = color.x;
        colBuf[pi * 4 + 1] = color.y;
        colBuf[pi * 4 + 2] = color.z;
        colBuf[pi * 4 + 3] = 1.0f;
      }
    }
  }

  // Downsample AA -> straight-alpha RGBA raw buffer for Python PNG packing
  FILE* out = std::fopen(ppmPath.c_str(), "wb");
  uint32_t dims[2] = {uint32_t(outSize), uint32_t(outSize)};
  std::fwrite(dims, 4, 2, out);
  std::vector<uint8_t> row(outSize * 4);
  for (int y = 0; y < outSize; ++y) {
    for (int x = 0; x < outSize; ++x) {
      float r = 0, g = 0, b = 0, a = 0;
      for (int sy = 0; sy < AA; ++sy) for (int sx = 0; sx < AA; ++sx) {
        size_t pi = (size_t(y * AA + sy) * W + (x * AA + sx)) * 4;
        float sa = colBuf[pi + 3];
        r += colBuf[pi + 0] * sa;
        g += colBuf[pi + 1] * sa;
        b += colBuf[pi + 2] * sa;
        a += sa;
      }
      if (a > 0) { r /= a; g /= a; b /= a; }
      float alpha = a / (AA * AA);
      row[x * 4 + 0] = uint8_t(finish(r) * 255.0f + 0.5f);
      row[x * 4 + 1] = uint8_t(finish(g) * 255.0f + 0.5f);
      row[x * 4 + 2] = uint8_t(finish(b) * 255.0f + 0.5f);
      row[x * 4 + 3] = uint8_t(clampd(alpha, 0.0, 1.0) * 255.0 + 0.5);
    }
    std::fwrite(row.data(), 1, row.size(), out);
  }
  std::fclose(out);
  std::printf("Rendered %s (%dx%d)\n", ppmPath.c_str(), outSize, outSize);
}

int main(int argc, char** argv) {
  std::string dir = (argc > 1) ? argv[1] : ".";
  int sz = (argc > 2) ? std::atoi(argv[2]) : 512;
  for (int i = 0; i < 4; ++i) {
    renderFlavor(i, dir + "/mesh" + std::to_string(i) + ".bin",
                 dir + "/thumb" + std::to_string(i) + ".rgba", sz);
  }
  return 0;
}
