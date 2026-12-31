#pragma once
// SAQL C++17 Parametric Geometry Core
// Produces indexed parametric patches with outward normals and per-vertex ambient occlusion.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>

namespace saql {

constexpr double PI = 3.14159265358979323846;
constexpr double TAU = 6.28318530717958647692;

struct V {
  double x = 0, y = 0, z = 0;
  V operator+(const V& b) const { return {x + b.x, y + b.y, z + b.z}; }
  V operator-(const V& b) const { return {x - b.x, y - b.y, z - b.z}; }
  V operator-() const { return {-x, -y, -z}; }
  V operator*(double k) const { return {x * k, y * k, z * k}; }
  V& operator+=(const V& b) { x += b.x; y += b.y; z += b.z; return *this; }
  double dot(const V& b) const { return x * b.x + y * b.y + z * b.z; }
  V cross(const V& b) const {
    return {y * b.z - z * b.y, z * b.x - x * b.z, x * b.y - y * b.x};
  }
  double len2() const { return x * x + y * y + z * z; }
  double len() const { return std::sqrt(len2()); }
  V unit() const {
    double n = len();
    if (n < 1e-12) return {0, 1, 0};
    return *this * (1.0 / n);
  }
};

inline double clampd(double x, double lo, double hi) {
  return x < lo ? lo : (x > hi ? hi : x);
}

inline double smoothstep(double a, double b, double x) {
  double t = clampd((x - a) / (b - a), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

inline double lerp(double a, double b, double t) {
  return a + (b - a) * t;
}

inline V lerpV(const V& a, const V& b, double t) {
  return {lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)};
}

// Match the shader's mat2 turn(a) = mat2(cos(a), sin(a), -sin(a), cos(a))
// where v' = (cos(a)*x - sin(a)*y, sin(a)*x + cos(a)*y)
inline void turn2(double& x, double& y, double a) {
  double c = std::cos(a), s = std::sin(a);
  double nx = c * x - s * y;
  double ny = s * x + c * y;
  x = nx;
  y = ny;
}

inline V rotX(V p, double a) { turn2(p.y, p.z, a); return p; }
inline V rotY(V p, double a) { turn2(p.x, p.z, a); return p; }
inline V rotZ(V p, double a) { turn2(p.x, p.y, a); return p; }

// Deterministic hash & smooth 3D value noise for organic shapes
inline uint32_t hash3(int x, int y, int z) {
  uint32_t h = uint32_t(x) * 374761393u + uint32_t(y) * 668265263u + uint32_t(z) * 2147483647u;
  h = (h ^ (h >> 13)) * 1274126177u;
  return h ^ (h >> 16);
}

inline double rand01(uint32_t& state) {
  state ^= state << 13;
  state ^= state >> 17;
  state ^= state << 5;
  return double(state & 0xFFFFFFu) / double(0x1000000u);
}

inline double vnoise(double x, double y, double z) {
  int xi = int(std::floor(x)), yi = int(std::floor(y)), zi = int(std::floor(z));
  double xf = x - xi, yf = y - yi, zf = z - zi;
  double u = xf * xf * (3 - 2 * xf);
  double v = yf * yf * (3 - 2 * yf);
  double w = zf * zf * (3 - 2 * zf);
  auto val = [&](int dx, int dy, int dz) {
    return double(hash3(xi + dx, yi + dy, zi + dz) & 0xFFFFu) / 65535.0;
  };
  double c00 = lerp(val(0, 0, 0), val(1, 0, 0), u);
  double c10 = lerp(val(0, 1, 0), val(1, 1, 0), u);
  double c01 = lerp(val(0, 0, 1), val(1, 0, 1), u);
  double c11 = lerp(val(0, 1, 1), val(1, 1, 1), u);
  return lerp(lerp(c00, c10, v), lerp(c01, c11, v), w);
}

inline double fbm(double x, double y, double z) {
  return 0.52 * vnoise(x, y, z)
       + 0.30 * vnoise(x * 2.13 + 7.1, y * 2.13 + 3.4, z * 2.13 + 5.7)
       + 0.18 * vnoise(x * 4.41 + 1.9, y * 4.41 + 8.3, z * 4.41 + 2.2);
}

struct Basis {
  V right, up, forward;
};

inline Basis makeBasis(const V& fwd) {
  V f = fwd.unit();
  V ref = std::fabs(f.y) > 0.9 ? V{1, 0, 0} : V{0, 1, 0};
  V r = ref.cross(f).unit();
  V u = f.cross(r).unit();
  return {r, u, f};
}

struct Vert {
  V p, n;
  float ao = 1.0f;
};

struct Grid {
  uint16_t nu = 0, nv = 0, mat = 0, grp = 0;
  std::vector<Vert> verts;
};

// Studio pose conversion matching viewer vertex shader:
// localFrame: p.xy=turn(.02-flip*.59)*p.xy; p.yz=turn(.58)*p.yz;
// studioFrame: p.yz=turn(-.58)*p.yz; p.xy=turn(flip*.59-.02)*p.xy;
inline V studioFrame(V p, double flip) {
  turn2(p.y, p.z, -0.58);
  turn2(p.x, p.y, flip * 0.59 - 0.02);
  return p;
}

inline V toOpenHalf(V p, double side, double flip, bool applyOpenHinge = true) {
  if (applyOpenHinge) {
    // Negative sign rotates each x=0 cut face OUTWARD toward the +Z viewer camera
    turn2(p.x, p.z, -side * 0.77);
  }
  p.x += side * 1.025;
  p.y += side * 0.095;
  return studioFrame(p, flip);
}

inline V toOpenHalfNormal(V n, double side, double flip) {
  turn2(n.x, n.z, -side * 0.77);
  return studioFrame(n, flip).unit();
}

}  // namespace saql
