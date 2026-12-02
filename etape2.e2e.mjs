// Test de bout en bout de l'étape 2 (boules spéciales, lieux visitables, énigmes, missions secondaires).
// Usage : voir README § 6.  BASE_URL (défaut http://localhost:4173), CHROME_PATH (navigateur à utiliser).
import { chromium } from 'playwright';
const BASE_URL = process.env.BASE_URL || 'http://localhost:4173/';
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => { if (!localStorage.getItem('bdn_settings_v1')) localStorage.setItem('bdn_settings_v1', JSON.stringify({ quality: 'low' })); });
const failures = [];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures.push(m); };
const G = (fn, a) => page.evaluate(fn, a);
const wait = async (ms) => { const t0 = await G(() => window.__game.time); await page.waitForFunction((t) => window.__game.time >= t || window.__game.state !== 'playing', t0 + ms / 1000, { polling: 20, timeout: 180000 }); };
const shot = (n) => page.screenshot({ path: `tests/captures/${n}.png` });
// place un lutin (id 1 = Gégé, 2 = Dédé) ; l'autre est garé à côté
const place = (id, x, y, z, facing, other) => G(([id, x, y, z, facing, other]) => {
  const g = window.__game; const p = g.players[id - 1]; p.pos.set(x, y, z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); p.grounded = false;
  if (facing !== null) p.facing = facing;
  if (other) { const q = g.players[2 - id]; q.pos.set(...other); q.prevPos.copy(q.pos); q.vel.set(0, 0, 0); }
}, [id, x, y, z, facing ?? null, other || null]);
const action = (id) => G((id) => { const a = window.__game.interactions.actions[id]; return a ? { type: a.type, label: a.label } : null; }, id);
const skipDialog = async () => { for (let i = 0; i < 3; i++) { if (await G(() => !!window.__game.dialog)) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); } } };

await page.goto(BASE_URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 180000 });
await page.click('[data-action="new"]');
await page.waitForTimeout(800);
await page.keyboard.press('Escape');
await wait(300);
ok(await G(() => window.__game.missions.phase === 'collect'), 'partie lancée');
await G(() => { window.__game.cam.auto = false; window.__game.cam.yaw = 0; });

// ---------------------------------------------------------------- PMU visitable + boule à facettes
await place(2, 12.6, 0, 10, -Math.PI / 2, [11, 0, 14]); // devant la porte, côté ouest
await page.keyboard.down('ArrowRight'); await wait(1500); await page.keyboard.up('ArrowRight');
const inPmu = await G(() => { const b = window.__game.world.pmu.interior.bounds; const p = window.__game.players[1].pos; return p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1; });
ok(inPmu, 'Dédé entre dans le PMU par la porte');
await wait(600);
ok(await G(() => window.__game.world.pmu.interior.mats[0].opacity < 0.5), 'les murs du PMU deviennent transparents');
await shot('e2-01-pmu');
const disco = await G(() => window.__game.disco.pos.toArray());
await place(2, disco[0], 0.3, disco[2] - 0.2, 0, [16, 0.3, 8]);
await wait(300);
const a0 = await action(2);
ok(a0 && a0.type === 'hint', `sous la boule à facettes : il faut sauter (${a0 && a0.label})`);
await page.keyboard.down('Enter');
await page.waitForFunction(() => window.__game.interactions.actions[2] && window.__game.interactions.actions[2].type === 'pickup', null, { polling: 5, timeout: 60000 });
const a1 = await action(2);
await page.keyboard.press('ControlRight'); await page.keyboard.up('Enter'); await wait(600);
ok(await G(() => window.__game.players[1].carrying === window.__game.disco), `Dédé décroche la boule à facettes en sautant (${a1 && a1.label})`);
await G(() => { const g = window.__game; g.players[1].carrying = null; g.disco.reset(); });

// ---------------------------------------------------------------- défi de pétanque de Tonton Jacky
await place(1, 24.6, 0, 9.4, 0.6, [22, 0, 4]);
await wait(250);
ok((await action(1))?.type === 'talk', 'on peut parler à Tonton Jacky');
await page.keyboard.press('KeyE'); await wait(300);
ok(await G(() => window.__game.side.pet.active && window.__game.side.discovered.jacky), 'défi de pétanque lancé (mission découverte)');
// prendre une boule sur le râtelier
await place(1, 25.6, 0, 2.3, Math.PI, [22, 0, 4]);
await wait(250);
await page.keyboard.press('KeyE'); await wait(300);
ok(await G(() => window.__game.players[0].carrying && window.__game.players[0].carrying.type === 'petanque'), 'Gégé prend une boule de pétanque');
// se placer dans le cercle et doser (maintenir E puis relâcher) : on vise une puissance ~0,75
const throwWith = async (id, key) => {
  await place(id, 26.3, 0.06, 5.5, Math.PI / 2, id === 1 ? [26, 0, 11] : [26, 0, 0.2]);
  await wait(200);
  await page.keyboard.down(key);
  // relâche depuis la page dès que la jauge passe dans la bonne zone (le rendu logiciel des tests est lent :
  // un aller-retour Playwright suffirait à dépasser la zone)
  await page.evaluate(([id, code]) => new Promise((res) => {
    const iv = setInterval(() => {
      const c = window.__game.players[id - 1].charging;
      if (c >= 0.68 && c <= 0.76) { clearInterval(iv); window.dispatchEvent(new KeyboardEvent('keyup', { code })); res(c); }
    }, 1);
  }), [id, key]);
  await page.keyboard.up(key);
  await wait(3200);
};
await throwWith(1, 'KeyE');
const d1 = await G(() => { const o = window.__game.petanque.find((q) => q.inPlay); return o ? Math.hypot(o.pos.x - 34.6, o.pos.z - 5.5) : 99; });
console.log('   première boule à', d1.toFixed(2), 'm du cochonnet');
ok(d1 < 1.2, 'le dosage permet de pointer près du cochonnet');
// deuxième boule pour Dédé
await place(2, 26.1, 0, 2.3, Math.PI, [26, 0, 11]);
await wait(250);
await page.keyboard.press('ControlRight'); await wait(300);
await throwWith(2, 'ControlRight');
await wait(1500);
ok(await G(() => !!window.__game.side.done.jacky), 'défi de pétanque réussi : les pétards sont débloqués');
await shot('e2-02-petanque');
await skipDialog();

// ---------------------------------------------------------------- pétard : mur de glace du Belvédère
await place(1, 23.0, 0, 2.6, Math.PI, [20, 0, 4]);
await wait(250);
const a2 = await action(1);
await page.keyboard.press('KeyE'); await wait(300);
ok(await G(() => window.__game.players[0].carrying && window.__game.players[0].carrying.type === 'explosive' && window.__game.players[0].carrying.lit), `Gégé prend un pétard, mèche allumée (${a2 && a2.label})`);
// on « court » jusqu'au Belvédère (téléportation) puis on vise le mur
await place(1, -21, 0, 38, -Math.PI / 2, [-19, 0, 34]);
await wait(300);
const a3 = await action(1);
await page.keyboard.press('KeyE'); await wait(1600);
ok(await G(() => window.__game.world.iceWall.broken), `le pétard fait sauter le mur de glace (${a3 && a3.label})`);
await shot('e2-03-icewall');
await skipDialog();
// fouiller le sac du voleur
await place(2, -32, 0, 35.6, -Math.PI / 2, [-30, 0, 38]);
await wait(300);
ok((await action(2))?.type === 'sack', 'on peut fouiller le sac du voleur');
await page.keyboard.press('ControlRight'); await wait(600);
ok(await G(() => !!window.__game.dialog), 'scène de l\'indice (sac de l\'usine)');
await skipDialog(); await wait(400);
ok(await G(() => !!window.__game.side.done.belvedere), 'mission « Belvédère gelé » réussie');
// longue-vue
await place(1, -40.6, 0.8, 42.6, -Math.PI / 2, [-38, 0.8, 40]);
await wait(300);
ok((await action(1))?.type === 'telescope', 'longue-vue utilisable');
await page.keyboard.press('KeyE'); await wait(1800);
await shot('e2-04-telescope');
await skipDialog();

// ---------------------------------------------------------------- pétard qui explose dans les mains
await place(1, 23.0, 0, 2.6, Math.PI, [27, 0, 12]);
await wait(250);
await page.keyboard.press('KeyE'); await wait(200);
await G(() => { window.__game.players[0].carrying.fuse = 0.4; });
await wait(1200);
ok(await G(() => { const p = window.__game.players[0]; return !p.carrying && p.sooty > 0; }), 'le pétard explose dans les mains de Gégé (suie)');

// ---------------------------------------------------------------- confiture : englue un lutin
await place(2, 10.8, 0, -27.3, Math.PI, [10.8, 0, -23.5]);
await wait(300);
ok((await action(2))?.type === 'take', 'stand de confitures de Mémé');
await page.keyboard.press('ControlRight'); await wait(300);
ok(await G(() => window.__game.players[1].carrying && window.__game.players[1].carrying.type === 'sticky'), 'Dédé prend une boule de confiture');
await G(() => { const p = window.__game.players[1]; p.facing = 0; });
await wait(100);
await page.keyboard.press('ControlRight'); await wait(900);
ok(await G(() => window.__game.players[0].glued > 0 || window.__game.stats.glued > 0), 'la confiture englue Gégé (passe ratée)');
await wait(2600);

// ---------------------------------------------------------------- cloches du carillon (à deux, vite)
const throwJamAt = async (id, key, bellIdx) => {
  await place(id, 10.8, 0, -27.3, Math.PI, null);
  await wait(200);
  await page.keyboard.press(key); await wait(250);
  await G(([id, i]) => { const g = window.__game; const p = g.players[id - 1]; const b = g.world.bells[i]; p.pos.set(b.pos.x, 0, -26.5); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); p.facing = Math.PI; }, [id, bellIdx]);
  await wait(200);
  await page.keyboard.press(key); await wait(1100);
};
await throwJamAt(1, 'KeyE', 0);
await throwJamAt(2, 'ControlRight', 1);
ok(await G(() => window.__game.world.bells.filter((b) => b.active).length === 2), 'deux cloches collées');
await throwJamAt(1, 'KeyE', 2);
ok(await G(() => window.__game.side.remiseOpen), 'les trois cloches sonnent : la remise s\'ouvre');
await wait(1500);
await shot('e2-05-bells');
await skipDialog();

// ---------------------------------------------------------------- remise dans le noir + fusibles
await place(1, 25.5, 0.3, -35.2, Math.PI, [27.5, 0.3, -35.2]);
await wait(1800);
ok(await G(() => window.__game.world.darkness > 0.6), 'la remise est plongée dans le noir');
const f0 = await G(() => window.__game.world.fuses[0].pos.toArray());
await place(1, f0[0] + 0.9, 0.3, f0[2], -Math.PI / 2, null);
await wait(300);
const noLight = await action(1);
ok(noLight && noLight.type === 'hint', `sans lumière, impossible de réarmer (${noLight && noLight.label})`);
await shot('e2-06-dark');
// on apporte la boule à facettes
await G(() => { const g = window.__game; const p = g.players[0]; g.disco.state = 'carried'; g.disco.applyVisibility(); p.carrying = g.disco; });
await wait(400);
const withLight = await action(1);
ok(withLight && withLight.type === 'fuse', 'avec la boule à facettes, on voit le fusible');
await page.keyboard.press('KeyE'); await wait(300);
await shot('e2-07-disco');
for (const i of [1, 2]) {
  const fp = await G((i) => window.__game.world.fuses[i].pos.toArray(), i);
  const off = i === 1 ? [0, 0.9] : [-0.9, 0];
  await place(1, fp[0] + off[0], 0.3, fp[2] + off[1], 0, null);
  await wait(300);
  await page.keyboard.press('KeyE'); await wait(300);
}
await wait(800);
ok(await G(() => window.__game.side.done.mairie && window.__game.side.illum), 'trois fusibles : la Mairie s\'illumine (mission réussie)');
await wait(1200);
await shot('e2-08-illuminations');
await skipDialog();
ok(await G(() => window.__game.rewards.g6.state === 'free'), 'boule dorée de la Mairie offerte');
await G(() => { const g = window.__game; g.players[0].carrying = null; g.disco.reset(); });

// ---------------------------------------------------------------- grève des rennes
await place(2, 17.8, 0, 30.6, Math.PI, [15, 0, 29]);
await wait(300);
await page.keyboard.press('ControlRight'); await wait(300);
ok(await G(() => window.__game.side.discovered.greve), 'Rudolphe présente sa grève');
await place(2, -9, 0, 21.4, Math.PI, [-6, 0, 22]);
await wait(300);
ok((await action(2))?.type === 'carrot', 'on peut emprunter la carotte de Kévin');
await page.keyboard.press('ControlRight'); await wait(300);
ok(await G(() => window.__game.players[1].carrying === window.__game.carrot), 'Dédé porte la carotte (Kévin n\'a plus de nez)');
await place(2, 17.8, 0, 30.6, Math.PI, [15, 0, 29]);
await wait(300);
ok((await action(2))?.type === 'give', 'donner la carotte à Rudolphe');
await page.keyboard.press('ControlRight'); await wait(800);
await shot('e2-09-greve');
await skipDialog(); await wait(300);
ok(await G(() => window.__game.side.done.greve && window.__game.rewards.g5.state === 'free'), 'grève terminée, boule dorée de Rudolphe');

// ---------------------------------------------------------------- nains de jardin
for (let i = 0; i < 5; i++) {
  const gp = await G((i) => window.__game.world.gnomes[i].pos.toArray(), i);
  for (const [ox, oz] of [[0, 0.7], [0, -0.7], [0.7, 0], [-0.7, 0]]) {
    await place(1, gp[0] + ox, gp[1] + 0.05, gp[2] + oz, null, [gp[0] + 2, gp[1], gp[2] + 2]);
    await wait(300);
    if ((await action(1))?.type === 'gnome') break;
  }
  await page.keyboard.press('KeyE'); await wait(250);
}
ok(await G(() => window.__game.side.gnomes.size === 5 && window.__game.side.done.nains), 'les 5 nains de Mémé retrouvés');

// ---------------------------------------------------------------- carnet + sauvegarde
const tracker = await G(() => document.querySelectorAll('#sidequests .sq-item.done').length);
ok(tracker === 5, `carnet : 5 missions secondaires cochées (${tracker})`);
await G(() => window.__game.missions.save());
await page.reload();
await page.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 180000 });
await page.click('[data-action="continue"]'); await page.waitForTimeout(1500);
const restored = await G(() => { const g = window.__game, s = g.side; return { done: s.doneCount, ice: g.world.iceWall.broken, door: g.world.remiseDoor.open, illum: g.world.illumMat.emissiveIntensity > 1, gnomes: s.gnomes.size, kevin: g.world.npcs.kevin.rig.leek.visible }; });
ok(restored.done === 5 && restored.ice && restored.door && restored.illum && restored.gnomes === 5 && restored.kevin, `reprise de partie : missions secondaires restaurées ${JSON.stringify(restored)}`);

console.log('ERRORS', JSON.stringify(errors.slice(0, 8), null, 1));
console.log('FAILURES', failures.length, JSON.stringify(failures));
await browser.close();
process.exit(failures.length ? 1 : 0);
