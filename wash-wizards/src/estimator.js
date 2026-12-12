// Pure logic for the Wash Wizards concept preview: ZIP routing, example estimate math, summary text.
// No DOM access here, so tests/unit.mjs can load it directly in Node.

export const PHONES = {
  CT: { state: 'CT', label: 'Call CT: 1-860-500-3311', display: '1-860-500-3311', href: 'tel:+18605003311' },
  MA: { state: 'MA', label: 'Call MA: 1-413-636-0020', display: '1-413-636-0020', href: 'tel:+14136360020' },
};
export const BINS = { included: 2, extra: 15, min: 2, max: 8 };
export const SIZE = { min: 1000, max: 5000, step: 250, def: 2000 };
export const DISCLAIMER = 'Rough estimate \u2014 final quote confirmed on site';
export const CREDIT = 'Concept preview by Leeph Studio';
export const BUSINESS = 'The Wash Wizards LLC';

// Service names come from thewashwizards.biz. Dollar figures are example estimate inputs only,
// except bins, which uses the one-time 2-bin price listed on their pricing page.
export const SERVICES = [
  { id: 'house', name: 'House soft wash', blurb: 'Vinyl, brick or stucco siding', lo: [150, 0.10], hi: [225, 0.14] },
  { id: 'roof', name: 'Roof soft wash', blurb: 'Algae, moss and lichen', lo: [250, 0.15], hi: [375, 0.22] },
  { id: 'driveway', name: 'Driveway cleaning', blurb: 'Concrete, asphalt or pavers', lo: [100, 0.03], hi: [150, 0.05] },
  { id: 'walks', name: 'Sidewalks & walkways', blurb: 'Concrete or stone paths', lo: [75, 0], hi: [150, 0] },
  { id: 'deck', name: 'Deck & patio', blurb: 'Wood, composite or concrete', lo: [125, 0.03], hi: [200, 0.05] },
  { id: 'fence', name: 'Fence washing', blurb: 'Wood, vinyl or metal', lo: [125, 0.03], hi: [225, 0.05] },
  { id: 'bins', name: 'Trash bin cleaning', blurb: '$65 for 2 bins, +$15 each extra', fixed: 65 },
  { id: 'commercial', name: 'Commercial exterior', blurb: 'Businesses, HOAs, complexes', quote: true },
  { id: 'snow', name: 'Commercial snow removal', blurb: 'From the first snowfall on', quote: true },
];
export const DEFAULT_SERVICES = ['house', 'driveway'];

const AREA = {
  empty: { tone: 'idle', title: 'Enter a ZIP to confirm coverage', body: 'Connecticut and Massachusetts ZIPs route to the right office line automatically.' },
  invalid: { tone: 'warn', title: 'Enter a 5-digit ZIP code', body: 'For example 06078 or 01085.' },
  ctCore: { tone: 'ok', title: 'Yes \u2014 Northern CT is covered', body: 'Close to the Suffield, CT home base. Hartford County and surrounding areas.' },
  ctOther: { tone: 'ok', title: 'Connecticut ZIP \u2014 call to confirm', body: 'Outside the usual Hartford County area. Call CT to check availability.' },
  maCore: { tone: 'ok', title: 'Yes \u2014 Western MA is covered', body: 'Close to the Westfield, MA location. Hampden County and surrounding areas.' },
  maOther: { tone: 'ok', title: 'Massachusetts ZIP \u2014 call to confirm', body: 'Outside the usual Hampden County area. Call MA to check availability.' },
  out: { tone: 'warn', title: 'Outside CT & MA', body: 'Call CT to ask about special commercial or regional jobs.' },
};

export function cleanZip(raw) { return String(raw == null ? '' : raw).replace(/\D/g, '').slice(0, 5); }

export function lookupZip(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return { status: 'empty', state: null, phone: PHONES.CT, ...AREA.empty };
  if (!/^\d{5}$/.test(s)) return { status: 'invalid', state: null, phone: PHONES.CT, ...AREA.invalid };
  const n = Number(s);
  if (n >= 6001 && n <= 6999) { const core = n <= 6199; return { status: core ? 'core' : 'state', state: 'CT', stateName: 'Connecticut', region: core ? 'Northern CT' : 'Connecticut', zip: s, phone: PHONES.CT, ...(core ? AREA.ctCore : AREA.ctOther) }; }
  if (n >= 1001 && n <= 2791) { const core = n <= 1399; return { status: core ? 'core' : 'state', state: 'MA', stateName: 'Massachusetts', region: core ? 'Western MA' : 'Massachusetts', zip: s, phone: PHONES.MA, ...(core ? AREA.maCore : AREA.maOther) }; }
  return { status: 'out', state: null, zip: s, phone: PHONES.CT, ...AREA.out };
}

export function otherPhone(phone) { return phone.state === 'MA' ? PHONES.CT : PHONES.MA; }

export function clampSize(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return SIZE.def;
  const c = Math.min(SIZE.max, Math.max(SIZE.min, n));
  return Math.round((c - SIZE.min) / SIZE.step) * SIZE.step + SIZE.min;
}

const down = (n) => Math.floor(n / 25) * 25;
const up = (n) => Math.ceil(n / 25) * 25;

export function clampBins(v) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(BINS.max, Math.max(BINS.min, n)) : BINS.included;
}

// opts.bins: how many trash bins (listed price: $65 covers 2, each extra bin adds $15).
export function estimate(ids, size, opts) {
  const sz = clampSize(size);
  const bins = clampBins(opts && opts.bins != null ? opts.bins : BINS.included);
  const want = new Set(Array.isArray(ids) ? ids : []);
  const lines = [];
  let lo = 0, hi = 0, priced = 0, quoted = 0;
  for (const s of SERVICES) {
    if (!want.has(s.id)) continue;
    if (s.quote) { quoted++; lines.push({ id: s.id, name: s.name, kind: 'quote', lo: 0, hi: 0 }); continue; }
    const fixed = s.fixed != null ? s.fixed + (s.id === 'bins' ? (bins - BINS.included) * BINS.extra : 0) : null;
    const l = fixed != null ? fixed : down(s.lo[0] + s.lo[1] * sz);
    const h = fixed != null ? fixed : up(s.hi[0] + s.hi[1] * sz);
    lo += l; hi += h; priced++;
    const line = { id: s.id, name: s.name, kind: fixed != null ? 'fixed' : 'range', lo: l, hi: h };
    if (s.id === 'bins') line.qty = bins;
    lines.push(line);
  }
  return { size: sz, lines, lo, hi, priced, quoted, empty: lines.length === 0 };
}

export function money(n) { return '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
export function sizeLabel(n) { return money(clampSize(n)).slice(1) + ' sq ft'; }
export function lineText(l) { return l.kind === 'quote' ? 'Quoted on site' : l.lo === l.hi ? money(l.lo) : money(l.lo) + ' \u2013 ' + money(l.hi); }
export function rangeText(e) { if (e.priced) return e.lo === e.hi ? money(e.lo) : money(e.lo) + ' \u2013 ' + money(e.hi); return e.quoted ? 'Quoted on site' : 'Pick a service'; }

export function areaLine(a) {
  if (a.state) return a.zip + ' (' + a.stateName + (a.status === 'core' ? ' \u2014 ' + a.region : '') + ')';
  if (a.status === 'out') return a.zip + ' (outside CT & MA)';
  return 'not entered';
}

export function summaryText(a, e) {
  const names = e.lines.map((l) => (l.qty ? l.name + ' (' + l.qty + ' bins)' : l.name));
  return [
    'Quote request \u2014 ' + BUSINESS,
    'ZIP: ' + areaLine(a),
    'Services: ' + (names.length ? names.join('; ') : 'none selected yet'),
    'Property size: about ' + sizeLabel(e.size),
    'Example estimate: ' + rangeText(e),
    DISCLAIMER + '.',
    a.phone.label,
    CREDIT,
  ].join('\n');
}

export function announcement(a, e) {
  const where = a.state ? a.stateName + ' ZIP, calls go to ' + a.phone.display : a.status === 'out' ? 'Outside CT and MA, call ' + a.phone.display : 'No ZIP yet';
  const price = e.priced ? 'Example estimate ' + (e.lo === e.hi ? money(e.lo) : money(e.lo) + ' to ' + money(e.hi)) : e.quoted ? 'Quoted on site' : 'No services selected';
  return where + '. ' + price + '.';
}
