// Test de bout en bout de l'étape 3 : traîneau, usine, montagne, Yéti, final au Grand Sapin,
// écran scindé, sauvegarde/reprise. Les lutins sont pilotés avec de vraies touches ; on les
// téléporte d'une épreuve à l'autre pour gagner du temps.
// Usage : voir README § 6.  BASE_URL (défaut http://localhost:4173), CHROME_PATH (navigateur à utiliser).
import { chromium } from 'playwright';
const BASE_URL = process.env.BASE_URL || 'http://localhost:4173/';
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => { if (!localStorage.getItem('bdn_settings_v1')) localStorage.setItem('bdn_settings_v1', JSON.stringify({ quality: 'low' })); });
const failures = [];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures.push(m); };
const G = (fn, a) => page.evaluate(fn, a);
const wait = async (ms) => { const t0 = await G(() => window.__game.time); await page.waitForFunction((t) => window.__game.time >= t || window.__game.state !== 'playing', t0 + ms / 1000, { polling: 20, timeout: 240000 }); };
// attente en temps RÉEL, scrutée très souvent (pour saisir un instant précis, ex. le sommet d'un saut)
const until = (fn, arg, ms = 60000) => page.waitForFunction(fn, arg, { polling: 15, timeout: ms }).then(() => true, () => false);
// attente en temps de JEU (le rendu logiciel des tests est lent : une seconde de jeu prend plusieurs secondes réelles)
const untilG = async (fn, arg, gameMs = 60000) => {
  const t0 = await G(() => window.__game.time);
  for (;;) {
    if (await G(fn, arg)) return true;
    const t = await G(() => window.__game.time);
    if (t - t0 > gameMs / 1000) return false;
    await wait(100);
  }
};
const shot = (n) => page.screenshot({ path: `tests/captures/${n}.png` });
// place un lutin en coordonnées LOCALES d'une zone (id 1 = Gégé, 2 = Dédé)
const placeL = (zone, id, x, y, z, facing = null) => G(([zone, id, x, y, z, facing]) => {
  const g = window.__game; const O = zone === 'village' ? { x: 0, z: 0 } : g.zones.mods[zone].O;
  const p = g.players[id - 1]; p.pos.set(O.x + x, y, O.z + z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); p.grounded = false; p.stun = 0; p.squashT = 0; p.blasted = 0;
  if (facing !== null) p.facing = facing;
}, [zone, id, x, y, z, facing]);
const action = (id) => G((id) => { const a = window.__game.interactions.actions[id]; return a ? { type: a.type, label: a.label } : null; }, id);
const skipDialogs = async (n = 6) => {
  for (let i = 0; i < n; i++) {
    if (await G(() => !!window.__game.dialog)) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); } else await wait(250);
  }
};
const local = (zone, id) => G(([zone, id]) => { const g = window.__game; const O = g.zones.mods[zone].O; const p = g.players[id - 1]; return [p.pos.x - O.x, p.pos.y, p.pos.z - O.z]; }, [zone, id]);

await page.goto(BASE_URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 240000 });
await page.click('[data-action="new"]');
await page.waitForTimeout(800);
await page.keyboard.press('Escape');
await wait(300);
// on saute l'étape 1 (déjà testée) : la Boule de Cime est au sommet, le village est dans le noir
await G(() => { const g = window.__game; g.missions.phase = 'toFactory'; g.world.gate.setOpenInstant(); g.placeGiantOnTop(); g.world.power = 0.12; g.cam.auto = false; g.cam.yaw = 0; });
ok(await G(() => window.__game.missions.objective().title.includes('usine')), 'objectif : en route pour l\'usine');

// ---------------------------------------------------------------- écran scindé
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
await page.click('#btn-split'); await page.waitForTimeout(200);
ok(await G(() => window.__game.settings.split === 'on' && document.querySelector('#btn-split').textContent.includes('oui')), 'menu pause : écran scindé activé');
await page.click('#screen-pause [data-action="resume"]'); await page.waitForTimeout(300);
await placeL('village', 1, -12, 0, 8, Math.PI);
await placeL('village', 2, 22, 0, 20, Math.PI);
await G(() => { window.__game.cam.snapBehind(0); window.__game.cam2.snapBehind(0); });
await wait(1500);
const sp = await G(() => {
  const g = window.__game;
  const proj = (cam, p) => { const v = p.pos.clone(); v.y += 1; v.project(cam); return [v.x, v.y]; };
  return { active: g.splitActive, cls: document.getElementById('game-root').classList.contains('split'), sep: g.separation, p1: proj(g.camera, g.players[0]), p2: proj(g.camera2, g.players[1]), aspect: g.camera2.aspect };
});
console.log('   split', JSON.stringify(sp));
ok(sp.active && sp.cls, 'deux vues affichées côte à côte');
ok(Math.abs(sp.p1[0]) < 0.6 && Math.abs(sp.p1[1]) < 0.8 && Math.abs(sp.p2[0]) < 0.6 && Math.abs(sp.p2[1]) < 0.8, 'chaque vue suit son lutin (Gégé à gauche, Dédé à droite)');
ok(sp.sep > 30, 'en écran scindé, les lutins peuvent s\'éloigner (35 m)');
await shot('e3-01-split');
// le déplacement de Dédé suit SA caméra
await G(() => { window.__game.cam2.yaw = Math.PI / 2; });
const d0 = await G(() => window.__game.players[1].pos.x);
await page.keyboard.down('ArrowUp'); await wait(700); await page.keyboard.up('ArrowUp');
const d1 = await G(() => window.__game.players[1].pos.x);
ok(d1 < d0 - 1.5, 'Dédé avance selon l\'orientation de sa propre caméra');
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
await page.click('#btn-split'); await page.waitForTimeout(200);
await page.click('#screen-pause [data-action="resume"]'); await page.waitForTimeout(300);
await wait(300);
ok(await G(() => !window.__game.splitActive && !document.getElementById('game-root').classList.contains('split')), 'retour à la caméra partagée');

// ---------------------------------------------------------------- traîneau
await G(() => { window.__game.cam.yaw = 0; });
const sl = await G(() => { const s = window.__game.zones.sleighPos; return [s.x, s.z]; });
await placeL('village', 1, sl[0] - 1, 0, sl[1] + 1.8, Math.PI);
await placeL('village', 2, sl[0] + 8, 0, sl[1] + 6);
await wait(300);
ok((await action(1))?.type === 'z-sleigh', 'on peut monter dans le traîneau');
await page.keyboard.press('KeyE'); await wait(400);
ok(await G(() => window.__game.players[0].seated && window.__game.missions.phase === 'toFactory'), 'un lutin seul ne fait pas partir le traîneau');
await placeL('village', 2, sl[0] + 1, 0, sl[1] + 1.8, Math.PI);
await wait(300);
await page.keyboard.press('ControlRight'); await wait(400);
ok(await G(() => !!window.__game.dialog), 'à deux, Rudolphe démarre');
await skipDialogs(4);
ok(await untilG(() => window.__game.zones.current === 'usine', null, 30000), 'arrivée à l\'usine (zone 2)');
await wait(900);
await skipDialogs(6);
ok(await G(() => window.__game.missions.phase === 'factory' && window.__game.zones.mods.usine.step === 'belt'), 'objectif : boules du tapis roulant');
await shot('e3-02-usine');

// ---------------------------------------------------------------- tapis roulant + presses
await placeL('usine', 2, -12, 0.95, 16, 0);
await wait(1000);
const onBelt = await local('usine', 2);
ok(onBelt[0] > -10.8 && onBelt[1] > 0.8, 'le tapis roulant emporte le lutin');
await G(() => { const z = window.__game.zones.mods.usine; const pr = z.presses[1]; pr.t = pr.period * 0.5; });
await placeL('usine', 2, 0, 0.95, 16, 0);
ok(await untilG(() => window.__game.players[1].stun > 0 || (window.__game.stats.pressed || 0) > 0, null, 20000), 'une presse écrase le lutin qui traîne dessous');
await placeL('usine', 2, 6, 0, 22, 0);
await wait(1200);
for (let i = 0; i < 4; i++) {
  // Gégé se place juste devant une boule qui arrive sur le tapis
  const b = await G(() => { const z = window.__game.zones.mods.usine; const o = z.balls.find((q) => q.beltS !== undefined && q.state === 'free' && q.beltS > 4 && q.beltS < 22); return o ? o.pos.x - z.O.x : null; });
  if (b === null) { await wait(800); i--; continue; }
  await placeL('usine', 1, b + 2.2, 0, 18.2, Math.PI);
  await untilG(() => { const a = window.__game.interactions.actions[1]; return a && a.type === 'pickup'; }, null, 8000);
  await page.keyboard.press('KeyE');
  await wait(400);
}
ok(await G(() => window.__game.zones.mods.usine.beltGot === 4 && window.__game.zones.hotteCount === 4), '4 boules du tapis dans la hotte');
await wait(1200);
await skipDialogs(5);
ok(await G(() => window.__game.zones.mods.usine.step === 'buttons'), 'objectif : les deux boutons');

// ---------------------------------------------------------------- deux boutons (dont un perché)
await placeL('usine', 1, -8.5, 0, 11.2, Math.PI);
await placeL('usine', 2, 8.5, 0, 6.6, Math.PI);
await wait(400);
await page.keyboard.press('KeyE'); await wait(2200);
ok(await G(() => window.__game.zones.mods.usine.step === 'buttons'), 'un seul bouton : la porte reste fermée');
ok((await action(2))?.type === 'hint', 'bouton du haut : il faut sauter');
await page.keyboard.press('KeyE');
await page.keyboard.down('Enter');
const reached = await until(() => { const a = window.__game.interactions.actions[2]; return a && a.type === 'u-btn'; }, null, 10000);
await page.keyboard.press('ControlRight'); await page.keyboard.up('Enter');
await wait(600);
ok(reached && await G(() => window.__game.zones.mods.usine.step === 'stock'), 'Dédé tape le bouton perché en sautant : la porte s\'ouvre');
await skipDialogs(6);
await wait(2000);
ok(await G(() => !window.__game.zones.mods.usine.shutterCol.enabled), 'le rideau métallique est levé');

// ---------------------------------------------------------------- stock : contrepoids, monte-charge, pétard
await placeL('usine', 1, -12.5, 0.15, -4, 0);
await placeL('usine', 2, -11.4, 0.15, -4, 0);
await wait(800);
ok(await G(() => { const pl = window.__game.zones.mods.usine.plate; return pl.weight >= 140 && !pl.pressed; }), 'Gégé + Dédé = 145 kg : pas assez pour le contrepoids');
await G(() => { const z = window.__game.zones.mods.usine; const k = z.crates[0]; k.pos.set(z.O.x - 12, 1.0, z.O.z - 1.0); k.vel.set(0, 0, 0); });
await placeL('usine', 1, -12, 0, 1.0, Math.PI);
await placeL('usine', 2, -6, 0, 3, 0);
await wait(300);
await page.keyboard.down('KeyW');
await untilG(() => window.__game.zones.mods.usine.plate.pressed, null, 8000);
await page.keyboard.up('KeyW');
await wait(800);
ok(await G(() => window.__game.zones.mods.usine.plate.pressed), 'Gégé pousse la grosse caisse sur le contrepoids');
await placeL('usine', 1, 8, 0, -3, Math.PI);
await untilG(() => window.__game.zones.mods.usine.liftY < 0.35, null, 20000);
await placeL('usine', 2, 12, 0.5, -8, Math.PI);
ok(await untilG(() => window.__game.players[1].pos.y > 3.9, null, 20000), 'le monte-charge monte Dédé à la mezzanine');
await placeL('usine', 2, 16.4, 4.25, -11.2, Math.PI);
await wait(300);
ok((await action(2))?.type === 'u-petard', 'pétards de l\'usine sur la mezzanine');
await page.keyboard.press('ControlRight'); await wait(300);
ok(await G(() => { const c = window.__game.players[1].carrying; return c && c.type === 'explosive' && c.lit; }), 'Dédé prend un pétard (mèche allumée)');
await placeL('usine', 2, 3, 0, -9.5, Math.atan2(-3, -4.5));
await wait(300);
const aimLbl = (await action(2))?.label;
await page.keyboard.press('ControlRight');
ok(await untilG(() => window.__game.zones.mods.usine.cartons.broken, null, 15000), `le pétard fait sauter le mur de cartons (${aimLbl})`);
await wait(1800);
await skipDialogs(6);
ok(await G(() => window.__game.zones.mods.usine.step === 'vault'), 'objectif : la salle des coffres');

// ---------------------------------------------------------------- salle des machines + coffres
await placeL('usine', 2, -7, 0, -10.4, Math.PI);
await wait(300);
ok((await action(2))?.type === 'pickup', 'la boule lumineuse dans sa vitrine');
await page.keyboard.press('ControlRight'); await wait(300);
ok(await G(() => window.__game.players[1].carrying && window.__game.players[1].carrying.type === 'light'), 'Dédé porte la boule lumineuse');
await placeL('usine', 1, 0, 0.3, -16, Math.PI);
await wait(200);
await page.keyboard.down('KeyW'); await wait(1500); await page.keyboard.up('KeyW');
const prog = await local('usine', 1);
ok(prog[2] < -16.5 && prog[2] > -20.5, `le tapis à contre-sens ralentit (${(-16 - prog[2]).toFixed(1)} m en 1,5 s)`);
await placeL('usine', 1, -13.5, 0, -31.6, Math.PI);
await placeL('usine', 2, 8, 0, -30.5, Math.PI);
await wait(1200);
ok(await G(() => window.__game.world.darkP[0] > 0.4), 'la salle des coffres est plongée dans le noir');
ok((await action(1))?.type === 'hint', 'sans lumière, impossible de prendre le fusible');
await placeL('usine', 2, -10.5, 0, -31, Math.PI);
await wait(400);
ok((await action(1))?.type === 'u-fuse', 'avec la boule lumineuse, Gégé voit le Grand Fusible');
await page.keyboard.press('KeyE'); await wait(400);
ok(await G(() => window.__game.zones.mods.usine.fuseTaken && window.__game.zones.hotte.fuse), 'Grand Fusible récupéré');
await placeL('usine', 2, 3, 0, -31.3, Math.PI);
await placeL('usine', 1, 4.2, 0, -31.3, Math.PI);
await wait(400);
ok((await action(1))?.type === 'u-letter', 'la lettre du voleur sur le bureau');
await page.keyboard.press('KeyE'); await wait(500);
ok(await G(() => !!window.__game.dialog), 'lettre du Yéti');
await skipDialogs(6);
ok(await G(() => window.__game.zones.mods.usine.step === 'exit' && !window.__game.zones.mods.usine.exitDoorCol.enabled), 'la sortie vers la montagne s\'ouvre');
await shot('e3-03-coffres');
await placeL('usine', 1, 0, 0, -32.6, Math.PI);
await placeL('usine', 2, 1, 0, -32.6, Math.PI);
await page.keyboard.down('KeyW'); await wait(900); await page.keyboard.up('KeyW');
ok(await untilG(() => window.__game.zones.current === 'montagne', null, 20000), 'arrivée dans la montagne (zone 3)');
await wait(900);
await skipDialogs(6);
ok(await G(() => window.__game.missions.phase === 'mountain'), 'objectif : grimper chez le Yéti');

// ---------------------------------------------------------------- couloir verglacé
await G(() => { window.__game.zones.mods.montagne.rollT = 999; });
await placeL('montagne', 1, -2, 0.7, 33, Math.PI);
await placeL('montagne', 2, 3, 0, 40, Math.PI);
await wait(400);
const r0 = (await local('montagne', 1))[2];
await page.keyboard.down('KeyW'); await wait(1500); await page.keyboard.up('KeyW');
const r1 = (await local('montagne', 1))[2];
await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); await wait(1500); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
const r2 = (await local('montagne', 1))[2];
console.log('   pente', (r0 - r1).toFixed(2), (r1 - r2).toFixed(2));
ok(r1 - r2 > (r0 - r1) + 1.0, 'sur la pente glacée, il faut courir pour monter');
await G(() => { window.__game.zones.mods.montagne.rollT = 0; });
await wait(400);
ok(await G(() => window.__game.zones.mods.montagne.rollers.some((r) => r.active)), 'des boules de neige dévalent le couloir');
// chute dans le vide : retour au refuge
await placeL('montagne', 1, 0, 7.6, 12, Math.PI);
await placeL('montagne', 2, 1, 7.6, 12, Math.PI);
await wait(800);
ok(await G(() => window.__game.zones.mods.montagne.cp === 1), 'refuge atteint (point de reprise)');
await placeL('montagne', 1, -2, 6, 2, Math.PI);
await wait(2200);
const back = await local('montagne', 1);
ok(Math.abs(back[1] - 7.5) < 1.2 && Math.abs(back[2] - 12) < 3, 'tombé dans le vide : retour au dernier refuge');

// ---------------------------------------------------------------- ponts
await placeL('montagne', 1, 0, 11.3, -17, Math.PI);
await placeL('montagne', 2, 1, 11.3, -17, Math.PI);
await wait(800);
ok(await G(() => window.__game.zones.mods.montagne.cp === 2), 'refuge des ponts');
await placeL('montagne', 1, -3.6, 11.3, -24.5, Math.PI);
ok(await untilG(() => window.__game.zones.mods.montagne.planks.some((p) => p.gone > 0), null, 6000), 'le pont fragile cède sous Gégé');
await wait(2500);
await G(() => { for (const pl of window.__game.zones.mods.montagne.planks) { pl.gone = 0.01; } });
await wait(300);
await placeL('montagne', 2, -3.6, 11.3, -21.5, Math.PI);
await wait(200);
await page.keyboard.down('ShiftRight'); await page.keyboard.down('ArrowUp'); await wait(1700); await page.keyboard.up('ArrowUp'); await page.keyboard.up('ShiftRight');
const dd = await local('montagne', 2);
ok(dd[2] < -32 && dd[1] > 10.8, 'Dédé traverse le pont fragile en courant');
await placeL('montagne', 2, 5.6, 11.3, -33.3, Math.PI);
await wait(300);
ok((await action(2))?.type === 'm-lever', 'levier du pont-levis');
await page.keyboard.press('ControlRight'); await wait(1800);
ok(await G(() => window.__game.zones.mods.montagne.draw.col.enabled), 'le pont-levis s\'abaisse');
await placeL('montagne', 1, 2.5, 11.3, -21, Math.PI);
await wait(200);
await page.keyboard.down('KeyW'); await wait(2800); await page.keyboard.up('KeyW');
const gg = await local('montagne', 1);
ok(gg[2] < -31 && gg[1] > 10.8, 'Gégé traverse sur le pont-levis');
await wait(500);
ok(await G(() => window.__game.zones.mods.montagne.cp === 3), 'refuge de l\'autre côté');
// passage secret
await placeL('montagne', 2, -7.2, 11.3, -37, -Math.PI / 2);
await page.keyboard.down('ArrowLeft'); await wait(900); await page.keyboard.up('ArrowLeft');
ok(await G(() => window.__game.zones.mods.montagne.secretFound), 'passage secret découvert derrière la fausse paroi');
await shot('e3-04-secret');

// ---------------------------------------------------------------- sauvegarde / reprise en montagne
await wait(500);
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 240000 });
await page.click('[data-action="continue"]');
await page.waitForTimeout(800);
const resumed = await G(() => { const g = window.__game; const m = g.zones.mods.montagne; return { zone: g.zones.current, phase: g.missions.phase, cp: m.cp, draw: m.draw.open, secret: m.secretFound, hotte: g.zones.hotteCount, fuse: !!g.zones.hotte.fuse, step: g.zones.mods.usine.step }; });
console.log('   reprise', JSON.stringify(resumed));
ok(resumed.zone === 'montagne' && resumed.phase === 'mountain' && resumed.cp === 3 && resumed.draw && resumed.secret && resumed.hotte >= 4 && resumed.fuse, 'Continuer : on reprend dans la montagne, au bon refuge');
await G(() => { window.__game.cam.auto = false; window.__game.cam.yaw = 0; });

// ---------------------------------------------------------------- sucre d'orge rotatif
await placeL('montagne', 1, 0, 12.5, -48, Math.PI);
await placeL('montagne', 2, 1, 12.5, -48, Math.PI);
await wait(600);
await placeL('montagne', 1, 4, 12.5, -54, Math.PI);
ok(await untilG(() => window.__game.zones.mods.montagne.sweep.hitT[1] > 0, null, 8000), 'le sucre d\'orge géant balaie le lutin qui ne saute pas');

// ---------------------------------------------------------------- le Yéti
await placeL('montagne', 1, -1, 14.1, -70, Math.PI);
await placeL('montagne', 2, 1, 14.1, -70, Math.PI);
await page.keyboard.down('KeyW'); await wait(800); await page.keyboard.up('KeyW');
ok(await untilG(() => window.__game.missions.phase === 'boss', null, 10000), 'entrée dans l\'arène : le combat commence');
await wait(500);
await skipDialogs(10);
ok(await untilG(() => window.__game.zones.mods.montagne.yeti.state === 'fight', null, 10000), 'le Yéti passe à l\'attaque');
const at0 = await G(() => window.__game.zones.mods.montagne.yeti.attacks || 0);
await wait(4500);
ok(await G((a) => (window.__game.zones.mods.montagne.yeti.attacks || 0) > a, at0), 'il lance des boules de neige / tape du pied');
await shot('e3-05-yeti');
// on fige ses attaques pour tester les touches
const freeze = () => G(() => { const m = window.__game.zones.mods.montagne; const y = m.yeti; y.attackT = 999; y.action = null; y.pos.copy(m.kit.V(0, 14, -86)); y.facing = 0; y.vel.set(0, 0, 0); for (const p of window.__game.players) { p.stun = 0; } });
const takeSnow = async (id, key) => {
  await placeL('montagne', id, -8, 14.1, -75.2, Math.PI);
  await wait(250);
  await page.keyboard.press(key);
  await wait(250);
  return G((id) => { const c = window.__game.players[id - 1].carrying; return !!c && c.type === 'snowball'; }, id);
};
await freeze();
ok(await takeSnow(1, 'KeyE'), 'Gégé prend une boule de neige au tas');
await freeze();
await placeL('montagne', 1, 0, 14.1, -80.5, Math.PI);
await wait(300);
const lblY = (await action(1))?.label;
await page.keyboard.press('KeyE');
await wait(1400);
ok(await G(() => window.__game.zones.mods.montagne.yeti.hits === 0), `de face, le Yéti pare avec sa tasse (${lblY})`);
for (let i = 0; i < 3; i++) {
  await freeze();
  const got = await takeSnow(2, 'ControlRight');
  await freeze();
  await placeL('montagne', 1, 0, 14.1, -81, Math.PI);
  await placeL('montagne', 2, 1.5, 14.1, -92.5, Math.atan2(-1.5, 6.5));
  await wait(250);
  await page.keyboard.press('ControlRight');
  await untilG((n) => window.__game.zones.mods.montagne.yeti.hits > n || window.__game.zones.mods.montagne.yeti.state !== 'fight', i, 3000);
  if (!got) break;
}
ok(await G(() => { const y = window.__game.zones.mods.montagne.yeti; return y.state === 'dizzy' || y.state === 'drinkWait'; }), '3 boules dans le dos : le Yéti a le tournis');
ok(await untilG(() => window.__game.zones.mods.montagne.yeti.state === 'drinkWait', null, 12000), 'il titube jusqu\'à son chaudron');
const pumpRound = async (n) => {
  await placeL('montagne', 1, -8.2, 14.1, -88, Math.PI / 2);
  await placeL('montagne', 2, 8.2, 14.1, -88, -Math.PI / 2);
  await untilG(() => { const a = window.__game.interactions.actions; return a[1] && a[1].type === 'm-pump' && a[2] && a[2].type === 'm-pump'; }, null, 8000);
  if (n === 0) {
    await page.keyboard.press('KeyE');
    await wait(2200);
    ok(await G(() => window.__game.zones.mods.montagne.yeti.state === 'drinkWait'), 'une seule pompe : rien ne se passe');
  }
  await page.keyboard.press('KeyE');
  await page.keyboard.press('ControlRight');
  return until(() => window.__game.zones.mods.montagne.yeti.state === 'drink', null, 4000);
};
ok(await pumpRound(0), 'les deux pompes ensemble : il boit le chocolat');
ok(await untilG(() => window.__game.zones.mods.montagne.yeti.drinks === 1, null, 10000), 'chocolémie 1/3');
for (let r = 1; r < 3; r++) {
  await untilG(() => window.__game.zones.mods.montagne.yeti.state === 'fight', null, 8000);
  await G(() => window.__game.zones.mods.montagne.dizzy());
  await untilG(() => window.__game.zones.mods.montagne.yeti.state === 'drinkWait', null, 12000);
  await G(() => { for (const p of window.__game.players) p.stun = 0; });
  await pumpRound(r);
  await untilG((r) => window.__game.zones.mods.montagne.yeti.drinks > r, r, 10000);
}
ok(await G(() => window.__game.zones.mods.montagne.yeti.state === 'ko'), 'trois chaudrons : le Yéti est K.O.');
await shot('e3-06-yeti-ko');
const hotteBefore = await G(() => window.__game.zones.hotteCount);
await untilG(() => !!window.__game.dialog, null, 8000);
await skipDialogs(8);
ok(await untilG(() => window.__game.zones.current === 'village' && window.__game.missions.phase === 'final', null, 25000), 'retour au village pour le final');
await wait(900);
await skipDialogs(8);
const fin = await G(() => { const f = window.__game.zones.final; return { step: f.step, total: f.total, hotte: window.__game.zones.hotteCount, free: f.pool.filter((o) => o.state === 'free').length }; });
console.log('   final', JSON.stringify(fin), 'hotte avant', hotteBefore);
ok(fin.hotte === hotteBefore + 8 && fin.step === 'hang' && fin.total === fin.free && fin.total >= 12, 'le Yéti rend les boules : la hotte se renverse autour du sapin');

// ---------------------------------------------------------------- final : boules, courant, interrupteur
await G(() => { window.__game.cam.yaw = 0; });
await wait(1500);
const b0 = await G(() => { const o = window.__game.zones.final.pool.find((q) => q.state === 'free'); return [o.pos.x, o.pos.z]; });
await placeL('village', 1, b0[0], 0, b0[1] + 0.9, Math.PI);
await wait(300);
await page.keyboard.press('KeyE'); await wait(300);
ok(await G(() => window.__game.players[0].carrying && window.__game.players[0].carrying.finalBall), 'Gégé ramasse une boule de la hotte');
await placeL('village', 1, 0, 0, 5.6, Math.PI);
await wait(300);
await page.keyboard.press('KeyE'); await wait(800);
ok(await G(() => window.__game.zones.final.hung === 1), 'et la raccroche au sapin');
await G(() => { const g = window.__game; const f = g.zones.final; for (const o of f.pool) if (o.state === 'free') g.interactions.hang(o, g.players[1], false); });
await wait(1500);
await skipDialogs(6);
ok(await G(() => window.__game.zones.final.step === 'power'), 'toutes les boules accrochées : place au courant');
await placeL('village', 2, -7.2, 0, -5.2, Math.PI);
await wait(300);
ok((await action(2))?.type === 'denied', 'Dédé n\'a pas les bras pour le Grand Fusible');
await placeL('village', 2, 9, 0, -4, Math.PI);
await placeL('village', 1, -7.2, 0, -5.2, Math.PI);
await wait(300);
ok((await action(1))?.type === 'f-fuse', 'Gégé peut enfoncer le Grand Fusible');
await page.keyboard.press('KeyE'); await wait(300);
await placeL('village', 1, 8.6, 0, -6.6, Math.PI);
await wait(200);
await page.keyboard.down('Space');
const gegeReach = await until(() => { const a = window.__game.interactions.actions[1]; return a && a.type === 'f-plug'; }, null, 1500);
await page.keyboard.up('Space');
ok(!gegeReach, 'Gégé ne saute pas assez haut pour le câble');
await placeL('village', 1, -3, 0, 9, Math.PI);
await placeL('village', 2, 8.6, 0, -6.6, Math.PI);
await wait(400);
await page.keyboard.down('Enter');
const dReach = await until(() => { const a = window.__game.interactions.actions[2]; return a && a.type === 'f-plug'; }, null, 8000);
await page.keyboard.press('ControlRight'); await page.keyboard.up('Enter');
await wait(500);
ok(dReach && await G(() => window.__game.zones.final.step === 'switch'), 'Dédé rebranche le câble en sautant : courant rétabli');
await placeL('village', 1, -6.8, 0, 3.4, -Math.PI / 2);
await placeL('village', 2, 6.8, 0, 3.4, Math.PI / 2);
await wait(300);
await page.keyboard.press('KeyE'); await wait(2000);
ok(await G(() => window.__game.zones.final.step === 'switch' && !window.__game.finale), 'une seule manette : rien');
await page.keyboard.press('KeyE');
await page.keyboard.press('ControlRight');
await wait(400);
ok(await G(() => !!window.__game.finale && window.__game.finale.mode === 'final'), 'les deux manettes ensemble : allumage !');
await wait(6500);
ok(await G(() => window.__game.world.tree.lit >= 1 && window.__game.world.power === 1), 'le Grand Sapin brille, le village est rallumé');
await shot('e3-07-sapin');
await untilG(() => !!window.__game.dialog, null, 8000);
await skipDialogs(8);
ok(await untilG(() => window.__game.state === 'end' && !document.querySelector('#screen-victory').classList.contains('hidden'), null, 15000), 'écran de victoire');
ok(await G(() => document.querySelector('#screen-victory h2').textContent.includes('SAUVÉ')), 'Noël est sauvé');
await shot('e3-08-victoire');
ok(await G(() => !localStorage.getItem('bdn_save_v1')), 'partie terminée : sauvegarde effacée');
console.log('ERRORS', JSON.stringify(errors.slice(0, 10)));
ok(errors.length === 0, 'aucune erreur JavaScript');
console.log('FAILURES', failures.length, JSON.stringify(failures));
await browser.close();
process.exit(failures.length ? 1 : 0);
