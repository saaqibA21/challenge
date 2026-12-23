const $ = (id) => document.getElementById(id);
const el = (t, p = {}, ...k) => { const n = Object.assign(document.createElement(t), p); n.append(...k); return n; };
let key = '';
async function call(url, method = 'GET', body) {
  const r = await fetch(url, { method, headers: { 'x-admin-key': key, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const out = await r.json(); if (!r.ok) throw new Error(out.error); return out;
}
// One request at a time, so a double click never saves twice.
let busy = false;
const run = async (fn, ok = '') => {
  if (busy) return;
  busy = true;
  try { await fn(); $('msg').textContent = ok; } catch (e) { $('msg').textContent = e instanceof TypeError ? 'The server could not be reached. Try again.' : e.message; }
  busy = false;
};
for (const p of PROBLEMS) $('problem').append(new Option(p.title));
async function refresh() {
  const [people, results] = await Promise.all([call('/api/challengers'), call('/api/results')]);
  $('login').hidden = true; $('panel').hidden = false;
  $('results').replaceChildren(...results.reverse().map((r) => el('div', { className: 'item' }, `${r.winner === 'me' ? 'Won against' : 'Lost to'} ${r.name}, ${r.problem} `,
    el('button', { className: 'btn plain', textContent: 'Delete', onclick: () => confirm(`Delete the result against ${r.name}?`) && run(async () => { await call('/api/results/' + r.id, 'DELETE'); await refresh(); }, 'Result deleted.') }))));
  if (!results.length) $('results').textContent = 'No results yet.';
  $('people').replaceChildren(...people.reverse().map((c) => {
    const s = el('select', { onchange: () => run(() => call('/api/status', 'POST', { id: c.id, status: s.value }), 'Status saved.') }, ...['new', 'booked', 'done', 'passed'].map((x) => new Option(x, x, false, x === c.status)));
    s.setAttribute('aria-label', `Status for ${c.name}`);
    return el('div', { className: 'item' }, el('strong', { textContent: `${c.name}, ${c.city}` }), el('p', { textContent: `Contact: ${c.contact}` }), el('p', { textContent: `${c.work || 'No job given'}. ${c.problem}. ${c.stake}.` }), c.topic ? el('p', { textContent: `Their topic (${c.kind === 'Build' ? 'build it' : 'pitch an idea'}): ${c.topic}` }) : '', c.trash ? el('p', { textContent: `“${c.trash}”` }) : '', s, ' ', el('button', { className: 'btn plain', textContent: 'Delete', onclick: () => confirm(`Delete ${c.name} and their contact details for good?`) && run(async () => { await call('/api/challengers/' + c.id, 'DELETE'); await refresh(); }, 'Challenger deleted.') }));
  }));
  if (!people.length) $('people').textContent = 'No challengers yet. Share the site link to get some.';
}
// Fill in the last match judged on this device.
try {
  const last = JSON.parse(localStorage.getItem('match'));
  if (last && ['me', 'them'].includes(last.winner)) {
    const f = $('result').elements;
    f.name.value = last.them; f.winner.value = last.winner;
    f.problem.value = last.own ? last.own.title : PROBLEMS.find((p) => p.id === last.problem).title;
  }
} catch {}
// Once saved, stop pre-filling it, so the same match is not counted twice.
function forgetMatch() {
  try { const last = JSON.parse(localStorage.getItem('match')); if (last) { delete last.winner; localStorage.setItem('match', JSON.stringify(last)); } } catch {}
}
$('login').onsubmit = (e) => { e.preventDefault(); key = $('key').value.trim(); run(refresh); };
$('result').onsubmit = (e) => { e.preventDefault(); run(async () => { await call('/api/results', 'POST', Object.fromEntries(new FormData(e.target))); forgetMatch(); e.target.reset(); await refresh(); }, 'Result added.'); };
