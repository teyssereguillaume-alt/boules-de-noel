# Héberger « Les Boules de Noël » gratuitement (jeu en ligne compris)

Le jeu en ligne a besoin d'un petit serveur Node.js toujours joignable : il distribue le jeu **et** relaie les parties entre les deux joueurs (WebSocket). Un seul service suffit pour les deux. La solution proposée ici est **Render** (offre gratuite « Free »), avec **GitHub** pour stocker le code. Comptez 15 minutes la première fois.

> Le projet contient déjà tout ce qu'il faut : `server/server.js` (le serveur), `render.yaml` (la configuration Render) et les scripts `npm run build` / `npm start`.

---

## Ce qu'il faut savoir sur l'offre gratuite de Render

- **0 €.** Render annonce qu'aucune carte bancaire n'est nécessaire. Il arrive toutefois qu'il en demande une pour vérifier un compte : le service Free n'est pas facturé pour autant.
- **Mise en veille** : sans aucun trafic pendant 15 minutes, le serveur s'endort. La première visite suivante le réveille en **une minute environ** (Render affiche une page d'attente). Pendant une partie, les messages échangés le gardent éveillé.
- **750 heures gratuites par mois** : un serveur endormi ne les consomme pas. C'est largement suffisant (un mois entier = 744 h).
- Render peut **redémarrer** un service gratuit à tout moment : la partie en ligne en cours est alors coupée (l'hôte continue en local, on recrée une partie avec un nouveau code). Les sauvegardes, elles, sont dans le navigateur de l'hôte : rien n'est perdu.

---

## Étape 1 — Mettre le jeu sur GitHub

1. Créez un compte gratuit sur **github.com** (si vous n'en avez pas).
2. En haut à droite : **+ → New repository**. Nom : `boules-de-noel`. Public ou privé, au choix. Cliquez **Create repository**.
3. Sur la page du dépôt vide, cliquez **uploading an existing file**.
4. Décompressez le zip du jeu sur votre ordinateur, puis **glissez le contenu du dossier** `boules-de-noel` (les fichiers et dossiers `src`, `server`, `tests`, `index.html`, `package.json`, `package-lock.json`, `render.yaml`, `vite.config.js`, `README.md`…) dans la page.
   - N'envoyez **pas** les dossiers `node_modules`, `dist` ou `dist-single` s'ils existent : Render reconstruit tout.
5. En bas, cliquez **Commit changes**.

*Variante pour les habitués de Git :*

```bash
cd boules-de-noel
git init && git add . && git commit -m "Les Boules de Noël"
git branch -M main
git remote add origin https://github.com/VOTRE-NOM/boules-de-noel.git
git push -u origin main
```

## Étape 2 — Créer un compte Render

1. Allez sur **render.com** → **Get Started**.
2. Choisissez **GitHub** pour vous connecter : c'est le plus simple, Render aura directement accès à vos dépôts.
3. Autorisez Render à lire le dépôt `boules-de-noel` (tous vos dépôts, ou seulement celui-là).

## Étape 3 — Créer le service (méthode « Blueprint », la plus rapide)

1. Dans le tableau de bord Render : **New → Blueprint**.
2. Choisissez le dépôt `boules-de-noel`. Render lit le fichier `render.yaml` et affiche le service **boules-de-noel** (offre **Free**, région **Frankfurt**, la plus proche de la France).
3. Cliquez **Apply** (ou **Deploy Blueprint**).

<details>
<summary>Méthode manuelle (si vous préférez remplir les champs vous-même)</summary>

**New → Web Service** → choisissez le dépôt, puis :

| Champ | Valeur |
|---|---|
| Name | `boules-de-noel` (le nom donne l'adresse) |
| Language | `Node` |
| Branch | `main` |
| Region | `Frankfurt (EU Central)` |
| Build Command | `npm install --include=dev && npm run build` |
| Start Command | `npm start` |
| Instance Type | **Free** |
| Health Check Path (dans *Advanced*) | `/health` |

Puis **Deploy Web Service**.
</details>

## Étape 4 — Attendre le premier déploiement

- Render installe les dépendances, construit le jeu (`dist/`) et lance le serveur : 2 à 5 minutes.
- Le journal doit finir par : `🎄 Les Boules de Noël — serveur prêt sur le port …`, et le service passe en **Live**.
- L'adresse du jeu s'affiche en haut de la page, du type **`https://boules-de-noel.onrender.com`** (ou avec quelques lettres en plus si le nom est déjà pris).
- Vérification : ouvrez `https://VOTRE-ADRESSE.onrender.com/health` → la page affiche `ok · 0 partie(s)`.

## Étape 5 — Jouer

1. Les deux joueurs ouvrent l'adresse du jeu dans Chrome, Edge ou Firefox (si personne n'a joué depuis un quart d'heure, patientez une minute pendant le réveil).
2. **Hôte** : **Jouer en ligne → Créer une partie (Gégé)**. Un code à 4 lettres s'affiche : envoyez-le à votre coéquipier (SMS, message…).
3. **Invité** : **Jouer en ligne** → tapez le code → **Rejoindre (Dédé)**.
4. L'hôte clique **Lancer une nouvelle partie** (ou **Reprendre la sauvegarde**).
5. Cliquez dans le jeu pour tourner la caméra à la souris ; `Échap` libère la souris.

Le champ **Serveur** reste vide : le jeu se connecte tout seul au serveur qui l'a distribué.

## Étape 6 — Mettre à jour le jeu

Chaque modification envoyée sur GitHub (nouveau fichier déposé ou `git push`) redéploie automatiquement le service. Pendant le redéploiement (quelques minutes), une partie en ligne en cours est coupée : mieux vaut mettre à jour quand personne ne joue.

---

## En cas de souci

| Symptôme | Solution |
|---|---|
| « Le serveur ne répond pas » | Il se réveille : attendez une minute et recliquez sur *Créer* ou *Rejoindre*. |
| « Aucune partie avec ce code » | Code mal tapé, ou l'hôte a fermé sa partie / son onglet. Demandez un nouveau code. |
| « Cette partie est déjà complète » | Deux joueurs sont déjà connectés sur ce code. |
| Le jeu se fige chez l'invité | L'hôte a changé d'onglet ou réduit sa fenêtre : le navigateur met alors le jeu en sommeil. L'hôte doit garder l'onglet du jeu visible. |
| Le déploiement échoue sur `vite: not found` | La commande de build doit être `npm install --include=dev && npm run build`. |
| Render demande une carte bancaire | Vérification d'identité de Render : le service Free reste gratuit. |

## Autres possibilités

- **Sans jeu en ligne** (deux joueurs sur le même ordinateur) : n'importe quel hébergeur de site statique gratuit suffit (GitHub Pages, Netlify, itch.io…). Déposez simplement le fichier unique `dist-single/index.html` produit par `npm run build:single`. On peut même l'envoyer par e-mail : il se lance par un double-clic.
- **Jeu statique + serveur Render** : le jeu peut être hébergé ailleurs (itch.io par exemple) et se connecter à votre serveur Render : tapez son adresse (`boules-de-noel.onrender.com`) dans le champ **Serveur** de l'écran « Jouer en ligne ».
- **À la maison, sans Internet** : sur un ordinateur, lancez `npm run online` ; sur l'autre, ouvrez `http://ADRESSE-IP-DU-PREMIER:8080` (même réseau Wi-Fi). Le pare-feu peut demander l'autorisation pour Node.js.
