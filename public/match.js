const $ = (id) => document.getElementById(id);
for (const p of PROBLEMS) $('problem').add(new Option(`${p.type}: ${p.title} (${p.mins} min)`, p.id));
$('problem').add(new Option(OWN_TOPIC, 'own'), 0);
$('problem').selectedIndex = 1;
$('problem').onchange = () => { $('own').hidden = $('own').disabled = $('problem').value !== 'own'; };
$('kind').onchange = () => { $('mins').value = $('kind').value === 'Idea' ? 5 : 45; };
for (const s of STAKES) $('stake').add(new Option(s));
// The match is saved so a refresh mid-recording does not lose the clock.
let m = null;
try { m = JSON.parse(localStorage.getItem('match')); } catch {}
if (!m || !m.them || !m.me || !m.done || !(m.left >= 0)) m = null;
const keep = () => { try { localStorage.setItem('match', JSON.stringify(m)); } catch {} };
const left = () => (m.endsAt ? Math.max(0, m.endsAt - Date.now()) : m.left);
function tick() {
  if (!m) return;
  if (m.endsAt && !left()) { m.endsAt = null; m.left = 0; keep(); }
  const s = Math.ceil(left() / 1000);
  $('clock').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  $('clock').className = s <= 60 ? 'low' : '';
  $('go').textContent = m.endsAt ? 'Pause' : s ? 'Start' : 'Time’s up';
  $('go').disabled = !s;
}
function show() {
  $('setup').hidden = !!m; $('live').hidden = !m;
  if (!m) return;
  const p = m.own || PROBLEMS.find((x) => x.id === m.problem) || PROBLEMS[0];
  $('title').textContent = p.title; $('stakeline').textContent = m.stake;
  for (const side of ['them', 'me']) {
    $('n-' + side).textContent = m[side];
    $('p-' + side).hidden = p.type !== 'Idea';
    $('p-' + side).textContent = `${m[side]}: 1 min pitch`;
    $('p-' + side).onclick = () => { m.left = 60000; m.endsAt = Date.now() + 60000; keep(); tick(); };
    $('c-' + side).replaceChildren(...p.checks.map((c, i) => {
      const label = document.createElement('label'), box = document.createElement('input');
      box.type = 'checkbox'; box.checked = !!m.done[side + i];
      box.onchange = () => { m.done[side + i] = box.checked; keep(); };
      label.append(box, c); return label;
    }));
  }
  tick();
}
$('setup').onsubmit = (e) => {
  e.preventDefault();
  const own = $('problem').value === 'own' ? { title: $('topic').value.trim() || OWN_TOPIC, type: $('kind').value, mins: Number($('mins').value), checks: $('kind').value === 'Idea' ? IDEA_CHECKS : BUILD_CHECKS } : null;
  const p = own || PROBLEMS.find((x) => x.id === $('problem').value);
  m = { them: $('them').value.trim() || 'Engineer', me: $('me').value.trim() || 'Me', problem: p.id, own, stake: $('stake').value, left: p.mins * 60000, endsAt: null, done: {} };
  keep(); show();
};
$('go').onclick = () => { if (m.endsAt) { m.left = left(); m.endsAt = null; } else m.endsAt = Date.now() + m.left; keep(); tick(); };

// Judging. Builds are blind (A and B in a random order); idea battles show names, because the judge saw both pitch.
const screens = ['ref', 'judge', 'count', 'win'];
const screen = (id) => { screens.forEach((s) => { $(s).hidden = s !== id; }); $('live').inert = !!id; };
const current = () => m.own || PROBLEMS.find((x) => x.id === m.problem) || PROBLEMS[0];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let audio;
function beep(freq, secs) {
  try {
    audio = audio || new AudioContext();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.5, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + secs);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + secs);
  } catch {}
}
$('tojudge').onclick = () => {
  if (m.endsAt) { m.left = left(); m.endsAt = null; }
  const blind = current().type !== 'Idea';
  if (!m.order) m.order = blind && Math.random() < 0.5 ? ['me', 'them'] : ['them', 'me'];
  m.judged = {}; keep(); tick();
  $('r-a').textContent = `A is ${m[m.order[0]]}`; $('r-b').textContent = `B is ${m[m.order[1]]}`;
  drawJudge(blind); screen(blind ? 'ref' : 'judge');
};
$('hide').onclick = () => screen('judge');
function drawJudge(blind) {
  $('j-q').textContent = blind ? 'Which one would you use tomorrow?' : 'Whose idea would you really use?';
  $('none').textContent = blind ? 'Neither one works' : 'Neither idea works';
  const buttons = [$('none')];
  // Two taps, so a slip of the finger never ruins the reveal.
  const arm = (b, text, go) => {
    buttons.push(b); b.textContent = text; b.dataset.text = text; b.dataset.armed = '';
    b.onclick = () => {
      if (b.dataset.armed) return go();
      buttons.forEach((x) => { x.dataset.armed = ''; if (x.dataset.text) x.textContent = x.dataset.text; });
      b.dataset.armed = '1'; b.textContent = 'Tap again to lock it in';
    };
  };
  $('opts').replaceChildren(...m.order.map((side, i) => {
    const name = blind ? 'AB'[i] : m[side], box = document.createElement('div'), h = document.createElement('h2'), b = document.createElement('button');
    box.className = blind ? 'opt' : 'opt ' + (side === 'me' ? 'me' : 'you');
    h.textContent = name; b.className = 'btn'; arm(b, `Pick ${name}`, () => reveal(side));
    box.append(h, ...current().checks.map((c, n) => {
      const label = document.createElement('label'), tick = document.createElement('input');
      tick.type = 'checkbox'; tick.onchange = () => { m.judged[side + n] = tick.checked; keep(); };
      label.append(tick, c); return label;
    }), b);
    return box;
  }));
  arm($('none'), $('none').textContent, () => reveal('draw'));
}
async function reveal(winner) {
  m.winner = winner; keep();
  screen('count');
  for (const n of [3, 2, 1]) { $('num').textContent = n; beep(110, 0.6); await wait(1000); }
  $('w-name').textContent = winner === 'draw' ? 'It’s a draw' : `${m[winner]} wins`;
  $('w-stake').textContent = winner === 'draw' ? 'Nobody won, so you both do the forfeit.' : m.stake + '.';
  $('win').className = 'full ' + (winner === 'draw' ? 'draw' : winner === 'me' ? 'me' : 'you');
  screen('win'); [262, 330, 392, 523].forEach((f) => beep(f, 1.6)); $('back').focus();
}
$('card').onclick = async () => sharePoster(await makePoster({ them: m.them, me: m.me, title: current().title, stake: m.stake, winner: m.winner }));
$('back').onclick = () => { m.order = null; keep(); screen(''); };
$('reset').onclick = () => { if (confirm('End this match and set up a new one?')) { m = null; try { localStorage.removeItem('match'); } catch {} show(); } };
setInterval(tick, 200); show();
