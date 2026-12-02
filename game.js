// Chef d'orchestre : rendu, boucle de jeu à pas fixe, états (titre, jeu, pause, cinématiques,
// victoire), règles de la mission, réactions comiques, sons et sauvegarde.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PhysicsWorld } from './physics.js';
import { Input } from './input.js';
import { World, LAYOUT, NPC_DEFS } from './world.js';
import { Player } from './player.js';
import { SharedCamera } from './camera.js';
import { Interactions } from './interactions.js';
import { Missions } from './missions.js';
import { Effects } from './effects.js';
import { Specials } from './specials.js';
import { SideQuests, SIDE_QUESTS } from './sidequests.js';
import { BARKS, SCRIPTS, SPEAKERS } from './dialogues.js';
import { CREDITS } from './dialogues3.js';
import { Zones, ZONE_ORIGINS } from './zones.js';
import { Net, Replica } from './net.js';
import { NoRepeatPicker, clamp, damp, dampAngle, easeInOutCubic } from './utils.js';

const SETTINGS_KEY = 'bdn_settings_v1';
const FIXED = 1 / 120;
const PAUSE_QUIPS = [
  'Pause pipi autorisée. Pause apéro, on en reparle.',
  'Le Père Noël vous regarde. Il ne dit rien, mais il vous regarde.',
  'Les boules attendront. Le sapin, lui, s\'impatiente.',
  'Profitez-en pour vous étirer. Gégé, lui, s\'est étiré en 2009.',
];

export class Game {
  constructor(canvas, ui, audio) {
    this.canvas = canvas;
    this.ui = ui;
    this.audio = audio;
    this.fixedStep = FIXED;
    this.state = 'loading';
    this.time = 0;
    this.acc = 0;
    this.dialog = null;
    this.finale = null;
    this.picker = new NoRepeatPicker(3);
    this.lastAnyBark = -99;
    this.inputCooldown = 0;
    this.cooldowns = {};
    this.stats = this.freshStats();
    this.settings = this.loadSettings();
    this.fps = { acc: 0, frames: 0, low: 0, checked: false };
  }

  freshStats() {
    return { falls: { 1: 0, 2: 0 }, throws: { 1: 0, 2: 0 }, bumps: 0, passes: 0, explosions: 0, glued: 0 };
  }

  // ---------------------------------------------------------------- réglages
  loadSettings() {
    const def = { music: 0.6, sfx: 0.8, quality: 'high', autoCam: true, pad: 1, split: 'off', showFps: false, mouseSens: 1, invertY: false, mouseLock: true, server: '' };
    try {
      return { ...def, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
    } catch (e) {
      return def;
    }
  }
  saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch (e) {
      /* pas de stockage */
    }
  }
  applySettings() {
    const s = this.settings;
    this.audio.musicVolume = s.music;
    this.audio.sfxVolume = s.sfx;
    if (this.audio.ctx) {
      this.audio.setMusicVolume(s.music);
      this.audio.setSfxVolume(s.sfx);
    }
    if (this.cam) this.cam.auto = s.autoCam;
    if (this.input) this.input.setGamepadMapping(s.pad);
    if (!this.renderer) return;
    const high = s.quality === 'high';
    this.updatePixelRatio();
    this.bloomOn = high;
    const sun = this.world && this.world.sun;
    if (sun) {
      const size = high ? 2048 : 1024;
      if (sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        if (sun.shadow.map) {
          sun.shadow.map.dispose();
          sun.shadow.map = null;
        }
      }
    }
    this.resize();
  }

  /** Résolution de rendu : plus basse en écran scindé (la scène est dessinée deux fois). */
  updatePixelRatio() {
    if (!this.renderer) return;
    const high = this.settings.quality === 'high';
    let pr = Math.min(window.devicePixelRatio || 1, high ? 1.75 : 1);
    if (this.splitActive) pr = Math.min(pr, 1);
    if (Math.abs(this.renderer.getPixelRatio() - pr) > 1e-3) {
      this.renderer.setPixelRatio(pr);
      this.resize();
    }
  }

  /** Onomatopée de BD au-dessus d'un point du monde. */
  comic(pos, text, color = '#ffd34d', up = 1.4) {
    this.ui.comic(new THREE.Vector3(pos.x, pos.y + up, pos.z), text, color);
  }

  // ---------------------------------------------------------------- initialisation
  async init(progress) {
    const r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = r;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1200);
    this.envMap = this.makeEnvMap();
    this.physics = new PhysicsWorld();
    this.physics.onEvent = (t, d) => this.onPhysicsEvent(t, d);
    this.input = new Input();
    this.input.onGamepad = (msg) => this.ui.toast(msg);
    this.effects = new Effects(this);
    for (const o of this.scene.children) o.userData.noSync = true; // particules : rejouées par événements
    const before = new Set(this.scene.children);
    this.world = new World(this);
    await this.world.build(progress);
    this.zones = new Zones(this);
    this.zones.captureVillage(before);
    await this.zones.build(progress);

    const sp = LAYOUT.spawn;
    this.players = [
      new Player(this, 1, 'gege', new THREE.Vector3(sp.p1[0], 0, sp.p1[1])),
      new Player(this, 2, 'dede', new THREE.Vector3(sp.p2[0], 0, sp.p2[1])),
    ];
    this.physics.characters = this.players;
    this.cam = new SharedCamera(this.camera, this);
    // seconde caméra pour l'écran scindé (Dédé, à droite)
    this.camera2 = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1200);
    this.cam2 = new SharedCamera(this.camera2, this);
    this.cam2.focus = [this.players[1]];
    const shake1 = this.cam.addShake.bind(this.cam);
    this.cam.addShake = (v) => {
      shake1(v);
      this.cam2.addShake(v);
    };
    this.interactions = new Interactions(this);
    this.missions = new Missions(this);
    this.specials = new Specials(this);
    this.side = new SideQuests(this);
    for (const o of this.ornaments) o.onCharHit = (ch) => this.interactions.onOrnamentHitsChar(o, ch);
    this.specials.install();
    this.effects.addFireSource(this.world.braseroPos);
    this.world.lever.onReset = () => {
      if (this.missions.phase === 'barn' && !this.world.gate.open) {
        const d = this.players.find((p) => p.kind === 'dede');
        this.bark(d, 'leverAlone', 1, true);
      }
    };
    this.world.plate.onChange = (pressed) => {
      this.audio.play(pressed ? 'plateOn' : 'plateOff');
      if (pressed) {
        const g = this.players.find((p) => p.kind === 'gege');
        if (this.missions.phase === 'barn') this.bark(g, 'plateHeavy', 0.8);
        this.checkGate();
      }
    };
    this.applyNearFade();
    this.setupComposer();
    this.applySettings();
    window.addEventListener('resize', () => this.resize());
    // Pause automatique si on change d'onglet
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing' && !this.dialog && !this.finale) this.pause();
    });
    this.resize();
    this.bindUI();
    this.resetAll();
    // jeu en ligne : même scène chez l'hôte et l'invité, objets repérés par leur rang
    this.world.skyGroup.userData.noSync = true;
    for (const p of this.players) p.rig.root.userData.noSync = true;
    this.net = new Net(this);
    this.replica = new Replica(this);
    this.replica.build();
    // souris : rotation de la caméra
    this.input.bindMouse(this.canvas, () => (this.state === 'playing' || this.state === 'guest') && this.settings.mouseLock && !this.guestMenu);
    this.input.onUnlock = () => {
      this.unlockT = performance.now();
      if (this.state === 'playing' && !this.dialog && !this.finale) this.pause();
      else if (this.state === 'guest' && !this.guestMenu) this.openGuestMenu();
    };
    progress(1, 'Prêt !');
    this.renderer.compile(this.scene, this.camera);
    this.last = performance.now();
    this.toTitle();
    this.loop();
  }

  /** Carte d'environnement « crépuscule » pour les reflets des boules. */
  makeEnvMap() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const s = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 32, 16);
    const cols = [];
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 10;
      const c = new THREE.Color();
      if (y > 0) c.setRGB(0.05 + 0.6 * Math.exp(-y * 5), 0.08 + 0.3 * Math.exp(-y * 5), 0.25);
      else c.setRGB(0.55, 0.6, 0.75);
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true })));
    const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4, 2) });
    for (const [x, y, z] of [[6, 2, 3], [-5, 1.5, 6], [3, 1, -7], [-7, 3, -3]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 0.3), warm);
      b.position.set(x, y, z);
      b.lookAt(0, 0, 0);
      s.add(b);
    }
    const tex = pmrem.fromScene(s, 0.03).texture;
    pmrem.dispose();
    return tex;
  }

  /**
   * Les décors trop proches de la caméra deviennent « tramés » (transparents) au lieu de
   * boucher la vue : lampadaires, sucres d'orge, murs quand la caméra se rapproche…
   */
  applyNearFade() {
    this.nearFade = { value: 3.0 };
    this.cutU = { value: [new THREE.Vector4(), new THREE.Vector4()] };
    this.vpU = { value: new THREE.Vector4(0, 0, 1, 1) };
    const skip = new Set();
    const mark = (root) => root.traverse((o) => skip.add(o));
    for (const p of this.players) mark(p.rig.root);
    for (const o of this.ornaments) mark(o.mesh);
    mark(this.giant.mesh);
    mark(this.world.ground);
    const done = new Set();
    this.scene.traverse((o) => {
      if (!o.isMesh || skip.has(o)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m || done.has(m) || !m.isMeshStandardMaterial) continue;
        done.add(m);
        const prev = m.onBeforeCompile;
        m.onBeforeCompile = (shader, r) => {
          if (prev) prev(shader, r);
          shader.uniforms.uNearFade = this.nearFade;
          shader.uniforms.uCut = this.cutU;
          shader.uniforms.uVp = this.vpU;
          shader.fragmentShader = 'uniform float uNearFade;\nuniform vec4 uCut[2];\nuniform vec4 uVp;\n' + shader.fragmentShader.replace(
            '#include <clipping_planes_fragment>',
            `#include <clipping_planes_fragment>
            {
              // 1) fondu des décors collés à la caméra
              float nf = smoothstep(uNearFade * 0.45, uNearFade, length(vViewPosition));
              // 2) « fenêtre » autour des lutins quand un décor les cache
              vec2 ndc = ((gl_FragCoord.xy - uVp.xy) / uVp.zw) * 2.0 - 1.0;
              float aspect = uVp.z / uVp.w;
              for (int i = 0; i < 2; i++) {
                vec4 c = uCut[i];
                if (c.w > 0.0 && vViewPosition.z < c.z - 0.9) {
                  vec2 d = ndc - c.xy;
                  d.x *= aspect;
                  float rr = length(d) / c.w;
                  nf = min(nf, mix(0.18, 1.0, smoothstep(0.55, 1.0, rr)));
                }
              }
              const float bayer[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
              int bi = int(mod(gl_FragCoord.x, 4.0)) + int(mod(gl_FragCoord.y, 4.0)) * 4;
              if (nf < (bayer[bi] + 0.5) / 16.0) discard;
            }`
          );
        };
        m.customProgramCacheKey = () => 'nearfade3';
        m.needsUpdate = true;
      }
    });
  }

  /** Met à jour la position écran des lutins pour la « fenêtre » anti-occlusion. */
  updateCutouts(cam = this.camera, vx = 0, vy = 0, vw = window.innerWidth, vh = window.innerHeight) {
    const on = this.state === 'playing' && !this.dialog;
    const tanH = Math.tan((cam.fov * Math.PI) / 360);
    const pr = this.renderer.getPixelRatio();
    this.vpU.value.set(vx * pr, vy * pr, vw * pr, vh * pr);
    cam.updateMatrixWorld();
    this.players.forEach((p, i) => {
      const c = this.cutU.value[i];
      if (!on) { c.w = 0; return; }
      const v = new THREE.Vector3(p.pos.x, p.pos.y + p.height * 0.55, p.pos.z);
      const view = v.clone().applyMatrix4(cam.matrixWorldInverse);
      const depth = -view.z;
      if (depth < 0.5) { c.w = 0; return; }
      v.project(cam);
      c.set(v.x, v.y, depth, 1.75 / (depth * tanH));
    });
  }

  setupComposer() {
    const w = window.innerWidth, h = window.innerHeight;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.55, 0.55, 0.92);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  resize() {
    if (!this.renderer) return;
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
    }
  }

  // ---------------------------------------------------------------- interface
  bindUI() {
    const $ = (s) => document.querySelector(s);
    const click = () => this.audio.play('ui');
    document.addEventListener('pointerdown', () => this.ensureAudio());
    document.addEventListener('keydown', () => this.ensureAudio());
    $('#screen-title').addEventListener('click', (e) => {
      const a = e.target.closest('[data-action]');
      if (!a) return;
      click();
      if (a.dataset.action === 'new') this.newGame();
      else if (a.dataset.action === 'continue') this.continueGame();
      else if (a.dataset.action === 'controls') this.openSub('controls', 'title');
      else if (a.dataset.action === 'online') this.openSub('online', 'title');
      else if (a.dataset.action === 'options') this.openSub('options', 'title');
    });
    $('#screen-pause').addEventListener('click', (e) => {
      const a = e.target.closest('[data-action]');
      if (!a) return;
      click();
      const act = a.dataset.action;
      if (this.isGuest) return this.guestPauseAction(act);
      if (act === 'resume') this.resume();
      else if (act === 'restart') this.newGame();
      else if (act === 'unstuck') this.unstuck();
      else if (act === 'split') this.toggleSplit();
      else if (act === 'controls') this.openSub('controls', 'pause');
      else if (act === 'options') this.openSub('options', 'pause');
      else if (act === 'menu') this.toTitle();
    });
    $('#screen-victory').addEventListener('click', (e) => {
      const a = e.target.closest('[data-action]');
      if (!a) return;
      click();
      if (this.isGuest) {
        if (a.dataset.action === 'restart') this.net.toPeer({ t: 'req', a: 'restart' });
        else if (a.dataset.action === 'credits') this.ui.showCredits(CREDITS);
        else this.leaveOnline();
        return;
      }
      if (a.dataset.action === 'restart') this.newGame();
      else if (a.dataset.action === 'credits') {
        this.ui.showCredits(CREDITS);
        this.focusFirst();
      } else this.toTitle();
    });
    for (const id of ['#screen-controls', '#screen-options', '#screen-online']) {
      $(id).querySelector('.back').addEventListener('click', () => {
        this.audio.play('uiBack');
        this.ui.show(id.replace('#screen-', ''), false);
        if (this.subReturn) this.ui.show(this.subReturn, true);
        this.focusFirst();
      });
    }
    const s = this.settings;
    const music = $('#opt-music'), sfx = $('#opt-sfx'), q = $('#opt-quality'), ac = $('#opt-autocam'), pad = $('#opt-pad'), sp = $('#opt-split');
    sp.value = s.split;
    const ms = $('#opt-mouse'), inv = $('#opt-invert'), lock = $('#opt-lock');
    ms.value = s.mouseSens;
    inv.checked = !!s.invertY;
    lock.checked = !!s.mouseLock;
    ms.addEventListener('input', () => { s.mouseSens = +ms.value; this.saveSettings(); });
    inv.addEventListener('change', () => { s.invertY = inv.checked; this.saveSettings(); });
    lock.addEventListener('change', () => { s.mouseLock = lock.checked; this.saveSettings(); if (!s.mouseLock) this.input.releaseMouse(); });
    this.bindOnline();
    const fpsBox = $('#opt-fps');
    fpsBox.checked = !!s.showFps;
    fpsBox.addEventListener('change', () => { s.showFps = fpsBox.checked; this.saveSettings(); if (!s.showFps) this.ui.setFps(null); });
    sp.addEventListener('change', () => { s.split = sp.value; this.saveSettings(); this.refreshSplitBtn(); });
    this.refreshSplitBtn();
    music.value = s.music;
    sfx.value = s.sfx;
    q.value = s.quality;
    ac.checked = s.autoCam;
    pad.value = String(s.pad);
    music.addEventListener('input', () => { s.music = +music.value; this.applySettings(); this.saveSettings(); });
    sfx.addEventListener('input', () => { s.sfx = +sfx.value; this.applySettings(); this.saveSettings(); this.audio.play('pickup'); });
    q.addEventListener('change', () => { s.quality = q.value; this.applySettings(); this.saveSettings(); });
    ac.addEventListener('change', () => { s.autoCam = ac.checked; this.applySettings(); this.saveSettings(); });
    pad.addEventListener('change', () => { s.pad = +pad.value; this.applySettings(); this.saveSettings(); });
    $('#opt-clear').addEventListener('click', () => {
      Missions.clearSave();
      this.ui.toast('Sauvegarde effacée. Comme la mémoire de Gégé.');
      this.refreshContinue();
    });
    $('#dialogue').addEventListener('pointerdown', () => { this.clickAdvance = true; });
    $('#screen-credits').addEventListener('click', (e) => {
      if (!e.target.closest('[data-action="back"]')) return;
      this.audio.play('uiBack');
      this.ui.show('credits', false);
      this.ui.show('victory', true);
      this.focusFirst();
    });
  }

  ensureAudio() {
    const fresh = !this.audio.ctx;
    this.audio.init();
    if (fresh && this.audio.ctx) {
      this.audio.setMusicVolume(this.settings.music);
      this.audio.setSfxVolume(this.settings.sfx);
      if (this.state === 'title') this.audio.playMusic('title');
      else if (this.state === 'playing' || this.state === 'paused') this.audio.playMusic('game');
      if (this.zones) this.audio.setZoneAmbience(this.zones.current);
    }
  }

  openSub(name, from) {
    this.subReturn = from;
    this.ui.show(from, false);
    this.ui.show(name, true);
    this.focusFirst();
  }

  focusFirst() {
    requestAnimationFrame(() => {
      const vis = Array.from(document.querySelectorAll('.screen:not(.hidden) .btn'));
      if (vis[0]) vis[0].focus({ preventScroll: true });
    });
  }

  refreshContinue() {
    const btn = document.querySelector('#btn-continue');
    btn.disabled = !Missions.loadSave();
  }

  // ---------------------------------------------------------------- états
  resetAll() {
    this.missions.reset();
    this.stats = this.freshStats();
    this.effects.clear();
    this.ui.clearBubbles();
    for (const o of this.ornaments) o.reset();
    this.giant.reset();
    for (const k of this.crates) k.reset();
    this.world.gate.reset();
    this.world.lever.reset();
    this.world.plate.reset();
    this.world.tree.reset();
    this.side.reset();
    this.side.resetWorld();
    this.zones.reset();
    this.endFlight();
    this.world.power = 1;
    this.ui.setBoss(null);
    this.ui.fade(false);
    this.specials.reset();
    this.interactions.reset();
    this.interactions.saidFirst = false;
    const santa = this.world.npcs.santa.pos;
    for (const p of this.players) {
      p.reset();
      p.seated = false;
      p.facing = Math.atan2(santa.x - p.pos.x, santa.z - p.pos.z);
    }
    this.finale = null;
    this.dialog = null;
    this.greeted = {};
    this.cooldowns = {};
    this.giantAloneT = 0;
    this.separation = 0;
    this.audio.setRoll(0);
    this.cam.setShot(null);
    this.cam.ret = null;
    this.cam.snapBehind(0);
    this.cam2.snapBehind(0);
  }

  toTitle() {
    if (this.input) this.input.releaseMouse();
    if (this.zones && this.zones.current !== 'village') this.zones.apply('village');
    this.ui.setBoss(null);
    this.ui.fade(false);
    this.state = 'title';
    this.dialog = null;
    this.ui.hideDialogue();
    this.ui.hideOverlays();
    this.ui.showHUD(false);
    this.ui.warning(null);
    this.ui.show('loading', false);
    this.ui.show('title', true);
    this.input.captureKeys = false;
    this.refreshContinue();
    this.cam.setShot({ fn: (t) => {
      const a = t * 0.045 + 0.6;
      return { pos: new THREE.Vector3(Math.sin(a) * 34, 13 + Math.sin(t * 0.1) * 2, Math.cos(a) * 34), look: new THREE.Vector3(0, 5, 0) };
    } }, 1.5);
    this.camera.position.set(Math.sin(0.6) * 34, 13, Math.cos(0.6) * 34);
    this.cam.camPos.copy(this.camera.position);
    this.cam.look.set(0, 5, 0);
    if (this.audio.ctx) this.audio.playMusic('title');
    this.focusFirst();
  }

  async newGame() {
    Missions.clearSave();
    this.ensureAudio();
    this.ui.hideOverlays();
    this.ui.show('title', false);
    this.resetAll();
    this.ui.showHUD(true);
    this.state = 'playing';
    this.input.captureKeys = true;
    this.audio.playMusic('game');
    this.canvas.focus && this.canvas.focus();
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
    this.missions.phase = 'intro';
    const myRun = (this.runId = (this.runId || 0) + 1);
    await this.playScript('intro');
    if (this.runId !== myRun) return;
    this.missions.phase = 'collect';
    this.missions.lastProgressT = this.missions.time;
    this.ui.zoneCard('ZONE 1', 'Le village des boules perdues', 'Saint-Grelottin-sur-Boules · 22 h 47');
    this.ui.banner('MISSION', 'Accrochez 8 boules rouges au Grand Sapin !');
    this.audio.play('objective');
    this.missions.save();
  }

  continueGame() {
    const s = Missions.loadSave();
    if (!s) return this.newGame();
    this.ensureAudio();
    this.ui.hideOverlays();
    this.ui.show('title', false);
    this.resetAll();
    this.runId = (this.runId || 0) + 1;
    const m = this.missions;
    m.phase = s.phase;
    m.score = s.score || m.score;
    m.hangs = s.hangs || m.hangs;
    m.thrownHangs = s.thrownHangs || m.thrownHangs;
    m.time = s.time || 0;
    m.lastProgressT = m.time;
    if (s.stats) this.stats = { ...this.freshStats(), ...s.stats };
    for (const id of s.hungIds || []) {
      const o = this.ornaments.find((q) => q.saveId === id);
      if (!o || o.state === 'hung') continue;
      const slot = this.world.tree.takeSlot();
      if (!slot) continue;
      o.state = 'hung';
      o.pos.copy(slot);
      o.mesh.position.copy(slot);
      o.mesh.quaternion.identity();
      o.applyVisibility();
      m.hungIds.push(id);
      if (o.type === 'red') m.redHung++;
      else m.goldHung++;
    }
    this.side.load(s.side);
    this.zones.load(s.zones);
    const late = ['toFactory', 'factory', 'mountain', 'boss', 'final'].includes(m.phase);
    if (late) {
      // la Boule de Cime trône déjà au sommet du sapin, éteint
      this.world.gate.setOpenInstant();
      this.world.lever.locked = true;
      this.world.lever.pulled = true;
      this.placeGiantOnTop();
      this.world.tree.setLit(0);
      this.world.power = 0.12;
    }
    if (m.phase === 'boss') m.phase = 'mountain';
    if (m.phase === 'toFactory') {
      this.zones.placePlayers(new THREE.Vector3(9, 0, 22), Math.PI * 0.85);
    } else if (m.phase === 'factory') {
      this.zones.apply('usine');
      this.zones.placePlayers(this.zones.mods.usine.resumePoint(), 0);
    } else if (m.phase === 'mountain') {
      this.zones.apply('montagne');
      this.zones.placePlayers(this.zones.mods.montagne.resumePoint(), 0);
      this.audio.playMusic('game');
    } else if (m.phase === 'final') {
      this.zones.placePlayers(new THREE.Vector3(0, 0, 14), 0);
      this.zones.final.start(true);
    } else if (m.phase === 'giant') {
      this.world.gate.setOpenInstant();
      this.world.lever.locked = true;
      this.world.lever.pulled = true;
      this.players[0].reset(new THREE.Vector3(-1.6, 0, -24));
      this.players[1].reset(new THREE.Vector3(1.6, 0, -24));
      this.cam.snapBehind(Math.PI);
    } else if (m.phase === 'barn') {
      this.players[0].reset(new THREE.Vector3(-1.6, 0, -14));
      this.players[1].reset(new THREE.Vector3(1.6, 0, -14));
      this.cam.snapBehind(0);
    }
    this.ui.showHUD(true);
    this.state = 'playing';
    this.input.captureKeys = true;
    this.audio.playMusic('game');
    this.ui.banner('PARTIE REPRISE', m.objective().title);
  }

  pause() {
    if (this.state !== 'playing' || this.dialog) return;
    this.input.releaseMouse();
    this.state = 'paused';
    this.input.captureKeys = false;
    document.querySelector('.pause-quip').textContent = PAUSE_QUIPS[Math.floor(Math.random() * PAUSE_QUIPS.length)];
    this.ui.setPauseCarnet(this.ui.sqHtml || '');
    this.ui.show('pause', true);
    this.focusFirst();
  }

  resume() {
    this.ui.hideOverlays();
    this.state = 'playing';
    this.input.captureKeys = true;
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
  }

  unstuck() {
    const ph = this.missions.phase;
    let base = ph === 'giant' ? new THREE.Vector3(0, 0, -24) : new THREE.Vector3(2.5, 0, 13);
    if (this.zones.current !== 'village') base = this.zones.respawnPoint(this.players[0]) || base;
    this.players.forEach((p, i) => {
      if (p.carrying) {
        const c = p.carrying;
        if (c.kind === 'crate') { c.carried = false; c.reset(); } else c.reset();
        p.carrying = null;
      }
      p.reset(base.clone().add(new THREE.Vector3(i ? 1.6 : -1.6, 0, 0)));
    });
    if (this.zones.current === 'village') {
      for (const o of this.ornaments) {
        if (o.state === 'free' && (o.zone || 'village') === 'village' && (o.pos.y > 6 || Math.abs(o.pos.x) > 45 || Math.abs(o.pos.z) > 45)) o.reset();
      }
    }
    this.cam.snapBehind(this.cam.yaw);
    this.cam2.snapBehind(this.cam2.yaw);
    this.resume();
    this.ui.toast('Les lutins ont été téléportés. Ils ne se souviennent de rien.');
  }

  // ---------------------------------------------------------------- boucle
  loop() {
    requestAnimationFrame(() => this.loop());
    const now = performance.now();
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt <= 0) return;
    try {
      this.input.update();
      this.frame(dt);
      this.input.endFrame();
      this.render(dt);
    } catch (err) {
      console.error(err);
      if (!this.crashed) {
        this.crashed = true;
        this.ui.toast('Erreur : ' + err.message, 6000);
      }
    }
  }

  /** Navigation des menus à la manette (croix haut/bas + A). */
  menuGamepad() {
    const inp = this.input;
    if (!inp.padConfirm && !inp.padNav) return;
    const btns = Array.from(document.querySelectorAll('.screen:not(.hidden) .btn:not(:disabled)'));
    if (!btns.length) return;
    let i = btns.indexOf(document.activeElement);
    if (inp.padNav) {
      i = i < 0 ? 0 : (i + inp.padNav + btns.length) % btns.length;
      btns[i].focus();
    } else if (inp.padConfirm) {
      (i >= 0 ? btns[i] : btns[0]).click();
    }
  }

  frame(dt) {
    if (this.isGuest) return this.frameGuest(dt);
    const online = this.net && this.net.role === 'host' && this.net.peer;
    // souris -> caméra (celle de Gégé en écran scindé ou en ligne)
    if (this.state === 'playing') this.cam.addMouse(this.input.mouse.dx, this.input.mouse.dy, this.settings.mouseSens, this.settings.invertY);
    if (online) this.replica.applyRemoteInput(this.input);
    this.frameLocal(dt);
    if (this.net && this.net.role === 'host') this.replica.hostTick(dt);
  }

  frameLocal(dt) {
    this.clickAdvanceFrame = this.clickAdvance;
    this.clickAdvance = false;
    const st = this.state;
    if (st === 'title' || st === 'paused' || st === 'end') this.menuGamepad();
    if (st === 'paused') {
      if (this.input.pausePressed && performance.now() - (this.unlockT || 0) > 400) this.resume();
      this.updateVisuals(0);
      return;
    }
    if (st === 'title' || st === 'end') {
      this.simulate(dt, false);
      this.updateVisuals(dt);
      if (this.finale) this.updateFinale(dt);
      return;
    }
    if (st === 'playing') {
      if (this.input.pausePressed && !this.dialog && !this.finale) {
        this.pause();
        return;
      }
      this.time += dt;
      if (!this.finale) this.missions.time += dt;
      if (this.inputCooldown > 0) this.inputCooldown -= dt;
      const controls = !this.dialog && !this.finale;
      this.simulate(dt, controls);
      if (this.dialog) this.updateDialog(dt);
      if (controls && this.inputCooldown <= 0) this.interactions.update(dt);
      if (this.finale) this.updateFinale(dt);
      this.updateRules(dt, controls);
      this.updateVisuals(dt);
      this.updatePerf(dt);
    }
  }

  simulate(dt, controls) {
    const zero = { x: 0, y: 0, run: false, jumpHeld: false, jumpPressed: false, interactPressed: false, cam: 0 };
    const inp = { 1: controls ? this.input.players[1] : zero, 2: controls ? this.input.players[2] : zero };
    for (const p of this.players) p.frameInput(inp[p.id]);
    this.acc += dt;
    let steps = 0;
    while (this.acc >= FIXED && steps < 8) {
      this.stepPhysics(FIXED, inp);
      this.acc -= FIXED;
      steps++;
    }
    if (steps >= 8) this.acc = 0;
  }

  stepPhysics(h, inp) {
    const [a, b] = this.players;
    const split = this.splitActive;
    for (const p of this.players) {
      if (p.noStandT > 0) p.noStandT -= h;
      if (p.mount) {
        // assis dans le traîneau : on suit le siège
        p.prevPos.copy(p.pos);
        p.pos.copy(p.mount());
        p.vel.set(0, 0, 0);
        p.grounded = true;
        continue;
      }
      const remote = p.id === 2 && this.onlineHost;
      if (remote ? this.replica.remote && this.replica.remote.mo : this.cam.mouseT > 0 && (p.id === 1 || !split)) p.basisLocked = false;
      const yaw = remote ? (this.replica.remote ? this.replica.remote.yaw : this.cam.yaw) : split && p.id === 2 ? this.cam2.yaw : this.cam.yaw;
      p.fixedUpdate(h, inp[p.id], yaw);
    }
    if (a.mount || b.mount) return;
    // Plateforme vivante : on suit le lutin sur lequel on est perché
    for (const p of this.players) {
      const o = p === a ? b : a;
      if (p.groundRef === o) {
        p.pos.x += o.pos.x - o.prevPos.x;
        p.pos.z += o.pos.z - o.prevPos.z;
      }
    }
    const bump = this.physics.resolveCharacterPair(a, b);
    if (bump && bump.impact > 4.2) this.onBump(bump);
    this.checkStacking();
    this.applyLeash();
    const zn = this.zones.current;
    this.zones.fixed(h);
    for (const k of this.crates) if ((k.zone || 'village') === zn) this.physics.stepCrate(k, h);
    for (const s of this.physics.spheres) {
      if (s.kinematic && s.state === 'free') continue;
      const z = s.zone || 'village';
      if (z !== '*' && z !== zn) continue;
      this.physics.stepSphere(s, h);
    }
    if (zn === 'village') this.updateGiant(h);
    const tree = this.world.tree;
    const B = this.zones.info.bounds;
    const killY = this.zones.info.killY;
    for (const o of this.ornaments) {
      if (o.state !== 'free') continue;
      const oz = o.zone || 'village';
      if (oz !== '*' && oz !== zn) continue;
      if (o.thrownBy) {
        o.thrownT += h;
        if (o.hangable && tree.catchesThrown(o.pos)) {
          const thrower = o.thrownBy;
          this.interactions.hang(o, thrower, true);
          continue;
        }
        if (o.type !== 'sticky' && o.type !== 'explosive' && (o.thrownT > 3 || (o.supported && o.vel.lengthSq() < 4))) o.thrownBy = null;
        if ((o.type === 'sticky' || o.type === 'explosive') && o.thrownT > 6) o.thrownBy = null;
      }
      if (o.pos.y < killY + 3 || o.pos.x < B.x0 || o.pos.x > B.x1 || o.pos.z < B.z0 || o.pos.z > B.z1) {
        if (oz === '*') o.despawn();
        else o.reset();
      }
    }
    for (const p of this.players) {
      if (p.pos.y < killY || p.pos.x < B.x0 - 1 || p.pos.x > B.x1 + 1 || p.pos.z < B.z0 - 1 || p.pos.z > B.z1 + 1) {
        const o = p === a ? b : a;
        const rp = this.zones.respawnPoint(p);
        if (p.carrying) {
          const c = p.carrying;
          p.carrying = null;
          if (c.kind === 'crate') { c.carried = false; c.reset(); } else if (c.zone === '*') c.despawn(); else c.reset();
        }
        p.reset(rp || new THREE.Vector3(o.pos.x + 1.5, Math.max(0, o.pos.y) + 2, o.pos.z));
        this.stats.falls[p.id]++;
        this.bark(p, 'respawn', 1, true);
      }
    }
  }

  // ---------------------------------------------------------------- règles et réactions
  checkStacking() {
    const g = this.players.find((p) => p.kind === 'gege');
    const d = this.players.find((p) => p.kind === 'dede');
    if (g.groundRef === d) {
      // Gégé sur la tête de Dédé : mauvaise idée.
      d.squashT = 1.2;
      d.noStandT = 1.2;
      const dx = g.pos.x - d.pos.x, dz = g.pos.z - d.pos.z;
      const l = Math.hypot(dx, dz) || 1;
      const nx = l > 0.05 ? dx / l : Math.sin(g.facing), nz = l > 0.05 ? dz / l : Math.cos(g.facing);
      g.vel.set(nx * 5, 6.5, nz * 5);
      g.grounded = false;
      g.groundRef = null;
      this.audio.play('squash');
      this.comic(d.pos, 'SPROTCH !', '#ff7be5', 1.2);
      this.bark(d, 'squash', 1, true);
      this.effects.snowPuff(d.pos, 14, 1.2);
    }
    if (d.groundRef === g && this.cooldown('stoodOn', 14)) this.bark(g, 'stoodOn', 0.8);
  }

  applyLeash() {
    const [a, b] = this.players;
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
    const d = Math.hypot(dx, dz);
    this.separation = d;
    const MAX = this.splitActive || this.onlineHost ? 90 : 26;
    if (d > MAX) {
      const nx = dx / d, nz = dz / d, ex = (d - MAX) / 2;
      a.pos.x += nx * ex; a.pos.z += nz * ex;
      b.pos.x -= nx * ex; b.pos.z -= nz * ex;
      const va = a.vel.x * nx + a.vel.z * nz;
      if (va < 0) { a.vel.x -= nx * va; a.vel.z -= nz * va; }
      const vb = b.vel.x * nx + b.vel.z * nz;
      if (vb > 0) { b.vel.x -= nx * vb; b.vel.z -= nz * vb; }
      if (this.cooldown('leash', 9)) {
        const who = Math.random() < 0.5 ? a : b;
        this.bark(who, 'leash_' + who.kind, 1, true);
      }
    }
  }

  onBump(bump) {
    this.stats.bumps++;
    const [a, b] = this.players;
    const k = Math.min(3, bump.impact * 0.35);
    a.vel.x -= bump.nx * k; a.vel.z -= bump.nz * k;
    b.vel.x += bump.nx * k; b.vel.z += bump.nz * k;
    if (this.cooldown('bump', 2.5)) {
      this.audio.play('bump');
      const who = Math.random() < 0.5 ? a : b;
      this.bark(who, 'bump_' + who.kind, 0.85);
      this.effects.dust(new THREE.Vector3((a.pos.x + b.pos.x) / 2, (a.pos.y + b.pos.y) / 2, (a.pos.z + b.pos.z) / 2), 8);
    }
  }

  updateGiant(h) {
    const gb = this.giant;
    if (!gb || gb.state !== 'free') return;
    const pushers = [];
    for (const p of this.players) {
      if (!(p.giantContactT > 0) || !p.canAct) continue;
      const dx = gb.pos.x - p.pos.x, dz = gb.pos.z - p.pos.z;
      const l = Math.hypot(dx, dz) || 1;
      if (l > gb.r + p.radius + 0.5) continue;
      const into = (p.moveDir.x * dx + p.moveDir.z * dz) / l;
      if (into > 0.35) pushers.push({ x: dx / l, z: dz / l });
    }
    const sp = Math.hypot(gb.vel.x, gb.vel.z);
    if (pushers.length >= 2) {
      let ax = pushers[0].x + pushers[1].x, az = pushers[0].z + pushers[1].z;
      const l = Math.hypot(ax, az) || 1;
      ax /= l; az /= l;
      gb.vel.x += ax * 9 * h;
      gb.vel.z += az * 9 * h;
      const s2 = Math.hypot(gb.vel.x, gb.vel.z);
      if (s2 > 3.3) { gb.vel.x *= 3.3 / s2; gb.vel.z *= 3.3 / s2; }
      this.giantAloneT = 0;
      if (this.cooldown('giantTogether', 7)) this.bark(this.players[Math.random() < 0.5 ? 0 : 1], 'giantTogether', 0.9);
    } else if (pushers.length === 1) {
      if (sp < 0.15) {
        gb.vel.x += pushers[0].x * 1.2 * h;
        gb.vel.z += pushers[0].z * 1.2 * h;
      }
      this.giantAloneT += h;
      if (this.giantAloneT > 1.0 && this.cooldown('giantAlone', 8)) {
        const p = this.players.find((q) => q.giantContactT > 0);
        this.bark(p, 'giantAlone', 1, true);
      }
    } else this.giantAloneT = 0;
    this.audio.setRoll(sp / 3);
    const tree = this.world.tree.center;
    const dist = Math.hypot(gb.pos.x - tree.x, gb.pos.z - tree.z);
    if (dist < 5.3 && !this.finale) {
      if (this.missions.phase === 'giant') this.startFinale('blackout');
    }
  }

  cooldown(key, sec) {
    const t = this.time;
    if (this.cooldowns[key] !== undefined && t - this.cooldowns[key] < sec) return false;
    this.cooldowns[key] = t;
    return true;
  }

  updateRules(dt, controls) {
    const m = this.missions;
    const w = this.world;
    // Avertissement d'éloignement (inutile en écran scindé : chacun sa vue)
    if (controls && this.separation > 19 && !this.splitActive && !this.onlineHost) {
      if (!this.warned) {
        this.warned = true;
        this.audio.play('warning');
        this.warnText = this.picker.pick('distance', BARKS.distance);
      }
      this.ui.warning(`⚠ ${this.warnText}`);
    } else {
      this.warned = false;
      this.ui.warning(null);
    }
    // Plaque & levier
    w.indicators.plate.color.setRGB(...(w.plate.pressed ? [0.2, 2.6, 0.4] : [2.5, 0.2, 0.15]));
    w.indicators.lever.color.setRGB(...(w.lever.pulled ? [0.2, 2.6, 0.4] : [2.5, 0.2, 0.15]));
    if (m.phase === 'barn') {
      this.checkGate();
      const d = this.players.find((p) => p.kind === 'dede');
      if (w.plate.weight > 0 && !w.plate.pressed && d.grounded && Math.hypot(d.pos.x - w.plate.pos.x, d.pos.z - w.plate.pos.z) < 1.3) {
        if (this.cooldown('plateLight', 10)) this.bark(d, 'plateLight', 1, true);
      }
    }
    // Remise plongée dans le noir
    const rem = w.remise && w.remise.interior;
    for (const p of this.players) {
      const b = rem && rem.bounds;
      const inside = b && p.pos.x > b.x0 && p.pos.x < b.x1 && p.pos.z > b.z0 && p.pos.z < b.z1;
      const lit = inside && this.side.lightNear(p.pos, 5);
      p.shiver = !!inside && !lit && w.darkness > 0.5;
      if (p.shiver && this.cooldown('dark' + p.id, 10)) this.bark(p, 'dark', 1, true);
      if (inside && lit && this.cooldown('darkLit', 40)) this.bark(p, 'darkLit', 0.8);
    }
    // Patinage sur la glace
    for (const p of this.players) {
      if (p.grounded && p.surface === 'ice' && Math.hypot(p.vel.x, p.vel.z) > 3 && this.cooldown('ice' + p.id, 16)) {
        this.bark(p, 'ice', 0.8);
        this.audio.play('slip');
      }
      if (p.blockedByHeavy && this.cooldown('heavyBlocked', 12)) this.bark(p, 'heavyBlocked', 1);
      if (p.pushingCrate && p.pushingCrate.heavy && this.cooldown('heavyPush', 14)) this.bark(p, 'heavyPush', 0.9);
    }
    if (controls) this.zones.rules(dt);
    // Ils s'ennuient ? Ils le disent.
    if (controls && this.players.every((p) => p.idleT > 18) && this.cooldown('idle', 35)) {
      const p = this.players[Math.random() < 0.5 ? 0 : 1];
      this.bark(p, 'idle_' + p.kind, 1, true);
    }
    // Le traîneau : il faut y monter à deux
    for (const p of this.players) {
      if (!p.seated) continue;
      const sl = this.zones.sleighPos;
      if (this.missions.phase !== 'toFactory' || Math.hypot(p.pos.x - sl.x, p.pos.z - sl.z) > 3.8) p.seated = false;
    }
    if (this.zones.current !== 'village') return;
    // Salutations des habitants
    for (const npc of Object.values(w.npcs)) {
      if (npc.id === 'santa' || this.greeted[npc.id]) continue;
      if (this.players.some((p) => Math.hypot(p.pos.x - npc.pos.x, p.pos.z - npc.pos.z) < (npc.snowman ? 6 : 4.5))) {
        this.greeted[npc.id] = true;
        const p = this.players.find((q) => Math.hypot(q.pos.x - npc.pos.x, q.pos.z - npc.pos.z) < 7);
        this.interactions.talk(p, npc, true);
      }
    }
    // Indice si les joueurs sèchent
    if (m.phase === 'collect' && m.time - m.lastProgressT > 75 && this.cooldown('hint', 60)) {
      const left = this.ornaments.filter((o) => o.state === 'free' && o.type === 'red' && o.hint);
      if (left.length) {
        const o = left[Math.floor(Math.random() * left.length)];
        this.ui.toast(`Kévin chuchote : « Y'a une boule ${o.hint}… »`, 4000);
      }
    }
    // PNJ qui se tournent vers leur interlocuteur
    for (const npc of Object.values(w.npcs)) {
      const target = npc.turnT > 0 && npc.turnTo ? Math.atan2(npc.turnTo.pos.x - npc.pos.x, npc.turnTo.pos.z - npc.pos.z) : npc.baseFacing;
      if (npc.turnT > 0) npc.turnT -= dt;
      npc.root.rotation.y = dampAngle(npc.root.rotation.y, target, 4, dt);
    }
  }

  checkGate() {
    const w = this.world;
    if (this.missions.phase !== 'barn' || w.gate.open) return;
    if (w.plate.pressed && w.lever.pulled) this.openGate();
  }

  onLeverAttempt(p) {
    const w = this.world;
    const ph = this.missions.phase;
    if (ph === 'intro' || ph === 'collect') {
      this.npcSay(w.npcs.ginette, this.picker.pick('leverLocked', BARKS.leverLocked), p);
      this.audio.play('denied');
      p.startAction('denied', 0.6);
      return;
    }
    if (w.gate.open || !w.lever.pull()) return;
    this.audio.play('lever');
    p.startAction('pickup', 0.3);
    if (!w.plate.pressed) this.ui.toast('Levier tiré ! Il faut aussi du poids sur la plaque, vite !');
    this.checkGate();
  }

  async openGate() {
    const w = this.world;
    w.gate.openGate();
    w.lever.locked = true;
    this.audio.play('gate');
    this.cam.addShake(0.35);
    this.missions.phase = 'giant';
    this.missions.giantStartDist = null;
    this.missions.save();
    const run = this.runId;
    await this.wait(1.4);
    if (run !== this.runId) return;
    await this.playScript('gateOpen');
    if (run !== this.runId) return;
    this.ui.banner('NOUVEL OBJECTIF', 'Roulez la Boule de Cime jusqu\'au sapin… à deux !');
    this.audio.play('objective');
  }

  async onCollectComplete() {
    this.missions.phase = 'barn';
    this.missions.save();
    const run = this.runId;
    await this.wait(1.0);
    if (run !== this.runId) return;
    await this.playScript('collectDone');
    if (run !== this.runId) return;
    this.ui.banner('NOUVEL OBJECTIF', 'Ouvrez la grange de Mémé Ginette');
    this.audio.play('objective');
  }

  wait(sec) {
    return new Promise((res) => {
      const start = this.time;
      const check = () => {
        if (this.time - start >= sec || this.state === 'title') res();
        else requestAnimationFrame(check);
      };
      check();
    });
  }

  // ---------------------------------------------------------------- cinématiques du sapin
  /** Pose la Boule de Cime au sommet du sapin (reprise de partie). */
  placeGiantOnTop() {
    const gb = this.giant;
    const tree = this.world.tree;
    gb.state = 'cine';
    gb.vel.set(0, 0, 0);
    gb.mesh.position.set(tree.center.x, tree.topY + 0.6, tree.center.z);
    gb.mesh.quaternion.identity();
    gb.mesh.scale.setScalar(0.6);
    gb.halo.position.copy(gb.mesh.position);
    gb.pos.copy(gb.mesh.position);
  }

  /**
   * mode 'blackout' : la Boule de Cime monte au sommet, le sapin s'allume… et tout saute.
   * mode 'final' : le Grand Interrupteur est abaissé, le sapin s'illumine pour de bon.
   */
  startFinale(mode = 'final') {
    const gb = this.giant;
    this.missions.phase = mode === 'blackout' ? 'blackout' : 'finale';
    if (mode === 'blackout') {
      gb.state = 'cine';
      gb.vel.set(0, 0, 0);
    }
    this.audio.setRoll(0);
    for (const p of this.players) {
      p.frozen = true;
      if (p.carrying) {
        const c = p.carrying;
        p.carrying = null;
        if (c.kind === 'crate') c.carried = false;
        else c.state = 'free';
      }
    }
    this.ui.setPrompt(1, null);
    this.ui.setPrompt(2, null);
    this.ui.clearMarkers();
    this.finale = { mode, t: 0, from: gb.mesh.position.clone(), q: gb.mesh.quaternion.clone(), stage: 0, fw: 0 };
    if (mode === 'final') {
      Missions.clearSave();
      this.stats.endTime = this.missions.time;
    }
  }

  updateFinale(dt) {
    const f = this.finale;
    if (f.mode === 'blackout') return this.updateBlackout(dt);
    const tree = this.world.tree;
    f.t += dt;
    if (f.stage === 0) {
      f.stage = 1;
      this.cam.setShot({ fn: (t) => ({ pos: new THREE.Vector3(Math.sin(t * 0.12 + 0.3) * 19, 6 + t * 0.4, Math.cos(t * 0.12 + 0.3) * 19), look: new THREE.Vector3(0, 6 + Math.min(t, 4) * 0.6, 0) }) }, 1.6);
      this.npcSay(this.world.npcs.santa, 'Trois… deux… un…', null, 3);
      f.count = 3;
    }
    if (f.stage === 1) {
      const c = 3 - Math.floor(f.t);
      if (c !== f.count && c > 0) {
        f.count = c;
        this.audio.play('switch');
      }
      this.ui.banner(c > 0 ? String(c) : 'ALLUMAGE !', '');
      if (f.t >= 3) {
        f.stage = 2;
        f.t2 = 0;
        this.audio.play('treeLights');
        this.audio.play('hang');
        const top = new THREE.Vector3(tree.center.x, tree.topY + 0.6, tree.center.z);
        this.effects.sparkleBurst(top, 0xffd34d, 70, 8);
        this.missions.score[1] += 150;
        this.missions.score[2] += 150;
        this.ui.floatText(top.clone().add(new THREE.Vector3(0, 1.5, 0)), '+300', '#ffd34d');
      }
    }
    if (f.stage === 2) {
      f.t2 += dt;
      tree.setLit(clamp(f.t2 / 2.5, 0, 1));
      this.world.power = Math.min(1, 0.12 + f.t2 / 2.5);
      if (f.t2 >= 2.6) {
        f.stage = 3;
        f.t3 = 0;
        tree.setLit(1);
        this.world.power = 1;
        this.audio.play('fanfare');
        this.audio.playMusic('title');
        for (const p of this.players) p.victory = true;
        this.ui.banner('LE SAPIN BRILLE !', 'Noël est sauvé. Pour de vrai, cette fois.');
      }
    }
    if (f.stage >= 3) {
      f.fw -= dt;
      if (f.fw <= 0) {
        f.fw = 0.4 + Math.random() * 0.5;
        const a = Math.random() * Math.PI * 2;
        this.effects.firework(new THREE.Vector3(Math.cos(a) * 14, 2, Math.sin(a) * 14), [0xff4d5e, 0xffd34d, 0x6be37e, 0x5fb3ff, 0xff7be5][Math.floor(Math.random() * 5)]);
      }
    }
    if (f.stage === 3) {
      f.t3 += dt;
      if (f.t3 >= 2.0) {
        f.stage = 4;
        const run = this.runId;
        this.playScript('finale').then(() => {
          if (run !== this.runId) return;
          this.missions.phase = 'done';
          this.state = 'end';
          this.input.captureKeys = false;
          this.ui.showHUD(false);
          this.ui.showVictory(this);
          this.cam.setShot({ fn: (t) => ({ pos: new THREE.Vector3(Math.sin(t * 0.08 + 1) * 22, 9, Math.cos(t * 0.08 + 1) * 22), look: new THREE.Vector3(0, 6, 0) }) }, 1.2);
          this.focusFirst();
        });
      }
    }
  }

  updateBlackout(dt) {
    const f = this.finale;
    const gb = this.giant;
    const tree = this.world.tree;
    f.t += dt;
    const top = new THREE.Vector3(tree.center.x, tree.topY + 0.6, tree.center.z);
    if (f.stage === 0) {
      f.stage = 1;
      this.cam.setShot({ fn: (t) => ({ pos: new THREE.Vector3(Math.sin(t * 0.12 + 0.3) * 19, 6 + t * 0.4, Math.cos(t * 0.12 + 0.3) * 19), look: new THREE.Vector3(0, 6 + Math.min(t, 4) * 0.6, 0) }) }, 1.6);
      this.npcSay(this.world.npcs.santa, 'Ça, c\'est une boule ! Allez hop, tout en haut !', null, 3);
    }
    if (f.t > 0.8 && f.t < 3.6) {
      const k = easeInOutCubic((f.t - 0.8) / 2.8);
      gb.mesh.position.lerpVectors(f.from, top, k);
      gb.mesh.position.y += Math.sin(k * Math.PI) * 3;
      gb.mesh.scale.setScalar(1 - 0.4 * k);
      gb.mesh.rotation.y += dt * 2;
      gb.halo.position.copy(gb.mesh.position);
    }
    if (f.t >= 3.6 && f.stage === 1) {
      f.stage = 2;
      this.placeGiantOnTop();
      this.effects.sparkleBurst(top, 0xffd34d, 60, 7);
      this.audio.play('hang');
      this.audio.play('treeLights');
      this.missions.score[1] += 100;
      this.missions.score[2] += 100;
      this.ui.floatText(top.clone().add(new THREE.Vector3(0, 1.5, 0)), '+200', '#ffd34d');
    }
    if (f.stage === 2) {
      // le sapin s'allume… clignote… et PFFZZT
      const u = f.t - 3.6;
      tree.setLit(u < 1.2 ? clamp(u / 1.2, 0, 1) : u < 2.2 ? (Math.sin(u * 40) > 0 ? 1 : 0.2) : 0);
      if (u >= 2.2) {
        f.stage = 3;
        tree.setLit(0);
        this.world.power = 0.12;
        this.audio.play('boo');
        this.audio.play('bigFall');
        this.cam.addShake(0.6);
        this.effects.sparkleBurst(new THREE.Vector3(0, 3, 0), 0x9fd8ff, 50, 6);
      }
    }
    if (f.stage === 3 && f.t >= 6.6) {
      f.stage = 4;
      const run = this.runId;
      this.playScript('blackout').then(() => {
        if (run !== this.runId) return;
        this.finale = null;
        for (const p of this.players) p.frozen = false;
        this.cam.setShot(null);
        this.missions.phase = 'toFactory';
        this.missions.save();
        this.ui.banner('NOUVEL OBJECTIF', 'Montez à deux dans le traîneau, direction l\'usine !');
        this.audio.play('objective');
      });
    }
  }

  // ---------------------------------------------------------------- voyages entre les zones
  async boardSleigh() {
    if (this.boarding) return;
    this.boarding = true;
    const run = this.runId;
    for (const p of this.players) p.frozen = true;
    await this.playScript(this.side.done.greve ? 'sleighWorking' : 'sleigh');
    this.boarding = false;
    if (run !== this.runId) return;
    this.missions.phase = 'factory';
    await this.sleighTakeoff();
    if (run !== this.runId) return;
    const fz = this.zones.mods.usine;
    await this.zones.travel('usine', fz.spawn, 0, 'En route pour l\'usine du Père Noël…');
    this.endFlight();
    if (run !== this.runId) return;
    this.missions.save();
    fz.enter(false);
  }

  /** Le traîneau s'envole avec les deux lutins à bord (et Rudolphe devant). */
  async sleighTakeoff() {
    const sl = this.world.sleigh;
    if (!sl) return;
    const g = sl.group;
    const rot = g.rotation.y;
    const fwd = new THREE.Vector3(Math.sin(rot), 0, Math.cos(rot));
    this.flight = { t: 0, start: sl.home.clone(), fwd, rot, sparkT: 0 };
    const seat = (sx, sz) => () => g.localToWorld(new THREE.Vector3(sx, 0.95, sz));
    this.players[0].mount = seat(-0.38, -0.1);
    this.players[1].mount = seat(0.38, 0.45);
    for (const p of this.players) {
      p.facing = rot;
      p.seated = false;
    }
    this.cam.setShot({ fn: () => {
      const c = g.position;
      return { pos: new THREE.Vector3(c.x - fwd.x * 9 + fwd.z * 6, c.y + 4.5, c.z - fwd.z * 9 - fwd.x * 6), look: new THREE.Vector3(c.x + fwd.x * 3, c.y + 1, c.z + fwd.z * 3) };
    } }, 2.2);
    this.audio.play('sleigh');
    this.audio.play('whoosh');
    this.bark(this.players[0], 'sleighGo', 1, true);
    await this.wait(3.4);
  }

  updateFlight(dt) {
    const f = this.flight;
    if (!f) return;
    const sl = this.world.sleigh;
    f.t += dt;
    const u = Math.min(1, f.t / 3.4);
    const g = sl.group;
    g.position.set(f.start.x + f.fwd.x * u * u * 48, f.start.y + u * u * 26 + Math.sin(f.t * 8) * 0.08 * u, f.start.z + f.fwd.z * u * u * 48);
    g.rotation.x = -0.22 * Math.min(1, u * 3);
    const rud = this.world.npcs.rudolphe;
    rud.root.position.set(g.position.x + f.fwd.x * 3.4, g.position.y + 0.3 + Math.sin(f.t * 10) * 0.15, g.position.z + f.fwd.z * 3.4);
    rud.root.rotation.y = f.rot;
    f.sparkT -= dt;
    if (f.sparkT <= 0 && f.t > 0.4) {
      f.sparkT = 0.12;
      this.effects.sparkleBurst(g.position.clone().add(new THREE.Vector3(0, 0.4, 0)).addScaledVector(f.fwd, -1.6), 0xffd34d, 10, 1.6);
    }
  }

  /** Le traîneau revient à sa place (prêt pour une nouvelle partie). */
  endFlight() {
    this.flight = null;
    for (const p of this.players) p.mount = null;
    const sl = this.world.sleigh;
    if (sl) {
      sl.group.position.copy(sl.home);
      sl.group.rotation.set(0, sl.rot, 0);
    }
    const rud = this.world.npcs.rudolphe;
    rud.root.position.copy(rud.pos);
    rud.root.rotation.y = rud.baseFacing;
  }

  async goToMountain() {
    const run = this.runId;
    this.missions.phase = 'mountain';
    const mz = this.zones.mods.montagne;
    await this.zones.travel('montagne', mz.resumePoint(), 0, 'Direction la montagne des cadeaux…');
    if (run !== this.runId) return;
    this.missions.save();
    mz.enter(false);
  }

  async startFinal() {
    const run = this.runId;
    this.missions.phase = 'final';
    this.ui.setBoss(null);
    this.audio.playMusic('game');
    await this.zones.travel('village', new THREE.Vector3(0, 0, 14), 0, 'Descente en luge avec un Yéti ivre de chocolat…');
    if (run !== this.runId) return;
    this.zones.final.start(false);
  }

  /** Y a-t-il une source de lumière (boule à facettes / boule lumineuse) près de ce point ? */
  lightNear(pos, r = 5) {
    for (const o of this.ornaments) {
      if (o.type !== 'light' || o.state === 'gone') continue;
      if (o.pos.distanceTo(pos) < r) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- jeu en ligne
  bindOnline() {
    const $ = (q) => document.querySelector(q);
    const srv = $('#online-server'), code = $('#online-code'), status = $('.online-status');
    srv.value = this.settings.server || '';
    const say = (html, err = false) => {
      status.innerHTML = html;
      status.classList.toggle('err', err);
    };
    this.onlineSay = say;
    const remember = () => {
      this.settings.server = srv.value.trim();
      this.saveSettings();
    };
    code.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') $('#btn-join').click();
    });
    srv.addEventListener('keydown', (e) => e.stopPropagation());
    $('#screen-online').addEventListener('click', async (e) => {
      const a = e.target.closest('[data-action]');
      if (!a) return;
      this.audio.play('ui');
      const act = a.dataset.action;
      if (act === 'host') {
        remember();
        say('Connexion au serveur…');
        try {
          const c = await this.net.host(srv.value);
          this.replica.installHooks();
          say(`Partie créée ! Donnez ce code à votre coéquipier :\n<span class="code">${c}</span>\nEn attente de Dédé…`);
          $('#btn-online-stop').classList.remove('hidden');
          this.updateNetBadge();
        } catch (err) {
          say(err.message, true);
        }
      } else if (act === 'join') {
        remember();
        const c = code.value.trim().toUpperCase();
        if (c.length !== 4) return say('Le code fait 4 lettres.', true);
        say('Connexion…');
        try {
          await this.net.join(srv.value, c);
          this.enterGuest();
        } catch (err) {
          say(err.message, true);
        }
      } else if (act === 'start') {
        this.ui.show('online', false);
        this.newGame();
      } else if (act === 'resume-save') {
        this.ui.show('online', false);
        this.continueGame();
      } else if (act === 'stop') {
        this.net.close();
        this.onNetLocal();
        say('Partie en ligne fermée.');
      }
    });
  }

  updateNetBadge() {
    const b = document.querySelector('#net-badge');
    const n = this.net;
    this.ui.soloKeys = !!this.input.allKeysFor;
    const tags = document.querySelectorAll('.pcard .pname small');
    const on = n && (n.role === 'guest' || (n.role === 'host' && n.peer));
    if (tags.length === 2) {
      tags[0].textContent = on ? (n.role === 'host' ? 'J1 · vous' : 'J1 · en ligne') : 'J1 · ZQSD';
      tags[1].textContent = on ? (n.role === 'guest' ? 'J2 · vous' : 'J2 · en ligne') : 'J2 · Flèches';
    }
    if (!n || !n.role) return b.classList.add('hidden');
    b.classList.remove('hidden');
    b.textContent = n.role === 'host' ? `🌐 En ligne · partie ${n.code} · ${n.peer ? 'Dédé connecté' : 'en attente de Dédé'}` : `🌐 En ligne · vous jouez Dédé · partie ${n.code}`;
  }

  /** Hôte : l'invité vient d'arriver. */
  onPeerJoined() {
    this.replica.installHooks();
    this.replica.resetBaseline();
    this.replica.remote = null;
    this.replica.seen = { jump: 0, interact: 0, skip: 0 };
    this.input.allKeysFor = 1;
    this.settings.split = 'off';
    this.refreshSplitBtn();
    this.net.toPeer({ t: 'hello', sig: this.replica.sig });
    this.ui.toast('Dédé a rejoint la partie en ligne !', 3500);
    this.audio.play('fanfare');
    if (this.onlineSay) this.onlineSay(`Dédé est connecté !\nPartie <span class="code">${this.net.code}</span>`);
    document.querySelector('#btn-online-new').classList.remove('hidden');
    document.querySelector('#btn-online-continue').classList.toggle('hidden', !Missions.loadSave());
    this.updateNetBadge();
  }

  onPeerLeft() {
    if (this.isGuest) {
      // l'hôte a fermé la partie (ou perdu sa connexion)
      this.net.close();
      this.leaveOnline();
      this.ui.toast('L\'hôte a quitté la partie en ligne.', 4500);
      return;
    }
    if (this.net.role === null) return;
    this.ui.toast('Dédé s\'est déconnecté : le joueur 2 repasse sur ce clavier.', 4500);
    this.onNetLocal(true);
  }

  /** Retour au jeu local (clavier partagé). */
  onNetLocal(keepHosting = false) {
    this.replica.remote = null;
    this.input.allKeysFor = 0;
    this.cam.focus = null;
    if (!keepHosting) document.querySelector('#btn-online-stop').classList.add('hidden');
    document.querySelector('#btn-online-new').classList.add('hidden');
    document.querySelector('#btn-online-continue').classList.add('hidden');
    this.updateNetBadge();
  }

  onNetClosed(role) {
    if (role === 'guest') {
      this.leaveOnline();
      this.ui.toast('Connexion avec l\'hôte perdue.', 4500);
    } else {
      this.onNetLocal();
      this.ui.toast('Connexion au serveur perdue : la partie continue en local.', 4500);
    }
  }

  onPeerMessage(d) {
    if (!d) return;
    if (this.net.role === 'host') {
      if (d.t === 'in') this.replica.remote = d;
      else if (d.t === 'req') {
        if (d.a === 'restart' && (this.state === 'playing' || this.state === 'paused' || this.state === 'end')) {
          this.ui.hideOverlays();
          this.newGame();
          this.ui.toast('Dédé a relancé une nouvelle partie.', 3000);
        } else if (d.a === 'unstuck' && this.state === 'playing') {
          this.unstuck();
        }
      }
    } else if (this.isGuest) {
      if (d.t === 'snap') this.replica.applySnap(d);
      else if (d.t === 'hello' && d.sig !== this.replica.sig) this.ui.toast('Attention : versions du jeu différentes chez l\'hôte et chez vous.', 6000);
    }
  }

  /** Invité : on bascule en mode « écran distant ». */
  enterGuest() {
    this.ensureAudio();
    this.resetAll();
    if (this.zones.current !== 'village') this.zones.apply('village');
    this.replica.restoreBase();
    this.state = 'guest';
    this.guestMenu = false;
    this.ui.hideOverlays();
    this.ui.show('title', false);
    this.ui.show('online', false);
    this.ui.showHUD(true);
    this.input.captureKeys = true;
    this.input.allKeysFor = 2;
    this.cam.focus = [this.players[1]];
    this.cam.auto = this.settings.autoCam;
    this.cam.setShot(null);
    this.replica.placedOnce = false;
    this.updateNetBadge();
    this.ui.toast('Connecté ! Vous jouez Dédé. L\'hôte lance la partie.', 4000);
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
  }

  leaveOnline() {
    this.net.close();
    this.guestMenu = false;
    this.input.allKeysFor = 0;
    this.cam.focus = null;
    this.updateNetBadge();
    this.toTitle();
  }

  openGuestMenu() {
    this.guestMenu = true;
    this.input.releaseMouse();
    document.querySelector('.pause-quip').textContent = 'Partie en ligne : l\'hôte continue de jouer pendant ce temps !';
    this.ui.setPauseCarnet('');
    this.ui.show('pause', true);
    this.focusFirst();
  }

  closeGuestMenu() {
    this.guestMenu = false;
    this.ui.hideOverlays();
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
  }

  guestPauseAction(act) {
    if (act === 'resume') this.closeGuestMenu();
    else if (act === 'restart') {
      this.net.toPeer({ t: 'req', a: 'restart' });
      this.closeGuestMenu();
    } else if (act === 'unstuck') {
      this.net.toPeer({ t: 'req', a: 'unstuck' });
      this.closeGuestMenu();
    } else if (act === 'split') this.ui.toast('En ligne, chacun a déjà sa propre caméra.');
    else if (act === 'controls') this.openSub('controls', 'pause');
    else if (act === 'options') this.openSub('options', 'pause');
    else if (act === 'menu') this.leaveOnline();
  }

  /** Boucle de l'invité : il affiche ce que l'hôte simule, et envoie ses commandes. */
  frameGuest(dt) {
    const r = this.replica;
    const hs = r.hostState;
    this.clickAdvanceFrame = this.clickAdvance;
    this.clickAdvance = false;
    this.time += dt;
    const inDialog = !!r.dialogLine;
    this.guestDialog = inDialog;
    if (this.guestMenu) {
      this.menuGamepad();
      if (this.input.pausePressed && performance.now() - (this.unlockT || 0) > 400) this.closeGuestMenu();
    } else if (this.input.pausePressed && !inDialog && hs !== 'end') this.openGuestMenu();
    if (!this.guestMenu) this.cam.addMouse(this.input.mouse.dx, this.input.mouse.dy, this.settings.mouseSens, this.settings.invertY);
    if (this.guestMenu) {
      const s = this.input.players[2];
      Object.assign(s, { x: 0, y: 0, run: false, jumpHeld: false, jumpPressed: false, interactHeld: false, interactPressed: false });
    }
    if (inDialog && this.clickAdvanceFrame) this.input.players[2].interactPressed = true;
    r.guestInput(dt);
    r.guestUpdate(dt);
    // monde
    this.world.update(dt, this.time, this.players.map((p) => p.pos));
    this.zones.cosmetic(dt);
    // caméra : celle de Dédé, sauf pendant les cinématiques de l'hôte
    const waiting = hs !== 'playing' && hs !== 'paused';
    if (r.shot && (r.cine || waiting)) {
      const [x, y, z, lx, ly, lz, fov] = r.shot;
      this.cam.setShot({ pos: new THREE.Vector3(x, y, z), look: new THREE.Vector3(lx, ly, lz), fov }, 8);
    } else if (this.cam.shot) this.cam.setShot(null);
    this.cam.update(dt, this.input.players);
    this.effects.update(dt, this.camera, this.cam.target, this.renderer.domElement.height);
    // interface
    const w = window.innerWidth, h = window.innerHeight;
    this.ui.setViews([{ camera: this.camera, x: 0, y: 0, w, h }], null);
    const playing = hs === 'playing' || hs === 'paused';
    this.ui.showHUD(!!hs && hs !== 'end');
    if (playing && r.hud) this.ui.applyHud(r.hud);
    this.ui.setCinematic(!!r.cine);
    // dialogues (le texte s'écrit localement)
    const dk = r.dialogLine ? `${r.dialogLine.who}|${r.dialogLine.text}` : '';
    if (dk !== this.guestDialogKey) {
      this.guestDialogKey = dk;
      if (r.dialogLine) {
        const sp = SPEAKERS[r.dialogLine.who] || SPEAKERS.narrator;
        this.ui.showLine(r.dialogLine, () => sp.voice && this.audio.play('talk', { voice: sp.voice, wave: sp.wave }));
      } else this.ui.hideDialogue();
    }
    this.ui.updateTyping(dt);
    const ctl = playing && !r.cine;
    this.players.forEach((p, i) => {
      const pr = ctl && r.prompts ? r.prompts[i] : null;
      const src = i === 1 ? this.input.players[2].source : 'keyboard';
      this.ui.setPrompt(p.id, pr ? pr[0] : null, () => new THREE.Vector3(p.pos.x, p.pos.y + p.height + 0.55 + (p.carrying ? 0.9 : 0), p.pos.z), src, pr && pr[1]);
      this.ui.setCharge(p.id, ctl && p.charging >= 0 ? p.charging : null, () => new THREE.Vector3(p.pos.x, p.pos.y + p.height + 0.35, p.pos.z));
    });
    this.ui.setMarkers(ctl && r.markers ? r.markers.map(([x, y, z, label, color]) => ({ pos: new THREE.Vector3(x, y, z), label, color })) : []);
    const msg = hs === 'title' ? '⏳ L\'hôte est sur l\'écran titre : il va lancer la partie.' : hs === 'paused' ? '⏸ L\'hôte a mis le jeu en pause.' : r.warning;
    this.ui.warning(msg || null);
    // victoire
    if (hs === 'end' && r.vic && !this.guestVicShown) {
      this.guestVicShown = true;
      const [a, b, c] = r.vic.split('§');
      document.querySelector('.v-stats').innerHTML = a;
      const row2 = document.querySelector('.v-stats.row2');
      if (row2) row2.innerHTML = b;
      document.querySelector('.v-awards').innerHTML = c;
      this.input.releaseMouse();
      this.ui.show('victory', true);
      this.focusFirst();
    } else if (hs !== 'end' && this.guestVicShown) {
      this.guestVicShown = false;
      this.ui.show('victory', false);
      this.ui.show('credits', false);
    }
    this.ui.updateWorld(this.camera, dt);
    this.updatePerf(dt);
  }

  // ---------------------------------------------------------------- écran scindé
  get onlineHost() {
    return !!this.net && this.net.role === 'host' && this.net.peer;
  }

  get isGuest() {
    return !!this.net && this.net.role === 'guest';
  }

  get splitActive() {
    return !(this.net && this.net.active) && this.settings.split === 'on' && (this.state === 'playing' || this.state === 'paused') && !this.dialog && !this.finale;
  }

  toggleSplit() {
    this.settings.split = this.settings.split === 'on' ? 'off' : 'on';
    this.saveSettings();
    document.querySelector('#opt-split').value = this.settings.split;
    this.refreshSplitBtn();
  }

  refreshSplitBtn() {
    const b = document.querySelector('#btn-split');
    if (b) b.textContent = `Écran scindé : ${this.settings.split === 'on' ? 'oui' : 'non'}`;
  }

  // ---------------------------------------------------------------- dialogues & cinématiques
  playScript(name) {
    return new Promise((res) => {
      this.dialog = { lines: SCRIPTS[name], i: -1, res, t: 0 };
      for (const p of this.players) p.frozen = true;
      this.ui.setPrompt(1, null);
      this.ui.setPrompt(2, null);
      this.ui.clearMarkers();
      this.nextLine();
    });
  }

  nextLine() {
    const d = this.dialog;
    d.i++;
    if (d.i >= d.lines.length) return this.endDialog();
    const line = d.lines[d.i];
    const sp = SPEAKERS[line.who];
    this.ui.showLine(line, () => sp.voice && this.audio.play('talk', { voice: sp.voice, wave: sp.wave }));
    d.t = 0;
    const shot = this.shotFor(line);
    if (shot) this.cam.setShot(shot, 2.4);
    const speaker = this.speakerEntity(line.who);
    if (speaker) speaker.rig.say(Math.min(4, line.text.length * 0.025));
    if (line.who === 'santa' && d.i === 1) this.audio.play('ho');
  }

  speakerEntity(who) {
    if (who === 'gege' || who === 'dede') return this.players.find((p) => p.kind === who);
    return this.world.npcs[who] || this.zones.npcFor(who) || null;
  }

  shotFor(line) {
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    switch (line.shot) {
      case 'village':
        return { fn: (t) => ({ pos: V(Math.sin(t * 0.07 + 2.6) * 30, 15 - t * 0.6, Math.cos(t * 0.07 + 2.6) * 30), look: V(0, 4, 0) }) };
      case 'tree':
        return { pos: V(7, 4.5, 15), look: V(0, 6, 0) };
      case 'treeWide':
        return { fn: (t) => ({ pos: V(Math.sin(t * 0.1) * 20, 7, Math.cos(t * 0.1) * 20), look: V(0, 6.5, 0) }) };
      case 'barn':
        return { pos: V(9, 9, -17), look: V(0, 2.5, -32) };
      case 'barnInside':
        return { pos: V(4, 4, -24), look: V(0, 1.4, -34) };
      case 'remise':
        return { pos: V(20.5, 4.5, -25), look: V(26.5, 1.4, -33.5) };
      case 'mairieFront':
        return { pos: V(17.5, 4.2, -19.5), look: V(17.5, 5.2, -32) };
      case 'sack':
        return { pos: V(-29.5, 3.2, 39.5), look: V(-33, 0.4, 35) };
      case 'greve':
        return { pos: V(13.2, 3.2, 26.5), look: V(17, 1.6, 32.4) };
      case 'treeNight':
        return { fn: (t) => ({ pos: V(Math.sin(t * 0.08 + 0.4) * 17, 6.5, Math.cos(t * 0.08 + 0.4) * 17), look: V(0, 5.5, 0) }) };
      case 'factoryHall': {
        const O = ZONE_ORIGINS.usine;
        return { fn: (t) => ({ pos: V(O.x + 9 - t * 0.3, 6.5, O.z + 33), look: V(O.x, 1.5, O.z + 16) }) };
      }
      case 'factoryStock': {
        const O = ZONE_ORIGINS.usine;
        return { pos: V(O.x + 8, 6, O.z + 11), look: V(O.x, 2, O.z - 6) };
      }
      case 'mountain': {
        const O = ZONE_ORIGINS.montagne;
        return { fn: (t) => ({ pos: V(O.x + 10 - t * 0.2, 9, O.z + 52), look: V(O.x, 6 + t * 0.2, O.z + 15) }) };
      }
      case 'yetiArena': {
        const O = ZONE_ORIGINS.montagne;
        return { fn: (t) => ({ pos: V(O.x + 10 - t * 0.25, 20.5, O.z - 70), look: V(O.x, 16.5, O.z - 89) }) };
      }
      case 'factory': {
        const t = this.world.telescopePos;
        return { pos: V(t.x, t.y + 1.7, t.z), look: this.world.factoryPos.clone(), fov: 9 };
      }
      default:
        break;
    }
    const e = this.speakerEntity(line.who);
    if (!e) return null;
    const facing = e.isCharacter ? e.facing : e.root.rotation.y;
    const fx = Math.sin(facing), fz = Math.cos(facing);
    const rx = Math.cos(facing), rz = -Math.sin(facing);
    const hgt = e.isCharacter ? e.height : e.height * 0.82;
    const head = V(e.pos.x, e.pos.y + hgt, e.pos.z);
    const dist = e.snowman ? 7 : e.isCharacter ? 3.4 : 4.4;
    return { pos: V(head.x + fx * dist + rx * 1.3, head.y + 0.6, head.z + fz * dist + rz * 1.3), look: V(head.x, head.y - 0.15, head.z) };
  }

  updateDialog(dt) {
    const d = this.dialog;
    d.t += dt;
    this.ui.updateTyping(dt);
    const i1 = this.input.players[1], i2 = this.input.players[2];
    const adv = i1.interactPressed || i2.interactPressed || i1.jumpPressed || i2.jumpPressed || this.clickAdvanceFrame;
    if (this.input.skipPressed) {
      this.endDialog();
      return;
    }
    const line = d.lines[d.i];
    const speaker = this.speakerEntity(line.who);
    if (speaker && this.ui.isTyping) speaker.rig.say(0.2);
    if (adv && d.t > 0.15) {
      if (this.ui.isTyping) this.ui.finishTyping();
      else this.nextLine();
    } else if (!this.ui.isTyping && d.t > line.text.length * 0.035 + 3.2) {
      this.nextLine();
    }
  }

  endDialog() {
    const d = this.dialog;
    if (!d) return;
    this.dialog = null;
    this.ui.hideDialogue();
    if (!this.finale || this.finale.stage < 4) this.cam.setShot(null);
    if (!this.finale) for (const p of this.players) p.frozen = false;
    this.inputCooldown = 0.25;
    d.res();
  }

  // ---------------------------------------------------------------- bulles et sons
  playerAnchor(p) {
    return () => new THREE.Vector3(p.pos.x, p.pos.y + p.height + 1.25 + (p.carrying ? 0.9 : 0), p.pos.z);
  }

  bark(p, key, chance = 1, force = false) {
    if (!p) return;
    if (!force && Math.random() > chance) return;
    const now = this.time;
    if (!force && (now - (p.lastBark ?? -99) < 3.5 || now - this.lastAnyBark < 1.2)) return;
    const text = this.picker.pick(key, BARKS[key]);
    if (!text) return;
    p.lastBark = now;
    this.lastAnyBark = now;
    this.ui.bubble('p' + p.id, this.playerAnchor(p), text, p.kind, 2.2 + text.length * 0.035);
    p.rig.say(Math.min(2.2, text.length * 0.03));
    const sp = SPEAKERS[p.kind];
    for (let i = 0; i < Math.min(8, text.length / 5); i++) setTimeout(() => this.audio.play('talk', { voice: sp.voice, wave: sp.wave }), i * 70);
  }

  npcSay(npc, text, toward, dur) {
    const sp = SPEAKERS[npc.id];
    const d = dur || 2.6 + text.length * 0.04;
    this.ui.bubble('npc-' + npc.id, () => new THREE.Vector3(npc.pos.x, npc.pos.y + npc.height + (npc.snowman ? 0.6 : 0.9), npc.pos.z), text, npc.id, d);
    npc.rig.say(Math.min(d, text.length * 0.03));
    if (toward) {
      npc.turnTo = toward;
      npc.turnT = 4;
    }
    for (let i = 0; i < Math.min(8, text.length / 5); i++) setTimeout(() => this.audio.play('talk', { voice: sp.voice, wave: sp.wave }), i * 75);
  }

  onJump(p) {
    this.audio.play('jump', { heavy: p.kind === 'gege' });
    this.effects.dust(p.pos, 5);
  }

  onFootstep(p, side) {
    const surf = p.surface;
    const run = Math.hypot(p.vel.x, p.vel.z) > 5.5;
    this.audio.play('step', { surface: surf, vol: p.kind === 'gege' ? 1.1 : 0.8 });
    if (surf === 'snow') {
      const f = p.forward();
      const rx = Math.cos(p.facing), rz = -Math.sin(p.facing);
      const s = side ? 1 : -1;
      this.effects.footprint(p.pos.x + rx * 0.14 * s + f.x * 0.1, p.pos.z + rz * 0.14 * s + f.z * 0.1, -p.facing, p.kind === 'gege', p.pos.y);
      if (run) this.effects.dust(p.pos, 2);
    }
  }

  onPhysicsEvent(type, d) {
    if (this.state !== 'playing' && this.state !== 'end') return;
    if (type === 'land' && d.ch.isCharacter) {
      const p = d.ch;
      const fall = p.airPeak - p.pos.y;
      p.rig.land(d.impact);
      if (fall > 3.4) {
        this.audio.play('bigFall');
        this.comic(p.pos, fall > 6 ? 'BADABOUM !' : 'BOUM !', '#ff8a65', 1.0);
        this.effects.snowPuff(p.pos, 22, 1.4);
        this.cam.addShake(0.3);
        this.stats.falls[p.id]++;
        if (fall > 4.2) p.stun = 0.7;
        this.bark(p, 'fall_' + p.kind, 1, true);
      } else if (d.impact > 6) {
        this.audio.play('land', { vol: Math.min(1, d.impact / 14) });
        if (p.surface === 'snow') this.effects.snowPuff(p.pos, 8, 0.7);
      }
      p.airPeak = p.pos.y;
    } else if (type === 'sphereImpact') {
      if (d.s.big) {
        if (this.cooldown('giantImpact', 0.4)) this.audio.play('bump');
      } else if (this.cooldown('sphereImpact', 0.12)) this.audio.play('kick');
    } else if (type === 'kick') {
      if (this.cooldown('kick', 0.25)) this.audio.play('kick');
    } else if (type === 'crateLand') {
      this.audio.play('land', { vol: 1 });
      this.effects.snowPuff(new THREE.Vector3(d.crate.pos.x, d.crate.pos.y - d.crate.hy, d.crate.pos.z), 10, 1);
    } else if (type === 'ceiling') {
      if (this.cooldown('ceiling', 0.5)) this.audio.play('bonk');
    }
  }

  toast(msg, ms) {
    this.ui.toast(msg, ms);
  }

  midpoint() {
    const [a, b] = this.players;
    return new THREE.Vector3((a.pos.x + b.pos.x) / 2, (a.pos.y + b.pos.y) / 2, (a.pos.z + b.pos.z) / 2);
  }

  // ---------------------------------------------------------------- rendu
  updateVisuals(dt) {
    const pos = this.players.map((p) => p.pos);
    for (const p of this.players) p.update(dt);
    for (const o of this.ornaments) o.update(dt);
    this.giant.update(dt);
    for (const k of this.crates) if (!k.carried) k.update(dt);
    this.world.lever.update(dt);
    this.world.plate.update(dt);
    this.world.gate.update(dt);
    this.side.update(dt);
    this.specials.update(dt);
    this.zones.update(dt);
    this.updateFlight(dt);
    if (this.disco.state === 'carried' && Math.random() < dt * 14) this.effects.disco(this.disco.pos);
    for (const o of this.ornaments) if (o.type === 'light' && o !== this.disco && o.state === 'carried' && Math.random() < dt * 10) this.effects.disco(o.pos);
    // Brouhaha du PMU
    const W = this.world;
    const pmu = W.pmu && W.pmu.interior;
    this.audio.setPmu(pmu && pmu.inside > 0 && this.state === 'playing' && this.zones.current === 'village' ? 1 : 0);
    // PNJ : Père Noël qui gesticule de temps en temps
    const santa = this.world.npcs.santa;
    santa.state = { grounded: true, speed: 0, wave: Math.sin(this.time * 0.35) > 0.93 || (this.dialog && this.dialog.lines[this.dialog.i]?.who === 'santa' && Math.sin(this.time * 2) > 0.3) };
    this.world.update(dt, this.time, pos);
    // Caméras : une seule (partagée) ou une par lutin (écran scindé)
    const split = this.splitActive;
    if (split !== this.wasSplit) {
      this.wasSplit = split;
      this.cam.focus = split ? [this.players[0]] : null;
      if (split) {
        this.cam2.yaw = this.cam.yaw;
        this.cam2.snapBehind(this.cam.yaw);
      }
      this.ui.setSplit(split);
      this.updatePixelRatio();
    }
    this.cam.focus = split || this.onlineHost ? [this.players[0]] : null;
    if (split) {
      W.applyView(0);
      this.cam.update(dt, this.input.players);
      W.applyView(1);
      this.cam2.update(dt, this.input.players);
      W.applyView(-1);
    } else this.cam.update(dt, this.input.players);
    this.effects.update(dt, this.camera, this.cam.target, this.renderer.domElement.height);
    // Interface
    const w = window.innerWidth, h = window.innerHeight;
    if (split) {
      const hw = Math.floor(w / 2);
      this.ui.setViews(
        [{ camera: this.camera, x: 0, y: 0, w: hw, h }, { camera: this.camera2, x: hw, y: 0, w: w - hw, h }],
        (p) => (this.players[0].pos.distanceToSquared(p) <= this.players[1].pos.distanceToSquared(p) ? 0 : 1)
      );
    } else this.ui.setViews([{ camera: this.camera, x: 0, y: 0, w, h }], null);
    if (this.state === 'playing') {
      this.ui.setCinematic(!!this.dialog || !!this.finale);
      this.ui.updateHUD(this);
      const controls = !this.dialog && !this.finale;
      for (const p of this.players) {
        const a = controls ? this.interactions.actions[p.id] : null;
        this.ui.setPrompt(p.id, a ? a.label : null, () => new THREE.Vector3(p.pos.x, p.pos.y + p.height + 0.55 + (p.carrying ? 0.9 : 0), p.pos.z), this.input.players[p.id].source, a && a.type === 'hint');
      }
      const inVillage = this.zones.current === 'village';
      const ph = this.missions.phase;
      const sideOn = inVillage && ph !== 'final';
      this.ui.setMarkers(controls ? [...(sideOn ? this.side.markers() : []), ...this.missions.markers()].slice(0, 5) : []);
      this.ui.updateSideQuests(sideOn ? this.side.trackerLines() : []);
      if (ph !== 'boss') this.ui.setBoss(null);
      for (const p of this.players) {
        this.ui.setCharge(p.id, controls && p.charging >= 0 ? p.charging : null, () => new THREE.Vector3(p.pos.x, p.pos.y + p.height + 0.35, p.pos.z));
      }
    }
    this.ui.updateWorld(this.camera, dt);
  }

  /** Lumières de la scène pour une vue (obscurité de la remise / salle des coffres, courant du village). */
  applyLights(dk) {
    const W = this.world;
    const pw = W.power;
    const vil = this.zones.current === 'village';
    W.hemi.intensity = W.lightBase.hemi * (1 - 0.94 * dk) * (vil ? 0.55 + 0.45 * pw : 1);
    W.sun.intensity = W.lightBase.sun * (1 - dk) * (vil ? 0.5 + 0.5 * pw : 1);
    W.fill.intensity = W.lightBase.fill * (1 - dk);
    W.M.window.emissiveIntensity = 2.4 * (0.15 + 0.85 * pw);
    W.M.lantern.emissiveIntensity = 3.6 * (0.1 + 0.9 * pw);
    for (const l of W.lampLights) l.intensity = 14 * (1 - 0.85 * dk) * pw;
    if (this.disco.light) this.disco.light.intensity = this.disco.state === 'gone' ? 0 : 12 + dk * 16;
  }

  /** Prépare le rendu d'une vue : obscurité, ombres, ciel, neige, « fenêtre » anti-occlusion. */
  prepareView(i, cam, sc, x, y, vw, vh) {
    const W = this.world;
    const dk = W.applyView(i);
    this.applyLights(dk);
    this.ui.setDarkness(dk, i);
    let c;
    if (this.state === 'title' || this.state === 'end') c = new THREE.Vector3(0, 0, 0);
    else if (i < 0) c = this.midpoint();
    else c = this.players[i].pos;
    const sun = W.sun;
    const snapX = Math.round(c.x / 2) * 2, snapZ = Math.round(c.z / 2) * 2;
    sun.position.set(snapX + W.sunOffset.x, c.y + W.sunOffset.y, snapZ + W.sunOffset.z);
    sun.target.position.set(snapX, c.y, snapZ);
    sun.target.updateMatrixWorld();
    W.skyGroup.position.copy(cam.position);
    const t0 = this.cam.target;
    if (i === 1) this.effects.snow.position.set(sc.target.x - t0.x, sc.target.y - t0.y, sc.target.z - t0.z);
    else this.effects.snow.position.set(0, 0, 0);
    this.updateCutouts(cam, x, y, vw, vh);
  }

  updatePerf(dt) {
    const f = this.fps;
    if (this.settings.showFps) {
      f.dAcc = (f.dAcc || 0) + dt;
      f.dN = (f.dN || 0) + 1;
      if (f.dAcc > 0.5) {
        this.ui.setFps(f.dN / f.dAcc);
        f.dAcc = 0;
        f.dN = 0;
      }
    }
    if (f.checked || this.settings.quality !== 'high') return;
    f.acc += dt;
    f.frames++;
    if (f.acc > 5) {
      const fps = f.frames / f.acc;
      f.acc = 0;
      f.frames = 0;
      if (fps < 28) {
        f.low++;
        if (f.low >= 2) {
          f.checked = true;
          this.settings.quality = 'low';
          document.querySelector('#opt-quality').value = 'low';
          this.applySettings();
          this.saveSettings();
          this.ui.toast('Qualité réduite automatiquement pour plus de fluidité (modifiable dans Options).', 4500);
        }
      } else f.low = 0;
    }
  }

  render() {
    const r = this.renderer;
    const w = window.innerWidth, h = window.innerHeight;
    if (!this.splitActive) {
      if (Math.abs(this.camera.aspect - w / h) > 1e-3) {
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
      }
      this.prepareView(-1, this.camera, this.cam, 0, 0, w, h);
      if (this.bloomOn) this.composer.render();
      else r.render(this.scene, this.camera);
      return;
    }
    // Écran scindé : Gégé à gauche, Dédé à droite (sans le halo lumineux, trop coûteux en double)
    const hw = Math.floor(w / 2);
    r.setScissorTest(true);
    for (let i = 0; i < 2; i++) {
      const cam = i ? this.camera2 : this.camera;
      const sc = i ? this.cam2 : this.cam;
      const x = i ? hw : 0, vw = i ? w - hw : hw;
      if (Math.abs(cam.aspect - vw / h) > 1e-3) {
        cam.aspect = vw / h;
        cam.updateProjectionMatrix();
      }
      r.setViewport(x, 0, vw, h);
      r.setScissor(x, 0, vw, h);
      this.prepareView(i, cam, sc, x, 0, vw, h);
      r.render(this.scene, cam);
    }
    r.setScissorTest(false);
    r.setViewport(0, 0, w, h);
    this.world.applyView(-1);
  }
}

export { NPC_DEFS, damp };
