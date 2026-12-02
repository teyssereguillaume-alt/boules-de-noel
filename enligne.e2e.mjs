// Test du jeu en ligne (deux navigateurs : l'hôte joue Gégé, l'invité Dédé) et de la caméra à la souris.
// Usage : npm run build, puis node tests/enligne.e2e.mjs
//   - sans BASE_URL, le test lance lui-même le serveur (server/server.js) sur le port 8097 ;
//   - avec BASE_URL=https://mon-jeu.onrender.com/ il teste un serveur déjà en ligne.
// CHROME_PATH : navigateur à utiliser (sinon celui de Playwright).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocket } from 'ws';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let BASE_URL = process.env.BASE_URL;
let server = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (!BASE_URL) {
  const port = 8097;
  server = spawn(process.execPath, ['server/server.js'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  BASE_URL = `http://localhost:${port}/`;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(BASE_URL + 'health')).ok) break;
    } catch {
      /* pas encore prêt */
    }
    await sleep(200);
  }
}
if (!BASE_URL.endsWith('/')) BASE_URL += '/';

const failures = [];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures.push(m); };

// ---------------------------------------------------------------- serveur
const health = await fetch(BASE_URL + 'health').then((r) => r.text(), () => '');
ok(health.startsWith('ok'), 'le serveur répond (/health)');
const home = await fetch(BASE_URL).then((r) => r.text(), () => '');
ok(home.includes('Jouer en ligne'), 'le serveur distribue le jeu');

const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const open = async (name) => {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 450 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${name} pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('WebSocket')) errors.push(`${name}: ${m.text()}`); });
  await page.addInitScript(() => localStorage.setItem('bdn_settings_v1', JSON.stringify({ quality: 'low', mouseLock: false })));
  return { page, errors };
};
const A = await open('hôte'), B = await open('invité');
const host = A.page, guest = B.page;
const H = (fn, a) => host.evaluate(fn, a);
const V = (fn, a) => guest.evaluate(fn, a);
// attente en temps de jeu (chez l'hôte : c'est lui qui simule)
const waitH = async (ms) => { const t0 = await H(() => window.__game.time); await host.waitForFunction((t) => window.__game.time >= t, t0 + ms / 1000, { polling: 20, timeout: 240000 }); };
const until = async (page, fn, arg, ms = 30000) => page.waitForFunction(fn, arg, { polling: 30, timeout: ms }).then(() => true, () => false);
const shot = (page, n) => page.screenshot({ path: `tests/captures/${n}.png` });
const place = (id, x, y, z, facing = null) => H(([id, x, y, z, facing]) => {
  const p = window.__game.players[id - 1];
  p.pos.set(x, y, z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); p.grounded = false; p.stun = 0; p.squashT = 0;
  if (facing !== null) p.facing = facing;
}, [id, x, y, z, facing]);
const pos = (page, id) => page.evaluate((id) => window.__game.players[id - 1].pos.toArray(), id);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// touche maintenue pendant un temps de jeu donné (la simulation tourne chez l'hôte)
const hold = async (page, key, ms) => { await page.keyboard.down(key); await waitH(ms); await page.keyboard.up(key); };
const drag = async (page, dx, dy) => {
  await page.mouse.move(400, 225);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(400 + (dx * i) / 10, 225 + (dy * i) / 10);
  await page.mouse.up();
};

await Promise.all([host.goto(BASE_URL, { waitUntil: 'load' }), guest.goto(BASE_URL, { waitUntil: 'load' })]);
await Promise.all([until(host, () => window.__game && window.__game.state === 'title', null, 240000), until(guest, () => window.__game && window.__game.state === 'title', null, 240000)]);

// ---------------------------------------------------------------- création de la partie
await host.click('[data-action="online"]');
ok(await H(() => !document.querySelector('#screen-online').classList.contains('hidden')), 'écran « Jouer en ligne » accessible depuis le titre');
await host.click('#btn-host');
ok(await until(host, () => document.querySelector('.online-status .code')), 'l\'hôte crée une partie');
const code = await H(() => document.querySelector('.online-status .code').textContent);
console.log('   code de partie', code);
ok(/^[A-Z]{4}$/.test(code), 'code de partie à 4 lettres');
ok(await H((c) => document.querySelector('#net-badge').textContent.includes(c), code), 'bandeau « En ligne » avec le code');

await guest.click('[data-action="online"]');
await guest.fill('#online-code', code === 'ZZZZ' ? 'YYYY' : 'ZZZZ');
await guest.click('#btn-join');
ok(await until(guest, () => document.querySelector('.online-status').textContent.includes('Aucune partie')), 'code inconnu : message d\'erreur clair');
await guest.fill('#online-code', code.toLowerCase());
await guest.click('#btn-join');
ok(await until(guest, () => window.__game.state === 'guest'), 'l\'invité rejoint la partie avec le code');
ok(await until(host, () => window.__game.net.peer && document.querySelector('.online-status').textContent.includes('Dédé est connecté')), 'l\'hôte voit Dédé arriver');
ok(await H(() => !document.querySelector('#btn-online-new').classList.contains('hidden')), 'l\'hôte peut lancer la partie');
ok(await V(() => document.querySelector('#pcard-2 .pname small').textContent.includes('vous')), 'chez l\'invité, la carte de Dédé indique « vous »');

// un troisième joueur est refusé
const third = await new Promise((resolve) => {
  const ws = new WebSocket(BASE_URL.replace(/^http/, 'ws') + 'ws');
  ws.on('open', () => ws.send(JSON.stringify({ t: 'join', code })));
  ws.on('message', (m) => { const d = JSON.parse(m); ws.close(); resolve(d); });
  ws.on('error', () => resolve(null));
  setTimeout(() => resolve(null), 5000);
});
ok(third && third.t === 'error' && third.msg.includes('complète'), 'partie complète : un troisième joueur est refusé');

// ---------------------------------------------------------------- lancement, dialogues
await host.click('#btn-online-new');
ok(await until(host, () => window.__game.state === 'playing' && !!window.__game.dialog), 'l\'hôte lance la partie (intro)');
ok(await until(guest, () => !!window.__game.replica.dialogLine && !document.querySelector('#dialogue').classList.contains('hidden')), 'l\'invité voit le même dialogue');
await guest.keyboard.press('Escape');
ok(await until(host, () => !window.__game.dialog, null, 30000), 'l\'invité peut passer les dialogues');
await waitH(1200);
await H(() => { window.__game.cam.auto = false; });
await V(() => { window.__game.cam.auto = false; window.__game.cam.yaw = 0; });

// ---------------------------------------------------------------- déplacements
await place(1, -2, 0, 12, Math.PI);
await place(2, 3, 0, 12, Math.PI);
await waitH(600);
const a0 = await pos(host, 1), b0 = await pos(host, 2);
await hold(guest, 'KeyW', 900);
await waitH(500);
const a1 = await pos(host, 1), b1 = await pos(host, 2);
console.log('   Dédé (hôte)', b0.map((v) => v.toFixed(2)).join(','), '→', b1.map((v) => v.toFixed(2)).join(','));
ok(b1[2] < b0[2] - 1.5, 'les touches de l\'invité font avancer Dédé chez l\'hôte');
ok(dist(a0, a1) < 0.3, '… sans toucher à Gégé');
await hold(host, 'ArrowUp', 800);
await waitH(500);
const a2 = await pos(host, 1), b2 = await pos(host, 2);
ok(a2[2] < a1[2] - 1 && dist(b1, b2) < 0.3, 'chez l\'hôte, toutes les touches pilotent Gégé (flèches comprises)');
await guest.waitForTimeout(800);
const ga = await pos(guest, 1), gb = await pos(guest, 2);
console.log('   écart affichage invité/hôte', dist(ga, a2).toFixed(3), dist(gb, b2).toFixed(3));
ok(dist(ga, a2) < 0.35 && dist(gb, b2) < 0.35, 'l\'invité voit les deux lutins à la bonne place');
ok(await V(() => window.__game.players[0].rig.root.position.distanceTo(window.__game.players[0].pos) < 0.5), 'les lutins sont dessinés chez l\'invité');
const objH = await H(() => document.querySelector('.obj-title').textContent);
ok(objH && (await V(() => document.querySelector('.obj-title').textContent)) === objH, 'même objectif affiché des deux côtés');
await shot(host, 'el-01-hote'); await shot(guest, 'el-02-invite');

// ---------------------------------------------------------------- ramasser une boule (invité)
const orn = await H(() => { const g = window.__game; const o = g.ornaments.find((q) => q.state === 'free' && q.type === 'red'); return o ? [o.pos.x, o.pos.y, o.pos.z, o.saveId] : null; });
await place(2, orn[0], 0.2, orn[2] + 1.0, 0);
await place(1, orn[0] - 6, 0, orn[2] + 4);
await waitH(500);
ok(await until(guest, () => { const e = document.querySelectorAll('#world-layer .prompt')[1]; return e && !e.classList.contains('hidden') && e.textContent.includes('E'); }, null, 8000), 'l\'invité voit l\'indication « E Ramasser » au-dessus de Dédé');
await guest.keyboard.press('KeyE');
ok(await until(host, (id) => { const c = window.__game.players[1].carrying; return c && c.saveId === id; }, orn[3], 8000), 'l\'invité ramasse une boule (E)');
ok(await until(guest, () => !document.querySelector('#pcard-2 .pcarry').textContent.includes('mains vides'), null, 8000), 'la carte de Dédé chez l\'invité indique ce qu\'il porte');
ok(await until(guest, (o) => { const g = window.__game; const ob = g.ornaments.find((q) => q.saveId === o[3]); return ob && ob.mesh.position.distanceTo(g.players[1].pos) < 2.5; }, orn, 8000), 'la boule suit Dédé chez l\'invité');

// ---------------------------------------------------------------- événements, bulles, sons
await H(() => { const g = window.__game; g.ui.toast('Test réseau 123'); g.comic(g.players[0].pos.clone(), 'PAF !'); g.ui.bubble('p1', () => g.players[0].pos, 'Coucou Dédé !', 'gege', 4); g.effects.sparkleBurst(g.players[0].pos.clone()); });
ok(await until(guest, () => document.querySelector('#toast').textContent.includes('Test réseau 123')), 'messages à l\'écran transmis à l\'invité');
ok(await until(guest, () => Array.from(document.querySelectorAll('#world-layer .comic')).some((e) => e.textContent.includes('PAF'))), 'onomatopées transmises');
ok(await until(guest, () => window.__game.ui.bubbles.has('p1')), 'bulles de dialogue transmises');

// ---------------------------------------------------------------- caméra souris (invité)
const y0 = await V(() => window.__game.cam.yaw);
await drag(guest, 220, 0);
const y1 = await V(() => window.__game.cam.yaw);
console.log('   lacet caméra invité', y0.toFixed(2), '→', y1.toFixed(2));
ok(y1 < y0 - 0.4, 'l\'invité tourne sa caméra à la souris');
const p0 = await V(() => window.__game.cam.pitchOffset);
await drag(guest, 0, 80);
ok((await V(() => window.__game.cam.pitchOffset)) > p0 + 0.1, 'souris verticale : la caméra plonge');
ok(await until(host, (y) => window.__game.replica.remote && Math.abs(window.__game.replica.remote.yaw - y) < 0.05, y1), 'l\'hôte reçoit l\'orientation de la caméra de l\'invité');
const yawNow = await V(() => window.__game.cam.yaw);
const c0 = await pos(host, 2);
await hold(guest, 'KeyW', 900);
await waitH(400);
const c1 = await pos(host, 2);
const dx = c1[0] - c0[0], dz = c1[2] - c0[2], len = Math.hypot(dx, dz);
const dot = (dx * -Math.sin(yawNow) + dz * -Math.cos(yawNow)) / (len || 1);
console.log('   déplacement', dx.toFixed(2), dz.toFixed(2), 'alignement', dot.toFixed(2));
ok(len > 1 && dot > 0.85, 'Dédé avance dans la direction de la caméra de l\'invité');
await V(() => { window.__game.cam.pitchOffset = 0; });

// ---------------------------------------------------------------- pauses
await guest.keyboard.press('Escape');
ok(await until(guest, () => window.__game.guestMenu && !document.querySelector('#screen-pause').classList.contains('hidden')), 'l\'invité ouvre son menu (Échap)');
ok(await H(() => window.__game.state === 'playing'), '… sans mettre l\'hôte en pause');
await guest.click('#screen-pause [data-action="resume"]');
ok(await until(guest, () => !window.__game.guestMenu && document.querySelector('#screen-pause').classList.contains('hidden')), 'l\'invité reprend');
await host.keyboard.press('Escape');
ok(await until(guest, () => !document.querySelector('#warning').classList.contains('hidden') && document.querySelector('#warning').textContent.includes('pause')), 'l\'invité voit que l\'hôte a mis en pause');
await host.click('#screen-pause [data-action="resume"]');
ok(await until(guest, () => document.querySelector('#warning').classList.contains('hidden') || !document.querySelector('#warning').textContent.includes('pause')), 'reprise de l\'hôte');

// ---------------------------------------------------------------- changement de zone
await H(() => { const g = window.__game; if (g.players[1].carrying) { g.players[1].carrying.reset(); g.players[1].carrying = null; } g.missions.phase = 'factory'; g.zones.travel('usine', g.zones.mods.usine.spawn, 0, 'Test de voyage'); });
ok(await until(guest, () => window.__game.zones.current === 'usine', null, 30000), 'l\'invité suit l\'hôte à l\'usine');
await until(host, () => window.__game.zones.current === 'usine' && !window.__game.zones.travelling, null, 30000);
await waitH(1500);
const pressH = await H(() => window.__game.zones.mods.usine.presses.map((p) => p.head.getWorldPosition(p.head.position.clone()).y));
await guest.waitForTimeout(150);
const pressG = await V(() => window.__game.zones.mods.usine.presses.map((p) => p.head.getWorldPosition(p.head.position.clone()).y));
console.log('   presses hôte', pressH.map((v) => v.toFixed(2)).join(' '), '| invité', pressG.map((v) => v.toFixed(2)).join(' '));
ok(pressH.every((v, i) => Math.abs(v - pressG[i]) < 1.2), 'les presses de l\'usine bougent en même temps chez l\'invité');
ok(await V(() => document.querySelector('.obj-title').textContent.length > 3 && window.__game.scene.fog && window.__game.zones.current === 'usine'), 'décor et ambiance de l\'usine chez l\'invité');
await shot(guest, 'el-03-usine-invite');

// ---------------------------------------------------------------- déconnexion / reconnexion
await guest.keyboard.press('Escape');
await until(guest, () => window.__game.guestMenu);
await guest.click('#screen-pause [data-action="menu"]');
ok(await until(guest, () => window.__game.state === 'title'), 'l\'invité quitte la partie (menu principal)');
ok(await until(host, () => !window.__game.net.peer && document.querySelector('#toast').textContent.includes('déconnecté')), 'l\'hôte est prévenu du départ de Dédé');
ok(await H(() => window.__game.input.allKeysFor === 0), 'Dédé repasse sur le clavier de l\'hôte (flèches)');
await guest.click('[data-action="online"]');
await guest.fill('#online-code', code);
await guest.click('#btn-join');
ok(await until(guest, () => window.__game.state === 'guest'), 'l\'invité peut revenir avec le même code');
ok(await until(guest, () => window.__game.zones.current === 'usine', null, 15000), '… et retrouve directement l\'usine');
await until(host, () => window.__game.net.peer);
const r0 = await pos(host, 2);
await hold(guest, 'ArrowUp', 800);
await waitH(400);
ok(dist(r0, await pos(host, 2)) > 1, 'après reconnexion, l\'invité pilote à nouveau Dédé');

// l'hôte ferme la partie
await host.keyboard.press('Escape');
await host.click('#screen-pause [data-action="menu"]');
await until(host, () => window.__game.state === 'title');
await host.click('[data-action="online"]');
await host.click('#btn-online-stop');
ok(await until(guest, () => window.__game.state === 'title' && document.querySelector('#toast').textContent.includes('hôte a quitté')), 'si l\'hôte ferme la partie, l\'invité revient au titre (prévenu)');
ok(await H(() => !window.__game.net.role && document.querySelector('#net-badge').classList.contains('hidden')), 'l\'hôte repasse en jeu local');

// ---------------------------------------------------------------- caméra souris en local
await host.click('#screen-online .back');
await host.click('[data-action="new"]');
await until(host, () => !!window.__game.dialog);
await host.keyboard.press('Escape');
await until(host, () => !window.__game.dialog && window.__game.state === 'playing');
await H(() => { const g = window.__game; g.cam.auto = true; g.cam.yaw = 0; g.cam.pitchOffset = 0; g.settings.mouseSens = 1; g.settings.invertY = false; });
await waitH(300);
const l0 = await H(() => window.__game.cam.yaw);
await drag(host, -200, 0);
const l1 = await H(() => ({ yaw: window.__game.cam.yaw, t: window.__game.cam.mouseT }));
ok(l1.yaw > l0 + 0.4, 'en local, la souris tourne la caméra');
ok(l1.t > 0.5, 'la caméra automatique se met en retrait après un mouvement de souris');
await waitH(600);
ok(Math.abs((await H(() => window.__game.cam.yaw)) - l1.yaw) < 0.05, '… et ne reprend pas la main tout de suite');
await H(() => { window.__game.settings.invertY = true; });
const q0 = await H(() => window.__game.cam.pitchOffset);
await drag(host, 0, 80);
ok((await H(() => window.__game.cam.pitchOffset)) < q0 - 0.1, 'option « inverser l\'axe vertical »');
await H(() => { window.__game.settings.invertY = false; window.__game.settings.mouseSens = 2; window.__game.cam.yaw = 0; });
await drag(host, -100, 0);
const fast = await H(() => window.__game.cam.yaw);
await H(() => { window.__game.settings.mouseSens = 0.5; window.__game.cam.yaw = 0; });
await drag(host, -100, 0);
const slow = await H(() => window.__game.cam.yaw);
ok(fast > slow * 3, 'réglage de sensibilité de la souris');
await host.keyboard.press('Escape');
await host.click('#screen-pause [data-action="options"]');
ok(await H(() => ['#opt-mouse', '#opt-invert', '#opt-lock'].every((q) => document.querySelector(q))), 'réglages souris dans les options');
await shot(host, 'el-04-options');

const errs = [...A.errors, ...B.errors];
ok(errs.length === 0, 'aucune erreur JavaScript' + (errs.length ? ' : ' + errs.slice(0, 4).join(' | ') : ''));
console.log(failures.length ? `\n${failures.length} échec(s)` : '\nTout est vert.');
await browser.close();
if (server) server.kill();
process.exit(failures.length ? 1 : 0);
