// SAQL C++17 Procedural Builder for Luqayma — Artisanal Stuffed Luqaimat
// Generates all 4 flavors (Strawberry, Chocolate, Pistachio, Blueberry) as
// high-detail indexed parametric patches matching the WebGL 2 studio viewer format.
//
// Binary format (.saql, gzipped afterward):
//   uint32 gridCount, vertCount, faceCount
//   gridCount * [uint16 nu, nv, mat, grp]
//   vertCount * [int16 px,py,pz (x8192), int8 nx,ny,nz (x127), uint8 ao (x255)]
//
// Material IDs:
//   0  Fried golden dough shell       1  Sauce / glaze drizzle ribbon
//   2  Fresh strawberry flesh         3  Strawberry green calyx leaf
//   4  Strawberry seeds (achenes)     5  Chocolate curls & shards
//   7  Crushed pistachio kernels      9  Toasted sesame seeds & nut shells
//   10 Whole blueberries w/ bloom     11 Blueberry calyx crown
//   15 Glossy syrup pearls            17 Cut interior dough crumb ring
//   18 Signature flavor filling core  19 Whipped vanilla cream ring

#include "engine/saql.hpp"

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

using namespace saql;

struct Model {
  double flip = 1.0;
  int flavor = 0;
  std::vector<Grid> grids;

  template <class Fn, class AoFn>
  void addLocalPatch(int nu, int nv, uint16_t mat, uint16_t grp, bool flipWind,
                     Fn P, AoFn A) {
    Grid g;
    g.nu = uint16_t(nu);
    g.nv = uint16_t(nv);
    g.mat = mat;
    g.grp = grp;
    g.verts.resize(size_t(nu + 1) * size_t(nv + 1));
    const double h = 1e-4;
    for (int iu = 0; iu <= nu; ++iu) {
      double u = double(iu) / nu;
      for (int iv = 0; iv <= nv; ++iv) {
        double v = double(iv) / nv;
        V p = P(u, v);
        V pu = P(std::min(1.0, u + h), v) - P(std::max(0.0, u - h), v);
        V pv = P(u, std::min(1.0, v + h)) - P(u, std::max(0.0, v - h));
        V n = flipWind ? pv.cross(pu) : pu.cross(pv);
        if (n.len2() < 1e-14) {
          // Fallback outward normal for polar singularities
          double u2 = clampd(u, 0.02, 0.98);
          double v2 = clampd(v, 0.02, 0.98);
          V pu2 = P(std::min(1.0, u2 + 0.01), v2) - P(std::max(0.0, u2 - 0.01), v2);
          V pv2 = P(u2, std::min(1.0, v2 + 0.01)) - P(u2, std::max(0.0, v2 - 0.01));
          n = flipWind ? pv2.cross(pu2) : pu2.cross(pv2);
        }
        n = n.unit();
        size_t idx = size_t(iu) * size_t(nv + 1) + size_t(iv);
        g.verts[idx] = {p, n, float(clampd(A(u, v, p, n), 0.12, 1.0))};
      }
    }
    grids.push_back(std::move(g));
  }

  template <class Fn, class AoFn>
  void addHalfPatch(int nu, int nv, uint16_t mat, int sideIdx, bool flipWind,
                    Fn P, AoFn A, bool wrapU = false) {
    double side = sideIdx == 0 ? -1.0 : 1.0;
    Grid g;
    g.nu = uint16_t(nu);
    g.nv = uint16_t(nv);
    g.mat = mat;
    g.grp = uint16_t(sideIdx);
    g.verts.resize(size_t(nu + 1) * size_t(nv + 1));
    const double h = 1e-4;
    for (int iu = 0; iu <= nu; ++iu) {
      double u = double(iu) / nu;
      for (int iv = 0; iv <= nv; ++iv) {
        double v = double(iv) / nv;
        double uPlus = wrapU ? std::fmod(u + h, 1.0) : std::min(1.0, u + h);
        double uMinus = wrapU ? std::fmod(u - h + 1.0, 1.0) : std::max(0.0, u - h);
        double vPlus = std::min(1.0, v + h);
        double vMinus = std::max(0.0, v - h);
        V pLoc = P(u, v);
        V pu = P(uPlus, v) - P(uMinus, v);
        V pv = P(u, vPlus) - P(u, vMinus);
        V nLoc = flipWind ? pv.cross(pu) : pu.cross(pv);
        if (nLoc.len2() < 1e-14) {
          double vSafe = clampd(v, 0.02, 0.96);
          V pu2 = P(uPlus, vSafe) - P(uMinus, vSafe);
          V pv2 = P(u, std::min(1.0, vSafe + 0.01)) - P(u, std::max(0.0, vSafe - 0.01));
          nLoc = flipWind ? pv2.cross(pu2) : pu2.cross(pv2);
        }
        nLoc = nLoc.unit();
        V pW = toOpenHalf(pLoc, side, flip);
        V nW = toOpenHalfNormal(nLoc, side, flip);
        size_t idx = size_t(iu) * size_t(nv + 1) + size_t(iv);
        g.verts[idx] = {pW, nW, float(clampd(A(u, v, pLoc, nLoc), 0.14, 1.0))};
      }
    }
    grids.push_back(std::move(g));
  }

  // Tube along a 3D curve (used for glaze ribbons, stretchy strands)
  template <class CurveFn, class RadFn, class AoFn>
  void addTubeLocal(int nu, int nv, uint16_t mat, uint16_t grp,
                    CurveFn C, RadFn R, AoFn A) {
    addLocalPatch(
        nu, nv, mat, grp, false,
        [&](double u, double v) {
          V c = C(u);
          double eps = 1e-3;
          V t = (C(std::min(1.0, u + eps)) - C(std::max(0.0, u - eps))).unit();
          Basis b = makeBasis(t);
          double ang = v * TAU;
          double r = R(u, ang);
          return c + (b.right * std::cos(ang) + b.up * std::sin(ang)) * r;
        },
        A);
  }

  // Add an already-oriented studio-space ellipsoid / bead / crumb
  void addStudioBlob(int nu, int nv, uint16_t mat, uint16_t grp,
                     V center, V scale, V rotAngles, double bumpAmp, uint32_t seed) {
    double sx = scale.x, sy = scale.y, sz = scale.z;
    double ph = double(seed & 1023u) * 0.13;
    addLocalPatch(
        nu, nv, mat, grp, false,
        [=](double u, double v) {
          double th = u * TAU;
          double phi = v * PI;
          double sp = std::sin(phi), cp = std::cos(phi);
          V d{sp * std::cos(th), cp, sp * std::sin(th)};
          double n = 1.0 + bumpAmp * (fbm(d.x * 2.2 + ph, d.y * 2.2 + ph * 0.7, d.z * 2.2 - ph * 0.4) - 0.5);
          V p{d.x * sx * n, d.y * sy * n, d.z * sz * n};
          p = rotX(p, rotAngles.x);
          p = rotY(p, rotAngles.y);
          p = rotZ(p, rotAngles.z);
          return center + p;
        },
        [=](double, double v, const V&, const V& n) {
          return 0.62 + 0.36 * smoothstep(0.0, 1.0, 0.5 + 0.5 * n.y) * (0.85 + 0.15 * std::sin(v * PI));
        });
  }
};

// Organic golden fried dough radius as a function of direction on the sphere
static double pastryRadius(const V& dir, int flavor) {
  double fOff = flavor * 3.17;
  // Slightly plump, classic pillowed luqaimat sphere
  double base = 1.14;
  // Subtle artisanal puffiness & dimples
  double wave = 0.042 * std::sin(dir.x * 3.1 + fOff) * std::cos(dir.y * 2.8 - fOff * 0.5)
              + 0.032 * std::sin(dir.z * 3.4 + dir.y * 2.3 + 1.1)
              + 0.018 * (fbm(dir.x * 2.1 + fOff, dir.y * 2.1, dir.z * 2.1) - 0.5);
  double oblate = 1.0 - 0.05 * dir.y * dir.y;
  return (base + wave) * oblate;
}

static V pastrySurfacePoint(double side, double u, double v, int flavor) {
  double theta = u * TAU;
  double phi = v * (PI * 0.5);
  double cp = std::cos(phi), sp = std::sin(phi);
  V dir{side * sp, cp * std::sin(theta), cp * std::cos(theta)};
  double r = pastryRadius(dir, flavor);
  double tear = (1.0 - smoothstep(0.0, 0.16, v)) *
                (0.015 * std::sin(theta * 5.0 + flavor) + 0.009 * std::cos(theta * 11.0 - side));
  return {dir.x * r + side * tear * 0.4, dir.y * r, dir.z * r};
}

static void projectOnShell(double side, int flavor, double theta, double phi,
                           V& outP, V& outN) {
  double cp = std::cos(phi), sp = std::sin(phi);
  V dir{side * sp, cp * std::sin(theta), cp * std::cos(theta)};
  double r = pastryRadius(dir, flavor);
  outP = dir * r;
  outN = dir.unit();
}

static void addStrawberry(Model& m, uint16_t grp, V center, V rotAngles, double scale, uint32_t seed) {
  m.addLocalPatch(
      32, 22, 2, grp, false,
      [=](double u, double v) {
        double th = u * TAU;
        double y = lerp(-1.05, 0.85, v);
        double rad = std::sin(std::pow(v, 0.72) * PI) * (0.42 + 0.62 * smoothstep(0.0, 0.88, v));
        rad *= 1.0 + 0.04 * std::sin(th * 3.0 + seed) * smoothstep(0.4, 0.9, v);
        if (v > 0.88) y -= 0.14 * smoothstep(0.88, 1.0, v);
        V p{rad * std::cos(th) * 0.82 * scale, y * 0.88 * scale, rad * std::sin(th) * 0.82 * scale};
        p = rotX(rotY(rotZ(p, rotAngles.z), rotAngles.y), rotAngles.x);
        return center + p;
      },
      [=](double, double v, const V&, const V& n) {
        return (0.58 + 0.40 * smoothstep(0.0, 0.85, 0.5 + 0.5 * n.y)) * (1.0 - 0.25 * smoothstep(0.82, 1.0, v));
      });

  int leaves = 6;
  for (int k = 0; k < leaves; ++k) {
    double baseAng = k * TAU / leaves + (seed % 7) * 0.12;
    double curl = 0.28 + 0.18 * ((k % 2) ? 1.0 : -0.4);
    m.addLocalPatch(
        6, 10, 3, grp, false,
        [=](double u, double v) {
          double w = (u - 0.5) * 2.0;
          double halfW = 0.26 * std::sin(std::pow(v, 0.62) * PI) * (1.0 - 0.2 * v);
          double r = lerp(0.04, 0.82, v);
          double y = 0.72 + 0.16 * std::sin(v * PI) - curl * v * v;
          double ang = baseAng + w * halfW * 1.1;
          V p{r * std::cos(ang) * scale, y * scale, r * std::sin(ang) * scale};
          p = rotX(rotY(rotZ(p, rotAngles.z), rotAngles.y), rotAngles.x);
          return center + p;
        },
        [=](double, double v, const V&, const V&) {
          return 0.60 + 0.36 * v;
        });
  }

  for (int row = 0; row < 5; ++row) {
    double v = 0.20 + row * 0.14;
    double y = lerp(-1.05, 0.85, v);
    double rad = std::sin(std::pow(v, 0.72) * PI) * (0.42 + 0.62 * smoothstep(0.0, 0.88, v));
    int count = 7 + (row % 2) * 2;
    for (int j = 0; j < count; ++j) {
      double th = (j + 0.5 * (row % 2)) * TAU / count;
      V lp{rad * std::cos(th) * 0.83 * scale, y * 0.88 * scale, rad * std::sin(th) * 0.83 * scale};
      lp = rotX(rotY(rotZ(lp, rotAngles.z), rotAngles.y), rotAngles.x);
      m.addStudioBlob(5, 4, 4, grp, center + lp, V{0.022 * scale, 0.036 * scale, 0.018 * scale},
                      rotAngles + V{0, -th, 0}, 0.0, seed + row * 17 + j);
    }
  }
}

static inline double sgnPow(double x, double e) {
  return (x >= 0.0 ? 1.0 : -1.0) * std::pow(std::fabs(x), e);
}

// Seamless glossy molded chocolate bar with rectilinear grid alignment so the
// 2x2 raised beveled pillow squares have zero polar/radial creases.
static void addChocolateBar(Model& m, uint16_t grp, V center, V rotAngles,
                            double scale, int cols, int rows) {
  const double halfW = (cols == 2 ? 0.96 : 0.52) * scale;
  const double halfH = (rows == 2 ? 0.96 : 0.52) * scale;
  const double baseD = 0.14 * scale;
  const double pipLift = 0.165 * scale;

  auto xform = [=](V p) -> V {
    p = rotX(rotY(rotZ(p, rotAngles.z), rotAngles.y), rotAngles.x);
    return center + p;
  };

  // Smooth rounded-rectangle corner inset for slab perimeter
  auto slabShape = [=](double sx, double sy, double& outX, double& outY, double& outBevel) {
    // sx, sy in [-1, 1]
    double rMax = 0.18; // rounded corner radius in normalized coords
    double innerX = 1.0 - rMax;
    double innerY = 1.0 - rMax;
    double qx = std::max(std::fabs(sx) - innerX, 0.0);
    double qy = std::max(std::fabs(sy) - innerY, 0.0);
    double cornerDist = std::hypot(qx, qy);
    double cx = std::min(std::fabs(sx), innerX);
    double cy = std::min(std::fabs(sy), innerY);
    if (cornerDist > rMax) {
      double s = rMax / cornerDist;
      cx += qx * s;
      cy += qy * s;
    } else {
      cx = std::fabs(sx);
      cy = std::fabs(sy);
    }
    outX = (sx < 0 ? -cx : cx);
    outY = (sy < 0 ? -cy : cy);

    // Distance inside the rounded rectangle boundary (0 on edge, >0 inside)
    double edgeDist = rMax - cornerDist;
    double dBox = std::min(1.0 - std::fabs(outX), 1.0 - std::fabs(outY));
    double inside = (cornerDist > 0.0) ? std::min(edgeDist, dBox) : dBox;
    outBevel = smoothstep(0.0, 0.13, std::max(0.0, inside));
  };

  // Raised beveled pillowed pip height & groove AO on front (+Z) face
  auto pipProfile = [=](double nx, double ny, double& outAO) -> double {
    double maxH = 0.0;
    double bestGroove = 0.0;
    for (int r = 0; r < rows; ++r) {
      for (int c = 0; c < cols; ++c) {
        double cx = cols == 1 ? 0.0 : lerp(-0.47, 0.47, double(c) / (cols - 1));
        double cy = rows == 1 ? 0.0 : lerp(-0.47, 0.47, double(r) / (rows - 1));
        double cellW = (cols == 1 ? 0.78 : 0.405);
        double cellH = (rows == 1 ? 0.78 : 0.405);
        double dx = std::fabs(nx - cx) / cellW;
        double dy = std::fabs(ny - cy) / cellH;
        // Superellipse rounded square (p = 6 for crisp yet soft corners)
        double d = std::pow(std::pow(dx, 6.0) + std::pow(dy, 6.0), 1.0 / 6.0);
        // Smooth steep beveled skirt rising to a gently domed glossy square face
        double bevel = 1.0 - smoothstep(0.68, 1.02, d);
        double dome = 1.0 - 0.06 * std::min(1.0, d * d);
        double h = bevel * dome;
        if (h > maxH) maxH = h;
        if (d < 1.18) {
          double groove = smoothstep(0.84, 1.02, d) * (1.0 - smoothstep(1.02, 1.18, d));
          if (groove > bestGroove) bestGroove = groove;
        }
      }
    }
    // Gentle darkening right inside the narrow channels between squares
    outAO = 1.0 - 0.42 * bestGroove;
    return maxH;
  };

  // Evaluate a point on the rounded slab parameterized by (u, v) where
  // face = +1 for front (+Z) with 2x2 pips, face = -1 for smooth beveled back (-Z).
  // Use a slightly inflated perimeter mapping so side walls wrap smoothly around v/u = 0,1.
  for (int face : {1, -1}) {
    int res = (face == 1) ? 56 : 24;
    m.addLocalPatch(
        res, res, 5, grp, face < 0,
        [=](double u, double v) {
          double sx = lerp(-1.0, 1.0, u);
          double sy = lerp(-1.0, 1.0, v);
          double nx, ny, edgeBevel;
          slabShape(sx, sy, nx, ny, edgeBevel);

          // Wrap outer rim smoothly to z = 0 so front and back meet seamlessly
          double rimCurve = std::sqrt(clampd(edgeBevel * (2.0 - edgeBevel), 0.0, 1.0));
          double z = face * baseD * rimCurve;
          if (face > 0) {
            double dummyAo = 1.0;
            z += pipProfile(nx, ny, dummyAo) * pipLift * edgeBevel;
          }
          // Tiny taper at the outer border for watertight join
          double shrink = lerp(0.992, 1.0, rimCurve);
          return xform(V{nx * halfW * shrink, ny * halfH * shrink, z});
        },
        [=](double u, double v, const V&, const V& n) {
          double sx = lerp(-1.0, 1.0, u);
          double sy = lerp(-1.0, 1.0, v);
          double nx, ny, edgeBevel;
          slabShape(sx, sy, nx, ny, edgeBevel);
          double pipAo = 1.0;
          if (face > 0) pipProfile(nx, ny, pipAo);
          double baseAo = 0.72 + 0.28 * smoothstep(-0.6, 0.9, n.y * 0.55 + n.z * 0.45);
          return clampd(baseAo * (face > 0 ? pipAo : 0.88), 0.34, 1.0);
        });
  }

  // Smooth rounded side skirt joining front and back edges
  m.addLocalPatch(
      64, 8, 5, grp, false,
      [=](double u, double v) {
        double th = u * TAU;
        double cth = std::cos(th), sth = std::sin(th);
        double sqNorm = std::pow(std::pow(std::fabs(cth), 8.0) + std::pow(std::fabs(sth), 8.0), 0.125);
        double sx = cth / std::max(1e-6, sqNorm);
        double sy = sth / std::max(1e-6, sqNorm);
        double nx, ny, dummyBevel;
        slabShape(sx, sy, nx, ny, dummyBevel);
        double phi = lerp(-PI * 0.5, PI * 0.5, v);
        double bulge = 0.992 + 0.018 * std::cos(phi);
        double z = std::sin(phi) * baseD * 0.72;
        return xform(V{nx * halfW * bulge, ny * halfH * bulge, z});
      },
      [=](double, double v, const V&, const V& n) {
        return clampd(0.62 + 0.28 * std::sin(v * PI) + 0.10 * n.y, 0.40, 1.0);
      });
}

static void addPistachio(Model& m, uint16_t grp, V center, V rotAngles, double scale, bool withShell, uint32_t seed) {
  m.addStudioBlob(14, 10, 7, grp, center, V{0.21 * scale, 0.34 * scale, 0.17 * scale},
                  rotAngles, 0.16, seed);
  if (withShell) {
    for (int s : {-1, 1}) {
      m.addLocalPatch(
          12, 10, 9, grp, s < 0,
          [=](double u, double v) {
            double th = (u - 0.5) * PI * 0.94;
            double phi = lerp(-PI * 0.46, PI * 0.46, v);
            double r = std::cos(phi);
            double x = s * (0.075 + 0.18 * r * std::cos(th)) * scale;
            double y = std::sin(phi) * 0.39 * scale;
            double z = 0.22 * r * std::sin(th) * scale;
            V p{x, y, z};
            p = rotX(rotY(rotZ(p, rotAngles.z), rotAngles.y), rotAngles.x);
            return center + p;
          },
          [=](double u, double, const V&, const V& n) {
            return 0.55 + 0.38 * smoothstep(0.0, 1.0, std::fabs(u - 0.5) * 2.0) * (0.7 + 0.3 * n.y);
          });
    }
  }
}

static void addBlueberry(Model& m, uint16_t grp, V center, V rotAngles, double scale, uint32_t seed) {
  m.addLocalPatch(
      24, 16, 10, grp, false,
      [=](double u, double v) {
        double th = u * TAU;
        double phi = v * PI;
        double sp = std::sin(phi), cp = std::cos(phi);
        double dimple = smoothstep(0.0, 0.22, v);
        double r = 0.34 * scale * (0.94 + 0.06 * std::sin(th * 5.0 + seed));
        double y = cp * 0.28 * scale - (1.0 - dimple) * 0.08 * scale;
        V p{sp * std::cos(th) * r, y, sp * std::sin(th) * r};
        p = rotX(rotY(rotZ(p, rotAngles.z), rotAngles.y), rotAngles.x);
        return center + p;
      },
      [=](double, double v, const V&, const V& n) {
        return (0.58 + 0.40 * smoothstep(0.0, 1.0, 0.5 + 0.5 * n.y)) * (0.68 + 0.32 * smoothstep(0.0, 0.25, v));
      });

  m.addLocalPatch(
      20, 4, 11, grp, false,
      [=](double u, double v) {
        double th = u * TAU;
        double star = 0.075 + 0.045 * std::cos(th * 5.0);
        double r = lerp(0.03, star, v) * scale;
        double y = (0.21 + 0.06 * v + 0.03 * std::cos(th * 5.0) * v) * scale;
        V p{r * std::cos(th), y, r * std::sin(th)};
        p = rotX(rotY(rotZ(p, rotAngles.z), rotAngles.y), rotAngles.x);
        return center + p;
      },
      [=](double, double v, const V&, const V&) { return 0.46 + 0.42 * v; });
}

static Model buildFlavor(int flavor) {
  Model m;
  m.flavor = flavor;
  m.flip = (flavor % 2 == 0) ? 1.0 : -1.0;
  uint32_t rng = 133791u + uint32_t(flavor) * 48271u;

  for (int sideIdx = 0; sideIdx < 2; ++sideIdx) {
    double side = sideIdx == 0 ? -1.0 : 1.0;
    bool flipWind = (sideIdx == 0);

    // 1A. Outer Fried Golden Dough Shell (mat=0)
    m.addHalfPatch(
        72, 36, 0, sideIdx, flipWind,
        [=](double u, double v) { return pastrySurfacePoint(side, u, v, flavor); },
        [=](double, double v, const V& p, const V&) {
          double seam = smoothstep(0.0, 0.22, v);
          double under = 0.76 + 0.24 * smoothstep(-1.1, 0.85, p.y);
          return (0.82 + 0.18 * seam) * under;
        },
        true);

    // 1B. Cut Interior Fried Dough Crumb Ring (mat=17)
    m.addHalfPatch(
        72, 14, 17, sideIdx, !flipWind,
        [=](double u, double v) {
          double theta = u * TAU;
          V rim = pastrySurfacePoint(side, u, 0.0, flavor);
          double innerFrac = 0.68 + 0.025 * std::sin(theta * 5.0 + flavor * 1.4) + 0.015 * std::cos(theta * 9.0);
          double f = lerp(innerFrac, 1.0, v);
          double depth = -side * (0.024 * std::sin(v * PI) + 0.014 * (1.0 - v));
          return V{depth, rim.y * f, rim.z * f};
        },
        [=](double, double v, const V&, const V&) {
          return 0.56 + 0.42 * smoothstep(0.0, 0.85, v);
        },
        true);

    // 1C. Whipped Vanilla Cream Inner Swirl Ring (mat=19)
    m.addHalfPatch(
        68, 16, 19, sideIdx, !flipWind,
        [=](double u, double v) {
          double theta = u * TAU;
          V rim = pastrySurfacePoint(side, u, 0.0, flavor);
          double rOut = 0.81 + 0.022 * std::sin(theta * 6.0 + flavor * 0.9);
          double rIn = 0.42 + 0.028 * std::sin(theta * 5.0 - side * 0.8 + flavor);
          double f = lerp(rIn, rOut, v);
          double scallop = 0.032 * std::sin(theta * 9.0 + side * 0.6) * std::sin(v * PI);
          double xBulge = -side * (0.145 * std::sin(std::pow(v, 0.82) * PI) + 0.046 + scallop);
          return V{xBulge, rim.y * f, rim.z * f};
        },
        [=](double u, double v, const V&, const V&) {
          double flute = 0.92 + 0.08 * std::sin(u * TAU * 9.0);
          return (0.64 + 0.34 * std::sin(v * PI * 0.92 + 0.14)) * flute;
        },
        true);

    // 1D. Signature Flavor Filling Core Dome (mat=18)
    m.addHalfPatch(
        60, 20, 18, sideIdx, !flipWind,
        [=](double u, double v) {
          double theta = u * TAU;
          V rim = pastrySurfacePoint(side, u, 0.0, flavor);
          double rMax = 0.55 + 0.030 * std::sin(theta * 5.0 - side * 0.8 + flavor);
          double f = rMax * v;
          double ripple = 0.032 * (fbm(std::cos(theta) * v * 3.0 + flavor, std::sin(theta) * v * 3.0, side * 1.2) - 0.5);
          double dome = std::cos(v * PI * 0.5) * 0.28 + 0.06;
          double xPos = -side * (dome + ripple);
          return V{xPos, rim.y * f, rim.z * f};
        },
        [=](double, double v, const V&, const V&) {
          return 0.68 + 0.30 * (1.0 - smoothstep(0.65, 1.0, v));
        },
        true);

    // 1E. Lush Glossy Sauce Drizzle Ribbons curving across upper shoulder (mat=1)
    for (int d = 0; d < 4; ++d) {
      double zBase = -0.52 + d * 0.35;
      double phase = d * 1.15 + sideIdx * 0.7 + flavor * 0.5;
      m.addHalfPatch(
          46, 12, 1, sideIdx, !flipWind,
          [=](double u, double v) {
            auto arcDir = [&](double t) -> V {
              double y = lerp(0.95, 0.08, t) + 0.08 * std::sin(t * PI * 2.5 + phase);
              double z = zBase + 0.16 * std::sin(t * PI * 3.0 + phase);
              double x = side * lerp(0.18, 0.92, std::sin(t * PI * 0.82));
              return V{x, y, z}.unit();
            };
            V bd = arcDir(u);
            V bd2 = arcDir(std::min(1.0, u + 0.015));
            double sr = pastryRadius(bd, flavor);
            V tang = (bd2 - bd).unit();
            V sideVec = tang.cross(bd).unit();
            double tubeAng = v * PI;
            double width = (0.068 + 0.018 * std::sin(u * PI * 4.0 + phase)) * (0.45 + 0.55 * std::sin(u * PI));
            double thick = width * 0.70;
            return bd * (sr + 0.008 + thick * std::sin(tubeAng))
                 + sideVec * (width * std::cos(tubeAng));
          },
          [=](double, double v, const V&, const V&) {
            return 0.65 + 0.35 * std::sin(v * PI);
          });
    }

    // 1F. Toasted Sesame Seeds nestled across each golden half (mat=9)
    int sesameCount = 36;
    for (int s = 0; s < sesameCount; ++s) {
      double phi = 0.25 + 1.10 * rand01(rng);
      double theta = rand01(rng) * TAU;
      V sp, sn;
      projectOnShell(side, flavor, theta, phi, sp, sn);
      Basis b = makeBasis(sn);
      double ang = rand01(rng) * TAU;
      double lenS = 0.066 + 0.020 * rand01(rng);
      double widS = 0.036 + 0.010 * rand01(rng);
      double hgtS = 0.024;
      V tDir = (b.right * std::cos(ang) + b.up * std::sin(ang)).unit();
      V sDir = sn.cross(tDir).unit();
      double seedAo = 0.74 + 0.24 * rand01(rng);
      m.addHalfPatch(
          8, 6, 9, sideIdx, false,
          [=](double u, double v) {
            double a = u * TAU;
            double p = v * PI;
            double sp2 = std::sin(p), cp2 = std::cos(p);
            double taper = 1.0 - 0.35 * smoothstep(0.0, 1.0, 0.5 + 0.5 * cp2);
            return sp + sn * (0.008 + hgtS * sp2 * std::sin(a))
                      + tDir * (lenS * cp2)
                      + sDir * (widS * taper * sp2 * std::cos(a));
          },
          [=](double, double, const V&, const V&) { return seedAo; });
    }

    // 1G. Cut-face flavor inclusions embedded right in the visible filling!
    int inclCount = 16;
    for (int k = 0; k < inclCount; ++k) {
      double rad = 0.14 + 0.40 * std::sqrt(rand01(rng));
      double th = k * 2.39996 + side * 0.7 + rand01(rng) * 0.4;
      V cp{-side * (0.24 + 0.10 * (1.0 - rad)), std::sin(th) * rad * 0.92, std::cos(th) * rad * 0.92};
      double sz = 0.044 + 0.034 * rand01(rng);
      uint16_t imat = (flavor == 0) ? 4 : (flavor == 1) ? 5 : (flavor == 2) ? 7 : 10;
      if (flavor == 0) sz *= 0.72;
      if (flavor == 3) sz *= 1.40;
      if (flavor == 1) sz *= 1.25;
      double r1 = rand01(rng) * TAU, r2 = rand01(rng) * TAU;
      m.addHalfPatch(
          8, 6, imat, sideIdx, false,
          [=](double u, double v) {
            double a = u * TAU, p = v * PI;
            double sx = sz * (flavor == 2 ? 1.35 : 1.0);
            double sy = sz * (flavor == 1 ? 0.55 : 0.9);
            V q{std::sin(p) * std::cos(a) * sz * 0.65, std::cos(p) * sx, std::sin(p) * std::sin(a) * sy};
            q = rotX(rotY(q, r1), r2);
            return cp + q;
          },
          [=](double, double, const V&, const V&) { return 0.78; });
    }

    // 1H. Tiny glossy syrup pearls on the cream rim
    for (int k = 0; k < 10; ++k) {
      double rad = 0.48 + 0.18 * rand01(rng);
      double th = rand01(rng) * TAU;
      V cp{-side * (0.14 + 0.05 * rand01(rng)), std::sin(th) * rad, std::cos(th) * rad};
      double pr = 0.030 + 0.022 * rand01(rng);
      uint16_t pmat = (flavor == 0) ? 15 : 18;
      m.addHalfPatch(
          8, 6, pmat, sideIdx, false,
          [=](double u, double v) {
            double a = u * TAU, p = v * PI;
            return cp + V{std::sin(p) * std::cos(a) * pr * 0.75, std::cos(p) * pr, std::sin(p) * std::sin(a) * pr};
          },
          [=](double, double, const V&, const V&) { return 0.88; });
    }
  }

  // --------------------------------------------------------------------------
  // 2. STRETCHY FILLING STRANDS (group 2)
  // --------------------------------------------------------------------------
  struct StrandSpec { double y, z, r; uint16_t mat; };
  std::vector<StrandSpec> strands = {
      { 0.22,  0.14, 0.135, 18},
      {-0.06,  0.00, 0.175, 18},
      {-0.32,  0.12, 0.105, 18},
      { 0.08, -0.22, 0.095, 19},
  };
  for (const auto& st : strands) {
    m.addLocalPatch(
        28, 12, st.mat, 2, false,
        [=](double u, double v) {
          double x = lerp(-0.96, 0.96, u);
          double sag = std::sin(u * PI);
          double rad = st.r * (1.0 - 0.60 * std::pow(sag, 1.3));
          double ang = v * TAU;
          V lp{x, st.y - 0.12 * sag + rad * std::sin(ang), st.z + rad * std::cos(ang)};
          return studioFrame(lp, m.flip);
        },
        [=](double u, double, const V&, const V&) {
          return 0.78 + 0.20 * std::sin(u * PI);
        });
  }

  // --------------------------------------------------------------------------
  // 3. HANGING FILLING DROPS (group 3..6)
  // --------------------------------------------------------------------------
  struct DropSpec { double x, y, z, r; uint16_t grp; };
  std::vector<DropSpec> drops = {
      {-0.16, -0.58,  0.16, 0.098, 3},
      { 0.22, -0.76, -0.06, 0.082, 4},
      {-0.06, -1.08,  0.08, 0.072, 5},
      { 0.14, -1.26,  0.22, 0.058, 6},
  };
  for (const auto& dr : drops) {
    V sp = studioFrame(V{dr.x, dr.y, dr.z}, m.flip);
    m.addLocalPatch(
        14, 12, 18, dr.grp, false,
        [=](double u, double v) {
          double a = u * TAU, p = v * PI;
          double sp2 = std::sin(p), cp2 = std::cos(p);
          double stretch = cp2 > 0 ? 1.55 : 0.92;
          double r = dr.r * sp2 * (cp2 > 0 ? (1.0 - 0.35 * cp2) : 1.0);
          return sp + V{r * std::cos(a), dr.r * cp2 * stretch, r * std::sin(a)};
        },
        [=](double, double v, const V&, const V&) { return 0.72 + 0.26 * v; });
  }

  // --------------------------------------------------------------------------
  // 4. ORBITING SIGNATURE GARNISHES, CRUMBS & SYRUP PEARLS (group >= 10)
  // --------------------------------------------------------------------------
  uint16_t gId = 10;
  if (flavor == 0) {
    addStrawberry(m, gId++, V{-2.08,  1.26,  0.42}, V{ 0.35,  0.42, -0.55}, 0.56, 101);
    addStrawberry(m, gId++, V{ 2.12, -1.02,  0.34}, V{-0.28, -0.52,  0.48}, 0.50, 202);
    addStrawberry(m, gId++, V{ 1.88,  1.46, -0.22}, V{ 0.42,  1.10, -0.25}, 0.40, 303);
  } else if (flavor == 1) {
    addChocolateBar(m, gId++, V{-2.22,  1.38,  0.42}, V{ 0.24,  0.34, -0.58}, 0.48, 2, 2);
    addChocolateBar(m, gId++, V{ 2.02,  1.42,  0.28}, V{-0.22, -0.36,  0.42}, 0.44, 2, 2);
    addChocolateBar(m, gId++, V{-1.94, -1.26,  0.30}, V{-0.28,  0.38, -0.32}, 0.34, 2, 2);
    addChocolateBar(m, gId++, V{ 2.16, -0.96,  0.30}, V{-0.24, -0.34,  0.48}, 0.36, 2, 2);
  } else if (flavor == 2) {
    addPistachio(m, gId++, V{-2.08,  1.24,  0.40}, V{ 0.25,  0.45, -0.62}, 1.28, true, 401);
    addPistachio(m, gId++, V{ 2.16, -0.94,  0.34}, V{-0.32, -0.48,  0.54}, 1.22, true, 402);
    addPistachio(m, gId++, V{ 1.88,  1.44, -0.12}, V{ 0.45,  0.20,  0.75}, 1.08, false, 403);
    addPistachio(m, gId++, V{-1.92, -1.28,  0.28}, V{-0.42,  0.35, -0.40}, 1.05, false, 404);
    addPistachio(m, gId++, V{ 0.14,  1.96, -0.08}, V{ 0.15, -0.60,  0.90}, 0.94, false, 405);
  } else {
    addBlueberry(m, gId++, V{-2.12,  1.28,  0.42}, V{ 0.52,  0.32, -0.42}, 1.18, 501);
    addBlueberry(m, gId++, V{ 2.16, -0.96,  0.34}, V{-0.38, -0.45,  0.55}, 1.08, 502);
    addBlueberry(m, gId++, V{ 1.88,  1.46, -0.16}, V{ 0.32,  0.65, -0.18}, 0.95, 503);
    addBlueberry(m, gId++, V{-1.92, -1.26,  0.30}, V{-0.52,  0.22,  0.42}, 0.90, 504);
    addBlueberry(m, gId++, V{-0.08,  1.96, -0.10}, V{ 0.32, -0.25,  0.30}, 0.85, 505);
  }

  // Orbiting golden crumbs (mat=0)
  for (int k = 0; k < 10; ++k) {
    double a = k * 0.628 + flavor * 0.9 + 0.25;
    double r = 1.98 + 0.45 * rand01(rng);
    V pos{std::cos(a) * r, std::sin(a) * r * 0.84, 0.72 + 0.62 * rand01(rng)};
    double s = 0.045 + 0.055 * rand01(rng);
    m.addStudioBlob(8, 6, 0, gId++, pos, V{s * 1.15, s * 0.88, s * 0.95},
                    V{rand01(rng) * 3.0, rand01(rng) * 3.0, rand01(rng) * 3.0}, 0.32, 700 + k);
  }

  // Orbiting glossy filling droplets (mat=18) & honey pearls (mat=15)
  for (int k = 0; k < 11; ++k) {
    double a = k * 0.57 + flavor * 1.3 + 0.5;
    double r = 1.88 + 0.55 * rand01(rng);
    V pos{std::cos(a) * r, std::sin(a) * r * 0.82, 0.68 + 0.58 * rand01(rng)};
    double s = 0.048 + 0.052 * rand01(rng);
    uint16_t dmat = (k % 3 == 0 && flavor == 0) ? 15 : 18;
    m.addStudioBlob(10, 8, dmat, gId++, pos, V{s, s * (1.0 + 0.22 * rand01(rng)), s},
                    V{rand01(rng) * 2.0, rand01(rng) * 2.0, 0}, 0.05, 800 + k);
  }

  return m;
}

static void writeBinaryModel(const Model& m, const std::string& path) {
  FILE* fp = std::fopen(path.c_str(), "wb");
  if (!fp) { std::perror(path.c_str()); std::exit(1); }
  uint32_t gridCount = uint32_t(m.grids.size());
  uint32_t vertCount = 0;
  uint32_t faceCount = 0;
  for (const auto& g : m.grids) {
    vertCount += uint32_t(g.nu + 1) * uint32_t(g.nv + 1);
    faceCount += uint32_t(g.nu) * uint32_t(g.nv) * 2u;
  }
  std::fwrite(&gridCount, 4, 1, fp);
  std::fwrite(&vertCount, 4, 1, fp);
  std::fwrite(&faceCount, 4, 1, fp);
  for (const auto& g : m.grids) {
    uint16_t hdr[4] = {g.nu, g.nv, g.mat, g.grp};
    std::fwrite(hdr, 2, 4, fp);
  }
  for (const auto& g : m.grids) {
    for (const auto& vt : g.verts) {
      int16_t p[3] = {
          int16_t(clampd(vt.p.x * 8192.0, -32767.0, 32767.0)),
          int16_t(clampd(vt.p.y * 8192.0, -32767.0, 32767.0)),
          int16_t(clampd(vt.p.z * 8192.0, -32767.0, 32767.0)),
      };
      int8_t n[3] = {
          int8_t(clampd(vt.n.x * 127.0, -127.0, 127.0)),
          int8_t(clampd(vt.n.y * 127.0, -127.0, 127.0)),
          int8_t(clampd(vt.n.z * 127.0, -127.0, 127.0)),
      };
      uint8_t ao = uint8_t(clampd(vt.ao * 255.0, 0.0, 255.0));
      std::fwrite(p, 2, 3, fp);
      std::fwrite(n, 1, 3, fp);
      std::fwrite(&ao, 1, 1, fp);
    }
  }
  std::fclose(fp);
  std::printf("Wrote %s (%u grids, %u verts, %u tris)\n",
              path.c_str(), gridCount, vertCount, faceCount);
}

int main(int argc, char** argv) {
  std::string outDir = (argc > 1) ? argv[1] : ".";
  for (int i = 0; i < 4; ++i) {
    Model m = buildFlavor(i);
    writeBinaryModel(m, outDir + "/mesh" + std::to_string(i) + ".bin");
  }
  return 0;
}
