// The Wash Wizards LLC concept preview: wires the page to the pure engine in ./estimator.js.
// Text is only ever set with textContent / attributes. No network calls, nothing is submitted anywhere.
import { SIZE, BINS, DEFAULT_SERVICES, BUSINESS, cleanZip, lookupZip, otherPhone, clampSize, clampBins, estimate, sizeLabel, lineText, rangeText, areaLine, summaryText, announcement } from './estimator.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const motionOK = () => window.matchMedia('(min-width:811px) and (prefers-reduced-motion:no-preference)').matches;
const replay = (el, cls) => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

const S = { area: lookupZip(''), ids: new Set(DEFAULT_SERVICES), size: SIZE.def, bins: BINS.included };
const est = () => estimate([...S.ids], S.size, { bins: S.bins });

const WORD = (a) => {
  if (a.status === 'empty') return 'Enter your ZIP';
  if (a.status === 'invalid') return 'Check the ZIP';
  if (a.status === 'out') return 'Outside our area';
  if (a.status === 'core') return 'In ' + a.state + ' service area';
  return a.stateName + ' \u00b7 call to confirm';
};

const live = $('#live');
let liveT = 0;
function say(msg, delay) { clearTimeout(liveT); liveT = setTimeout(() => { live.textContent = ''; live.textContent = msg; }, delay || 60); }

// ---------- ZIP coverage ----------
const zipIn = $('#zip'), status = $('#zstatus'), wiz = $('#wizbox');
function renderPhones(p) {
  const o = otherPhone(p);
  for (const a of $$('.js-main')) { a.href = p.href; a.textContent = 'Call ' + p.state + ' ' + p.display; }
  for (const a of $$('.js-other')) { a.href = o.href; a.textContent = o.state + ' ' + o.display; }
  for (const a of $$('.js-other-m')) { a.href = o.href; a.textContent = 'Call ' + o.state + ' ' + o.display; }
  for (const s of $$('.js-other-label')) s.textContent = o.state === 'MA' ? 'Massachusetts line' : 'Connecticut line';
  for (const a of $$('.js-orcall')) { a.href = p.href; a.textContent = 'Or call ' + p.state + ' ' + p.display; }
}
function renderArea(a, announce) {
  const prev = S.area; S.area = a;
  status.dataset.tone = a.tone;
  $('.w', status).textContent = WORD(a);
  $('.t', status).textContent = a.title;
  $('.s', status).textContent = a.body;
  const call = $('.call', status);
  call.href = a.phone.href;
  call.firstChild.textContent = 'Call ' + a.phone.state + ' ';
  $('span', call).textContent = a.phone.display;
  renderPhones(a.phone);
  if (prev.status !== a.status || prev.state !== a.state || prev.zip !== a.zip) {
    replay(status, 'reveal');
    if (a.tone === 'ok') { replay(status, 'rinse'); replay(wiz, 'zap'); }
    if (prev.phone.state !== a.phone.state) replay($('.hd .js-main'), 'swap');
  }
  renderEstimate(false);
  if (announce) say(announcement(a, est()));
}
zipIn.addEventListener('input', () => {
  const v = cleanZip(zipIn.value);
  if (v !== zipIn.value) zipIn.value = v;
  if (v.length === 5) renderArea(lookupZip(v), true);
  else if (S.area.status !== 'empty' && S.area.status !== 'invalid') renderArea(lookupZip(''), false);
  else if (!v.length) renderArea(lookupZip(''), false);
});
$('#zipform').addEventListener('submit', (ev) => { ev.preventDefault(); renderArea(lookupZip(zipIn.value), true); });

// ---------- estimator ----------
const big = $('#big'), lines = $('#lines'), sizeIn = $('#size'), sizeVal = $('#sizeval'), binrow = $('#binrow');
let lastMode = 'range', lastIds = '';
function li(name, value, cls) {
  const el = document.createElement('li');
  if (cls) el.className = cls;
  const a = document.createElement('span'); a.textContent = name;
  const b = document.createElement('b'); b.textContent = value;
  el.append(a, b); return el;
}
function renderEstimate(discrete) {
  const e = est();
  const txt = rangeText(e);
  big.textContent = txt;
  big.classList.toggle('sm', txt.length > 13);
  const mode = e.priced ? (e.lo === e.hi ? 'fixed' : 'range') : e.quoted ? 'quote' : 'none';
  if (discrete && motionOK()) replay(big, 'settle');
  lastMode = mode;
  const before = new Set(lastIds.split(',').filter(Boolean));
  const rows = e.lines.map((l) => li(l.qty ? l.name + ' \u00b7 ' + l.qty + ' bins' : l.name, lineText(l), discrete && !before.has(l.id) ? 'new' : ''));
  rows.push(li('Property size', sizeLabel(e.size), 'szl'));
  lines.replaceChildren(...rows);
  lastIds = e.lines.map((l) => l.id).join(',');
  sizeVal.textContent = sizeLabel(e.size);
  // print sheet
  $('#pqZip').textContent = areaLine(S.area);
  $('#pqSize').textContent = 'about ' + sizeLabel(e.size);
  $('#pqCall').textContent = S.area.phone.label;
  $('#pqRange').textContent = txt;
  const pr = e.lines.map((l) => { const tr = document.createElement('tr'); const a = document.createElement('td'); a.textContent = l.qty ? l.name + ' (' + l.qty + ' bins)' : l.name; const b = document.createElement('td'); b.textContent = lineText(l); tr.append(a, b); return tr; });
  if (!pr.length) { const tr = document.createElement('tr'); const a = document.createElement('td'); a.textContent = 'No services selected yet'; const b = document.createElement('td'); b.textContent = '\u2014'; tr.append(a, b); pr.push(tr); }
  $('#pqRows').replaceChildren(...pr);
  return e;
}
for (const chip of $$('.chip')) {
  chip.addEventListener('click', () => {
    const id = chip.dataset.service;
    const on = !S.ids.has(id);
    if (on) S.ids.add(id); else S.ids.delete(id);
    chip.classList.toggle('on', on);
    chip.setAttribute('aria-pressed', String(on));
    if (id === 'bins') binrow.hidden = !on;
    const e = renderEstimate(true);
    if (motionOK()) replay($('.out .bub'), 'nudge');
    say(announcement(S.area, e));
  });
}
function renderBins() {
  $('#bincount').textContent = S.bins + ' bins';
  $('#binminus').disabled = S.bins <= BINS.min;
  $('#binplus').disabled = S.bins >= BINS.max;
}
$('#binminus').addEventListener('click', () => { S.bins = clampBins(S.bins - 1); renderBins(); say(announcement(S.area, renderEstimate(true))); });
$('#binplus').addEventListener('click', () => { S.bins = clampBins(S.bins + 1); renderBins(); say(announcement(S.area, renderEstimate(true))); });
function onSize() {
  S.size = clampSize(sizeIn.value);
  const pct = ((S.size - SIZE.min) / (SIZE.max - SIZE.min)) * 100;
  sizeIn.style.setProperty('--pct', pct + '%');
  sizeIn.setAttribute('aria-valuetext', sizeLabel(S.size));
  say(announcement(S.area, renderEstimate(false)), 500);
}
sizeIn.addEventListener('input', onSize);

// ---------- copy + request ----------
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (err) {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } ta.remove(); return ok;
  }
}
function wireCopy(btn) {
  let t = 0;
  btn.addEventListener('click', async () => {
    const ok = await copyText(summaryText(S.area, est()));
    btn.textContent = ok ? 'Copied \u2713' : 'Copy failed \u2014 select the text instead';
    say(ok ? 'Summary copied. ' + announcement(S.area, est()) : 'Copy did not work in this browser.');
    clearTimeout(t); t = setTimeout(() => { btn.textContent = 'Copy summary'; }, 1800);
  });
}
wireCopy($('#copybtn')); wireCopy($('#reqcopy'));
const dlg = $('#req');
$('#reqbtn').addEventListener('click', () => {
  const text = summaryText(S.area, est());
  $('#reqsum').textContent = text;
  $('#reqmail').href = 'mailto:Contact@thewashwizards.biz?subject=' + encodeURIComponent('Quote request \u2014 ' + BUSINESS) + '&body=' + encodeURIComponent(text);
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
});
dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); });

// ---------- before / after ----------
const ba = $('#ba'), cmp = $('#cmp');
function setPos(v) { const n = Math.max(0, Math.min(100, Math.round(Number(v)))); cmp.value = String(n); ba.style.setProperty('--pos', n + '%'); cmp.setAttribute('aria-valuetext', n + '% after photo'); }
cmp.addEventListener('input', () => setPos(cmp.value));
cmp.addEventListener('keydown', (ev) => {
  const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[ev.key];
  if (step) { ev.preventDefault(); setPos(Number(cmp.value) + step); }
});

// ---------- first paint state (matches the static HTML, so nothing shifts) ----------
renderBins();
renderPhones(S.area.phone);
renderEstimate(false);
// Load settle (Fern v2.1) lasts at most --t-open + 4 staggers (~1.5 s); after that it is retired for good.
setTimeout(() => document.documentElement.classList.add('ww-done'), 1700);
window.addEventListener('beforeprint', () => renderEstimate(false));
