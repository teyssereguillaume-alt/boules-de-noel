# 🎄 LES BOULES DE NOËL – Opération Sapin en Péril

Jeu vidéo 3D coopératif **à deux**, jouable dans le navigateur (Three.js + Vite) : **sur le même clavier** (ou en écran scindé), ou **en ligne**, chacun chez soi.

> Le 24 décembre, à Saint-Grelottin-sur-Boules, le Père Noël a perdu toutes ses boules.
> Deux lutins intérimaires, **Gégé** (costaud) et **Dédé** (agile), doivent sauver le Grand Sapin avant minuit.

**Nouveau : le jeu en ligne et la caméra à la souris.** Un joueur crée la partie, l'autre la rejoint avec un code à 4 lettres (voir § 3 quinquies). Pour mettre le jeu en ligne gratuitement, suivez le guide pas à pas [`HEBERGEMENT.md`](HEBERGEMENT.md).

**Étape 4, les finitions.** L'aventure est complète et peaufinée (cartons de titre, onomatopées de BD, aurore boréale, envol du traîneau, animations d'ennui, nouveaux bruitages et ambiances, générique de fin…).

**Étape 3, l'aventure complète :** On joue toute l'histoire, du recrutement par le Père Noël jusqu'à l'écran de fin : **le village** (zone 1), **l'usine du Père Noël** (zone 2), **la montagne des cadeaux** (zone 3), **le combat contre le Yéti** et **le final au Grand Sapin**. Nouveau aussi : un **mode écran scindé**, où chaque lutin a sa propre caméra.

---

## 1. Installation et lancement

Il faut **Node.js 18 ou plus récent** (version 20 ou 22 conseillée).

```bash
npm install        # une seule fois
npm run dev        # lance le jeu sur http://localhost:5173 (le navigateur s'ouvre tout seul)
```

Autres commandes :

| Commande | Effet |
|---|---|
| `npm run build` | build de production dans `dist/` |
| `npm run preview` | sert le build sur http://localhost:4173 |
| `npm run build:single` | produit **un seul fichier** `dist-single/index.html`, qui se lance par un double-clic, même hors ligne |
| `npm start` | lance le **serveur du jeu en ligne** (il sert `dist/` et relaie les parties) sur http://localhost:8080 (port réglable avec `PORT`) |
| `npm run online` | `build` puis `start` en une commande |

Une fois les dépendances installées, le jeu n'a besoin d'aucune connexion : pas d'API, pas de CDN, pas de police ni d'image externe. Les modèles 3D, les textures et tous les sons sont générés par le code.

Navigateurs conseillés : Chrome, Edge ou Firefox récents, avec l'accélération matérielle activée.

---

## 2. Commandes

Les touches sont lues **par position physique** : sur un clavier QWERTY, ZQSD devient WASD automatiquement.

| Action | Joueur 1 – **Gégé** | Joueur 2 – **Dédé** |
|---|---|---|
| Se déplacer | `Z` `Q` `S` `D` | Flèches |
| Courir | `Maj gauche` | `Maj droit` |
| Sauter | `Espace` | `Entrée` |
| Interagir (ramasser, lancer, accrocher, parler, levier, fouiller…) | `E` | `Ctrl droit` (ou `0` du pavé numérique, ou `!`) |
| Tourner la caméra (facultatif) | `A` / `R` ou **la souris** | `Suppr` / `Fin` |

- **Caméra à la souris** : cliquez dans le jeu, la souris est alors « capturée » et tourne la caméra (gauche/droite) et règle sa hauteur (haut/bas). `Échap` libère la souris et ouvre la pause. Si vous préférez ne pas capturer la souris, décochez **Options → Capturer la souris** : on tourne alors la caméra en **maintenant le clic** et en glissant. Sensibilité et inversion de l'axe vertical se règlent dans les options. Après un mouvement de souris, la caméra automatique vous laisse la main 1,6 s ; les déplacements suivent la direction de la caméra. En écran scindé, la souris pilote la caméra de Gégé.
- **Pause** : `Échap` ou `P`.
- **Écran scindé** : dans **Options → Affichage**, ou avec le bouton « Écran scindé » du menu pause. Gégé a la moitié gauche de l'écran, Dédé la droite. Chacun se déplace selon sa propre caméra, et les lutins peuvent s'éloigner librement.
- **Dialogues** : `E`, `Ctrl droit`, `Espace` ou `Entrée` pour passer à la réplique suivante, `Échap` pour sauter la scène.
- **Manettes** (facultatif) : stick gauche ou croix pour bouger, `A` pour sauter, `X`/`B` pour interagir, gâchettes pour courir, `Start` pour la pause. Dans les menus : croix + `A`. Par défaut la manette n°1 contrôle Gégé ; on peut l'attribuer à Dédé dans **Options**.

**Interagir** fait l'action la plus logique selon la situation, et une bulle au-dessus du lutin indique laquelle :

- mains vides près d'une boule → la ramasser ;
- boule en main près du sapin → l'accrocher ;
- boule en main en regardant le sapin → **la lancer dedans**, avec une visée assistée et un bonus de points ;
- boule en main en regardant son coéquipier → **lui faire une passe**, qu'il attrape au vol s'il a les mains libres ;
- caisse : Gégé la soulève, la pose ou la lance ; Dédé n'y arrive pas, et il le fait savoir ;
- boule de pétanque en main sur le boulodrome → **maintenir** la touche pour doser la force (jauge qui va et vient), **relâcher** pour lancer ;
- objet accroché en hauteur (la boule à facettes du PMU) → sauter et appuyer en l'air pour le décrocher.

---

## 3. Zone 1 : le village des boules perdues

1. **Intro** : le Père Noël recrute nos deux héros (« Même les rennes ont refusé »).
2. **Les boules** : il faut accrocher **8 boules rouges** au Grand Sapin. Il y en a 12 dans le village, plus 3 **dorées** cachées qui rapportent des points bonus.
   - certaines sont faciles, au sol ;
   - d'autres sont en hauteur : un stand du marché (accessible par le tonneau), un balcon, les tonneaux de Jean-Mi, des endroits **que seul Dédé atteint** ;
   - une est sur le **cadeau géant** et demande la **courte échelle** (Dédé grimpe sur la tête de Gégé) ;
   - la cour derrière la maison rouge est fermée par une **caisse de foie gras** que **seul Gégé peut pousser** ;
   - une autre est au milieu du **lac gelé**, où tout glisse.
3. **La grange de Mémé Ginette** : énigme coopérative. Il faut **du poids sur la plaque (80 kg, donc Gégé)** et **le levier tiré** sur l'échafaudage (que **seul Dédé** atteint) **en même temps**. Le levier revient en place au bout de quelques secondes. Deux voyants au-dessus de la porte indiquent l'état de chaque mécanisme.
4. **La Boule de Cime** : une boule géante qui **ne roule que si les deux lutins poussent ensemble**. Il faut la ramener jusqu'au sapin.
5. **Court-circuit** : la boule monte au sommet, le sapin s'allume… et tout le village s'éteint. L'aventure continue à l'usine (voir § 3 ter), jusqu'à l'**écran de victoire** avec les statistiques et les « trophées » (Main d'œuvre du mois, Lancer d'or, Roi de la gamelle, Paquet cadeau d'honneur…).

La progression est **sauvegardée automatiquement** dans le navigateur à chaque boule accrochée, à chaque étape et à chaque avancée des missions secondaires. Le bouton **Continuer** du menu reprend la partie.

---

## 3 bis. Nouveautés de l'étape 2

### Les boules spéciales

| Boule | Où la trouver | Effet |
|---|---|---|
| **Pétard de Noël** (noire, mèche) | caisse de Tonton Jacky, une fois son défi gagné | mèche de 22 s avec compte à rebours, explose à la fin ou au premier choc après lancer : souffle les lutins (sans dégâts, mais suie sur le visage), casse le mur de glace |
| **Boule de confiture** (violette) | pots de Mémé Ginette, au stand de confiture | colle à ce qu'elle touche pendant 14 s : une cloche reste en branle, un lutin touché est englué et avance au ralenti |
| **Boule à facettes** (lumineuse) | plafond du PMU, à décrocher en sautant | éclaire autour d'elle ; indispensable dans la remise plongée dans le noir |

### Les lieux

- **Le PMU « Le Grelot »** : bar visitable avec son brouhaha, Momo derrière le comptoir, l'écran du Quinté+ en direct, Croquette la chatte, et la boule à facettes au plafond.
- **La Mairie** : façade à colonnes, trois cloches sur le fronton, Monsieur le Maire sur les marches.
- **La remise municipale** : complètement noire à l'intérieur (l'écran s'assombrit vraiment) ; il faut y apporter de la lumière.
- **Le boulodrome** de Tonton Jacky, avec râtelier de boules et caisse de pétards.
- **Le Belvédère**, sur les hauteurs, bloqué par un mur de glace ; une longue-vue et le sac du voleur s'y trouvent.
- **Le piquet de grève des rennes** devant l'ancienne usine, avec braséro et pancarte.
- Les chalets, la grange, le PMU et la remise se visitent : les murs et le toit s'estompent quand un lutin est dedans, et la caméra ne traverse plus les murs quand personne n'y est.

### Les missions secondaires

Elles apparaissent dans un encart sous l'objectif dès qu'on les découvre, et dans le **carnet de missions** du menu pause.

1. **Le défi de Tonton Jacky** : pointer 2 boules à moins d'un mètre du cochonnet en 6 lancers (lancer dosé). Récompense : les pétards.
2. **Le Belvédère gelé** : faire sauter le mur de glace avec un pétard, fouiller le sac du voleur et regarder dans la longue-vue (indice pour la suite de l'aventure).
3. **Les illuminations de la Mairie** : faire sonner **les 3 cloches en même temps** (une cloche frappée ne sonne que quelques secondes : la confiture la fait sonner plus longtemps), ce qui ouvre la remise ; puis réarmer **3 fusibles dans le noir**, avec la boule à facettes pour y voir.
4. **La grève des rennes** : Rudolphe refuse de travailler sans carotte… et Kévin le bonhomme de neige en a une au milieu de la figure.
5. **Les nains de Mémé Ginette** : 5 nains de jardin cachés dans le village, dont un au PMU et un dans la remise.

Chaque mission rapporte des points, une bannière, un dialogue et une ligne dans l'écran de victoire. Elles sont facultatives : on peut toujours finir le chapitre sans elles.

### Personnages, animations et sons

- **Nouveaux personnages** : Tonton Jacky (casquette et moustache), Monsieur le Maire (écharpe tricolore), Momo du PMU, Rudolphe le renne gréviste, Croquette la chatte, et Kévin qui change de nez.
- Les habitants **saluent** les lutins qui passent et ont des répliques selon l'avancement des missions principales et secondaires (environ 300 répliques en tout).
- **Animations** : dosage du lancer, lutin soufflé par une explosion, englué dans la confiture, visage noir de suie, frisson dans le froid, saut pour décrocher, renne qui fait grève puis reprend du service.
- **Effets** : explosions avec étincelles et fumée, éclats de glace, éclaboussures de confiture, faisceaux de la boule à facettes, braséro, guirlandes de la Mairie qui s'allument.
- **Sons** : mèche qui crépite, explosion, glace qui se brise, « splotch » de confiture, cloches, fusibles, clac des boules de pétanque, miaulements, renne, brouhaha du PMU, musique disco, acclamations et huées.

---

## 3 ter. L'aventure complète (étape 3)

### Le fil de l'histoire

1. **Zone 1, le village** : comme avant, 8 boules rouges, la grange, puis la Boule de Cime roulée jusqu'au sapin. Mais quand elle arrive au sommet, le sapin s'allume… et **tout saute**. Le disjoncteur général est à l'usine, la moitié des boules a disparu, et des traces de pas énormes montent vers la montagne.
2. **Le traîneau** : il attend au piquet de grève. Il faut y **monter à deux** pour que Rudolphe démarre (il râle s'il n'a pas eu sa carotte, il est ravi sinon).
3. **Zone 2, l'usine du Père Noël** (Bernard, le chef d'atelier, explique tout) :
   - **l'atelier d'emballage** : un tapis roulant qui emporte tout ce qui monte dessus, trois presses de 12 tonnes à éviter, et 4 boules à attraper au passage ;
   - **la porte de sécurité** : deux boutons à presser **en même temps**, l'un au sol, l'autre perché sur le mur (seul Dédé saute assez haut) ;
   - **le stock** : le monte-charge exige 150 kg sur son contrepoids. Gégé et Dédé ne pèsent que 145 kg à eux deux ; il faut donc que **Gégé pousse la grosse caisse de 200 kg** sur la plaque. Le monte-charge mène à la mezzanine, où sont rangés les **pétards de l'usine**, de quoi faire sauter le **mur de cartons** ;
   - **la salle des machines** : un tapis roulant à contre-sens sous deux presses, il faut courir ;
   - **la salle des coffres**, plongée dans le noir : sans la **boule lumineuse** (prototype n°7, dans sa vitrine), impossible de trouver le **Grand Fusible** (que seul Gégé peut porter) ni la **lettre du voleur**. La lettre est signée du Yéti, et la sortie de secours mène à la montagne.
4. **Zone 3, la montagne des cadeaux** (Jean-Claude, moniteur de ski depuis 1974, donne des conseils) :
   - **le couloir du verglas** : une pente glissante qu'on ne monte qu'en courant, pendant que des boules de neige géantes dévalent ;
   - **les cadeaux suspendus** au-dessus du vide, à franchir en sautant (et un cadeau plus haut, réservé à Dédé, avec une boule dorée) ;
   - **les ponts** : le pont fragile cède sous le poids de Gégé (et sous Dédé s'il traîne) ; Dédé traverse et abaisse le **pont-levis** pour son collègue ;
   - **un passage secret** derrière une paroi fissurée, avec des boules cachées ;
   - **le sucre d'orge géant** qui tourne sur un plateau : il faut sauter par-dessus ;
   - des **refuges** servent de points de reprise. Une chute dans le vide ramène au dernier refuge.
5. **Le boss : le Yéti alcoolisé… au chocolat chaud**. Il lance de grosses boules de neige, tape du pied (une onde de choc qu'il faut sauter) et charge à partir du deuxième round. Il **pare tout ce qui arrive de face** avec sa tasse : un lutin l'occupe pendant que l'autre lui lance des boules de neige **dans le dos**. Trois touches et il a le tournis : il titube jusqu'à son chaudron, et les deux lutins doivent actionner **les deux pompes à chocolat en même temps**. Trois chaudrons et il s'écroule, puis rend tout.
6. **Le final au Grand Sapin** : retour au village de nuit (en luge, avec le Yéti). La hotte se renverse : il faut **raccrocher toutes les boules rapportées** ; puis **rétablir le courant** (Gégé enfonce le Grand Fusible dans l'armoire électrique, Dédé saute rebrancher le câble en haut du poteau) ; enfin, **le Grand Interrupteur** : une manette de chaque côté du sapin, à abaisser ensemble. Compte à rebours, le sapin s'illumine, feux d'artifice, dernière scène et écran de fin.

Les boules ramassées dans l'usine et la montagne vont dans **la hotte** (affichée sous l'objectif) : elles finiront sur le sapin.

### Le mode écran scindé

- Deux caméras à la troisième personne, une par lutin, chacune avec son évitement des murs, son zoom et sa rotation automatique.
- Les bulles, les invites d'action, les jauges et les repères d'objectif s'affichent dans la vue de chaque lutin (les repères sont dans les deux vues).
- L'obscurité (remise, salle des coffres), la transparence des bâtiments, les ombres, le ciel et la neige sont calculés pour chaque vue.
- En écran scindé, l'avertissement « restez groupés » disparaît et les lutins peuvent s'éloigner (dans la limite de la zone). Les cinématiques repassent en plein écran.
- Pour garder un bon nombre d'images par seconde, le halo lumineux (bloom) est désactivé dans ce mode.

### Sauvegarde

La partie est sauvegardée à chaque étape de chaque zone (et à chaque refuge de la montagne). **Continuer** reprend dans la bonne zone, avec la hotte, le Grand Fusible, les portes déjà ouvertes et les ponts déjà abaissés. Si on quitte pendant le combat, on reprend à l'entrée de l'arène.

## 3 quater. Les finitions (étape 4)

- **Graphismes** :
  - aurore boréale animée au-dessus de la montagne ;
  - arche de rochers enneigés devant la grotte du Yéti, décorée des boules volées ;
  - falaises du couloir habillées de rochers ;
  - guirlandes de Noël sous les poutres de l'usine ;
  - après le court-circuit, le village plonge vraiment dans la pénombre (fenêtres, lampadaires et lumière ambiante baissent), puis se rallume au final.
- **Animations** :
  - le traîneau **s'envole** avec les deux lutins assis dedans, Rudolphe en tête, dans une traînée d'étincelles ;
  - les lutins qui ne font rien **s'ennuient** : Gégé se gratte le ventre, Dédé regarde sa montre en tapant du pied (et ils finissent par le dire) ;
  - le Yéti K.O. **ronfle**.
- **Effets visuels** :
  - **onomatopées de bande dessinée** dans le monde : « BOUM ! », « PAF ! », « BONK ! », « SPLATCH ! », « CRAC ! », « VLAN ! », « FLOC ! », « POC ! », « TINC ! », « GLOU GLOU ! », « BZZZT ! », « Zzz… » ;
  - vapeur des machines de l'usine et du chaudron de chocolat ;
  - empreintes de pas dans la neige à toutes les altitudes.
- **Sons** :
  - rugissement du Yéti, ronflements, glouglous, grincements du pont, sifflement des presses, grelots du traîneau, câble qui grésille, souffle du sucre d'orge ;
  - un fond sonore par zone : bourdonnement des machines dans l'usine, vent dans la montagne.
- **Interface** :
  - grand **carton de titre** à l'entrée de chaque zone, du boss et du final ;
  - **générique de fin** humoristique (bouton « Générique » de l'écran de victoire) ;
  - option **« Afficher les images par seconde »** ;
  - nouvelles astuces sur l'écran de chargement ;
  - l'écran de victoire défile sur les petits écrans.
- **Performances** :
  - le décor fixe de l'usine et de la montagne est fusionné (environ 200 appels de dessin par zone au lieu de 340) ;
  - en écran scindé, la résolution de rendu est plafonnée pour compenser le double affichage.

## 3 quinquies. Jouer en ligne

1. Les deux joueurs ouvrent l'adresse du jeu (par exemple `https://boules-de-noel.onrender.com`, voir [`HEBERGEMENT.md`](HEBERGEMENT.md)).
2. **L'hôte** : écran titre → **Jouer en ligne** → **Créer une partie (Gégé)**. Un code à 4 lettres s'affiche : il le donne à son coéquipier.
3. **L'invité** : **Jouer en ligne** → tape le code → **Rejoindre (Dédé)**.
4. Quand Dédé est connecté, l'hôte clique **Lancer une nouvelle partie** (ou **Reprendre la sauvegarde**).

L'hôte joue **Gégé**, l'invité **Dédé**. Chacun utilise tout son clavier (ZQSD *ou* flèches, `E` *ou* `Ctrl droit` pour interagir, `Espace` pour sauter) et sa souris pour sa propre caméra. Le champ « Serveur » reste vide quand le jeu est ouvert depuis le serveur lui-même ; il sert seulement si le jeu est hébergé ailleurs (fichier unique, itch.io…).

**Comment ça marche.** Toute la partie tourne chez l'hôte, qui fait foi : physique, énigmes, Yéti, sauvegarde. L'invité envoie ses touches et l'orientation de sa caméra 30 fois par seconde ; l'hôte lui renvoie 20 fois par seconde l'état du monde (seulement ce qui a changé) : positions des objets et des personnages, interface, dialogues, sons, effets et ambiance de la zone. L'invité lisse les mouvements entre deux envois. Le petit serveur (`server/server.js`) ne fait que relayer les messages entre les deux navigateurs et distribuer le jeu.

- L'invité peut passer les dialogues, ouvrir son propre menu (l'hôte continue de jouer), demander « Recommencer » ou « Débloquer les lutins ».
- Si l'invité se déconnecte, Dédé repasse sur le clavier de l'hôte (flèches) et l'invité peut revenir avec le même code. Si l'hôte ferme la partie, l'invité revient à l'écran titre.
- En ligne, l'élastique entre les lutins est relâché (chacun a sa caméra) ; l'écran scindé est désactivé.

## 4. Ce qui est en place

- **Coopération** : déplacements simultanés, bousculades (avec réactions), courte échelle (Dédé suit Gégé quand il marche), écrasement comique si Gégé saute sur Dédé, passes de boules, énigme plaque + levier, Boule Géante à pousser à deux.
- **Capacités** : Gégé est plus lent, saute ~1,4 m, pèse 100 kg, pousse et soulève les caisses. Dédé est rapide, saute ~2,6 m, pèse 45 kg.
- **Physique** maison : collisions avec les bâtiments (impossible de les traverser), marches, toits en pente glissants, plafonds, gravité, rebonds et roulement des boules, empilement de caisses, glace.
- **Caméra 3e personne partagée** :
  - elle suit le milieu des deux joueurs et dézoome selon leur écart ;
  - elle se replace doucement derrière le groupe en mouvement, et les commandes restent stables pendant la rotation ;
  - elle monte, puis se rapproche, quand un obstacle bloque la vue ;
  - le décor qui cache un lutin devient transparent autour de lui (effet « fenêtre ») ;
  - la grange devient translucide quand on est dedans.
- **Distance** : un avertissement apparaît quand les lutins s'éloignent trop (« Hé les boulets, restez groupés ! »), et un élastique les empêche de se perdre. Si un lutin tombe hors du monde, il réapparaît à côté de l'autre.
- **Personnages** construits en 3D (bedaine, gros nez, oreilles pointues, pull moche texturé, bonnet qui ballotte) avec des **animations procédurales** : marche, course, saut, chute (bras qui moulinent), atterrissage écrasé, ramassage, lancer, poussée, sonné (étoiles), victoire, expressions du visage, clignement des yeux.
- **Village** : 6 chalets, une grange, un marché de Noël avec 4 stands, le Grand Sapin, des lampadaires, des guirlandes lumineuses qui scintillent, un lac gelé, des sucres d'orge et un cadeau géants, Kévin le bonhomme de neige qui parle, une forêt, des montagnes, de la neige qui tombe, des empreintes de pas, la fumée des cheminées et un ciel de crépuscule avec étoiles et lune.
- **Habitants** : le Père Noël, Mémé Ginette, Jean-Mi (vin chaud, béret) et Kévin, avec des répliques qui changent selon l'avancement de la mission.
- **Humour** : environ 140 répliques. Les « barks » sont tirés au hasard sans répétition immédiate. Il y a des réactions aux chutes, aux collisions, aux boules reçues sur la tête, à la glace et aux échecs.
- **Son** 100 % synthétisé : *Jingle Bells* (domaine public) en fanfare de village avec kazoo, tuba et grelots, plus un pont original. Pas dans la neige, ramassage, lancer, « bonk », sifflet de chute, levier, portail, grondement de la Boule Géante, voix « blabla » différentes pour chaque personnage, vent et cloches au loin. Les volumes de la musique et des effets se règlent séparément.
- **Interface** :
  - écran de chargement avec astuces, écran titre animé, commandes, options ;
  - HUD : cartes des deux lutins (points, objet porté), objectif avec barre de progression, frise des étapes, score et chrono ;
  - invites d'action au-dessus des têtes, repères d'objectif (avec flèche au bord de l'écran), bulles de dialogue ;
  - menu pause (Reprendre, Recommencer, Débloquer les lutins, Options, Menu) et écran de victoire.
- **Performances** :
  - le décor statique est fusionné par matériau, soit une soixantaine d'appels de dessin pour tout le village ;
  - forêt en instances, ombres limitées à la zone de jeu ;
  - réglage **Qualité Haute ou Basse**, et passage automatique en Basse si l'ordinateur rame.

---

## 5. Architecture

```
index.html            Écrans et HUD (HTML)
vite.config.js        Config Vite (+ mode « single » : un seul fichier HTML)
src/
  main.js             Point d'entrée : chargement, vérification WebGL, erreurs
  game.js             Chef d'orchestre : rendu, boucle à pas fixe (120 Hz), états, règles de mission, cinématiques, réactions
  player.js           Les lutins jouables : inertie, saut (coyote time, saut variable), portage
  characters.js       Modèles 3D des personnages + animation procédurale (CharacterRig)
  camera.js           Caméra 3e personne partagée
  physics.js          Moteur physique (colliders, personnages, caisses, boules, raycast caméra, plaques)
  world.js            Construction du village + disposition (LAYOUT) + emplacements des boules + intérieurs
  world2.js           Lieux de l'étape 2 (LAYOUT2) : PMU, Mairie, remise, boulodrome, Belvédère, grève
  props.js            Objets : boules (types), Boule Géante, caisses, levier, plaque, portail, Grand Sapin,
                      mur de glace, cloches, fusibles, nains de jardin
  specials.js         Effets des boules spéciales (pétard, confiture, boule à facettes)
  sidequests.js       Les 5 missions secondaires, leurs énigmes et leur sauvegarde
  zones.js            Gestion des zones : bascule, fondu, hotte, traîneau, délégation des actions, sauvegarde
  zone-kit.js         Outils communs aux zones (coordonnées locales, colliders, textures, boutons, leviers)
  zone-usine.js       Zone 2 : l'usine (tapis, presses, boutons, monte-charge, cartons, salle des coffres)
  zone-montagne.js    Zone 3 : la montagne (pente, cadeaux, ponts, passage secret, sucre d'orge) et le Yéti
  zone-final.js       Le final au Grand Sapin (hotte, armoire électrique, câble, Grand Interrupteur)
  characters3.js      Bernard, Jean-Claude et le Yéti
  dialogues3.js       Textes de l'étape 3
  interactions.js     Ramasser, lancer (visée assistée), accrocher, passes, parler, levier
  missions.js         Objectifs de l'étape, repères, sauvegarde
  dialogues.js        Tous les textes (scènes, barks, PNJ, astuces)
  effects.js          Neige, particules, empreintes, feux d'artifice
  audio.js            Musique et bruitages synthétisés (Web Audio)
  input.js            Clavier deux joueurs + manettes
  ui.js               HUD, bulles, invites, repères, dialogues, victoire
  textures.js         Textures procédurales (bois, tuiles, pierres, pulls moches, sol…)
  utils.js            Maths, bruit, anti-répétition
  styles.css          Style de l'interface
  net.js              Jeu en ligne : connexion (Net) et réplication de la scène hôte → invité (Replica)
server/
  server.js           Serveur Node : distribue dist/ et relaie les parties (WebSocket sur /ws, codes à 4 lettres)
render.yaml           Configuration prête à l'emploi pour l'hébergement gratuit sur Render
HEBERGEMENT.md        Guide pas à pas pour mettre le jeu en ligne gratuitement
tests/
  etape1.e2e.mjs      Test de bout en bout de toute l'étape 1 (voir § 6)
  etape2.e2e.mjs      Test de bout en bout des 5 missions secondaires et des boules spéciales
  etape3.e2e.mjs      Test de bout en bout de l'aventure : écran scindé, usine, montagne, Yéti, final
  etape4.e2e.mjs      Test des finitions : cartons de titre, ennui, onomatopées, envol du traîneau, aurore…
  plateformes.e2e.mjs Accessibilité des plateformes, chutes, glace, caméra dans la grange
  sauvegarde.e2e.mjs  Sauvegarde automatique et bouton Continuer
  enligne.e2e.mjs     Jeu en ligne à deux navigateurs + caméra à la souris
```

### Choix techniques

- **Physique maison plutôt que Rapier.** Pour ce type de jeu, un contrôleur de personnage sur mesure (marches, coyote time, courte échelle, poussée de caisses, boule géante à deux) est plus simple à régler et plus fiable qu'un moteur généraliste. Il n'y a ni WASM ni dépendance, et le monde a été pensé avec des boîtes alignées, des cylindres et des toits à deux pans. Si les étapes suivantes demandent des objets qui tournent ou s'empilent librement, `physics.js` pourra déléguer ces corps à Rapier sans toucher au reste.
- **Boucle à pas fixe** de 1/120 s : les sauts et les collisions sont identiques quel que soit le nombre d'images par seconde.
- **Données séparées du code** : les répliques sont dans `dialogues.js` ; la disposition du village et les emplacements des boules sont dans `LAYOUT` et `ORNAMENT_SPOTS` (`world.js`).

### Pour continuer

- **Les zones sont indépendantes** : chacune est construite au chargement, loin des autres (le village en 0, l'usine en x = +600, la montagne en x = −600), avec ses propres colliders (`physics.saveZone` / `useZone`). Une seule est visible et simulée à la fois.
- **Ajouter une épreuve dans une zone** : un objet dans `build()`, une action dans `findActions`/`execute`, sa logique dans `fixed()` (physique, 120 Hz) ou `update()` (animations), et son état dans `serialize`/`load`.
- **Ajouter une zone** : une classe sur le modèle de `FactoryZone` (`objective`, `markers`, `respawnPoint`, `resumePoint`), déclarée dans `zones.js`, et une phase dans `missions.js`.
- **Débogage** : `window.__game` dans la console du navigateur (exemple : `__game.players[0].pos`).

---

## 6. Tests réalisés

Les tests ont tourné dans un Chrome headless, en jouant avec de vraies touches clavier : **250 vérifications automatiques réussies** (39 pour l'étape 1, 13 pour les plateformes, 2 pour la sauvegarde, 35 pour l'étape 2, 80 pour l'étape 3, 26 pour les finitions et 55 pour le jeu en ligne et la souris), toutes rejouées sur la version finale pour vérifier que rien n'est cassé. Le test en ligne fait jouer **deux navigateurs** (un hôte, un invité) à travers le vrai serveur. On peut les relancer :

```bash
npm i -D playwright && npx playwright install chromium
npm run build && npm run preview       # dans un premier terminal
node tests/etape1.e2e.mjs              # dans un second terminal
node tests/plateformes.e2e.mjs
node tests/sauvegarde.e2e.mjs
node tests/etape2.e2e.mjs
node tests/etape3.e2e.mjs
node tests/etape4.e2e.mjs
node tests/enligne.e2e.mjs             # lance lui-même le serveur en ligne (port 8097)
```

Ce qui est vérifié :

- **Déplacements et sauts** : déplacements simultanés des deux joueurs, course, hauteur de saut de chacun.
- **Collisions** : maisons et sapin infranchissables.
- **Objets** : ramassage, accrochage, lancer dans le sapin, passe attrapée au vol, refus de Dédé de soulever une caisse, caisse soulevée et posée par Gégé, grosse caisse poussée par Gégé mais pas par Dédé.
- **Coopération** : courte échelle (y compris quand Gégé marche), écrasement de Dédé, avertissement de distance et élastique.
- **Menus** : pause et reprise.
- **Zone 1 complète** : 8 boules, levier seul sans effet, retour automatique du levier, plaque enfoncée par Gégé, ouverture de la grange, boule géante immobile avec un seul lutin et qui roule à deux, Boule de Cime au sommet, sapin qui s'allume puis court-circuit, objectif « l'usine », Recommencer qui remet tout à zéro.
- **Plateformes** : échafaudage du levier (Dédé oui, Gégé non), tonneau puis toit du stand, cadeau géant par la courte échelle, grosse chute détectée, glace, grange translucide.
- **Sauvegarde** : reprise après rechargement de la page, en phase de collecte et après l'ouverture de la grange.
- **Étape 2** : entrée dans le PMU (murs estompés), dialogues de Momo, Jacky, du Maire et de Rudolphe ; partie de pétanque gagnée en dosant les lancers ; pétard pris, compte à rebours, explosion qui casse le mur de glace et souffle les lutins ; sac et longue-vue du Belvédère ; boule à facettes décrochée en sautant ; 3 cloches qui sonnent ensemble grâce à la confiture ; remise ouverte et vraiment sombre ; fusibles introuvables sans lumière puis réarmés avec la boule à facettes ; Mairie illuminée ; carotte de Kévin donnée à Rudolphe ; 5 nains retrouvés ; missions secondaires sauvegardées et rechargées ; réinitialisation complète avec Recommencer.
- **Étape 3** :
  - *écran scindé* : activé depuis le menu pause, deux vues qui suivent chacune leur lutin, lutins éloignés de 35 m sans élastique, Dédé qui se déplace selon sa propre caméra, retour à la caméra partagée ;
  - *traîneau* : il ne part pas avec un seul lutin, il part à deux ;
  - *usine* : le tapis emporte les lutins, une presse écrase celui qui traîne, 4 boules du tapis dans la hotte, un seul bouton n'ouvre rien, Dédé tape le bouton perché en sautant, 145 kg ne suffisent pas, Gégé pousse la caisse sur le contrepoids, le monte-charge monte Dédé, pétard pris sur la mezzanine et lancé sur les cartons, boule lumineuse, tapis à contre-sens, salle des coffres noire, fusible invisible sans lumière, Grand Fusible, lettre, sortie ;
  - *montagne* : la pente glacée ne se monte qu'en courant, boules de neige qui dévalent, refuges, retour au refuge après une chute, pont qui cède sous Gégé, Dédé qui le traverse en courant, pont-levis, passage secret, sucre d'orge qui balaie, reprise de la partie au bon refuge après rechargement de la page ;
  - *Yéti* : il attaque, il pare de face, trois boules dans le dos lui donnent le tournis, une seule pompe ne fait rien, les deux ensemble le font boire, trois chaudrons et K.O. ;
  - *final* : la hotte se renverse, boules raccrochées, Dédé ne peut pas porter le fusible, Gégé ne saute pas assez haut pour le câble, une seule manette ne fait rien, les deux allument le sapin, écran de victoire, sauvegarde effacée, aucune erreur JavaScript.
- **Jeu en ligne et souris** : serveur qui répond et distribue le jeu, création d'une partie avec code à 4 lettres, code inconnu refusé, troisième joueur refusé, l'invité rejoint, intro et dialogues identiques des deux côtés, l'invité passe les dialogues, ses touches pilotent Dédé chez l'hôte (et pas Gégé), position des lutins identique chez l'invité, même objectif, invite « E Ramasser » et ramassage d'une boule par l'invité, messages, onomatopées et bulles transmis, caméra de l'invité à la souris (et Dédé qui avance dans sa direction), menu de l'invité qui ne met pas l'hôte en pause, pause de l'hôte signalée à l'invité, voyage à l'usine suivi par l'invité (presses synchronisées), départ et retour de l'invité avec le même code, fermeture par l'hôte, caméra à la souris en local (rotation, retrait de la caméra automatique, inversion de l'axe, sensibilité), réglages dans les options, aucune erreur JavaScript.
- **Étape 4** : cartons de titre des trois zones, animations d'ennui (Gégé se gratte le ventre, Dédé regarde sa montre) et réplique, onomatopée lors d'une grosse chute, compteur d'images par seconde, village assombri après le court-circuit, envol du traîneau avec les deux lutins assis et Rudolphe, retour du traîneau à sa place, guirlandes et ambiance sonore de l'usine, aurore boréale animée, empreintes en altitude, vent de la montagne, Yéti qui ronfle, nouveaux bruitages, générique de fin, Rejouer qui rallume le village, aucune erreur JavaScript.

---

## 7. Limites connues

- **Clavier partagé** : beaucoup de claviers ne savent pas enregistrer plus de 3 ou 4 touches enfoncées en même temps (*ghosting*). Si une touche « ne répond plus » quand les deux joueurs courent et sautent ensemble, branchez une manette pour l'un des deux.
- Certains portables n'ont pas de `Ctrl droit` : le joueur 2 peut interagir avec `0` (pavé numérique) ou `!`.
- Sous Windows, appuyer 5 fois de suite sur `Maj` ouvre les « touches rémanentes » : désactivez ce raccourci si besoin.
- Le moteur physique fait rouler et rebondir les boules mais ne les fait pas tourner sur elles-mêmes de façon réaliste : la pétanque est « arcade ».
- L'écran scindé dessine la scène deux fois : sur un petit ordinateur, préférez la qualité **Basse**. Le halo lumineux est désactivé dans ce mode.
- En caméra partagée, un élastique empêche les lutins de s'éloigner de plus de 26 m : les épreuves à deux sont toutes conçues dans cette limite.
- **En ligne** : l'invité voit le monde avec un léger décalage (le temps d'un aller-retour sur Internet, plus 50 ms), ce qui reste confortable pour ce jeu coopératif. L'hôte doit garder l'onglet du jeu visible : un onglet caché est mis en sommeil par le navigateur, et la partie se fige pour l'invité. Deux joueurs par partie au maximum (une manette branchée pilote le lutin de celui qui joue sur cet ordinateur).
- La capture de la souris (*pointer lock*) n'est pas disponible dans certains navigateurs embarqués : décochez « Capturer la souris » et tournez la caméra en maintenant le clic.

Bon réveillon, et accrochez bien vos boules. 🎅
