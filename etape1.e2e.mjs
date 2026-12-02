// Test de bout en bout (navigateur headless). Usage :
//   npm i -D playwright && npx playwright install chromium
//   npm run build && npm run preview      (dans un autre terminal)
//   node tests/etape1.e2e.mjs
// Variables : BASE_URL (défaut http://localhost:4173), CHROME_PATH (navigateur à utiliser).
import { chromium } from 'playwright';
const BASE_URL = process.env.BASE_URL || 'http://localhost:4173/';
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
await page.addInitScript(() => localStorage.setItem('bdn_settings_v1', JSON.stringify({ quality: 'low' })));
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const log = (...a) => console.log(...a);
const ok = (cond, msg) => { log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) failures.push(msg); };
const failures = [];
const G = (fn, arg) => page.evaluate(fn, arg);
const realWait = (ms) => page.waitForTimeout(ms);
// attend un temps DE JEU (le rendu logiciel headless est lent, le jeu tourne au ralenti)
const wait = async (ms) => { const t0 = await page.evaluate(() => window.__game.time); await page.waitForFunction((t) => window.__game.time >= t || window.__game.state !== 'playing', t0 + ms / 1000, { polling: 30, timeout: 120000 }); };
const shot = (n) => page.screenshot({ path: `tests/captures/${n}.png` });

await page.goto(BASE_URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 120000 });
await page.click('[data-action="new"]');
await realWait(1000);
await wait(1500);
ok(await G(() => !!window.__game.dialog), 'intro dialogue running');
await page.keyboard.press('KeyE'); await wait(300); await page.keyboard.press('KeyE'); await wait(1200);
await shot('02-intro');
await page.keyboard.press('Escape');
await wait(800);
ok(await G(() => window.__game.missions.phase === 'collect' && !window.__game.dialog), 'phase collect after intro');
await G(() => { const g = window.__game; g.cam.auto = false; g.cam.yaw = 0; });
await wait(1500);
await shot('03-gameplay');

// --- déplacements simultanés
const before = await G(() => window.__game.players.map((p) => [p.pos.x, p.pos.z]));
await page.keyboard.down('KeyW'); await page.keyboard.down('ArrowRight');
await wait(1200);
await page.keyboard.up('KeyW'); await page.keyboard.up('ArrowRight');
await wait(400);
const after = await G(() => window.__game.players.map((p) => [p.pos.x, p.pos.z]));
log('move', JSON.stringify(before), JSON.stringify(after));
ok(after[0][1] < before[0][1] - 2, 'P1 avance (Z) vers -z');
ok(after[1][0] > before[1][0] + 2, 'P2 va à droite (flèche) vers +x');

// --- course
await G(() => { const p = window.__game.players[1]; p.pos.set(-3, 0, 20); p.prevPos.copy(p.pos); p.vel.set(0,0,0); });
await page.keyboard.down('ShiftRight'); await page.keyboard.down('ArrowDown');
await wait(600);
const runSpeed = await G(() => Math.hypot(window.__game.players[1].vel.x, window.__game.players[1].vel.z));
await page.keyboard.up('ArrowDown'); await page.keyboard.up('ShiftRight');
log('dede run speed', runSpeed.toFixed(2));
ok(runSpeed > 7, 'Dédé court (Maj droit)');

// --- sauts : hauteur max de chacun
const jumpTest = async (id, key) => {
  await G((id) => { const p = window.__game.players[id - 1]; p.pos.set(id === 1 ? 6 : 9, 0, 18); p.prevPos.copy(p.pos); p.vel.set(0,0,0); window.__maxY = 0; window.__track = setInterval(() => { window.__maxY = Math.max(window.__maxY, window.__game.players[id - 1].pos.y); }, 5); }, id);
  await wait(200);
  await page.keyboard.down(key); await wait(700); await page.keyboard.up(key);
  await wait(600);
  return G(() => { clearInterval(window.__track); return window.__maxY; });
};
const jg = await jumpTest(1, 'Space');
const jd = await jumpTest(2, 'Enter');
log('jump heights gege', jg.toFixed(2), 'dede', jd.toFixed(2));
ok(jg > 1.2 && jg < 1.7, 'Gégé saute ~1,4 m');
ok(jd > 2.3 && jd < 3.0, 'Dédé saute ~2,6 m');

// --- collisions : foncer dans la maison rouge (A : x de -21 à -13, z de -7.5 à -0.5)
await G(() => { const g = window.__game; const p = g.players[0]; p.pos.set(-11, 0, -4); p.prevPos.copy(p.pos); p.vel.set(0,0,0); const q = g.players[1]; q.pos.set(-9, 0, -2); q.prevPos.copy(q.pos); });
await page.keyboard.down('KeyA'); await wait(1500); await page.keyboard.up('KeyA');
const px = await G(() => window.__game.players[0].pos.x);
log('gege x after pushing into house A', px.toFixed(2));
ok(px > -13.6 && px < -12.3, 'Gégé bloqué par le mur de la maison');
// Le tronc du grand sapin
await G(() => { const p = window.__game.players[1]; p.pos.set(0, 0, 8); p.prevPos.copy(p.pos); p.vel.set(0,0,0); });
await page.keyboard.down('ArrowUp'); await wait(1500); await page.keyboard.up('ArrowUp');
const dz = await G(() => Math.hypot(window.__game.players[1].pos.x, window.__game.players[1].pos.z));
log('dede dist to tree after pushing', dz.toFixed(2));
ok(dz > 3.5, 'Dédé ne traverse pas le sapin');

// --- ramassage d'une boule (r1 au sol en 0,0,22)
await G(() => { const g = window.__game; const p = g.players[0]; p.pos.set(0, 0, 21.0); p.prevPos.copy(p.pos); p.vel.set(0,0,0); p.facing = 0; g.players[1].pos.set(3, 0, 18); g.players[1].prevPos.copy(g.players[1].pos); });
await wait(300);
const act = await G(() => window.__game.interactions.actions[1]);
log('action P1', JSON.stringify(act && act.label));
await page.keyboard.press('KeyE'); await wait(400);
ok(await G(() => window.__game.players[0].carrying && window.__game.players[0].carrying.kind === 'ornament'), 'Gégé ramasse la boule');
await shot('04-carry');
// --- accrocher au sapin
await G(() => { const g = window.__game; const p = g.players[0]; p.pos.set(0.5, 0, 5.2); p.prevPos.copy(p.pos); p.vel.set(0,0,0); p.facing = Math.PI; g.players[1].pos.set(3, 0, 8); g.players[1].prevPos.copy(g.players[1].pos); });
await wait(300);
await page.keyboard.press('KeyE'); await wait(1000);
ok(await G(() => window.__game.missions.redHung === 1), 'boule accrochée au sapin (1/8)');

// --- lancer dans le sapin avec Dédé (r3 à 8.5,0,9)
await G(() => { const g = window.__game; const p = g.players[1]; p.pos.set(8.5, 0, 10.0); p.prevPos.copy(p.pos); p.vel.set(0,0,0); p.facing = Math.PI; g.players[0].pos.set(5, 0, 12); g.players[0].prevPos.copy(g.players[0].pos); });
await wait(300);
await page.keyboard.press('ControlRight'); await wait(400);
ok(await G(() => !!window.__game.players[1].carrying), 'Dédé ramasse avec Ctrl droit');
await G(() => { const p = window.__game.players[1]; p.pos.set(7, 0, 11); p.prevPos.copy(p.pos); p.facing = Math.atan2(-7, -11); });
await wait(200);
const lbl = await G(() => window.__game.interactions.actions[2] && window.__game.interactions.actions[2].label);
log('throw label', lbl);
await page.keyboard.press('ControlRight'); await wait(1600);
ok(await G(() => window.__game.missions.redHung === 2), 'lancer dans le sapin : accrochée (2/8)');
ok(await G(() => window.__game.missions.thrownHangs[2] === 1), 'lancer comptabilisé pour Dédé');

// --- passe entre joueurs
await G(() => { const g = window.__game; const o = g.ornaments.find((q) => q.saveId === 'r2'); const p = g.players[0]; p.pos.set(-6, 0, 13); p.prevPos.copy(p.pos); p.vel.set(0,0,0); p.facing = -Math.PI / 2; const q = g.players[1]; q.pos.set(-14, 0, 13); q.prevPos.copy(q.pos); q.vel.set(0,0,0); });
await wait(300);
await page.keyboard.press('KeyE'); await wait(400);
await G(() => { const p = window.__game.players[0]; p.facing = -Math.PI / 2; });
const lbl2 = await G(() => window.__game.interactions.actions[1] && window.__game.interactions.actions[1].label);
log('pass label', lbl2);
await page.keyboard.press('KeyE'); await wait(1200);
ok(await G(() => window.__game.players[1].carrying && window.__game.players[1].carrying.saveId === 'r2'), 'passe : Dédé attrape au vol');

// --- caisse : Dédé refuse, Gégé soulève
await G(() => { const g = window.__game; const p = g.players[1]; p.pos.set(7.4, 0, 16.7); p.prevPos.copy(p.pos); p.vel.set(0,0,0); p.facing = Math.PI; if (p.carrying) { p.carrying.reset(); p.carrying = null; } const q = g.players[0]; q.pos.set(5, 0, 18); q.prevPos.copy(q.pos); });
await wait(300);
log('dede crate action', await G(() => window.__game.interactions.actions[2] && window.__game.interactions.actions[2].type));
await page.keyboard.press('ControlRight'); await wait(300);
ok(await G(() => !window.__game.players[1].carrying), 'Dédé ne peut pas soulever la caisse');
await G(() => { const g = window.__game; const p = g.players[0]; p.pos.set(7.4, 0, 16.7); p.prevPos.copy(p.pos); p.facing = Math.PI; g.players[1].pos.set(4, 0, 19); g.players[1].prevPos.copy(g.players[1].pos); });
await wait(300);
await page.keyboard.press('KeyE'); await wait(400);
ok(await G(() => window.__game.players[0].carrying && window.__game.players[0].carrying.kind === 'crate'), 'Gégé soulève la caisse');
await page.keyboard.press('KeyE'); await wait(800);
ok(await G(() => !window.__game.players[0].carrying && window.__game.crates[3].grounded), 'Gégé pose la caisse');

// --- grosse caisse : poussée par Gégé
const hc0 = await G(() => window.__game.crates[0].pos.x);
await G(() => { const g = window.__game; const p = g.players[0]; p.pos.set(-11.0, 0, -12.2); p.prevPos.copy(p.pos); p.vel.set(0,0,0); g.players[1].pos.set(-8, 0, -10); g.players[1].prevPos.copy(g.players[1].pos); });
await page.keyboard.down('KeyA'); await wait(2500); await page.keyboard.up('KeyA');
const hc1 = await G(() => window.__game.crates[0].pos.x);
log('heavy crate x', hc0, '->', hc1.toFixed(2));
ok(hc1 < hc0 - 1.5, 'Gégé pousse la grosse caisse');
await G(() => { const g = window.__game; const p = g.players[1]; p.pos.set(-10.5, 0, -12.2); p.prevPos.copy(p.pos); g.players[0].pos.set(-8, 0, -8); g.players[0].prevPos.copy(g.players[0].pos); });
const hc2 = await G(() => window.__game.crates[0].pos.x);
await page.keyboard.down('ArrowLeft'); await wait(1200); await page.keyboard.up('ArrowLeft');
const hc3 = await G(() => window.__game.crates[0].pos.x);
log('dede push heavy', hc2.toFixed(2), '->', hc3.toFixed(2));
ok(Math.abs(hc3 - hc2) < 0.05 || hc3 < -14, 'Dédé ne pousse pas la grosse caisse');

// --- courte échelle : Dédé sur la tête de Gégé
await G(() => { const g = window.__game; const p = g.players[0]; p.pos.set(-2, 0, 18); p.prevPos.copy(p.pos); p.vel.set(0,0,0); const q = g.players[1]; q.pos.set(-2, 2.2, 18); q.prevPos.copy(q.pos); q.vel.set(0,0,0); q.grounded = false; });
await wait(800);
const stack = await G(() => { const g = window.__game; return { y: g.players[1].pos.y, ref: g.players[1].groundRef === g.players[0] }; });
log('dede on gege', JSON.stringify(stack));
ok(stack.ref && Math.abs(stack.y - 1.62) < 0.05, 'Dédé tient sur la tête de Gégé');
await shot('05-stack');
await page.keyboard.down('KeyD'); await wait(700); await page.keyboard.up('KeyD');
ok(await G(() => { const g = window.__game; return g.players[1].groundRef === g.players[0] && Math.abs(g.players[1].pos.x - g.players[0].pos.x) < 0.4; }), 'Dédé suit Gégé quand il marche');

// --- Gégé saute sur Dédé : écrasement comique
await G(() => { const g = window.__game; const q = g.players[1]; q.pos.set(-2, 0, 18); q.prevPos.copy(q.pos); q.vel.set(0,0,0); q.grounded = true; const p = g.players[0]; p.pos.set(-2, 2.5, 18); p.prevPos.copy(p.pos); p.vel.set(0,0,0); p.grounded = false; });
await wait(400);
ok(await G(() => window.__game.players[1].squashT > 0), 'Gégé écrase Dédé (et se fait éjecter)');
await wait(1500);

// --- avertissement de distance + élastique
await G(() => { const g = window.__game; const p = g.players[0]; p.pos.set(-20, 0, 30); p.prevPos.copy(p.pos); const q = g.players[1]; q.pos.set(5, 0, 30); q.prevPos.copy(q.pos); });
await wait(400);
const warnVis = await G(() => !document.querySelector('#warning').classList.contains('hidden'));
ok(warnVis, 'avertissement « restez groupés » affiché');
await G(() => { const g = window.__game; const p = g.players[0]; p.pos.set(-30, 0, 34); p.prevPos.copy(p.pos); const q = g.players[1]; q.pos.set(10, 0, 34); q.prevPos.copy(q.pos); });
await wait(300);
const sep = await G(() => window.__game.separation);
log('separation after leash', sep.toFixed(2));
ok(sep <= 26.5, 'les lutins ne peuvent pas trop s\'éloigner');
await shot('06-warning');

// --- pause
await page.keyboard.press('Escape'); await realWait(600);
ok(await G(() => window.__game.state === 'paused'), 'pause');
await shot('07-pause');
await page.click('[data-action="resume"]'); await realWait(300);
ok(await G(() => window.__game.state === 'playing'), 'reprise');

// --- terminer la collecte (debug)
await G(() => { const g = window.__game; const left = g.ornaments.filter((o) => o.state === 'free' && o.type === 'red'); for (let i = 0; i < 6 && g.missions.redHung < 8; i++) g.interactions.hang(left[i], g.players[i % 2], false); });
await wait(3000);
ok(await G(() => window.__game.missions.phase === 'barn' && !!window.__game.dialog), 'phase grange + dialogue');
await shot('08-barn-dialog');
await page.keyboard.press('Escape'); await wait(800);

// --- grange : levier sans plaque
await G(() => { const g = window.__game; const L = g.world.lever; const q = g.players[1]; q.pos.set(L.pos.x + 0.6, 2.3, L.pos.z + 0.6); q.prevPos.copy(q.pos); q.vel.set(0,0,0); const p = g.players[0]; p.pos.set(-4.5, 0, -22); p.prevPos.copy(p.pos); });
await wait(400);
log('dede action near lever', await G(() => JSON.stringify(window.__game.interactions.actions[2])));
await page.keyboard.press('ControlRight'); await wait(300);
ok(await G(() => window.__game.world.lever.pulled && !window.__game.world.gate.open), 'levier tiré seul : portail fermé');
// plaque avec Dédé seul ? -> poids insuffisant (test direct du poids)
await wait(5000);
ok(await G(() => !window.__game.world.lever.pulled), 'le levier revient tout seul');
// Gégé sur la plaque puis Dédé tire le levier
await G(() => { const g = window.__game; const p = g.players[0]; p.pos.set(-4.5, 0.1, -26.8); p.prevPos.copy(p.pos); p.vel.set(0,0,0); });
await wait(500);
ok(await G(() => window.__game.world.plate.pressed), 'Gégé enfonce la plaque');
await page.keyboard.press('ControlRight'); await wait(600);
ok(await G(() => window.__game.world.gate.open && window.__game.missions.phase === 'giant'), 'grange ouverte (plaque + levier)');
await wait(2200);
await shot('09-gate');
await page.keyboard.press('Escape'); await wait(1500);

// --- boule géante : un seul pousseur
await G(() => { const g = window.__game; const b = g.giant; const p = g.players[0]; p.pos.set(b.pos.x, 0, b.pos.z - 2.0); p.prevPos.copy(p.pos); p.vel.set(0,0,0); const q = g.players[1]; q.pos.set(-4.5, 0, -27); q.prevPos.copy(q.pos); g.cam.yaw = 0; });
const gb0 = await G(() => [window.__game.giant.pos.x, window.__game.giant.pos.z]);
await page.keyboard.down('KeyS'); await wait(1500); await page.keyboard.up('KeyS');
const gb1 = await G(() => [window.__game.giant.pos.x, window.__game.giant.pos.z]);
log('giant solo', JSON.stringify(gb0), JSON.stringify(gb1));
ok(Math.hypot(gb1[0] - gb0[0], gb1[1] - gb0[1]) < 0.6, 'un seul lutin ne fait (presque) pas bouger la boule');
// à deux
await G(() => { const g = window.__game; const b = g.giant; const p = g.players[0]; p.pos.set(b.pos.x - 0.7, 0, b.pos.z - 1.9); p.prevPos.copy(p.pos); p.vel.set(0,0,0); const q = g.players[1]; q.pos.set(b.pos.x + 0.7, 0, b.pos.z - 1.9); q.prevPos.copy(q.pos); q.vel.set(0,0,0); g.cam.yaw = 0; });
await page.keyboard.down('KeyS'); await page.keyboard.down('ArrowDown');
await wait(4000);
await shot('10-push');
await page.keyboard.up('KeyS'); await page.keyboard.up('ArrowDown');
const gb2 = await G(() => [window.__game.giant.pos.x, window.__game.giant.pos.z]);
log('giant duo', JSON.stringify(gb1), JSON.stringify(gb2));
ok(gb2[1] - gb1[1] > 4, 'à deux, la boule géante roule vers le sud');
// on rapproche la boule du sapin et on pousse
await G(() => { const g = window.__game; const b = g.giant; b.pos.set(0, 1.3, -8); b.vel.set(0,0,0); const p = g.players[0]; p.pos.set(-0.7, 0, -10.0); p.prevPos.copy(p.pos); p.vel.set(0,0,0); const q = g.players[1]; q.pos.set(0.7, 0, -10.0); q.prevPos.copy(q.pos); q.vel.set(0,0,0); g.cam.yaw = 0; });
await page.keyboard.down('KeyS'); await page.keyboard.down('ArrowDown');
await wait(2500);
await page.keyboard.up('KeyS'); await page.keyboard.up('ArrowDown');
ok(await G(() => !!window.__game.finale && window.__game.finale.mode === 'blackout'), 'la Boule de Cime monte au sommet du sapin');
// on scrute en temps de jeu (le rendu logiciel des tests est lent)
const pollG = async (fn, gameSec) => { const t0 = await G(() => window.__game.time); for (;;) { if (await G(fn)) return true; if ((await G(() => window.__game.time)) - t0 > gameSec) return false; await wait(80); } };
ok(await pollG(() => window.__game.world.tree.lit > 0.3, 7), 'le sapin s\'allume…');
await shot('11-finale');
ok(await pollG(() => window.__game.world.tree.lit === 0 && window.__game.world.power < 0.5, 7), '… et court-circuit : le village s\'éteint (suite à l\'usine)');
await pollG(() => !!window.__game.dialog, 4);
await page.keyboard.press('Escape'); await realWait(2500); await wait(300);
ok(await G(() => window.__game.missions.phase === 'toFactory' && !window.__game.finale), 'nouvel objectif : le traîneau vers l\'usine');
await shot('12-blackout');
// Recommencer depuis le menu pause
await page.keyboard.press('Escape'); await realWait(800);
await page.click('#screen-pause [data-action="restart"]'); await realWait(1500); await wait(500);
ok(await G(() => window.__game.state === 'playing' && window.__game.missions.redHung === 0 && window.__game.world.tree.lit === 0 && !window.__game.world.gate.open && window.__game.world.power === 1), 'recommencer remet tout à zéro');
await page.keyboard.press('Escape'); await wait(500);

const fpsInfo = await G(async () => { const g = window.__game; let n = 0, jsT = 0; const orig = g.frame.bind(g); g.frame = (dt) => { const t = performance.now(); orig(dt); jsT += performance.now() - t; n++; }; const t0 = performance.now(); await new Promise((r) => setTimeout(r, 3000)); g.frame = orig; return { fps: n / ((performance.now() - t0) / 1000), jsMsPerFrame: jsT / n }; });
log('PERF', JSON.stringify(fpsInfo));
const perf = await G(() => ({ calls: window.__game.renderer.info.render.calls, tris: window.__game.renderer.info.render.triangles }));
log('render info (last pass)', JSON.stringify(perf));
log('ERRORS', JSON.stringify(errors.slice(0, 10), null, 1));
log('FAILURES', failures.length, JSON.stringify(failures));
await browser.close();
process.exit(failures.length ? 1 : 0);
