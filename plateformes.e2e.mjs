// Test de bout en bout (navigateur headless). Usage :
//   npm i -D playwright && npx playwright install chromium
//   npm run build && npm run preview      (dans un autre terminal)
//   node tests/plateformes.e2e.mjs
// Variables : BASE_URL (défaut http://localhost:4173), CHROME_PATH (navigateur à utiliser).
import { chromium } from 'playwright';
const BASE_URL = process.env.BASE_URL || 'http://localhost:4173/';
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
page.on('pageerror', (e) => console.log('pageerror: ' + e.message));
await page.addInitScript(() => localStorage.setItem('bdn_settings_v1', JSON.stringify({ quality: 'low' })));
await page.goto(BASE_URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 120000 });
await page.click('[data-action="new"]');
await page.waitForTimeout(800);
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
const G = (fn, a) => page.evaluate(fn, a);
const wait = async (ms) => { const t0 = await G(() => window.__game.time); await page.waitForFunction((t) => window.__game.time >= t, t0 + ms / 1000, { polling: 20, timeout: 120000 }); };
const failures = [];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures.push(m); };
await G(() => { const g = window.__game; g.cam.auto = false; g.cam.yaw = 0; });
const place = (id, x, y, z, other) => G(([id, x, y, z, other]) => { const g = window.__game; const p = g.players[id - 1]; p.pos.set(x, y, z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); const q = g.players[2 - id]; q.pos.set(...other); q.prevPos.copy(q.pos); q.vel.set(0,0,0); }, [id, x, y, z, other]);
// jump + move: hold jump and direction
const jumpMove = async (dirKey, jumpKey, preMs, holdMs, id) => {
  await G(() => { window.__mg = { 1: 0, 2: 0 }; window.__mgT = setInterval(() => { for (const p of window.__game.players) if (p.grounded) window.__mg[p.id] = Math.max(window.__mg[p.id], p.pos.y); }, 4); });
  await page.keyboard.down(dirKey); await wait(preMs);
  await page.keyboard.down(jumpKey); await wait(holdMs); await page.keyboard.up(jumpKey);
  await wait(250); await page.keyboard.up(dirKey); await wait(500);
  return G(() => { clearInterval(window.__mgT); return window.__mg; });
};
// 1) Dédé saute sur l'échafaudage du levier (top 2.3) depuis le sol, au sud
await place(2, 7.3, 0, -27.2, [0, 0, -22]);
let y = (await jumpMove('ArrowUp', 'Enter', 120, 450))[2];
ok(Math.abs(y - 2.3) < 0.05, `Dédé atteint l'échafaudage du levier (y=${y.toFixed(2)})`);
// 2) Gégé ne peut pas
await place(1, 7.3, 0, -27.2, [0, 0, -22]);
y = (await jumpMove('KeyW', 'Space', 120, 450))[1];
ok(y < 0.2, `Gégé n'atteint pas l'échafaudage (y=${y.toFixed(2)})`);
// 3) Dédé : tonneau (1.1) puis toit du stand (2.6)
await place(2, 16.9, 0, 24.9, [12, 0, 20]);
await G(() => { window.__mg = { 1: 0, 2: 0 }; window.__mgT = setInterval(() => { for (const p of window.__game.players) if (p.grounded) window.__mg[p.id] = Math.max(window.__mg[p.id], p.pos.y); }, 4); });
await page.keyboard.down('Enter'); await wait(120); await page.keyboard.down('ArrowDown'); await wait(160); await page.keyboard.up('ArrowDown'); await wait(250); await page.keyboard.up('Enter'); await wait(500);
y = (await G(() => { clearInterval(window.__mgT); return window.__mg; }))[2];
ok(Math.abs(y - 1.1) < 0.05, `Dédé sur le tonneau (y=${y.toFixed(2)})`);
await G(() => { const p = window.__game.players[1]; p.pos.set(16.9, 1.1, 26.0); p.prevPos.copy(p.pos); p.vel.set(0,0,0); });
await wait(200);
y = (await jumpMove('ArrowLeft', 'Enter', 30, 450))[2];
ok(Math.abs(y - 2.6) < 0.08, `Dédé sur le toit du stand (y=${y.toFixed(2)})`);
// 4) Gégé : tonneau oui, toit du stand non
await place(1, 16.9, 0, 24.3, [12, 0, 20]);
y = (await jumpMove('KeyS', 'Space', 80, 300))[1];
ok(Math.abs(y - 1.1) < 0.05, `Gégé sur le tonneau (y=${y.toFixed(2)})`);
await G(() => { const p = window.__game.players[0]; p.pos.set(16.9, 1.1, 26.0); p.prevPos.copy(p.pos); p.vel.set(0,0,0); });
await wait(200);
y = (await jumpMove('KeyA', 'Space', 30, 450))[1];
ok(y < 2.0, `Gégé ne monte pas sur le toit du stand (y=${y.toFixed(2)})`);
// 5) cadeau géant (3.2) : Dédé seul non, Dédé sur Gégé oui
await place(2, 26, 0, -17.6, [20, 0, -14]);
y = (await jumpMove('ArrowUp', 'Enter', 60, 450))[2];
ok(y < 1, `Dédé seul n'atteint pas le cadeau géant (y=${y.toFixed(2)})`);
await G(() => { const g = window.__game; const p = g.players[0]; p.pos.set(26, 0, -17.2); p.prevPos.copy(p.pos); p.vel.set(0,0,0); const q = g.players[1]; q.pos.set(26, 1.7, -17.2); q.prevPos.copy(q.pos); q.vel.set(0,0,0); q.grounded = false; });
await wait(500);
ok(await G(() => window.__game.players[1].groundRef === window.__game.players[0]), 'Dédé perché sur Gégé');
y = (await jumpMove('ArrowUp', 'Enter', 0, 450))[2];
ok(Math.abs(y - 3.2) < 0.08, `courte échelle : Dédé sur le cadeau géant (y=${y.toFixed(2)})`);
// boule dorée là-haut
await G(() => { const p = window.__game.players[1]; p.pos.set(26, 3.2, -19.0); p.prevPos.copy(p.pos); p.vel.set(0,0,0); p.facing = Math.PI; });
await wait(300);
const act = await G(() => { const a = window.__game.interactions.actions[2]; return a && { type: a.type, gold: a.obj && a.obj.type }; });
ok(act && act.type === 'pickup' && act.gold === 'gold', 'boule dorée ramassable sur le cadeau');
// 6) chute depuis le cadeau : grosse gamelle ?
await G(() => { const g = window.__game; const p = g.players[1]; p.pos.set(26, 6.5, -15.5); p.prevPos.copy(p.pos); p.vel.set(0,0,0); p.grounded = false; p.airPeak = 6.5; g.players[0].pos.set(20, 0, -10); g.players[0].prevPos.copy(g.players[0].pos); });
await wait(1200);
ok(await G(() => window.__game.stats.falls[2] >= 1), 'grosse chute détectée (bulle + son)');
// 7) glace : glissade
await place(1, -20, 0, 20.5, [-14, 0, 22]);
await page.keyboard.down('KeyS'); await wait(1300); await page.keyboard.up('KeyS');
const v0 = await G(() => Math.hypot(window.__game.players[0].vel.x, window.__game.players[0].vel.z));
await wait(400);
const v1 = await G(() => Math.hypot(window.__game.players[0].vel.x, window.__game.players[0].vel.z));
console.log('ice speeds', v0.toFixed(2), v1.toFixed(2), await G(() => window.__game.players[0].surface));
ok(v1 > 1.5, 'ça glisse sur le lac gelé');
// 8) caméra dans la grange : murs/toit transparents
await G(() => { const g = window.__game; g.missions.phase = 'giant'; g.world.gate.setOpenInstant(); const p = g.players[0]; p.pos.set(-2, 0, -37); p.prevPos.copy(p.pos); const q = g.players[1]; q.pos.set(2, 0, -37); q.prevPos.copy(q.pos); g.cam.auto = true; g.cam.snapBehind(0); });
await wait(1500);
const op = await G(() => window.__game.world.barnFadeMats[0].opacity);
ok(op < 0.4, `grange translucide quand on est dedans (opacité ${op.toFixed(2)})`);
await page.screenshot({ path: 'tests/captures/r-barn-inside.png' });
console.log('FAILURES', failures.length, JSON.stringify(failures));
await browser.close();
process.exit(failures.length ? 1 : 0);
