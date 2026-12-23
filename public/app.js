const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const pick = (list, not) => { const rest = list.filter((x) => x !== not); return rest[Math.floor(Math.random() * rest.length)]; };

// Problem draw
let drawn = PROBLEMS[0], stake = STAKES[0];
function showDraw() {
  $('d-title').textContent = drawn.title;
  $('d-brief').textContent = `${drawn.brief} ${drawn.type === 'Idea' ? 'No code: 5 minutes to think, 1 minute to pitch.' : drawn.mins + ' minutes to build.'}`;
  $('d-stake').textContent = stake + '.';
}
$('d-draw').onclick = () => { drawn = pick(PROBLEMS, drawn); stake = pick(STAKES, stake); showDraw(); };
$('d-take').onclick = () => { choose(drawn.title); $('f-stake').value = stake; };
showDraw();

// Form options
function showOwn() { const own = $('f-problem').value === OWN_TOPIC; $('f-own').hidden = $('f-own').disabled = !own; }
function choose(title) { $('f-problem').value = title; showOwn(); }
$('f-problem').onchange = showOwn;
$('own').onclick = () => choose(OWN_TOPIC);
$('f-problem').append(el('option', { textContent: 'Surprise me' }), el('option', { textContent: OWN_TOPIC }), ...PROBLEMS.map((p) => el('option', { textContent: p.title })));
$('f-stake').append(...STAKES.map((s) => el('option', { textContent: s })));

// Problem list
// "All" starts with a mix of 8: two of each type.
let filter = 'All', showAll = false;
const mix = PROBLEMS.filter((p) => PROBLEMS.filter((x) => x.type === p.type).indexOf(p) < 2);
function showList() {
  $('filters').replaceChildren(...['All', ...new Set(PROBLEMS.map((p) => p.type))].map((t) => {
    const b = el('button', { textContent: t, onclick: () => { filter = t; showList(); [...$('filters').children].find((x) => x.textContent === t).focus(); } });
    b.setAttribute('aria-pressed', t === filter);
    return b;
  }));
  $('more').hidden = filter !== 'All' || showAll;
  $('list').replaceChildren(...(filter === 'All' ? (showAll ? PROBLEMS : mix) : PROBLEMS.filter((p) => p.type === filter)).map((p) => {
    const take = el('a', { className: 'btn plain', href: '#join', textContent: 'Take it', onclick: () => choose(p.title) });
    take.setAttribute('aria-label', `Take it: ${p.title}`);
    return el('article', { className: 'prob' },
      el('div', { className: 'mins' }, String(p.mins), el('small', { textContent: p.type === 'Idea' ? 'min to think' : 'minutes' })),
      el('div', {}, el('h3', { textContent: p.title }), el('p', { className: 'judge', textContent: `Judge: ${p.who}` })),
      el('p', { textContent: p.brief }), take);
  }));
}
$('more').textContent = `Show all ${PROBLEMS.length} challenges`;
$('more').onclick = () => { showAll = true; showList(); $('list').children[mix.length].querySelector('a').focus({ preventScroll: true }); };
showList();

// Road to the boss: 2 wins per level, a loss takes one back
const LEVELS = ['College student', 'Working developer', 'Senior engineer', 'Startup founder', 'Famous engineer'];
function showRoad(rows) {
  const wins = rows.reduce((n, r) => Math.min(LEVELS.length * 2, Math.max(0, n + (r.winner === 'me' ? 1 : -1))), 0);
  $('levels').replaceChildren(...LEVELS.map((name, i) => {
    const got = Math.min(2, Math.max(0, wins - i * 2)), now = Math.floor(wins / 2) === i;
    const li = el('li', { className: got === 2 ? 'done' : now ? 'now' : '' }, el('strong', { textContent: name }), got === 2 ? 'Beaten' : now ? `I’m here: ${got} of 2 wins` : 'Locked');
    li.style.setProperty('--i', i);
    return li;
  }));
}
showRoad([]);

// Score
fetch('/api/results').then((r) => r.json()).then((rows) => {
  showRoad(rows);
  $('s-me').textContent = rows.filter((r) => r.winner === 'me').length;
  $('s-them').textContent = rows.filter((r) => r.winner === 'them').length;
  if (!rows.length) return $('results').append(el('li', { textContent: 'No matches yet. The first one could be yours.' }));
  $('results').append(...rows.slice().reverse().map((r) => el('li', {},
    el('span', {}, el('strong', { textContent: r.winner === 'me' ? `I beat ${r.name}` : `${r.name} beat me` }), ` on ${r.problem}`),
    r.video ? el('a', { href: r.video, textContent: 'Watch the match', rel: 'noopener' }) : '')));
}).catch(() => $('results').append(el('li', { textContent: 'The score could not load. Refresh to try again.' })));

// Sign-up
$('form').onsubmit = async (e) => {
  e.preventDefault();
  const button = e.target.querySelector('button');
  const body = Object.fromEntries(new FormData(e.target));
  body.consent = e.target.consent.checked;
  button.disabled = true;
  $('msg').textContent = 'Sending…';
  try {
    const r = await fetch('/api/challengers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const out = await r.json();
    if (!r.ok) throw new Error(out.error);
    e.target.reset();
    showOwn();
    $('msg').textContent = 'Challenge sent. I’ll message you to set the match.';
    makePoster({ them: body.name, me: 'The Challenger', title: body.problem === OWN_TOPIC ? body.topic : body.problem === 'Surprise me' ? 'Surprise challenge' : body.problem, stake: body.stake }).then((canvas) => {
      $('p-img').replaceChildren(canvas);
      $('p-save').onclick = () => sharePoster(canvas);
      $('poster').hidden = false;
      $('poster').scrollIntoView({ block: 'center' });
    });
  } catch (err) {
    $('msg').textContent = err instanceof TypeError || err instanceof SyntaxError ? 'That didn’t send. Check your connection and try again.' : err.message;
  }
  button.disabled = false;
};
