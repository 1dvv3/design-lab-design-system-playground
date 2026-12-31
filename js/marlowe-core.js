"use strict";
/* Marlowe core v3 — pure token / colour / serializer logic. No DOM.
   Classic script (file:// safe); also require()-able from Node tests.
   v3: OKLCH is the working colour space. primary-hover and focus are
   DERIVED from primary by relative-colour maths, never hand-picked and
   never counted as edits. Contrast pairs cover what the specimens render,
   judged by WCAG ratio with APCA Lc beside it. */
(function (global) {

  var VERSION = "3.0.0";
  var DEFAULTS = {
    light: { canvas:"#fafaf7", surface:"#fdfdfb", "surface-2":"#ecece6", ink:"#1a1c1a",
      "ink-muted":"#565a54", hairline:"#d8d8d0", primary:"#0f5c4d", "on-primary":"#ffffff",
      "primary-hover":"#004438", focus:"#0f5c4d", success:"#177245", warning:"#8a5200", danger:"#b3261e" },
    dark: { canvas:"#14120f", surface:"#1d1a16", "surface-2":"#28231d", ink:"#f2ede3",
      "ink-muted":"#beb4a2", hairline:"#3a342b", primary:"#57c7a8", "on-primary":"#05231b",
      "primary-hover":"#73e1c1", focus:"#57c7a8", success:"#5fc98b", warning:"#e0a63f", danger:"#ff8a80" }
  };
  var GEOMETRY_DEFAULTS = { radius: 4, space: 8, ratio: 1.2 };
  var TOKEN_ORDER = ["canvas","surface","surface-2","ink","ink-muted","hairline","primary",
    "on-primary","primary-hover","focus","success","warning","danger"];
  /* Derived tokens follow primary mathematically. They are displayed,
     exported and judged, but they are not decisions and never counted. */
  var DERIVED = ["primary-hover", "focus"];
  var HOVER_DELTA = 0.08; /* OKLCH lightness step, sign by mode */
  var EDITABLE = [
    ["canvas","Canvas"],["surface","Surface"],["ink","Ink"],["ink-muted","Ink muted"],
    ["primary","Primary"],["on-primary","On primary"],["success","Success"],
    ["warning","Warning"],["danger","Danger"]
  ];
  var ACCENT_PRESETS = ["#0f5c4d","#b3001b","#1d4e89","#7a3b00","#4a2c82","#0e6b7a"];

  /* The judged pairs: everything the specimens actually render.
     target = WCAG ratio. bgMix renders fg text on a tint of itself over
     another token (the badge construction). informational pairs are
     measured and reported but exempt by rule (decorative hairline,
     disabled controls) — they never inflate or deflate the AA count. */
  var PAIRS = [
    { id:"ink-on-canvas",        label:"Ink on canvas",           fg:"ink",        bg:"canvas",  target:4.5 },
    { id:"ink-muted-on-canvas",  label:"Ink muted on canvas",     fg:"ink-muted",  bg:"canvas",  target:4.5 },
    { id:"ink-on-surface",       label:"Ink on surface",          fg:"ink",        bg:"surface", target:4.5 },
    { id:"on-primary-on-primary",label:"On primary on primary",   fg:"on-primary", bg:"primary", target:4.5 },
    { id:"primary-on-canvas",    label:"Primary on canvas",       fg:"primary",    bg:"canvas",  target:3 },
    { id:"danger-on-canvas",     label:"Danger on canvas",        fg:"danger",     bg:"canvas",  target:4.5 },
    { id:"success-on-canvas",    label:"Success on canvas",       fg:"success",    bg:"canvas",  target:4.5 },
    { id:"warning-on-canvas",    label:"Warning on canvas",       fg:"warning",    bg:"canvas",  target:4.5 },
    { id:"focus-on-canvas",      label:"Focus ring on canvas",    fg:"focus",      bg:"canvas",  target:3, nonText:true },
    { id:"placeholder-on-surface",label:"Placeholder on surface", fg:"ink-muted",  bg:"surface", target:4.5 },
    { id:"badge-success",        label:"Success badge on its tint", fg:"success",  bgMix:{ over:"surface", amount:0.12 }, target:4.5 },
    { id:"badge-warning",        label:"Warning badge on its tint", fg:"warning",  bgMix:{ over:"surface", amount:0.12 }, target:4.5 },
    { id:"badge-danger",         label:"Danger badge on its tint",  fg:"danger",   bgMix:{ over:"surface", amount:0.12 }, target:4.5 },
    { id:"on-primary-on-hover",  label:"On primary on hover",     fg:"on-primary", bg:"primary-hover", target:4.5 },
    { id:"hairline-on-canvas",   label:"Hairline on canvas",      fg:"hairline",   bg:"canvas",  target:3, informational:"decorative — exempt" },
    { id:"disabled-on-surface-2",label:"Disabled text on surface-2", fg:"ink-muted", bg:"surface-2", target:4.5, informational:"disabled — exempt" }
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
  /* sRGB mix (badge tints are color-mix in the browser; this matches the
     rendered result closely enough to judge, and exactly for greys). */
  function mixHex(a, b, t) {
    var ra = hexToRgb(a), rb = hexToRgb(b);
    if (!ra || !rb) return normalizeHex(b) || "#000000";
    return rgbToHex(ra[0] * t + rb[0] * (1 - t), ra[1] * t + rb[1] * (1 - t), ra[2] * t + rb[2] * (1 - t));
  }

  /* ---------- OKLCH (Ottosson) ---------- */
  function srgbToLinear(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function linearToSrgb(c) {
    var v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(Math.max(c, 0), 1 / 2.4) - 0.055;
    return v * 255;
  }
  function hexToOklch(hex) {
    var rgb = hexToRgb(hex);
    if (!rgb) return null;
    var r = srgbToLinear(rgb[0]), g = srgbToLinear(rgb[1]), b = srgbToLinear(rgb[2]);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    var L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
    var A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    var B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    var C = Math.hypot(A, B);
    var H = Math.atan2(B, A) * 180 / Math.PI;
    if (H < 0) H += 360;
    return { l: L, c: C, h: C < 0.0005 ? 0 : H };
  }
  function oklchToLinear(L, C, H) {
    var a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180);
    var l = L + 0.3963377774 * a + 0.2158037573 * b;
    var m = L - 0.1055613458 * a - 0.0638541728 * b;
    var s = L - 0.0894841775 * a - 1.2914855480 * b;
    l = l * l * l; m = m * m * m; s = s * s * s;
    return [
       4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    ];
  }
  function inGamut(lin) {
    return lin.every(function (v) { return v >= -0.0001 && v <= 1.0001; });
  }
  /* Gamut-map by reducing chroma at constant L/H — hue never drifts. */
  function oklchToHex(L, C, H) {
    L = Math.max(0, Math.min(1, L)); C = Math.max(0, C);
    var lin = oklchToLinear(L, C, H);
    if (!inGamut(lin)) {
      var lo = 0, hi = C;
      for (var i = 0; i < 24; i++) {
        var mid = (lo + hi) / 2;
        if (inGamut(oklchToLinear(L, mid, H))) lo = mid; else hi = mid;
      }
      lin = oklchToLinear(L, lo, H);
    }
    return rgbToHex(linearToSrgb(lin[0]), linearToSrgb(lin[1]), linearToSrgb(lin[2]));
  }
  function formatOklch(hex) {
    var o = hexToOklch(hex);
    if (!o) return "";
    return "oklch(" + Math.round(o.l * 100) + "% " + o.c.toFixed(3) + " " + Math.round(o.h) + ")";
  }
  function shiftLightness(hex, delta) {
    var o = hexToOklch(hex);
    if (!o) return normalizeHex(hex);
    return oklchToHex(o.l + delta, o.c, o.h);
  }

  /* ---------- derived tokens ---------- */
  function deriveTokens(tokens, mode) {
    var out = {};
    TOKEN_ORDER.forEach(function (k) { out[k] = tokens[k]; });
    out.focus = normalizeHex(tokens.primary) || tokens.primary;
    out["primary-hover"] = shiftLightness(tokens.primary, mode === "dark" ? HOVER_DELTA : -HOVER_DELTA);
    return out;
  }
  function derivedChanged(tokens, mode) {
    var eff = deriveTokens(tokens, mode), base = DEFAULTS[mode] || DEFAULTS.light;
    return DERIVED.filter(function (k) { return normalizeHex(eff[k]) !== normalizeHex(base[k]); });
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

  /* ---------- APCA Lc (W3 0.1.9 constants; signed, polarity-aware) ---------- */
  function apcaY(hex) {
    var rgb = hexToRgb(hex);
    if (!rgb) return 0;
    var r = Math.pow(rgb[0] / 255, 2.4), g = Math.pow(rgb[1] / 255, 2.4), b = Math.pow(rgb[2] / 255, 2.4);
    return 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
  }
  function apcaLc(fgHex, bgHex) {
    var yTxt = apcaY(fgHex), yBg = apcaY(bgHex);
    /* soft black clamp */
    if (yTxt < 0.022) yTxt += Math.pow(0.022 - yTxt, 1.414);
    if (yBg < 0.022) yBg += Math.pow(0.022 - yBg, 1.414);
    if (Math.abs(yBg - yTxt) < 0.0005) return 0;
    var sapc, lc;
    if (yBg > yTxt) { /* dark text on light ground */
      sapc = (Math.pow(yBg, 0.56) - Math.pow(yTxt, 0.57)) * 1.14;
      lc = sapc < 0.1 ? 0 : sapc - 0.027;
    } else {          /* light text on dark ground */
      sapc = (Math.pow(yBg, 0.65) - Math.pow(yTxt, 0.62)) * 1.14;
      lc = sapc > -0.1 ? 0 : sapc + 0.027;
    }
    return lc * 100;
  }

  function pairColors(p, tokens) {
    var fg = tokens[p.fg];
    var bg = p.bgMix ? mixHex(tokens[p.fg], tokens[p.bgMix.over], p.bgMix.amount) : tokens[p.bg];
    return { fgHex: fg, bgHex: bg, bgLabel: p.bgMix ? p.fg + " 12% on " + p.bgMix.over : p.bg };
  }
  function evaluatePairs(tokens) {
    return PAIRS.map(function (p) {
      var c = pairColors(p, tokens);
      var ratio = contrast(c.fgHex, c.bgHex);
      var pass = ratio >= p.target;
      return { id: p.id, label: p.label, fg: p.fg, bg: p.bg || null, bgLabel: c.bgLabel,
        target: p.target, fgHex: c.fgHex, bgHex: c.bgHex, ratio: ratio,
        apca: apcaLc(c.fgHex, c.bgHex),
        informational: p.informational || null, nonText: !!p.nonText,
        pass: pass,
        grade: p.informational ? p.informational
          : ratio >= 7 ? "AAA" : pass ? "AA pass" : "Fails AA" };
    });
  }
  function judgedPairs(pairs) { return pairs.filter(function (p) { return !p.informational; }); }

  /* Nudge a foreground hex to its target by OKLCH lightness only — hue and
     chroma locked (chroma yields only to the sRGB gamut wall). Scans the
     full lightness range for the passing value nearest the original, then
     refines, so the correction is the smallest perceptual step that
     passes. An impossible target reports plainly instead of drifting hue. */
  function nudgeToAA(fgHex, bgHex, target) {
    var fg = normalizeHex(fgHex), bg = normalizeHex(bgHex);
    if (!fg || !bg) return { ok: false, reason: "Not a hex colour.", hex: fgHex, ratio: 0, steps: 0 };
    var start = contrast(fg, bg);
    if (start >= target) return { ok: true, hex: fg, ratio: start, steps: 0, already: true,
      apca: apcaLc(fg, bg), fromApca: apcaLc(fg, bg) };
    var o = hexToOklch(fg);
    var best = null;
    for (var i = 0; i <= 500; i++) {
      var L = i / 500;
      var cand = oklchToHex(L, o.c, o.h);
      if (contrast(cand, bg) >= target) {
        var dist = Math.abs(L - o.l);
        if (!best || dist < best.dist) best = { L: L, dist: dist };
      }
    }
    if (!best) return { ok: false, hex: fg, ratio: start, steps: 0,
      reason: "Cannot reach the target by lightness alone. Change the hue or the background." };
    /* refine toward the original lightness in fine steps */
    var dir = best.L < o.l ? 1 : -1, L2 = best.L;
    for (var s = 0; s < 40; s++) {
      var next = L2 + dir * 0.0005;
      if (contrast(oklchToHex(next, o.c, o.h), bg) >= target) L2 = next; else break;
    }
    var hex = oklchToHex(L2, o.c, o.h);
    return { ok: true, hex: hex, ratio: contrast(hex, bg),
      steps: Math.round(Math.abs(L2 - o.l) / 0.01),
      deltaL: L2 - o.l, apca: apcaLc(hex, bg), fromApca: apcaLc(fg, bg) };
  }

  /* ---------- diff: decisions, not derived values ---------- */
  function diffAllTokens(tokens, mode) {
    var base = DEFAULTS[mode] || DEFAULTS.light, out = [];
    TOKEN_ORDER.forEach(function (k) {
      if (normalizeHex(tokens[k]) !== normalizeHex(base[k])) out.push(k);
    });
    return out;
  }
  function diffTokens(tokens, mode) {
    return diffAllTokens(tokens, mode).filter(function (k) { return DERIVED.indexOf(k) === -1; });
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
  function tokensToCSS(t, geo, mode) {
    var r = radiusScale(geo.radius);
    var sign = mode === "dark" ? "+" : "-";
    var lines = TOKEN_ORDER.map(function (k) {
      if (k === "primary-hover")
        return "  --primary-hover: " + t[k] + "; /* oklch(from var(--primary) calc(l " + sign + " 0.08) c h) */";
      if (k === "focus")
        return "  --focus: " + t[k] + "; /* follows --primary */";
      return "  --" + k + ": " + t[k] + "; /* " + formatOklch(t[k]) + " */";
    });
    lines.push("  --radius-sm: " + r.sm + "px;", "  --radius: " + r.md + "px;",
      "  --radius-lg: " + r.lg + "px;", "  --space: " + geo.space + "px;",
      "  --type-ratio: " + Number(geo.ratio).toFixed(2) + ";");
    return ":root {\n" + lines.join("\n") + "\n}";
  }
  function tokensToJSON(t, geo, mode) {
    var color = {};
    TOKEN_ORDER.forEach(function (k) { color[k] = t[k]; });
    return JSON.stringify({ name: "Marlowe", version: VERSION, mode: mode, color: color,
      derived: { "primary-hover": "oklch(from primary, l " + (mode === "dark" ? "+" : "-") + " 0.08)", focus: "primary" },
      radius: radiusScale(geo.radius), spacing: { unit: Number(geo.space) },
      type: { ratio: Number(Number(geo.ratio).toFixed(2)), base: 16 } }, null, 2);
  }
  function tokensToYAML(t, geo, mode) {
    var r = radiusScale(geo.radius);
    var lines = ["name: Marlowe", "version: " + VERSION, "mode: " + mode, "colors:"];
    TOKEN_ORDER.forEach(function (k) {
      lines.push("  " + k + ": \"" + t[k] + "\"" +
        (DERIVED.indexOf(k) !== -1 ? "  # derived from primary" : ""));
    });
    lines.push("rounded: { sm: \"" + r.sm + "px\", md: \"" + r.md + "px\", lg: \"" + r.lg + "px\" }");
    lines.push("spacing: { unit: \"" + geo.space + "px\" }");
    lines.push("typography: { ratio: " + Number(geo.ratio).toFixed(2) + ", base: \"16px\" }");
    return lines.join("\n");
  }
  /* DTCG 2025.10: $value/$type, structured OKLCH colour objects with hex
     fallback, dimension objects. Derived tokens carry their formula in
     $description so a consumer can re-derive instead of freezing a hex. */
  function tokensToDTCG(t, geo, mode) {
    var r = radiusScale(geo.radius);
    var color = {};
    TOKEN_ORDER.forEach(function (k) {
      var o = hexToOklch(t[k]);
      var entry = { "$type": "color",
        "$value": { colorSpace: "oklch",
          components: [Number(o.l.toFixed(4)), Number(o.c.toFixed(4)), Number(o.h.toFixed(2))],
          hex: t[k] } };
      if (k === "primary-hover")
        entry["$description"] = "Derived: oklch(from primary, l " + (mode === "dark" ? "+" : "-") + " 0.08)";
      if (k === "focus") entry["$description"] = "Derived: follows primary";
      color[k] = entry;
    });
    function dim(v) { return { "$type": "dimension", "$value": { value: Number(v), unit: "px" } }; }
    return JSON.stringify({
      "$schema": "https://www.designtokens.org/schemas/2025.10/format.json",
      name: "Marlowe", version: VERSION, mode: mode,
      color: color,
      radius: { sm: dim(r.sm), md: dim(r.md), lg: dim(r.lg) },
      spacing: { unit: dim(geo.space) },
      typography: { ratio: { "$type": "number", "$value": Number(Number(geo.ratio).toFixed(2)) },
                    base: dim(16) }
    }, null, 2);
  }

  /* ---------- URL config ----------
     ?c=light.comfortable.full.4.8.120;l-primary:0f5c4d,d-ink:f2ede3
     Conditions + geometry + per-mode decision diffs only (derived tokens
     re-derive on load; old links carrying them still decode). */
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

  /* ---------- component pure helpers ---------- */
  /* DD/MM/YYYY (AU order) -> ISO, or null. Real calendar dates only. */
  function parseDateDMY(d, m, y) {
    d = parseInt(d, 10); m = parseInt(m, 10); y = parseInt(y, 10);
    if (!isFinite(d) || !isFinite(m) || !isFinite(y)) return null;
    if (y < 1000 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return y + "-" + (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d;
  }
  function validateBooking(v) {
    var errors = {};
    if (!v.name || v.name.trim().length < 2) errors.name = "Add the name the booking is under.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email || "")) errors.email = "That email is missing a part. Check for an @ and a domain.";
    if (!v.room) errors.room = "Choose a room so we know what to hold.";
    if (!v.date) errors.date = v.datePartial
      ? "That date is not a real day. Use DD / MM / YYYY, for example 27 / 3 / 2027."
      : "Add a date as DD / MM / YYYY, for example 27 / 3 / 2027.";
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
    return [["caption", -1], ["body", 0], ["card title", 1], ["section", 2], ["display", 3], ["poster", 4]]
      .map(function (s) { return { name: s[0], step: s[1], px: Math.round(16 * Math.pow(ratio, s[1])) }; });
  }

  var api = { VERSION: VERSION, DEFAULTS: DEFAULTS, GEOMETRY_DEFAULTS: GEOMETRY_DEFAULTS,
    TOKEN_ORDER: TOKEN_ORDER, DERIVED: DERIVED, HOVER_DELTA: HOVER_DELTA,
    EDITABLE: EDITABLE, ACCENT_PRESETS: ACCENT_PRESETS, PAIRS: PAIRS,
    normalizeHex: normalizeHex, isValidHex: isValidHex, hexToRgb: hexToRgb, rgbToHex: rgbToHex,
    mixHex: mixHex, hexToOklch: hexToOklch, oklchToHex: oklchToHex, formatOklch: formatOklch,
    shiftLightness: shiftLightness, deriveTokens: deriveTokens, derivedChanged: derivedChanged,
    relLum: relLum, contrast: contrast, apcaLc: apcaLc,
    evaluatePairs: evaluatePairs, judgedPairs: judgedPairs, nudgeToAA: nudgeToAA,
    diffTokens: diffTokens, diffAllTokens: diffAllTokens, diffGeometry: diffGeometry,
    radiusScale: radiusScale, tokensToCSS: tokensToCSS, tokensToJSON: tokensToJSON,
    tokensToYAML: tokensToYAML, tokensToDTCG: tokensToDTCG,
    encodeConfig: encodeConfig, decodeConfig: decodeConfig,
    parseDateDMY: parseDateDMY, validateBooking: validateBooking,
    passwordScore: passwordScore, sortRows: sortRows, typeScale: typeScale };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.MarloweCore = api;
})(typeof window !== "undefined" ? window : globalThis);
