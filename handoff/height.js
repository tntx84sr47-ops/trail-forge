/**
 * Moontrail Preserve — authored height field.
 * Drop-in: when M.id === 'moontrail', use moontrailHraw(x,z) instead of default Hraw.
 * Coordinates: meters, tower at (0,0), world ±800.
 */
(function (root) {
  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }
  function smooth(t) {
    return t * t * (3 - 2 * t);
  }
  function length2(x, z) {
    return Math.sqrt(x * x + z * z);
  }
  function basin(x, z, cx, cz, r, depth) {
    const d = length2(x - cx, z - cz) / r;
    if (d >= 1) return 0;
    const t = smooth(1 - d);
    return -depth * t * t;
  }
  function ridge(x, z, cx, cz, rx, rz, h) {
    const u = (x - cx) / rx;
    const v = (z - cz) / rz;
    const d = u * u + v * v;
    if (d >= 1) return 0;
    return h * smooth(1 - d);
  }
  function canyon(x, z, cx, cz, alongX, width, depth) {
    // elongated trench along Z if alongX, else along X
    let u, v;
    if (alongX) {
      u = (x - cx) / width;
      v = (z - cz) / (width * 2.2);
    } else {
      u = (z - cz) / width;
      v = (x - cx) / (width * 2.2);
    }
    const d = u * u + v * v * 0.35;
    if (d >= 1) return 0;
    return -depth * smooth(1 - d);
  }

  function moontrailHraw(x, z) {
    // Base rolling hills (softer than taiga amp chaos)
    let h =
      1.15 * Math.sin(x * 0.016) * Math.cos(z * 0.018) +
      0.85 * Math.sin(x * 0.039 + 1.1) * Math.sin(z * 0.033) +
      0.35 * Math.sin(x * 0.09 + z * 0.07);

    // Lodge plateau — flat playable hub
    const lodge = length2(x, z);
    if (lodge < 70) {
      const t = smooth(clamp01(1 - lodge / 70));
      h = h * (1 - 0.85 * t) + 1.2 * t;
    }

    // Mirror Lake bowl
    h += basin(x, z, 0, 90, 95, 4.8);
    h += basin(x, z, 0, 90, 55, 2.2);

    // Mistpine Ridge (north highlands)
    h += ridge(x, z, -40, -340, 280, 180, 7.5);
    h += ridge(x, z, 90, -280, 140, 120, 3.2);

    // Amber Meadows — gentle open slope
    h += ridge(x, z, 340, 40, 260, 200, 2.4) * 0.55;

    // Wolfcut Gorge trench
    h += canyon(x, z, -340, 20, true, 70, 6.5);
    h += canyon(x, z, -300, 40, true, 40, 2.8);

    // Silverfen — low wet flats
    h += basin(x, z, 300, 300, 180, 2.6);

    // Stag Crown knoll
    h += ridge(x, z, 280, -210, 70, 60, 4.0);

    // Moonriver cut (shallow channel mistpine → lake)
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const rx = -40 + Math.sin(t * 9) * 25;
      const rz = -360 + t * 450;
      h += basin(x, z, rx, rz, 22, 1.4);
    }

    // Micro detail
    h += 0.25 * Math.sin(x * 0.21 + Math.cos(z * 0.17)) * Math.cos(z * 0.19);

    // Keep tower base readable
    if (lodge < 18) h = Math.max(h, 1.0);

    return h;
  }

  // Zone helper for spawns / fog tint
  function moontrailZone(x, z) {
    if (length2(x, z) < 55) return "lodge";
    if (length2(x, z - 90) < 70) return "lake";
    if (length2(x, z - 90) < 110) return "shore";
    if (x < -220 && Math.abs(z + 40) < 140 + Math.abs(x + 220) * 0.15) return "gorge";
    if (z < -180 && Math.abs(x) < 420) return "mistpine";
    if (x > 180 && z > -120 && z < 280) return "meadow";
    if (x > 80 && z > 220) return "marsh";
    if (length2(x - 280, z + 210) < 70) return "stagcrown";
    return "woodland";
  }

  root.MoontrailHeight = { moontrailHraw: moontrailHraw, moontrailZone: moontrailZone };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.MoontrailHeight;
  }
})(typeof window !== "undefined" ? window : globalThis);
