// SAQL C++17 Top-Down Whole Luqayma Sphere Renderer for the Delivery Box
// Renders box0.rgba..box3.rgba (straight-alpha RGBA8, 2x supersampled)
// matching the top-down overhead whole-ball aesthetic with blistered golden
// dough, toasted sesame seeds, and parallel diagonal glossy glaze drizzles.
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
  uint16_t mat; // 0 = fried dough, 1 = glaze drizzle, 9 = sesame seed
};

struct Tri {
  RVert a, b, c;
};

struct BoxMesh {
  std::vector<Tri> tris;

  template <class Fn, class AoFn>
  void addPatch(int nu, int nv, uint16_t mat, bool flipWind, Fn P, AoFn A, bool wrapU = false) {
    std::vector<RVert> gv(size_t(nu + 1) * size_t(nv + 1));
    const double h = 1e-4;
    for (int iu = 0; iu <= nu; ++iu) {
      double u = double(iu) / nu;
      for (int iv = 0; iv <= nv; ++iv) {
        double v = double(iv) / nv;
        double uPlus = wrapU ? std::fmod(u + h, 1.0) : std::min(1.0, u + h);
        double uMinus = wrapU ? std::fmod(u - h + 1.0, 1.0) : std::max(0.0, u - h);
        double vPlus = std::min(1.0, v + h);
        double vMinus = std::max(0.0, v - h);
        V p = P(u, v);
        V pu = P(uPlus, v) - P(uMinus, v);
        V pv = P(u, vPlus) - P(u, vMinus);
        V n = flipWind ? pv.cross(pu) : pu.cross(pv);
        if (n.len2() < 1e-14) {
          double vSafe = clampd(v, 0.02, 0.98);
          V pu2 = P(uPlus, vSafe) - P(uMinus, vSafe);
          V pv2 = P(u, std::min(1.0, vSafe + 0.01)) - P(u, std::max(0.0, vSafe - 0.01));
          n = flipWind ? pv2.cross(pu2) : pu2.cross(pv2);
        }
        n = n.unit();
        size_t idx = size_t(iu) * size_t(nv + 1) + size_t(iv);
        gv[idx] = {p, n, float(clampd(A(u, v, p, n), 0.18, 1.0)), mat};
      }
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
};

// Organic puffy golden fried luqayma radius
static double sphereRad(const V& dir, int flavor) {
  double off = flavor * 2.41;
  double base = 1.0;
  double bumps = 0.036 * std::sin(dir.x * 3.4 + off) * std::cos(dir.y * 3.1 - off * 0.4)
               + 0.026 * std::sin(dir.z * 3.8 + dir.x * 2.6 + 0.7)
               + 0.038 * (fbm(dir.x * 2.6 + off, dir.y * 2.6 + 1.3, dir.z * 2.6 - 0.9) - 0.5)
               + 0.020 * (fbm(dir.x * 6.2 - 0.8, dir.y * 6.2 + off, dir.z * 6.2 + 2.1) - 0.5);
  return base + bumps;
}

static BoxMesh buildBall(int flavor) {
  BoxMesh m;
  uint32_t rng = 70123u + uint32_t(flavor) * 19319u;

  // 1. Whole puffy fried golden dough sphere (mat = 0)
  m.addPatch(
      96, 64, 0, false,
      [=](double u, double v) {
        double th = u * TAU;
        double phi = v * PI;
        double sp = std::sin(phi), cp = std::cos(phi);
        V dir{sp * std::cos(th), sp * std::sin(th), cp};
        double r = sphereRad(dir, flavor);
        // Slightly plump pillowed shape
        return V{dir.x * r, dir.y * r, dir.z * r * 0.94};
      },
      [=](double, double, const V&, const V& n) {
        // Gentle vignette toward lower rim so the ball sits nestled inside the liner
        return 0.62 + 0.38 * smoothstep(-0.25, 0.92, n.z * 0.85 + n.y * 0.15);
      },
      true);

  // 2. Toasted sesame seeds nestled across the top-facing dome (mat = 9)
  int seedCount = 62;
  for (int i = 0; i < seedCount; ++i) {
    // Distribute evenly on upper hemisphere using golden-angle spiral + jitter
    double t = (double(i) + 0.5) / double(seedCount);
    double zVal = 1.0 - t * 0.88; // keep on visible upper dome
    double rad = std::sqrt(std::max(0.0, 1.0 - zVal * zVal));
    double ang = i * 2.3999632 + (rand01(rng) - 0.5) * 0.35 + flavor * 0.6;
    V dir{rad * std::cos(ang), rad * std::sin(ang), zVal};
    double sr = sphereRad(dir, flavor);
    V sp{dir.x * sr, dir.y * sr, dir.z * sr * 0.94};
    V sn = dir.unit();
    Basis b = makeBasis(sn);
    double rot = rand01(rng) * TAU;
    double lenS = 0.044 + 0.015 * rand01(rng);
    double widS = 0.024 + 0.008 * rand01(rng);
    double hgtS = 0.016;
    V tDir = (b.right * std::cos(rot) + b.up * std::sin(rot)).unit();
    V sDir = sn.cross(tDir).unit();
    double seedAo = 0.78 + 0.20 * rand01(rng);
    m.addPatch(
        8, 6, 9, false,
        [=](double u, double v) {
          double a = u * TAU;
          double p = v * PI;
          double sp2 = std::sin(p), cp2 = std::cos(p);
          double taper = 1.0 - 0.36 * smoothstep(0.0, 1.0, 0.5 + 0.5 * cp2);
          return sp + sn * (0.004 + hgtS * sp2 * std::sin(a))
                    + tDir * (lenS * cp2)
                    + sDir * (widS * taper * sp2 * std::cos(a));
        },
        [=](double, double, const V&, const V&) { return seedAo; });
  }

  // 3. Six parallel diagonal glossy glaze drizzle ribbons draping over the dome (mat = 1)
  // Slight flavor-specific diagonal tilt matching the overhead delivery box aesthetic.
  double tiltAng = (flavor == 2) ? 0.58 : (flavor == 1) ? -0.62 : (flavor == 0) ? 0.64 : -0.18;
  double ca = std::cos(tiltAng), sa = std::sin(tiltAng);
  const int ribbonCount = 6;
  for (int r = 0; r < ribbonCount; ++r) {
    double offset = lerp(-0.74, 0.74, double(r) / (ribbonCount - 1));
    double maxLen = std::sqrt(std::max(0.08, 0.96 - offset * offset));
    double phase = r * 1.37 + flavor * 1.1;
    m.addPatch(
        52, 14, 1, false,
        [=](double u, double v) {
          // Sweep along the ribbon from -maxLen to +maxLen in tilted coordinates
          double s = lerp(-maxLen * 1.02, maxLen * 1.02, u);
          double wiggle = 0.048 * std::sin(s * 6.5 + phase) + 0.022 * std::cos(s * 11.2 - phase * 0.7);
          double lx = offset + wiggle;
          double ly = s;
          // Rotate by diagonal drizzle angle
          double px = lx * ca - ly * sa;
          double py = lx * sa + ly * ca;
          double pz2 = std::max(0.0, 1.0 - (px * px + py * py));
          V dir = V{px, py, std::sqrt(pz2)}.unit();
          double sr = sphereRad(dir, flavor);
          V surf{dir.x * sr, dir.y * sr, dir.z * sr * 0.94};

          // Tangent along ribbon on the sphere
          double s2 = s + 0.015;
          double w2 = 0.048 * std::sin(s2 * 6.5 + phase) + 0.022 * std::cos(s2 * 11.2 - phase * 0.7);
          double px2 = (offset + w2) * ca - s2 * sa;
          double py2 = (offset + w2) * sa + s2 * ca;
          double pz2b = std::max(0.0, 1.0 - (px2 * px2 + py2 * py2));
          V dir2 = V{px2, py2, std::sqrt(pz2b)}.unit();
          V tang = (dir2 - dir).unit();
          V side = tang.cross(dir).unit();

          double endTaper = smoothstep(0.0, 0.14, u) * smoothstep(0.0, 0.14, 1.0 - u);
          endTaper = 0.22 + 0.78 * std::sqrt(std::max(0.0, endTaper));
          double pinch = 1.0 + 0.14 * std::sin(s * 9.0 + phase * 1.4);
          double width = (0.045 + 0.007 * ((r % 2) ? 1.0 : -0.3)) * endTaper * pinch;
          double height = width * 0.92;
          double tubeAng = v * PI; // arch tightly over the dough surface
          return surf + dir * (0.003 + height * std::sin(tubeAng))
                      + side * (width * std::cos(tubeAng));
        },
        [=](double, double v, const V&, const V&) {
          // Darken edges slightly where drizzle meets dough
          return 0.62 + 0.38 * std::sin(v * PI);
        });
  }

  return m;
}

static Vec3f glazeColor(int flavor) {
  switch (flavor) {
    case 0: return {0.98f, 0.25f, 0.52f}; // Strawberry pink drizzle
    case 1: return {0.34f, 0.16f, 0.09f}; // Rich dark chocolate drizzle
    case 2: return {0.60f, 0.85f, 0.21f}; // Vivid pistachio green drizzle
    default: return {0.55f, 0.28f, 0.92f}; // Luscious blueberry purple drizzle
  }
}

static inline float panel(const V& r, const V& axis, float sx, float sy, float blur) {
  V z = axis.unit();
  V ref = std::fabs(z.y) > 0.9 ? V{1, 0, 0} : V{0, 1, 0};
  V x = ref.cross(z).unit();
  V y = z.cross(x);
  float d = float(r.dot(z));
  float denom = std::max(0.1f, d);
  float qx = std::fabs(float(r.dot(x))) / denom - sx;
  float qy = std::fabs(float(r.dot(y))) / denom - sy;
  float dist = std::hypot(std::max(qx, 0.0f), std::max(qy, 0.0f)) + std::min(std::max(qx, qy), 0.0f);
  return float(smoothstep(0.32, 0.68, d) * (1.0 - smoothstep(-blur, blur, dist + 0.02)));
}

static void renderBoxBall(int flavor, const std::string& outPath, int outSize) {
  BoxMesh mesh = buildBall(flavor);
  const int AA = 2;
  const int W = outSize * AA, H = outSize * AA;
  const float scale = 0.415f * W; // generous crisp framing with margin in 384x384

  // Overhead studio lighting matching the slightly angled top-down box shot
  const V keyDir = V{-0.46, 0.58, 0.72}.unit();
  const V rimDir = V{0.58, -0.45, 0.52}.unit();
  const V fillDir = V{0.62, 0.56, 0.48}.unit();
  const Vec3f bounce = {1.12f, 0.88f, 0.74f};

  // Shadow map pass so ribbons cast soft contact shadows onto golden dough
  const int SM = 640;
  V across = V{0, 1, 0}.cross(keyDir).unit();
  V lUp = keyDir.cross(across);
  std::vector<float> sbuf(SM * SM, -1e9f);
  auto toShadow = [&](const V& p) -> V {
    return {(p.dot(across) * 0.42 + 0.5) * SM,
            (p.dot(lUp) * 0.42 + 0.5) * SM,
            p.dot(keyDir)};
  };
  for (const auto& t : mesh.tris) {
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
    float over = std::max(c - 0.82f, 0.0f);
    return clampd(std::min(c, 0.82f) + 0.18f * (1.0f - std::exp(-over / 0.18f)), 0.0, 1.0);
  };

  for (const auto& t : mesh.tris) {
    auto proj = [&](const V& p) -> V {
      double depth = 1.0 - p.z * 0.075;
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
        V eye = V{-P.x * 0.08, -P.y * 0.08, 1.0 - P.z * 0.08}.unit();
        if (N.dot(eye) < 0) N = -N;

        double n1 = fbm(P.x * 4.5 + flavor * 1.7, P.y * 4.5, P.z * 4.5);
        double n2 = fbm(P.x * 13.0 + 3.1, P.y * 13.0 - 1.4, P.z * 13.0);
        double n3 = fbm(P.x * 28.0 - 2.3, P.y * 28.0 + 4.0, P.z * 28.0);

        Vec3f base, glow = {0, 0, 0};
        float polish = 0.25f, rough = 0.35f, scatter = 0.18f;
        V Np = N;

        if (t.a.mat == 0) {
          // Rich blistered golden fried luqayma crust matching overhead box photo
          float fried = float(smoothstep(0.18, 0.86, 0.50 * n1 + 0.35 * n2 + 0.15 * n3));
          float pit = float(smoothstep(0.60, 0.82, n3));
          base = {
              lerp(0.66f, 1.15f, fried) * (1.0f - 0.18f * pit),
              lerp(0.24f, 0.67f, fried) * (1.0f - 0.22f * pit),
              lerp(0.045f, 0.21f, fried) * (1.0f - 0.26f * pit),
          };
          // Perturb normal slightly for crispy fried blister micro-relief
          double bx = fbm(P.x * 18.0 + 0.12, P.y * 18.0, P.z * 18.0) - fbm(P.x * 18.0 - 0.12, P.y * 18.0, P.z * 18.0);
          double by = fbm(P.x * 18.0, P.y * 18.0 + 0.12, P.z * 18.0) - fbm(P.x * 18.0, P.y * 18.0 - 0.12, P.z * 18.0);
          Np = (N + V{bx * 1.15, by * 1.15, 0.0}).unit();
          polish = float(lerp(0.55, 0.30, n2));
          rough = float(lerp(0.18, 0.34, n3));
          scatter = 0.26f;
          glow = {0.065f, 0.015f, 0.002f};
        } else if (t.a.mat == 1) {
          // Glossy syrup/ganache diagonal drizzle ribbon
          base = glazeColor(flavor) * float(0.95 + 0.10 * n1);
          polish = 0.78f;
          rough = 0.12f;
          scatter = 0.20f;
        } else {
          // Toasted sesame seed
          float toast = float(smoothstep(0.2, 0.85, n1));
          base = {lerp(0.90f, 1.08f, toast), lerp(0.76f, 0.98f, toast), lerp(0.50f, 0.76f, toast)};
          polish = 0.18f;
          rough = 0.42f;
          scatter = 0.18f;
        }

        // Shadow test (ribbons cast crisp soft shadows onto the fried sphere!)
        float nl = float(Np.dot(keyDir));
        float vis = 1.0f;
        if (nl > 0 && t.a.mat == 0) {
          V sq = toShadow(P);
          float bias = 0.018f + 0.025f * (1.0f - nl);
          int lit = 0;
          for (int sy = -1; sy <= 1; ++sy) for (int sx = -1; sx <= 1; ++sx) {
            int ix = int(sq.x) + sx, iy = int(sq.y) + sy;
            if (ix < 0 || ix >= SM || iy < 0 || iy >= SM || sbuf[iy * SM + ix] <= sq.z + bias) lit++;
          }
          vis = lit / 9.0f;
        }

        float ndv = float(clampd(Np.dot(eye), 0.0, 1.0));
        float wrap = std::max(0.0f, (nl + scatter) / (1.0f + scatter));
        float key = wrap * (0.28f + 0.72f * vis);
        float rim = std::max(0.0f, float(Np.dot(rimDir)));
        float fill = std::max(0.0f, float(Np.dot(fillDir)));
        float occ = 0.22f + 0.78f * ao;
        float hy = 0.5f + 0.5f * float(Np.y);
        Vec3f hemi = {lerp(0.18f * bounce.x, 0.34f, hy),
                      lerp(0.18f * bounce.y, 0.31f, hy),
                      lerp(0.18f * bounce.z, 0.30f, hy)};
        Vec3f indirect = hemi + Vec3f{0.10f, 0.09f, 0.08f} * ndv + Vec3f{0.96f, 0.96f, 1.0f} * (0.18f * fill);
        Vec3f light = indirect * occ
                    + Vec3f{1.08f, 1.01f, 0.93f} * (key * (0.48f + 0.52f * ao))
                    + Vec3f{1.0f, 0.85f, 0.68f} * ((0.38f * rim * rim + 0.12f * rim) * ao);
        float grazing = std::pow(1.0f - ndv, 3.0f);
        Vec3f color = base * base * light + glow * (0.55f + 0.45f * ndv) * occ;
        color = color + base * base * Vec3f{0.45f, 0.25f, 0.12f} * (scatter * rim * grazing * ao);

        V refl = (Np * (2.0 * Np.dot(eye)) - eye).unit();
        float blur = 0.045f + 0.68f * rough * rough;
        float studio = panel(refl, keyDir, 0.36f, 0.24f, blur);
        float strip = panel(refl, V{0.72, 0.35, 0.58}, 0.10f, 0.50f, blur);
        float flash = polish * (1.0f - 0.74f * rough) * (1.0f - 0.74f * rough);
        Vec3f spec = Vec3f{1.0f, 0.98f, 0.94f} * (1.35f * studio * flash * (0.28f + 0.72f * vis))
                   + Vec3f{1.0f, 0.96f, 0.92f} * (0.55f * strip * flash)
                   + bounce * (polish * (0.08f * fill * fill + 0.11f * grazing));
        color = color + spec * ((0.85f + 2.15f * grazing) * ao);

        colBuf[pi * 4 + 0] = color.x;
        colBuf[pi * 4 + 1] = color.y;
        colBuf[pi * 4 + 2] = color.z;
        colBuf[pi * 4 + 3] = 1.0f;
      }
    }
  }

  FILE* out = std::fopen(outPath.c_str(), "wb");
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
  std::printf("Rendered %s (%dx%d)\n", outPath.c_str(), outSize, outSize);
}

int main(int argc, char** argv) {
  std::string dir = (argc > 1) ? argv[1] : ".";
  int sz = (argc > 2) ? std::atoi(argv[2]) : 384;
  for (int i = 0; i < 4; ++i) {
    renderBoxBall(i, dir + "/box" + std::to_string(i) + ".rgba", sz);
  }
  return 0;
}
