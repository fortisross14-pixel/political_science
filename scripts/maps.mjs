// Generates src/world/geometry.ts: real outlines for the country and the five playable states
// (from the public us-atlas data), the states' regions cut from those outlines around their main
// cities, where each town sits, and a stylized map of each town's districts.
// Usage: npx vite-node scripts/maps.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const topo = require('topojson-client');
const simp = require('topojson-simplify');
const { geoMercator, geoPath } = require('d3-geo');
const { Delaunay } = require('d3-delaunay');

const NAMES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
const CODE = Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [v, k]));

/** Where each state's regions are centered, and where each town is (lon, lat). Towns are fictional; their spots are plausible. */
const REGIONS = {
  NY: { 'ny-nyc': [-74.05, 40.66], 'ny-li': [-73.05, 40.83], 'ny-hudson': [-74.1, 41.55], 'ny-capital': [-73.85, 42.75], 'ny-central': [-76.0, 42.85], 'ny-west': [-78.4, 42.75], 'ny-north': [-74.9, 44.3] },
  OH: { 'oh-cleveland': [-81.6, 41.4], 'oh-columbus': [-83.0, 40.0], 'oh-cincinnati': [-84.45, 39.2], 'oh-toledo': [-83.8, 41.45], 'oh-dayton': [-84.2, 39.85], 'oh-appalachia': [-81.6, 39.5], 'oh-farm': [-83.6, 40.75] },
  GA: { 'ga-atlanta': [-84.45, 33.72], 'ga-suburbs': [-84.05, 34.0], 'ga-coast': [-81.5, 31.6], 'ga-east': [-82.2, 33.3], 'ga-middle': [-83.6, 32.75], 'ga-south': [-83.9, 31.2], 'ga-north': [-84.4, 34.7] },
  WA: { 'wa-sound': [-122.35, 47.65], 'wa-eastside': [-121.8, 47.6], 'wa-south': [-122.7, 46.6], 'wa-coast': [-123.8, 47.3], 'wa-central': [-120.4, 47.2], 'wa-east': [-117.8, 47.4] },
  VT: { 'vt-chittenden': [-73.15, 44.5], 'vt-central': [-72.45, 44.2], 'vt-kingdom': [-71.85, 44.7], 'vt-south': [-72.75, 42.95], 'vt-mountains': [-72.95, 43.65] },
};
const TOWNS = {
  'maple-hollow': [-73.78, 41.15], 'ashford-heights': [-73.45, 40.78], 'pine-notch': [-74.3, 44.0],
  millhaven: [-80.65, 41.1], oberfield: [-82.2, 41.29],
  oakmont: [-83.63, 32.84], 'twin-forks': [-84.5, 31.6],
  'port-sterling': [-122.33, 47.6], 'juniper-flats': [-122.0, 47.9],
  'granite-falls': [-72.58, 44.26], 'sugar-gap': [-72.69, 44.47],
};

const r1 = (x) => Math.round(x * 10) / 10;
const pathOf = (rings) => rings.map((ring) => 'M' + ring.map(([x, y]) => `${r1(x)},${r1(y)}`).join('L') + 'Z').join('');
const area = (ring) => ring.reduce((a, p, i) => { const q = ring[(i + 1) % ring.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
function centroid(rings) {
  const big = [...rings].sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0];
  let x = 0, y = 0, A = 0;
  big.forEach((p, i) => { const q = big[(i + 1) % big.length]; const c = p[0] * q[1] - q[0] * p[1]; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; A += c; });
  return [r1(x / (3 * A)), r1(y / (3 * A))];
}
/** Clip a (possibly concave) ring by a convex polygon: Sutherland–Hodgman. */
function clip(subject, clipPoly) {
  let out = subject;
  const sgn = Math.sign(area(clipPoly));
  for (let i = 0; i < clipPoly.length && out.length; i++) {
    const a = clipPoly[i], b = clipPoly[(i + 1) % clipPoly.length];
    const side = (p) => sgn * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    const input = out;
    out = [];
    for (let j = 0; j < input.length; j++) {
      const cur = input[j], prev = input[(j + input.length - 1) % input.length];
      const sc = side(cur), sp = side(prev);
      const cross = () => { const t = sp / (sp - sc); return [prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]; };
      if (sc >= 0) { if (sp < 0) out.push(cross()); out.push(cur); } else if (sp >= 0) out.push(cross());
    }
  }
  return out;
}
/** Projected outer rings of a feature (holes dropped: none matter at this scale). */
function rings(feature, project) {
  const g = feature.geometry;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polys.map((p) => p[0].map(project));
}

// ---- the country (already projected to 975 × 610 by us-atlas) ----
let usTopo = require('us-atlas/states-albers-10m.json');
usTopo = simp.simplify(simp.presimplify(usTopo), 0.6);
const usShapes = {};
for (const f of topo.feature(usTopo, usTopo.objects.states).features) {
  const code = CODE[f.properties.name];
  if (!code) continue;
  const rs = rings(f, (p) => p).filter((r) => Math.abs(area(r)) > 2 || f.properties.name === 'District of Columbia');
  usShapes[`us-${code.toLowerCase()}`] = { d: pathOf(rs), label: centroid(rs) };
}

// ---- the five states, their regions and towns ----
let geo = require('us-atlas/states-10m.json');
geo = simp.simplify(simp.presimplify(geo, simp.sphericalTriangleArea), 2e-7);
const features = topo.feature(geo, geo.objects.states).features;
const states = {};
for (const [code, sites] of Object.entries(REGIONS)) {
  const f = features.find((x) => x.properties.name === NAMES[code]);
  const W = 480;
  const proj = geoMercator().fitWidth(W - 20, f);
  const [[x0, y0], [x1, y1]] = geoPath(proj).bounds(f);
  const H = Math.ceil(y1 - y0 + 20);
  proj.translate([proj.translate()[0] - x0 + 10, proj.translate()[1] - y0 + 10]);
  const outline = rings(f, proj).filter((r) => Math.abs(area(r)) > 4);
  const ids = Object.keys(sites);
  const pts = ids.map((id) => proj(sites[id]));
  const vor = Delaunay.from(pts).voronoi([-50, -50, W + 50, H + 50]);
  const regions = {};
  ids.forEach((id, i) => {
    const cell = vor.cellPolygon(i).slice(0, -1);
    const parts = outline.map((ring) => clip(ring, cell)).filter((r) => r.length > 2 && Math.abs(area(r)) > 3);
    regions[id] = { d: pathOf(parts), label: centroid(parts) };
  });
  const towns = Object.fromEntries(Object.entries(TOWNS).filter(([, ll]) => geoContains(f, ll)).map(([id, ll]) => [id, proj(ll).map(r1)]));
  states[code] = { viewBox: `0 0 ${W} ${H}`, outline: pathOf(outline), regions, towns };
}
function geoContains(f, ll) {
  // Small helper: the d3 bounds test is enough to give each town to its state.
  const [[a, b], [c, d]] = require('d3-geo').geoBounds(f);
  return ll[0] >= a && ll[0] <= c && ll[1] >= b && ll[1] <= d && (require('d3-geo').geoContains(f, ll));
}

// ---- each town: a stylized outline cut into its districts ----
const { PLACES: places } = await import('../src/world/places.ts');
const towns = {};
for (const p of places) {
  let seed = [...p.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const W = 420, H = 300, cx = W / 2, cy = H / 2, R = 125;
  const outline = Array.from({ length: 36 }, (_, k) => {
    const t = (k / 36) * Math.PI * 2;
    const r = R * (1 + 0.1 * Math.sin(3 * t + rnd() * 6) + 0.06 * (rnd() - 0.5));
    return [cx + r * Math.cos(t) * 1.3, cy + r * Math.sin(t) * 0.95];
  });
  // Districts by weight: the biggest share the middle, the rest around it.
  const n = p.districts.length;
  const turn = rnd() * Math.PI * 2;
  const pts = p.districts.map((_, k) => {
    const rad = n === 1 ? 0 : k === 0 ? 0 : R * (0.55 + 0.1 * rnd());
    const ang = turn + ((k - 1) / Math.max(1, n - 1)) * Math.PI * 2;
    return [cx + rad * Math.cos(ang) * 1.3, cy + rad * Math.sin(ang) * 0.95];
  });
  const vor = Delaunay.from(pts).voronoi([0, 0, W, H]);
  const shapes = {};
  p.districts.forEach((d, i) => {
    const part = clip(outline, vor.cellPolygon(i).slice(0, -1));
    shapes[d.id] = { d: pathOf([part]), label: centroid([part]) };
  });
  towns[p.id] = { viewBox: `0 0 ${W} ${H}`, outline: pathOf([outline]), shapes };
}

const out = `// Generated by scripts/maps.mjs from the public us-atlas data — do not edit by hand.
export interface MapShape { d: string; label: [number, number] }
/** The country, 975 × 610, one shape per state and D.C. */
export const US_MAP: { viewBox: string; shapes: Record<string, MapShape> } = ${JSON.stringify({ viewBox: '0 0 975 610', shapes: usShapes })};
/** The five playable states: outline, regions and where each town sits. */
export const STATE_MAPS: Record<string, { viewBox: string; outline: string; regions: Record<string, MapShape>; towns: Record<string, [number, number]> }> = ${JSON.stringify(states)};
/** Each town: a stylized outline cut into its districts. */
export const TOWN_MAPS: Record<string, { viewBox: string; outline: string; shapes: Record<string, MapShape> }> = ${JSON.stringify(towns)};
`;
writeFileSync(new URL('../src/world/geometry.ts', import.meta.url), out);
console.log(`geometry.ts: ${(out.length / 1024).toFixed(0)} KB · ${Object.keys(usShapes).length} states · ${Object.keys(states).length} state maps · ${Object.keys(towns).length} towns`);
