"use strict";
/* Marlowe core — pure token / colour / serializer logic. No DOM.
   Classic script (file:// safe); also require()-able from Node tests. */
(function (global) {

  var DEFAULTS = {
    light: { canvas:"#fafaf7", surface:"#fdfdfb", "surface-2":"#ecece6", ink:"#1a1c1a",
      "ink-muted":"#565a54", hairline:"#d8d8d0", primary:"#0f5c4d", "on-primary":"#ffffff",
      "primary-hover":"#0b463b", focus:"#0f5c4d", success:"#177245", warning:"#8a5200", danger:"#b3261e" },
    dark: { canvas:"#14120f", surface:"#1d1a16", "surface-2":"#28231d", ink:"#f2ede3",
      "ink-muted":"#beb4a2", hairline:"#3a342b", primary:"#57c7a8", "on-primary":"#05231b",
      "primary-hover":"#7ad6bc", focus:"#57c7a8", success:"#5fc98b", warning:"#e0a63f", danger:"#ff8a80" }
  };
  var GEOMETRY_DEFAULTS = { radius: 4, space: 8, ratio: 1.2 };
  var TOKEN_ORDER = ["canvas","surface","surface-2","ink","ink-muted","hairline","primary",
    "on-primary","primary-hover","focus","success","warning","danger"];
  var EDITABLE = [
    ["canvas","Canvas"],["surface","Surface"],["ink","Ink"],["ink-muted","Ink muted"],
    ["primary","Primary"],["on-primary","On primary"],["success","Success"],
    ["warning","Warning"],["danger","Danger"]
  ];
  var ACCENT_PRESETS = ["#0f5c4d","#b3001b","#1d4e89","#7a3b00","#4a2c82","#0e6b7a"];

  /* The eight judged pairs. fg/bg are token keys; target is the WCAG ratio. */
  var PAIRS = [
    { id:"ink-on-canvas",        label:"Ink on canvas",          fg:"ink",        bg:"canvas",  target:4.5 },
    { id:"ink-muted-on-canvas",  label:"Ink muted on canvas",    fg:"ink-muted",  bg:"canvas",  target:4.5 },
    { id:"ink-on-surface",       label:"Ink on surface",         fg:"ink",        bg:"surface", target:4.5 },
    { id:"on-primary-on-primary",label:"On primary on primary",  fg:"on-primary", bg:"primary", target:4.5 },
    { id:"primary-on-canvas",    label:"Primary on canvas",      fg:"primary",    bg:"canvas",  target:3 },
    { id:"danger-on-canvas",     label:"Danger on canvas",       fg:"danger",     bg:"canvas",  target:4.5 },
    { id:"success-on-canvas",    label:"Success on canvas",      fg:"success",    bg:"canvas",  target:4.5 },
    { id:"warning-on-canvas",    label:"Warning on canvas",      fg:"warning",    bg:"canvas",  target:4.5 }
  ];

  /* ---------- hex ---------- */
  function normalizeHex(input) {
    if (typeof input !== "string") return null;
    var h = input.trim().toLowerCase().replace(/^#/, "");
    if (/^[0-9a-f]{3}$/.test(h)) h = h.split("").map(function (c) { return c + c; }).join("");
    if (!/^[0-9a-f]{6}$/.test(h)) return null;
    return "#" + h;
  }
  function isValidHex(input) { return normalizeHex(input) !== null; }
  function hexToRgb(hex) {
    var h = normalizeHex(hex);
    if (!h) return null;
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  function rgbToHex(r, g, b) {
    function p(v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? "0" : "") + v.toString(16); }
    return "#" + p(r) + p(g) + p(b);
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    var d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min), h;
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return [h * 60, s, l];
  }
  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
    var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2, rgb;
    if (h < 60) rgb = [c, x, 0]; else if (h < 120) rgb = [x, c, 0];
    else if (h < 180) rgb = [0, c, x]; else if (h < 240) rgb = [0, x, c];
    else if (h < 300) rgb = [x, 0, c]; else rgb = [c, 0, x];
    return rgbToHex((rgb[0] + m) * 255, (rgb[1] + m) * 255, (rgb[2] + m) * 255);
  }

  /* ---------- WCAG contrast (real relative-luminance math) ---------- */
  function relLum(hex) {
    var rgb = hexToRgb(hex);
    if (!rgb) return 0;
    var lin = rgb.map(function (v) {
      v = v / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }
  function contrast(a, b) {
    var la = relLum(a), lb = relLum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  function evaluatePairs(tokens) {
    return PAIRS.map(function (p) {
      var ratio = contrast(tokens[p.fg], tokens[p.bg]);
      return { id: p.id, label: p.label, fg: p.fg, bg: p.bg, target: p.target,
        fgHex: tokens[p.fg], bgHex: tokens[p.bg], ratio: ratio,
        pass: ratio >= p.target, grade: ratio >= 7 ? "AAA" : ratio >= p.target ? "AA pass" : "Fails AA" };
    });
  }

  /* Nudge a foreground hex toward AA by HSL lightness only — hue and
     saturation untouched. Bounded search: at most maxSteps coarse steps of
     2% lightness in either direction (nearer passing direction wins), then
     bisection between the last failing and first passing lightness so the
     correction is the smallest one that passes, not a coarse overshoot.
     40x2% spans 80% of the lightness range, so even ink set equal to canvas
     is reachable; a truly impossible target reports plainly instead of
     looping or drifting hue. */
  function nudgeToAA(fgHex, bgHex, target, maxSteps) {
    maxSteps = maxSteps == null ? 40 : maxSteps;
    var fg = normalizeHex(fgHex), bg = normalizeHex(bgHex);
    if (!fg || !bg) return { ok: false, reason: "Not a hex colour.", hex: fgHex, ratio: 0, steps: 0 };
    var start = contrast(fg, bg);
    if (start >= target) return { ok: true, hex: fg, ratio: start, steps: 0, already: true };
    var rgb = hexToRgb(fg), hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    for (var step = 1; step <= maxSteps; step++) {
      var dirs = [-1, 1];
      for (var i = 0; i < dirs.length; i++) {
        var dir = dirs[i];
        var l = hsl[2] + dir * step * 0.02;
        if (l < 0 || l > 1) continue;
        var cand = hslToHex(hsl[0], hsl[1], l);
        if (contrast(cand, bg) < target) continue;
        /* bisect: lo fails (previous step / origin), hi passes */
        var lo = hsl[2] + dir * (step - 1) * 0.02, hi = l;
        for (var it = 0; it < 8; it++) {
          var mid = (lo + hi) / 2;
          if (contrast(hslToHex(hsl[0], hsl[1], mid), bg) >= target) hi = mid; else lo = mid;
        }
        var hex = hslToHex(hsl[0], hsl[1], hi);
        return { ok: true, hex: hex, ratio: contrast(hex, bg), steps: dir * step };
      }
    }
    return { ok: false, hex: fg, ratio: start, steps: 0,
      reason: "Cannot reach AA by lightness alone within " + maxSteps + " steps. Change the hue or the background." };
  }

  /* ---------- diff ---------- */
  function diffTokens(tokens, mode) {
    var base = DEFAULTS[mode] || DEFAULTS.light, out = [];
    TOKEN_ORDER.forEach(function (k) {
      if (normalizeHex(tokens[k]) !== normalizeHex(base[k])) out.push(k);
    });
    return out;
  }
  function diffGeometry(geo) {
    var out = [];
    if (Number(geo.radius) !== GEOMETRY_DEFAULTS.radius) out.push("radius");
    if (Number(geo.space) !== GEOMETRY_DEFAULTS.space) out.push("space");
    if (Math.abs(Number(geo.ratio) - GEOMETRY_DEFAULTS.ratio) > 0.0001) out.push("ratio");
    return out;
  }

  /* ---------- serializers (pure; export drawer + tests read these) ---------- */
  function radiusScale(radius) {
    radius = Number(radius);
    return { sm: Math.max(0, Math.round(radius / 2)), md: radius, lg: Math.round(radius * 1.5) };
  }
  function tokensToCSS(t, geo) {
    var r = radiusScale(geo.radius);
    var lines = TOKEN_ORDER.map(function (k) { return "  --" + k + ": " + t[k] + ";"; });
    lines.push("  --radius-sm: " + r.sm + "px;", "  --radius: " + r.md + "px;",
      "  --radius-lg: " + r.lg + "px;", "  --space: " + geo.space + "px;",
      "  --type-ratio: " + Number(geo.ratio).toFixed(2) + ";");
    return ":root {\n" + lines.join("\n") + "\n}";
  }
  function tokensToJSON(t, geo, mode) {
    var color = {};
    TOKEN_ORDER.forEach(function (k) { color[k] = t[k]; });
    return JSON.stringify({ name: "Marlowe", version: "2.0.0", mode: mode, color: color,
      radius: radiusScale(geo.radius), spacing: { unit: Number(geo.space) },
      type: { ratio: Number(Number(geo.ratio).toFixed(2)), base: 16 } }, null, 2);
  }
  function tokensToYAML(t, geo, mode) {
    var r = radiusScale(geo.radius);
    var lines = ["name: Marlowe", "version: 2.0.0", "mode: " + mode, "colors:"];
    TOKEN_ORDER.forEach(function (k) { lines.push('  ' + k + ': "' + t[k] + '"'); });
    lines.push('rounded: { sm: "' + r.sm + 'px", md: "' + r.md + 'px", lg: "' + r.lg + 'px" }');
    lines.push('spacing: { unit: "' + geo.space + 'px" }');
    lines.push("typography: { ratio: " + Number(geo.ratio).toFixed(2) + ', base: "16px" }');
    return lines.join("\n");
  }

  /* ---------- URL config ----------
     ?c=light.comfortable.full.4.8.120;l-primary:0f5c4d,d-ink:f2ede3
     Conditions + geometry + per-mode token diffs only. Ratio is hundredths
     (120 = 1.20) so the dot separator stays unambiguous. */
  function encodeConfig(state) {
    var head = [state.mode, state.density, state.motion, state.radius, state.space,
      Math.round(Number(state.ratio) * 100)].join(".");
    var diffs = [];
    ["light", "dark"].forEach(function (mode) {
      diffTokens(state.tokensByMode[mode], mode).forEach(function (k) {
        diffs.push((mode === "light" ? "l-" : "d-") + k + ":" + state.tokensByMode[mode][k].replace("#", ""));
      });
    });
    return diffs.length ? head + ";" + diffs.join(",") : head;
  }
  function decodeConfig(str) {
    if (!str || typeof str !== "string") return null;
    var parts = str.split(";"), head = (parts[0] || "").split(".");
    if (head.length < 6) return null;
    var out = { tokensByMode: { light: {}, dark: {} } };
    if (head[0] === "light" || head[0] === "dark") out.mode = head[0];
    if (head[1] === "comfortable" || head[1] === "compact") out.density = head[1];
    if (["full", "reduced", "off"].indexOf(head[2]) !== -1) out.motion = head[2];
    var radius = parseFloat(head[3]), space = parseFloat(head[4]), ratio = parseFloat(head[5]) / 100;
    if (isFinite(radius)) out.radius = Math.max(0, Math.min(28, radius));
    if (isFinite(space)) out.space = Math.max(4, Math.min(14, space));
    if (isFinite(ratio)) out.ratio = Math.max(1.1, Math.min(1.5, ratio));
    (parts[1] || "").split(",").forEach(function (item) {
      var m = item.match(/^([ld])-([a-z0-9-]+):([0-9a-fA-F]{3,6})$/);
      if (!m || TOKEN_ORDER.indexOf(m[2]) === -1) return;
      var hex = normalizeHex(m[3]);
      if (hex) out.tokensByMode[m[1] === "l" ? "light" : "dark"][m[2]] = hex;
    });
    return out;
  }

  /* ---------- component pure helpers (kept from v1) ---------- */
  function validateBooking(v) {
    var errors = {};
    if (!v.name || v.name.trim().length < 2) errors.name = "Add the name the booking is under.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email || "")) errors.email = "That email is missing a part. Check for an @ and a domain.";
    if (!v.room) errors.room = "Choose a room so we know what to hold.";
    if (!v.date) errors.date = "Pick a date.";
    else if (v.today && v.date < v.today) errors.date = "That date has passed. Pick a day from today onward.";
    if (!v.terms) errors.terms = "Tick the box to accept the cancellation terms.";
    return errors;
  }
  function passwordScore(p) {
    if (!p) return 0;
    var s = 0;
    if (p.length >= 10) s++;
    if (p.length >= 14) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/\d/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return Math.min(s, 4);
  }
  function sortRows(rows, key, dir) {
    return rows.slice().sort(function (a, b) {
      var x = a[key], y = b[key];
      if (typeof x === "number") return (x - y) * dir;
      return String(x).localeCompare(String(y)) * dir;
    });
  }
  function typeScale(ratio) {
    return [["caption", -1], ["body", 0], ["card title", 1], ["section", 2], ["display", 3]]
      .map(function (s) { return { name: s[0], step: s[1], px: Math.round(16 * Math.pow(ratio, s[1])) }; });
  }

  var api = { DEFAULTS: DEFAULTS, GEOMETRY_DEFAULTS: GEOMETRY_DEFAULTS, TOKEN_ORDER: TOKEN_ORDER,
    EDITABLE: EDITABLE, ACCENT_PRESETS: ACCENT_PRESETS, PAIRS: PAIRS,
    normalizeHex: normalizeHex, isValidHex: isValidHex, hexToRgb: hexToRgb, rgbToHex: rgbToHex,
    rgbToHsl: rgbToHsl, hslToHex: hslToHex, relLum: relLum, contrast: contrast,
    evaluatePairs: evaluatePairs, nudgeToAA: nudgeToAA, diffTokens: diffTokens,
    diffGeometry: diffGeometry, radiusScale: radiusScale, tokensToCSS: tokensToCSS,
    tokensToJSON: tokensToJSON, tokensToYAML: tokensToYAML,
    encodeConfig: encodeConfig, decodeConfig: decodeConfig,
    validateBooking: validateBooking, passwordScore: passwordScore, sortRows: sortRows,
    typeScale: typeScale };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.MarloweCore = api;
})(typeof window !== "undefined" ? window : globalThis);
