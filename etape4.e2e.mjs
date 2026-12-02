// Test de l'étape 4 (finitions) : cartons de zone, animations d'ennui, onomatopées, village
// dans le noir, compteur d'images, envol du traîneau, ambiances sonores, aurore boréale,
// empreintes en montagne, Yéti qui ronfle, générique de fin.
// Usage : voir README § 6.  BASE_URL (défaut http://localhost:4173), CHROME_PATH (navigateur à utiliser).
import { chromium } from 'playwright';
const BASE_URL = process.env.BASE_URL || 'http://localhost:4173/';
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => { if (!localStorage.getItem('bdn_settings_v1')) localStorage.setItem('bdn_settings_v1', JSON.stringify({ quality: 'low' })); });
const failures = [];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures.push(m); };
const G = (fn, a) => page.evaluate(fn, a);
const wait = async (ms) => { const t0 = await G(() => window.__game.time); await page.waitForFunction((t) => window.__game.time >= t || window.__game.state !== 'playing', t0 + ms / 1000, { polling: 20, timeout: 240000 }); };
const untilG = async (fn, arg, gameMs = 60000) => {
  const t0 = await G(() => window.__game.time);
  for (;;) {
    if (await G(fn, arg)) return true;
    if ((await G(() => window.__game.time)) - t0 > gameMs / 1000) return false;
    await wait(100);
  }
};
const shot = (n) => page.screenshot({ path: `tests/captures/${n}.png` });
const skipDialogs = async (n = 6) => {
  for (let i = 0; i < n; i++) {
    if (await G(() => !!window.__game.dialog)) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); } else await wait(250);
  }
};
const placeL = (zone, id, x, y, z, facing = null) => G(([zone, id, x, y, z, facing]) => {
  const g = window.__game; const O = zone === 'village' ? { x: 0, z: 0 } : g.zones.mods[zone].O;
  const p = g.players[id - 1]; p.pos.set(O.x + x, y, O.z + z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); p.grounded = false; p.stun = 0; p.squashT = 0;
  if (facing !== null) p.facing = facing;
}, [zone, id, x, y, z, facing]);

await page.goto(BASE_URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 240000 });
ok(await G(() => document.querySelectorAll('.load-tip').length > 0), 'écran de chargement avec astuces');
await page.click('[data-action="new"]');
await page.waitForTimeout(800);
await page.keyboard.press('Escape');
await wait(400);
ok(await G(() => document.querySelector('#zonecard').classList.contains('show') && document.querySelector('#zonecard .zc-title').textContent.includes('village')), 'carton de titre « Zone 1 » à l\'entrée du village');
await shot('e4-01-zone1');
await G(() => { window.__game.cam.auto = false; });

// ---------------------------------------------------------------- animations d'ennui + réplique
await placeL('village', 1, -2, 0, 12, Math.PI);
await placeL('village', 2, 2, 0, 12, Math.PI);
await wait(8500);
const bored = await G(() => { const [a, b] = window.__game.players; return { ia: a.idleT, ib: b.idleT, armL: b.rig.arms[1].pivot.rotation.x, armR: a.rig.arms[0].pivot.rotation.x }; });
console.log('   ennui', JSON.stringify(bored));
ok(bored.ia > 7 && bored.ib > 7, 'les lutins inactifs s\'ennuient');
ok(bored.armL < -1.2, 'Dédé regarde sa montre');
ok(bored.armR < -0.5, 'Gégé se gratte le ventre');
await G(() => { for (const p of window.__game.players) p.idleT = 25; window.__game.cooldowns.idle = -99; });
const idleBark = await page.waitForFunction(() => ['p1', 'p2'].some((k) => window.__game.ui.bubbles.has(k)), null, { polling: 15, timeout: 8000 }).then(() => true, () => false);
ok(idleBark, 'et ils le font savoir (« On attend quoi, la Saint-Glinglin ? »)');
await shot('e4-02-ennui');

// ---------------------------------------------------------------- onomatopées
await placeL('village', 1, -2, 7.5, 13, Math.PI);
ok(await untilG(() => document.querySelectorAll('#world-layer .comic').length > 0, null, 4000), 'grosse chute : onomatopée « BOUM ! » à l\'écran');
const comicTxt = await G(() => Array.from(document.querySelectorAll('#world-layer .comic')).map((e) => e.textContent).join(' '));
console.log('   onomatopées', comicTxt);
await shot('e4-03-boum');

// ---------------------------------------------------------------- compteur d'images par seconde
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
await page.click('#screen-pause [data-action="options"]'); await page.waitForTimeout(300);
await page.click('#opt-fps'); await page.waitForTimeout(200);
await page.click('#screen-options .back'); await page.waitForTimeout(300);
await page.click('#screen-pause [data-action="resume"]'); await page.waitForTimeout(300);
ok(await untilG(() => !document.querySelector('#fps').classList.contains('hidden') && document.querySelector('#fps').textContent.includes('i/s'), null, 3000), 'option : compteur d\'images par seconde');

// ---------------------------------------------------------------- court-circuit : le village s'assombrit
const lit1 = await G(() => { const g = window.__game; g.world.power = 1; g.applyLights(0); return [g.world.hemi.intensity, g.world.M.window.emissiveIntensity]; });
const lit0 = await G(() => { const g = window.__game; g.world.power = 0.12; g.applyLights(0); return [g.world.hemi.intensity, g.world.M.window.emissiveIntensity]; });
ok(lit0[0] < lit1[0] * 0.7 && lit0[1] < lit1[1] * 0.4, 'après le court-circuit, le village est plongé dans la pénombre');

// ---------------------------------------------------------------- envol du traîneau
await G(() => { const g = window.__game; g.missions.phase = 'toFactory'; g.world.gate.setOpenInstant(); g.placeGiantOnTop(); g.world.power = 0.12; });
const sl = await G(() => { const s = window.__game.zones.sleighPos; return [s.x, s.z]; });
await placeL('village', 1, sl[0] - 1, 0, sl[1] + 1.8, Math.PI);
await placeL('village', 2, sl[0] + 1, 0, sl[1] + 1.8, Math.PI);
await wait(300);
await page.keyboard.press('KeyE'); await wait(200);
await page.keyboard.press('ControlRight'); await wait(300);
await skipDialogs(4);
ok(await untilG(() => { const g = window.__game; return g.world.sleigh.group.position.y > 3 && g.players.every((p) => p.mount && p.pos.y > 3); }, null, 4000), 'le traîneau s\'envole avec les deux lutins assis dedans');
ok(await G(() => window.__game.world.npcs.rudolphe.root.position.y > 3), 'Rudolphe tire le traîneau dans les airs');
await shot('e4-04-envol');
ok(await untilG(() => window.__game.zones.current === 'usine', null, 12000), 'arrivée à l\'usine');
await wait(400);
ok(await G(() => { const g = window.__game; return g.world.sleigh.group.position.y === 0 && g.players.every((p) => !p.mount) && Math.abs(g.players[0].pos.x - g.zones.mods.usine.O.x) < 20; }), 'le traîneau retourne à sa place, les lutins sont bien dans l\'usine');
ok(await G(() => document.querySelector('#zonecard .zc-title').textContent.includes('usine')), 'carton de titre « Zone 2 »');
ok(await G(() => window.__game.audio.ambName === 'usine' || window.__game.audio.pendingAmb === 'usine'), 'ambiance sonore de l\'usine (bourdonnement des machines)');
ok(await G(() => window.__game.zones.mods.usine.bulbs.count > 200), 'guirlandes de Noël sous les poutres de l\'usine');
await skipDialogs(6);
await shot('e4-05-usine');

// ---------------------------------------------------------------- montagne : aurore, empreintes, ambiance
await G(() => { const g = window.__game; g.missions.phase = 'mountain'; g.zones.apply('montagne'); const z = g.zones.mods.montagne; z.enter(true); g.zones.placePlayers(z.kit.V(0, 7.6, 13), 0); g.cam.yaw = 0; });
await wait(300);
ok(await G(() => document.querySelector('#zonecard .zc-title').textContent.includes('montagne')), 'carton de titre « Zone 3 »');
const au0 = await G(() => window.__game.zones.mods.montagne.aurora.material.uniforms.uTime.value);
await page.keyboard.down('KeyW'); await wait(1200); await page.keyboard.up('KeyW');
const au1 = await G(() => window.__game.zones.mods.montagne.aurora.material.uniforms.uTime.value);
ok(au1 > au0, 'une aurore boréale ondule au-dessus des sommets');
ok(await G(() => window.__game.effects.fpData.some((f) => f.age < 3 && Math.abs((f.y || 0) - 7.5) < 0.6)), 'les lutins laissent des empreintes dans la neige en altitude');
ok(await G(() => window.__game.audio.ambName === 'montagne' || window.__game.audio.pendingAmb === 'montagne'), 'ambiance sonore de la montagne (vent)');
await shot('e4-06-montagne');

// ---------------------------------------------------------------- le Yéti ronfle
await G(() => { const g = window.__game; const m = g.zones.mods.montagne; g.missions.phase = 'boss'; m.bossStarted = true; m.yeti.state = 'ko'; m.yeti.snoreT = 0.2; g.zones.placePlayers(m.kit.V(0, 14.1, -78), 0); });
ok(await untilG(() => Array.from(document.querySelectorAll('#world-layer .comic')).some((e) => e.textContent.includes('Zzz')), null, 4000), 'K.O., le Yéti ronfle (« Zzz… »)');
await shot('e4-07-zzz');

// ---------------------------------------------------------------- bruitages
const sfx = await G(() => {
  const a = window.__game.audio;
  a.init();
  const names = ['roar', 'snore', 'gulp', 'creak', 'hiss', 'sleigh', 'zap', 'whoosh'];
  try { for (const n of names) a.play(n); a.setZoneAmbience('usine'); a.setZoneAmbience('montagne'); return a.ctx ? 'ok' : 'pas de contexte audio'; } catch (e) { return 'erreur ' + e.message; }
});
ok(sfx === 'ok', `nouveaux bruitages synthétisés (Yéti, ronflement, glouglou, grincement, presse, grelots, câble) : ${sfx}`);

// ---------------------------------------------------------------- générique de fin
await G(() => { const g = window.__game; g.state = 'end'; g.input.captureKeys = false; g.ui.showHUD(false); g.ui.showVictory(g); });
await page.waitForTimeout(300);
await page.click('#screen-victory [data-action="credits"]');
await page.waitForTimeout(600);
ok(await G(() => !document.querySelector('#screen-credits').classList.contains('hidden') && document.querySelector('.credits-roll').classList.contains('rolling') && document.querySelector('.credits-roll').textContent.includes('Joyeux Noël')), 'générique de fin qui défile');
await shot('e4-08-generique');
await page.click('#screen-credits [data-action="back"]');
await page.waitForTimeout(300);
ok(await G(() => document.querySelector('#screen-credits').classList.contains('hidden') && !document.querySelector('#screen-victory').classList.contains('hidden')), 'retour à l\'écran de victoire');

// ---------------------------------------------------------------- performances (rendu logiciel, à titre indicatif)
await page.click('#screen-victory [data-action="restart"]'); await page.waitForTimeout(1200);
await page.keyboard.press('Escape'); await wait(500);
const perf = await G(async () => { const g = window.__game; let n = 0; const orig = g.frame.bind(g); g.frame = (dt) => { orig(dt); n++; }; const t0 = performance.now(); await new Promise((r) => setTimeout(r, 3000)); g.frame = orig; return { fps: +(n / ((performance.now() - t0) / 1000)).toFixed(1), calls: g.renderer.info.render.calls }; });
console.log('   perf (village, rendu logiciel)', JSON.stringify(perf));
ok(await G(() => window.__game.state === 'playing' && window.__game.world.power === 1 && window.__game.zones.current === 'village'), 'Rejouer : retour au village, lumières rallumées');
console.log('ERRORS', JSON.stringify(errors.slice(0, 10)));
ok(errors.length === 0, 'aucune erreur JavaScript');
console.log('FAILURES', failures.length, JSON.stringify(failures));
await browser.close();
process.exit(failures.length ? 1 : 0);
