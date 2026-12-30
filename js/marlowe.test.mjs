// Node tests for marlowe-core.js — run: node js/marlowe.test.mjs
import { createRequire } from "node:module";
const core = createRequire(import.meta.url)("./marlowe-core.js");

let pass = 0, fail = 0;
function ok(cond, name, extra = "") {
  if (cond) { pass++; console.log("  ok  " + name); }
  else { fail++; console.log("FAIL  " + name + (extra ? " — " + extra : "")); }
}
const near = (a, b, eps = 0.01) => Math.abs(a - b) <= eps;

console.log("contrast known values");
ok(near(core.contrast("#000000", "#ffffff"), 21), "black/white = 21", core.contrast("#000", "#fff"));
ok(near(core.contrast("#ffffff", "#ffffff"), 1), "white/white = 1");
ok(near(core.contrast("#0f5c4d", "#fafaf7"), core.contrast("#fafaf7", "#0f5c4d"), 1e-9), "symmetric");
ok(core.contrast("#767676", "#ffffff") >= 4.5 && core.contrast("#777777", "#ffffff") < 4.5,
  "#767676 passes AA on white, #777777 fails (WCAG boundary)");

console.log("defaults pass their own instrument");
for (const mode of ["light", "dark"]) {
  const pairs = core.evaluatePairs(core.DEFAULTS[mode]);
  ok(pairs.length === 8, mode + ": 8 pairs");
  for (const p of pairs) ok(p.pass, `${mode} ${p.id} ${p.ratio.toFixed(2)} >= ${p.target}`);
}

console.log("hex validation");
ok(core.normalizeHex("#0F5C4D") === "#0f5c4d", "uppercase normalises");
ok(core.normalizeHex("0f5") === "#00ff55", "3-digit expands");
ok(core.normalizeHex("#xyz") === null && core.normalizeHex("") === null &&
   core.normalizeHex("#12345") === null && core.normalizeHex(null) === null, "garbage rejected");

console.log("nudge to AA (bounded, hue preserved)");
{
  const n = core.nudgeToAA("#fafaf7", "#fafaf7", 4.5); // ink == canvas disaster
  ok(n.ok && core.contrast(n.hex, "#fafaf7") >= 4.5, "ink=canvas nudged to AA", JSON.stringify(n));
  ok(Math.abs(n.steps) <= 40, "within 40 steps", String(n.steps));
  const n2 = core.nudgeToAA("#8fb8ad", "#fafaf7", 4.5); // pale green
  const h0 = core.rgbToHsl(...core.hexToRgb("#8fb8ad"))[0];
  const h1 = core.rgbToHsl(...core.hexToRgb(n2.hex))[0];
  ok(n2.ok && Math.abs(h0 - h1) < 3, "hue preserved", `${h0.toFixed(1)} -> ${h1.toFixed(1)}`);
  const stuck = core.nudgeToAA("#808080", "#7f7f7f", 21); // impossible target
  ok(!stuck.ok && /lightness alone/.test(stuck.reason), "impossible target reported, not looped");
  const already = core.nudgeToAA("#000000", "#ffffff", 4.5);
  ok(already.ok && already.steps === 0, "already-passing is a no-op");
}

console.log("serializers");
{
  const geo = { radius: 4, space: 8, ratio: 1.2 };
  const css = core.tokensToCSS(core.DEFAULTS.light, geo);
  ok(css.includes("--primary: #0f5c4d;") && css.includes("--radius: 4px;") &&
     css.includes("--radius-lg: 6px;") && css.includes("--radius-sm: 2px;"), "CSS vars + radius scale 2/4/6");
  const yaml = core.tokensToYAML(core.DEFAULTS.light, geo, "light");
  ok(yaml.includes('primary: "#0f5c4d"') && !/skin|variant/i.test(yaml), "YAML has no skin field");
  const json = JSON.parse(core.tokensToJSON(core.DEFAULTS.dark, geo, "dark"));
  ok(json.color.primary === "#57c7a8" && json.type.ratio === 1.2, "JSON round-trips");
}

console.log("diff + URL config round-trip");
{
  const state = { mode: "dark", density: "compact", motion: "reduced", radius: 10, space: 6, ratio: 1.333,
    tokensByMode: { light: { ...core.DEFAULTS.light, primary: "#b3001b", focus: "#b3001b" },
                    dark: { ...core.DEFAULTS.dark, ink: "#ffffff" } } };
  ok(core.diffTokens(state.tokensByMode.light, "light").join() === "primary,focus", "diff names edited tokens");
  ok(core.diffGeometry(state).join() === "radius,space,ratio", "geometry diff");
  const enc = core.encodeConfig(state);
  const dec = core.decodeConfig(enc);
  ok(dec.mode === "dark" && dec.density === "compact" && dec.motion === "reduced" &&
     dec.radius === 10 && dec.space === 6 && near(dec.ratio, 1.33), "conditions survive", enc);
  ok(dec.tokensByMode.light.primary === "#b3001b" && dec.tokensByMode.dark.ink === "#ffffff" &&
     Object.keys(dec.tokensByMode.light).length === 2, "per-mode diffs survive");
  ok(core.decodeConfig("garbage") === null, "garbage config rejected");
  const clamped = core.decodeConfig("light.comfortable.full.99.99.999;l-primary:zzzzzz,l-ink:000000");
  ok(clamped.radius === 28 && clamped.space === 14 && clamped.ratio === 1.5 &&
     !clamped.tokensByMode.light.primary && clamped.tokensByMode.light.ink === "#000000",
     "out-of-range clamped, bad hex dropped");
}

console.log("component helpers");
ok(Object.keys(core.validateBooking({})).length === 5, "empty booking = 5 errors");
ok(core.passwordScore("") === 0 && core.passwordScore("Abcdefghij1!xyz") === 4, "password score bounds");
ok(core.typeScale(1.2).map(s => s.px).join() === "13,16,19,23,28", "type scale at 1.2");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
