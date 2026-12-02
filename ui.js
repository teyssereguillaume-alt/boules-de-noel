// Interface : écrans, HUD, bulles de dialogue au-dessus des têtes, invites d'interaction,
// repères d'objectif, boîte de dialogue des cinématiques, écran de victoire.
import * as THREE from 'three';
import { SPEAKERS } from './dialogues.js';
import { STEPS } from './missions.js';
import { formatTime } from './utils.js';

const $ = (s, r = document) => r.querySelector(s);
const _v = new THREE.Vector3();

export class UI {
  constructor() {
    this.layer = $('#world-layer');
    this.hud = $('#hud');
    this.screens = {
      loading: $('#screen-loading'),
      title: $('#screen-title'),
      controls: $('#screen-controls'),
      options: $('#screen-options'),
      pause: $('#screen-pause'),
      victory: $('#screen-victory'),
      credits: $('#screen-credits'),
      online: $('#screen-online'),
      error: $('#screen-error'),
    };
    this.bubbles = new Map();
    this.prompts = {};
    for (const id of [1, 2]) {
      const el = document.createElement('div');
      el.className = 'prompt hidden';
      el.style.setProperty('--c', id === 1 ? '#2e9e48' : '#e53935');
      this.layer.appendChild(el);
      this.prompts[id] = { el, text: null, anchor: null };
    }
    this.markerPools = [[], []];
    this.markerList = [];
    this.views = null;
    this.floats = [];
    this.charges = {};
    this.darkEl = $('#darkness');
    this.sqEl = $('#sidequests');
    this.dlg = $('#dialogue');
    this.typing = null;
    this.toastT = 0;
    this.lastHud = {};

    const track = $('#progress-track');
    STEPS.forEach((s, i) => {
      if (i > 0) {
        const l = document.createElement('div');
        l.className = 'pline';
        track.appendChild(l);
      }
      const d = document.createElement('div');
      d.className = 'pstep';
      d.innerHTML = `<span class="ball"></span><span>${s.label}</span>`;
      track.appendChild(d);
    });
    this.stepEls = Array.from(track.querySelectorAll('.pstep'));
  }

  // ---------------------------------------------------------------- écrans
  setLoading(p, text) {
    $('.load-fill').style.width = `${Math.round(p * 100)}%`;
    if (text) $('.load-text').textContent = text;
  }
  setTip(t) {
    $('.load-tip').textContent = t;
  }
  show(name, on = true) {
    const el = this.screens[name];
    if (el) el.classList.toggle('hidden', !on);
  }
  hideOverlays() {
    for (const k of ['controls', 'options', 'pause', 'victory', 'credits']) this.show(k, false);
  }
  showHUD(on) {
    this.hud.classList.toggle('hidden', !on);
    if (!on) {
      for (const id of [1, 2]) this.prompts[id].el.classList.add('hidden');
      this.clearMarkers();
      this.setBoss(null);
    }
  }
  showError(msg) {
    this.show('loading', false);
    this.show('error', true);
    $('.err-msg').textContent = msg;
  }

  // ---------------------------------------------------------------- HUD
  /** Données du HUD (calculées chez l'hôte, envoyées telles quelles à l'invité en ligne). */
  computeHud(g) {
    const m = g.missions;
    const obj = m.objective();
    const hc = g.zones ? g.zones.hotteCount : 0;
    const showH = !!g.zones && (hc > 0 || g.zones.current !== 'village') && m.phase !== 'final' && m.phase !== 'finale';
    return {
      obj: { title: obj.title, desc: obj.desc, progress: obj.progress, count: obj.count },
      step: m.stepIndex(),
      cards: g.players.map((p) => {
        const c = p.carrying;
        return { score: m.score[p.id], carry: c ? (c.kind === 'crate' ? 'porte une caisse' : `porte ${c.T.a} ${c.name}`) : p.glued > 0 ? 'collé !' : p.stun > 0 ? 'sonné !' : 'mains vides', carrying: !!c, stunned: p.stun > 0 };
      }),
      hotte: showH ? `🎒 Hotte : ${hc} boule${hc > 1 ? 's' : ''}${g.zones.hotte.fuse ? ' · ⚡ Grand Fusible' : ''}` : null,
      total: m.totalScore,
      time: formatTime(m.time),
    };
  }

  updateHUD(g) {
    this.applyHud(this.computeHud(g));
  }

  applyHud(d) {
    const obj = d.obj;
    const o = $('#objective');
    if (this.lastHud.title !== obj.title) {
      $('.obj-title').textContent = obj.title;
      $('.obj-desc').textContent = obj.desc;
      o.classList.remove('flash', 'compact');
      void o.offsetWidth;
      o.classList.add('flash');
      this.lastHud.title = obj.title;
      this.objShownAt = performance.now();
    }
    // la description se replie après quelques secondes pour libérer l'écran
    o.classList.toggle('compact', performance.now() - this.objShownAt > 9000);
    $('.obj-fill').style.width = `${Math.round(obj.progress * 100)}%`;
    if (this.lastHud.count !== obj.count) {
      $('.obj-count').textContent = obj.count;
      this.lastHud.count = obj.count;
    }
    this.stepEls.forEach((el, i) => {
      el.classList.toggle('done', i < d.step);
      el.classList.toggle('current', i === d.step);
    });
    d.cards.forEach((c, i) => {
      const card = $(`#pcard-${i + 1}`);
      card.querySelector('.pscore').textContent = c.score;
      card.querySelector('.pcarry').textContent = c.carry;
      card.classList.toggle('carrying', c.carrying);
      card.classList.toggle('stunned', c.stunned);
    });
    const hotte = $('#hotte');
    hotte.classList.toggle('hidden', !d.hotte);
    if (d.hotte && hotte.textContent !== d.hotte) hotte.textContent = d.hotte;
    $('#hud-score').textContent = d.total;
    $('#hud-time').textContent = d.time;
  }

  /** Obscurité (vignette) : idx -1 = plein écran, 0/1 = moitié gauche/droite en écran scindé. */
  setDarkness(d, idx = -1) {
    if (!this.darkEl2) {
      this.darkEl2 = this.darkEl.cloneNode();
      this.darkEl2.id = 'darkness2';
      this.darkEl.after(this.darkEl2);
    }
    const el = idx === 1 ? this.darkEl2 : this.darkEl;
    const v = d < 0.01 ? '0' : String(Math.min(1, d) * 0.9);
    if (el.style.opacity !== v) el.style.opacity = v;
    if (idx < 0 && this.darkEl2.style.opacity !== '0') this.darkEl2.style.opacity = '0';
  }

  /** Petit carnet des missions secondaires découvertes. */
  updateSideQuests(lines) {
    const key = JSON.stringify(lines.map((l) => [l.id, l.step, l.done]));
    if (key === this.lastSq) return;
    this.lastSq = key;
    this.sqEl.classList.toggle('hidden', lines.length === 0);
    const html = lines.map((l) => `<div class="sq-item ${l.done ? 'done' : ''}" style="--c:${l.color}"><span class="sq-dot">${l.short}</span><div><b>${escapeHtml(l.title)}</b><span>${escapeHtml(l.step)}</span></div></div>`).join('');
    this.sqEl.querySelector('.sq-list').innerHTML = html;
    this.sqHtml = html;
  }

  /** Jauge de dosage (pétanque) au-dessus d'un lutin. */
  setCharge(id, value, anchor) {
    let c = this.charges[id];
    if (value === null || value === undefined) {
      if (c) c.el.classList.add('hidden');
      return;
    }
    if (!c) {
      const el = document.createElement('div');
      el.className = 'charge';
      el.innerHTML = '<i></i>';
      this.layer.appendChild(el);
      c = this.charges[id] = { el, bar: el.querySelector('i') };
    }
    c.el.classList.remove('hidden');
    c.bar.style.width = `${Math.round(value * 100)}%`;
    c.anchor = anchor;
  }

  setCinematic(on) {
    this.hud.classList.toggle('cinematic', !!on);
  }

  warning(text) {
    this.warningText = text || null;
    const w = $('#warning');
    if (text) {
      if (w.textContent !== text) w.textContent = text;
      w.classList.remove('hidden');
    } else w.classList.add('hidden');
  }

  banner(title, sub = '') {
    const b = $('#banner');
    b.classList.add('hidden');
    void b.offsetWidth;
    b.querySelector('.b-title').textContent = title;
    b.querySelector('.b-sub').textContent = sub;
    b.classList.remove('hidden');
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => b.classList.add('hidden'), 3300);
  }

  toast(text, ms = 2600) {
    const t = $('#toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => t.classList.remove('show'), ms);
  }

  // ---------------------------------------------------------------- calque monde
  bubble(key, anchor, text, who, dur = 3) {
    const old = this.bubbles.get(key);
    if (old) old.el.remove();
    const sp = SPEAKERS[who] || { name: '', color: '#333' };
    const el = document.createElement('div');
    el.className = 'bubble';
    el.style.setProperty('--c', sp.color);
    el.innerHTML = `<b>${sp.name}</b>${escapeHtml(text)}`;
    this.layer.appendChild(el);
    this.bubbles.set(key, { el, anchor, until: performance.now() + dur * 1000 });
  }

  clearBubbles() {
    for (const b of this.bubbles.values()) b.el.remove();
    this.bubbles.clear();
  }

  setPrompt(id, text, anchor, source = 'keyboard', noKey = false) {
    const p = this.prompts[id];
    if (!text) {
      if (p.text !== null) p.el.classList.add('hidden');
      p.text = null;
      return;
    }
    const keyLabel = source === 'gamepad' ? 'X' : id === 1 || this.soloKeys ? 'E' : 'Ctrl D';
    const html = noKey ? `💡 ${escapeHtml(text)}` : `<kbd>${keyLabel}</kbd> ${escapeHtml(text)}`;
    if (p.text !== html) {
      p.el.innerHTML = html;
      p.text = html;
    }
    p.el.classList.remove('hidden');
    p.anchor = anchor;
  }

  setMarkers(list) {
    this.markerList = list;
    if (!list.length) for (const pool of this.markerPools) for (const m of pool) m.el.classList.add('hidden');
  }
  setPauseCarnet(html) {
    $('.pause-carnet').innerHTML = html ? `<div class="sq-title">Carnet de missions</div>${html}` : '';
  }

  clearMarkers() {
    this.setMarkers([]);
  }

  /** Onomatopée de bande dessinée (« BOUM ! », « PAF ! »…) qui surgit dans le monde. */
  comic(pos, text, color = '#ffd34d') {
    const el = document.createElement('div');
    el.className = 'comic';
    el.style.setProperty('--c', color);
    el.style.setProperty('--r', `${(Math.random() - 0.5) * 24}deg`);
    el.textContent = text;
    this.layer.appendChild(el);
    this.floats.push({ el, pos: pos.clone(), t: 0, comic: true });
    while (this.floats.filter((f) => f.comic).length > 6) {
      const old = this.floats.find((f) => f.comic);
      old.el.remove();
      this.floats.splice(this.floats.indexOf(old), 1);
    }
  }

  /** Grand carton de titre à l'entrée d'une zone. */
  zoneCard(kicker, title, sub = '') {
    const el = $('#zonecard');
    el.querySelector('.zc-kicker').textContent = kicker;
    el.querySelector('.zc-title').textContent = title;
    el.querySelector('.zc-sub').textContent = sub;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this._zcT);
    this._zcT = setTimeout(() => el.classList.remove('show'), 4200);
    this.lastZoneCard = title;
  }

  /** Compteur d'images par seconde (option). */
  setFps(v) {
    const el = $('#fps');
    if (v === null) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.textContent = `${Math.round(v)} i/s`;
  }

  /** Générique de fin. */
  showCredits(lines) {
    const roll = $('#screen-credits .credits-roll');
    roll.innerHTML = lines.map((l) => (l.startsWith('# ') ? `<h3>${escapeHtml(l.slice(2))}</h3>` : l === '' ? '<br>' : `<p>${escapeHtml(l)}</p>`)).join('');
    roll.classList.remove('rolling');
    void roll.offsetWidth;
    roll.classList.add('rolling');
    this.show('victory', false);
    this.show('credits', true);
  }

  floatText(pos, text, color = '#fff') {
    const el = document.createElement('div');
    el.className = 'floattext';
    el.style.color = color;
    el.textContent = text;
    this.layer.appendChild(el);
    this.floats.push({ el, pos: pos.clone(), t: 0 });
  }

  _project(p, camera, w, h) {
    _v.copy(p).project(camera);
    return { x: (_v.x * 0.5 + 0.5) * w, y: (-_v.y * 0.5 + 0.5) * h, behind: _v.z > 1 };
  }

  /** Vues 3D affichées (une seule, ou deux en écran scindé) et choix de la vue d'un point. */
  setViews(views, pick) {
    this.views = views;
    this.viewPick = pick;
  }

  setSplit(on) {
    document.getElementById('game-root').classList.toggle('split', !!on);
  }

  _view(i) {
    const vs = this.views;
    if (!vs || !vs.length) return null;
    return vs[Math.min(i, vs.length - 1)];
  }

  _projectV(p, v) {
    _v.copy(p).project(v.camera);
    return { x: v.x + (_v.x * 0.5 + 0.5) * v.w, y: v.y + (-_v.y * 0.5 + 0.5) * v.h, behind: _v.z > 1 };
  }

  _pick(pos) {
    if (!this.views || this.views.length < 2 || !this.viewPick) return 0;
    return this.viewPick(pos);
  }

  updateWorld(camera, dt) {
    const W = window.innerWidth, H = window.innerHeight;
    if (!this.views) this.views = [{ camera, x: 0, y: 0, w: W, h: H }];
    const now = performance.now();
    const split = this.views.length > 1;
    for (const [k, b] of this.bubbles) {
      if (now > b.until) {
        if (!b.out) {
          b.out = true;
          b.el.classList.add('out');
          b.until = now + 260;
        } else {
          b.el.remove();
          this.bubbles.delete(k);
        }
        continue;
      }
      const a = b.anchor();
      const vi = k === 'p1' ? 0 : k === 'p2' ? 1 : this._pick(a);
      const v = this._view(vi);
      const s = this._projectV(a, v);
      const off = s.behind || (split && (s.x < v.x || s.x > v.x + v.w));
      b.el.style.display = off ? 'none' : '';
      const m = split ? 110 : 140;
      b.el.style.left = `${Math.max(v.x + m, Math.min(v.x + v.w - m, s.x))}px`;
      b.el.style.top = `${Math.max(90, s.y)}px`;
    }
    for (const [id, c] of Object.entries(this.charges)) {
      if (c.el.classList.contains('hidden') || !c.anchor) continue;
      const s = this._projectV(c.anchor(), this._view(+id - 1));
      c.el.style.left = `${s.x}px`;
      c.el.style.top = `${s.y}px`;
    }
    for (const id of [1, 2]) {
      const p = this.prompts[id];
      if (p.text === null || !p.anchor) continue;
      const v = this._view(id - 1);
      const s = this._projectV(p.anchor(), v);
      p.el.style.display = s.behind || (split && (s.x < v.x || s.x > v.x + v.w)) ? 'none' : '';
      p.el.style.left = `${s.x}px`;
      p.el.style.top = `${s.y}px`;
    }
    if (!this._lcT || now - this._lcT > 500) {
      this._lcT = now;
      const lc = document.getElementById('leftcol');
      this._lc = lc ? lc.getBoundingClientRect() : null;
    }
    const lc = this._lc;
    const list = this.markerList || [];
    this.views.forEach((v, vi) => {
      const pool = this.markerPools[vi];
      while (pool.length < list.length) {
        const el = document.createElement('div');
        el.className = 'marker';
        el.innerHTML = '<div class="pin"></div><div class="lbl"></div><div class="arrow hidden"></div>';
        this.layer.appendChild(el);
        pool.push({ el, data: null });
      }
      pool.forEach((m, i) => {
        m.data = list[i] || null;
        m.el.classList.toggle('hidden', !m.data);
        if (!m.data) return;
        m.el.style.setProperty('--c', m.data.color);
        const lbl = m.el.querySelector('.lbl');
        if (lbl.textContent !== m.data.label) lbl.textContent = m.data.label;
        const s = this._projectV(m.data.pos, v);
        const margin = 46;
        let x = s.x - v.x, y = s.y - v.y;
        const w = v.w, h = v.h;
        const off = s.behind || x < margin || x > w - margin || y < margin + 90 || y > h - margin;
        const arrow = m.el.querySelector('.arrow');
        if (off) {
          if (s.behind) { x = w - x; y = h - y; }
          const cx = w / 2, cy = h / 2;
          let dx = x - cx, dy = y - cy;
          if (s.behind) dy = Math.max(dy, Math.abs(dx) * 0.3 + 1);
          const sc = Math.min((w / 2 - margin) / Math.abs(dx || 1e-3), (h / 2 - margin - 50) / Math.abs(dy || 1e-3));
          const k = s.behind ? sc : Math.min(1, sc);
          x = cx + dx * k;
          y = cy + dy * k;
          arrow.classList.remove('hidden');
          arrow.style.transform = `rotate(${Math.atan2(dy, dx)}rad) translate(14px, -9px)`;
          m.el.classList.add('edge');
          if (lc && lc.height > 0 && v.x + x < lc.right + 24 && v.y + y > lc.top - 16 && v.y + y < lc.bottom + 16) x = lc.right + 34 - v.x;
        } else {
          arrow.classList.add('hidden');
          m.el.classList.remove('edge');
        }
        m.el.style.left = `${v.x + x}px`;
        m.el.style.top = `${v.y + y}px`;
      });
    });
    for (let vi = this.views.length; vi < this.markerPools.length; vi++) for (const m of this.markerPools[vi]) m.el.classList.add('hidden');
    this.floats = this.floats.filter((f) => {
      f.t += dt;
      const life = f.comic ? 1.1 : 1.6;
      f.pos.y += dt * (f.comic ? 0.5 : 1.2);
      const s = this._projectV(f.pos, this._view(this._pick(f.pos)));
      f.el.style.display = s.behind ? 'none' : '';
      f.el.style.left = `${s.x}px`;
      f.el.style.top = `${s.y}px`;
      f.el.style.opacity = String(Math.max(0, Math.min(1, (life - f.t) / (life * 0.4))));
      if (f.t > life) {
        f.el.remove();
        return false;
      }
      return true;
    });
    void H;
  }

  /** Fondu au noir entre deux zones. */
  fade(on, text = '') {
    const f = $('#fade');
    f.querySelector('.fade-text').textContent = text;
    f.classList.toggle('on', !!on);
  }

  /** Jauge du boss (null pour la masquer). */
  setBoss(d) {
    const el = $('#boss');
    if (!d) {
      el.classList.add('hidden');
      this._boss = null;
      return;
    }
    const key = JSON.stringify(d);
    if (key === this._boss) return;
    this._boss = key;
    el.classList.remove('hidden');
    el.querySelector('.boss-name').textContent = d.name;
    el.querySelector('.boss-status').textContent = d.status;
    el.querySelector('.boss-mugs').innerHTML = [0, 1, 2].map((i) => `<span class="mug ${i < d.drinks ? 'full' : ''}">☕</span>`).join('');
    el.querySelector('.boss-dizzy').innerHTML = [0, 1, 2].map((i) => `<i class="${i < d.hits ? 'on' : ''}"></i>`).join('');
  }

  // ---------------------------------------------------------------- dialogues
  showLine(line, onBlip) {
    const sp = SPEAKERS[line.who] || SPEAKERS.narrator;
    this.dlg.classList.remove('hidden');
    this.dlg.classList.toggle('narrator', line.who === 'narrator');
    this.dlg.style.setProperty('--c', sp.color);
    this.dlg.querySelector('.d-portrait span').textContent = sp.initials;
    this.dlg.querySelector('.d-name').textContent = sp.name;
    const el = this.dlg.querySelector('.d-text');
    el.textContent = '';
    this.typing = { text: line.text, i: 0, el, acc: 0, onBlip };
  }
  get isTyping() {
    return !!this.typing && this.typing.i < this.typing.text.length;
  }
  finishTyping() {
    if (!this.typing) return;
    this.typing.i = this.typing.text.length;
    this.typing.el.textContent = this.typing.text;
  }
  hideDialogue() {
    this.dlg.classList.add('hidden');
    this.typing = null;
  }
  updateTyping(dt) {
    const t = this.typing;
    if (!t || t.i >= t.text.length) return;
    t.acc += dt * 48;
    while (t.acc >= 1 && t.i < t.text.length) {
      t.acc -= 1;
      t.i++;
      if (t.i % 2 === 0 && /\w/.test(t.text[t.i - 1]) && t.onBlip) t.onBlip();
    }
    t.el.textContent = t.text.slice(0, t.i);
  }

  // ---------------------------------------------------------------- victoire
  showVictory(g) {
    const m = g.missions;
    const s = g.stats;
    const statsEl = $('.v-stats');
    const onTree = g.ornaments.filter((o) => o.state === 'hung').length + 1;
    statsEl.innerHTML = [
      [m.totalScore, 'points'],
      [formatTime(m.time), 'temps'],
      [onTree, 'boules au sapin'],
      [s.passes, 'passes réussies'],
    ].map(([v, l]) => `<div class="v-stat"><b>${v}</b><span>${l}</span></div>`).join('');
    const gold = g.ornaments.filter((o) => o.type === 'gold' && o.state === 'hung').length;
    statsEl.insertAdjacentHTML('afterend', '');
    let row2 = document.querySelector('.v-stats.row2');
    if (!row2) {
      row2 = document.createElement('div');
      row2.className = 'v-stats row2';
      statsEl.after(row2);
    }
    row2.innerHTML = [
      [`${g.side.doneCount}/5`, 'missions secondaires'],
      [gold, 'boules dorées au sapin'],
      [`${g.side.gnomes.size}/5`, 'nains retrouvés'],
      [s.bossTime ? formatTime(s.bossTime) : '—', 'Yéti au tapis à'],
    ].map(([v, l]) => `<div class="v-stat"><b>${v}</b><span>${l}</span></div>`).join('');
    const awards = [];
    const best = (obj) => (obj[1] === obj[2] ? null : obj[1] > obj[2] ? 1 : 2);
    const nm = (id) => (id === 1 ? 'Gégé' : 'Dédé');
    const a1 = best(m.hangs);
    awards.push(`<div class="v-award">🎄 <b>Main d'œuvre du mois</b><br>${a1 ? nm(a1) : 'Ex æquo, comme au tiercé'} (${m.hangs[1]} / ${m.hangs[2]} boules)</div>`);
    const a2 = best(m.thrownHangs);
    awards.push(`<div class="v-award">🏀 <b>Lancer d'or</b><br>${a2 ? nm(a2) : 'Personne, ou tout le monde'} (${m.thrownHangs[1]} / ${m.thrownHangs[2]} paniers)</div>`);
    const a3 = best(s.falls);
    awards.push(`<div class="v-award">🤕 <b>Roi de la gamelle</b><br>${a3 ? nm(a3) : 'Égalité dans la chute'} (${s.falls[1]} / ${s.falls[2]} gadins)</div>`);
    awards.push(`<div class="v-award">💥 <b>Auto-tamponneuses</b><br>${s.bumps} collisions entre collègues${s.glued ? ` · ${s.glued} lutin(s) englué(s)` : ''}</div>`);
    awards.push(`<div class="v-award">📦 <b>Paquet cadeau d'honneur</b><br>${s.pressed || 0} passage(s) sous la presse · ${s.explosions || 0} pétard(s)</div>`);
    awards.push(`<div class="v-award">🥶 <b>Tireur dans le dos</b><br>${s.yetiHits || 0} boule(s) de Yéti encaissée(s) · ${s.secrets ? 'passage secret trouvé' : 'passage secret raté'}</div>`);
    $('.v-awards').innerHTML = awards.join('');
    this.show('victory', true);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
