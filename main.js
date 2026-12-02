// Point d'entrée : écran de chargement, vérification WebGL, lancement du jeu.
import './styles.css';
import { UI } from './ui.js';
import { AudioManager } from './audio.js';
import { Game } from './game.js';
import { TIPS } from './dialogues.js';

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

async function main() {
  const ui = new UI();
  ui.setTip(TIPS[Math.floor(Math.random() * TIPS.length)]);
  const tipTimer = setInterval(() => ui.setTip(TIPS[Math.floor(Math.random() * TIPS.length)]), 3500);
  if (!webglAvailable()) {
    clearInterval(tipTimer);
    ui.showError("WebGL n'est pas disponible sur ce navigateur : impossible d'afficher la 3D.");
    return;
  }
  const audio = new AudioManager();
  const game = new Game(document.getElementById('game-canvas'), ui, audio);
  // Accès pratique pour le débogage depuis la console du navigateur
  window.__game = game;
  try {
    await game.init((p, text) => ui.setLoading(p, text));
  } catch (e) {
    console.error(e);
    ui.showError(`Le chargement a échoué : ${e && e.message ? e.message : e}`);
  } finally {
    clearInterval(tipTimer);
  }
}

window.addEventListener('unhandledrejection', (e) => console.error('Promesse rejetée :', e.reason));
main();
