const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const net = require('node:net');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

const KEY = 'test-key-test-key-123';
const PORT = 45871;
const base = `http://127.0.0.1:${PORT}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'challenge-'));
let server;
before(async () => {
  server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, DATA_DIR: dir, ADMIN_KEY: KEY, TRUST_PROXY: '1', SITE_URL: 'https://example.com/' } });
  for (let i = 0; i < 50; i++) { try { await fetch(base + '/api/health'); return; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  throw new Error('server did not start');
});
after(() => { server.kill(); fs.rmSync(dir, { recursive: true, force: true }); });

let n = 0;
const person = (extra) => ({ name: 'Test', contact: `p${++n}@example.com`, city: 'Chennai', problem: 'The clinic queue', stake: 'x', consent: true, ...extra });
const send = (url, body, { method = 'POST', key, ip = `10.0.0.${++n}`, type = 'application/json' } = {}) =>
  fetch(base + url, { method, headers: { 'Content-Type': type, 'X-Forwarded-For': ip, ...(key && { 'x-admin-key': key }) }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
const list = async (what) => (await send('/api/' + what, undefined, { method: 'GET', key: KEY })).json();

test('sign-up saves a challenger and removes control characters', async () => {
  assert.equal((await send('/api/challengers', person({ name: ' A\u0000B\u202e ' }))).status, 201);
  assert.equal((await list('challengers')).at(-1).name, 'A B');
});
test('bad sign-ups are refused', async () => {
  for (const extra of [{ name: '' }, { contact: 'call me maybe ok' }, { consent: 'true' }, { problem: 'My own topic' }, { name: { a: 1 } }]) assert.equal((await send('/api/challengers', person(extra))).status, 400, JSON.stringify(extra));
  for (const raw of ['null', '[]', '{', '']) assert.equal((await send('/api/challengers', raw)).status, 400);
  assert.equal((await send('/api/challengers', '{}', { type: 'text/plain' })).status, 415);
  assert.equal((await send('/api/challengers', person({ trash: 'x'.repeat(30000) }))).status, 413);
});
test('bots that fill the hidden field are ignored', async () => {
  const before = (await list('challengers')).length;
  assert.equal((await send('/api/challengers', person({ website: 'spam' }))).status, 201);
  assert.equal((await list('challengers')).length, before);
});
test('one open challenge per contact, whatever the letter case', async () => {
  assert.equal((await send('/api/challengers', person({ contact: '@Same.Person' }))).status, 201);
  assert.equal((await send('/api/challengers', person({ contact: '@same.person' }))).status, 409);
});
test('sign-up limit is per visitor and cannot be dodged with a forged header', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await send('/api/challengers', person(), { ip: `9.9.9.${i}, 7.7.7.7` })).status, 201);
  assert.equal((await send('/api/challengers', person(), { ip: '1.2.3.4, 7.7.7.7' })).status, 429);
  assert.equal((await send('/api/challengers', person(), { ip: '8.8.8.8' })).status, 201);
});
test('private data needs the key, and guessing gets locked out', async () => {
  for (let i = 0; i < 20; i++) assert.equal((await send('/api/challengers', undefined, { method: 'GET', key: 'guess' + i, ip: '6.6.6.6' })).status, 401);
  assert.equal((await send('/api/challengers', undefined, { method: 'GET', key: KEY, ip: '6.6.6.6' })).status, 429);
  assert.equal((await send('/api/results', { name: 'A', problem: 'P', winner: 'me' })).status, 401);
});
test('results can be added and deleted, with safe links only', async () => {
  const row = { name: 'A', problem: 'P', winner: 'me' };
  for (const video of ['javascript:alert(1)', 'http://x.com', 'https://']) assert.equal((await send('/api/results', { ...row, video }, { key: KEY })).status, 400);
  assert.equal((await send('/api/results', { ...row, winner: 'x' }, { key: KEY })).status, 400);
  assert.equal((await send('/api/results', { ...row, video: 'https://youtu.be/x' }, { key: KEY })).status, 201);
  const [saved] = await list('results');
  assert.equal((await send('/api/results/' + saved.id, undefined, { method: 'DELETE', key: KEY })).status, 200);
  assert.equal((await send('/api/results/' + saved.id, undefined, { method: 'DELETE', key: KEY })).status, 404);
});
test('status changes and challenger deletion', async () => {
  const [c] = await list('challengers');
  assert.equal((await send('/api/status', { id: c.id, status: 'done' }, { key: KEY })).status, 200);
  assert.equal((await send('/api/status', { id: c.id, status: 'zzz' }, { key: KEY })).status, 400);
  assert.equal((await send('/api/challengers/' + c.id, undefined, { method: 'DELETE', key: KEY })).status, 200);
  assert.ok(!(await list('challengers')).some((x) => x.id === c.id));
});
test('simultaneous sign-ups are all kept', async () => {
  const before = (await list('challengers')).length;
  await Promise.all(Array.from({ length: 40 }, () => send('/api/challengers', person())));
  assert.equal((await list('challengers')).length, before + 40);
});
test('pages load with security headers, and strange addresses never leak files or crash', async () => {
  for (const p of ['/', '/match', '/admin']) {
    const r = await fetch(base + p);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
    assert.doesNotMatch(await r.text(), /\{\{|<script>/);
  }
  const raw = (target) => new Promise((resolve, reject) => {
    const s = net.connect(PORT, '127.0.0.1', () => s.write(`GET ${target} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`));
    let out = ''; s.on('data', (d) => { out += d; }).on('end', () => resolve(out)).on('error', reject);
  });
  for (const t of ['/../server.js', '/..%2fserver.js', '/..%5cserver.js', '/%00', '/a%00.html', '/%zz', '//', '/nope', 'http://[bad']) {
    const out = await raw(t);
    assert.match(out, /^HTTP\/1\.1 (400|404)/, t);
    assert.doesNotMatch(out, /createServer/);
  }
  assert.equal((await fetch(base + '/api/health')).status, 200);
});
test('every challenge is complete and unique', () => {
  global.window = global; require('../public/problems.js');
  assert.equal(new Set(PROBLEMS.map((p) => p.id)).size, PROBLEMS.length);
  assert.equal(new Set(PROBLEMS.map((p) => p.title)).size, PROBLEMS.length);
  for (const p of PROBLEMS) assert.ok(p.title.length <= 80 && p.brief && p.who && p.mins > 0 && p.checks.length === 3 && ['Build', 'Website', 'Fix', 'Idea'].includes(p.type), p.id);
  for (const s of STAKES) assert.ok(s.length <= 80);
});
