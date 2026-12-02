// Tous les textes du jeu. Ton : beauf, potache, absurde, plein de doubles sens.
// Les répliques « bark » sont tirées au hasard sans répétition immédiate.

export const SPEAKERS = {
  santa: { name: 'Le Père Noël', color: '#e53935', voice: 120, wave: 'sawtooth', initials: 'PN' },
  gege: { name: 'Gégé', color: '#2e9e48', voice: 165, wave: 'square', initials: 'G' },
  dede: { name: 'Dédé', color: '#e53935', voice: 300, wave: 'square', initials: 'D' },
  ginette: { name: 'Mémé Ginette', color: '#9b59b6', voice: 390, wave: 'triangle', initials: 'MG' },
  jeanmi: { name: 'Jean-Mi', color: '#1f5fa8', voice: 205, wave: 'square', initials: 'JM' },
  kevin: { name: 'Kévin, bonhomme de neige', color: '#4aa3df', voice: 100, wave: 'triangle', initials: 'K' },
  narrator: { name: '', color: '#ffd34d', voice: 0, initials: '★' },
  jacky: { name: 'Tonton Jacky', color: '#7e57c2', voice: 150, wave: 'sawtooth', initials: 'TJ' },
  maire: { name: 'Monsieur le Maire', color: '#1f3fa8', voice: 175, wave: 'square', initials: 'M' },
  momo: { name: 'Momo, patron du PMU', color: '#8d6e63', voice: 190, wave: 'square', initials: 'Mo' },
  rudolphe: { name: 'Rudolphe, renne gréviste', color: '#a1887f', voice: 95, wave: 'sawtooth', initials: 'R' },
  croquette: { name: 'Croquette, la chatte', color: '#9e9e9e', voice: 600, wave: 'triangle', initials: 'C' },
};

export const SCRIPTS = {
  intro: [
    { who: 'narrator', text: '24 décembre, 22 h 47. Saint-Grelottin-sur-Boules.', shot: 'village' },
    { who: 'santa', text: 'Ah, vous voilà enfin. Vous êtes les deux derniers candidats que j\'ai trouvés. Même les rennes ont refusé.' },
    { who: 'gege', text: 'On a été pris direct ? Même pas d\'entretien ?' },
    { who: 'santa', text: 'L\'entretien, c\'était de vérifier que vous respiriez. Vous l\'avez eu de justesse.' },
    { who: 'santa', text: 'Écoutez-moi bien : quelqu\'un a piqué toutes mes boules. Sans boules, pas de sapin. Sans sapin, pas de Noël.' },
    { who: 'dede', text: 'Et sans Noël, pas de prime de fin d\'année ?' },
    { who: 'santa', text: 'Quelle prime ? Ramenez-moi 8 boules rouges et accrochez-les au Grand Sapin. Je veux des résultats, pas des guirlandes de promesses !', shot: 'tree' },
    { who: 'santa', text: 'Gégé, t\'es costaud : tu soulèves et tu pousses les trucs lourds. Dédé, t\'es sec comme un sarment : tu sautes très haut.' },
    { who: 'santa', text: 'Débrouillez-vous ensemble, j\'ai pas le budget pour un troisième lutin. Ho. Ho. Ho.' },
    { who: 'santa', text: 'Et si vous traînez dans le village, les habitants ont tous un problème. Comme chaque année. Aidez-les, ça vous fera de l\'expérience… et des boules dorées.' },
  ],
  remiseOpen: [
    { who: 'narrator', text: 'DING ! DANG ! DONG ! Le carillon sonne… et la remise s\'ouvre en grinçant.', shot: 'remise' },
    { who: 'maire', text: 'Le vieux mécanisme de mon prédécesseur ! Il était un peu paranoïaque. Et un peu sourd.' },
    { who: 'maire', text: 'Le disjoncteur des illuminations est là-dedans. Mais attention : il fait noir comme dans un four. Prenez de quoi vous éclairer.' },
    { who: 'dede', text: 'De la lumière… La boule à facettes du PMU ? Ça brille, ça tourne, c\'est parfait.' },
  ],
  illuminations: [
    { who: 'narrator', text: 'Clac. Clac. CLAC. Les trois fusibles sont réarmés…', shot: 'mairieFront' },
    { who: 'maire', text: 'Mes illuminations ! JOYEUX NOËL en 4 000 ampoules ! Je vais pouvoir couper le ruban… et la facture d\'électricité.', shot: 'mairieFront' },
    { who: 'maire', text: 'Tenez, une boule dorée de la Mairie. Ne la mettez pas aux enchères, c\'est un bien public.' },
    { who: 'gege', text: 'On a illuminé une mairie, Dédé. On devrait se présenter aux élections.' },
    { who: 'dede', text: 'Avec quel programme ? « Des boules pour tous » ?' },
  ],
  sack: [
    { who: 'narrator', text: 'Un gros sac de jute, abandonné dans la neige. Dessus, au pochoir : « PROPRIÉTÉ DE L\'USINE – SERVICE DES BOULES ».', shot: 'sack' },
    { who: 'dede', text: 'Le voleur bosse pour l\'usine ! Et regarde ces empreintes… Des bottes énormes. Ça part vers la montagne.' },
    { who: 'gege', text: 'C\'est peut-être un yéti.' },
    { who: 'dede', text: 'Un yéti avec un badge de l\'usine ? Tu regardes trop la télé, Gégé.' },
    { who: 'gege', text: 'N\'empêche que ça sent le chocolat chaud, ce sac.' },
  ],
  telescope: [
    { who: 'narrator', text: 'Dans la longue-vue : l\'usine du Père Noël, perchée dans la montagne. Les fenêtres brillent… comme des boules de Noël.', shot: 'factory' },
    { who: 'gege', text: 'Dédé… ça brille drôlement là-haut. Ce serait pas nos boules ?' },
    { who: 'dede', text: 'On verra ça demain. Ce soir, on sauve le sapin.' },
  ],
  greveDone: [
    { who: 'rudolphe', text: 'Une vraie carotte ! Croquante ! Bon… Pour une carotte, je reprends le boulot. Mais je note tout.', shot: 'greve' },
    { who: 'rudolphe', text: 'Tenez, j\'ai trouvé cette boule dorée en faisant le piquet de grève. Elle traînait. Comme moi.' },
    { who: 'gege', text: 'Et Kévin, il va faire comment sans son nez ?' },
    { who: 'dede', text: 'On lui a mis un poireau. Il est très bien avec un poireau.' },
  ],
};

Object.assign(SCRIPTS, {
  collectDone: [
    { who: 'santa', text: 'Pas mal, les gars ! Huit boules, et pas une de cassée. Enfin… pas trop.' },
    { who: 'santa', text: 'Mais il manque la plus belle : la Boule de Cime. Elle est enfermée dans la grange de Mémé Ginette, au nord du village.', shot: 'barn' },
    { who: 'santa', text: 'Pour ouvrir la grange, il faut du poids sur la plaque ET quelqu\'un pour tirer le levier. En même temps. Oui, à deux. Je sais, c\'est dur.', shot: 'barn' },
    { who: 'dede', text: 'Du poids… Gégé, c\'est ton heure de gloire.' },
    { who: 'gege', text: 'Je vais prendre ça comme un compliment.' },
  ],
  gateOpen: [
    { who: 'ginette', text: 'Oh ben ça alors ! Ça faisait trente ans que personne n\'était entré dans ma grange avec autant d\'enthousiasme.', shot: 'barnInside' },
    { who: 'dede', text: 'Mémé, on va faire comme si on n\'avait rien entendu.' },
    { who: 'ginette', text: 'La Boule de Cime est au fond. Elle est lourde, mes chéris : faudra la rouler à deux jusqu\'au sapin.', shot: 'barnInside' },
  ],
  finale: [
    { who: 'santa', text: 'Le sapin brille ! Noël est sauvé… pour cette année.', shot: 'treeWide' },
    { who: 'gege', text: 'On est des héros, Dédé !' },
    { who: 'dede', text: 'On est des intérimaires, Gégé. Mais des intérimaires qui brillent.' },
    { who: 'santa', text: 'Bon. Demain, vous attaquez l\'usine : y\'a un souci avec les tapis roulants. Et ne me reparlez pas de la prime.', shot: 'treeWide' },
  ],
});

export const BARKS = {
  firstPickupGege: ['Dédé, j\'ai trouvé une grosse boule !'],
  firstPickupGegeReply: ['Range-la, on n\'est pas là pour jouer avec tes décorations.'],
  pickup_gege: [
    'Hop, dans les mimines.', 'Elle est belle, celle-là. Presque autant que moi.', 'Une de plus pour le sapin !',
    'Je la tiens, je la lâche pas.', 'Attention, Gégé transporte du fragile.',
  ],
  pickup_dede: [
    'Je l\'ai ! Je l\'ai ! … Je l\'ai.', 'Légère comme mon compte en banque.', 'Celle-là, elle a mon nom dessus.',
    'Une boule, une !', 'Facile. Trop facile. C\'est louche.',
  ],
  pickupGold: [
    'Oh ! Une dorée ! On va être riches !', 'Une boule en or ! Le Père Noël va peut-être nous augmenter.',
    'Ça brille plus que la gourmette à tonton Jacky !',
  ],
  hang: [
    'Et une boule bien accrochée, une !', 'Hop, au sapin ! Le Père Noël va être content de nos boules.', 'Ça, c\'est de la boule !',
    'Elle brille comme le crâne à tonton Jacky.', 'Accrochée comme un tonton à l\'apéro.', 'Bien droite, bien pendue, au poil.',
    'Celle-là, elle tient mieux que mes résolutions.',
  ],
  hangThrow: [
    'Panier ! Enfin… sapin !', 'Joli lancer ! Même au PMU on n\'a jamais vu ça.', 'Lucarne ! Enfin, branche !',
    'Trois points ! Ça compte comment, au sapin ?', 'Et c\'est le buuut !',
  ],
  fall_gege: [
    'Ouille, mon fondement !', 'J\'ai rebondi sur mon bide, ça compte comme un airbag ?', 'La neige, c\'est moins mou que dans les pubs.',
    'Personne a vu ça. Personne.', 'Mon dos… Mon dos fait la grève.',
  ],
  fall_dede: [
    'Aïe ! J\'ai l\'os du coude qui fait de la musique !', 'Personne a vu ça, hein ?', 'Je l\'ai fait exprès. Pour tester la neige.',
    'Atterrissage en douceur… enfin, en douleur.', 'Ça va, ça va, je me suis juste plié en deux.',
  ],
  bump_gege: ['Oh Dédé, tu regardes où tu marches ?', 'Fais gaffe, j\'ai de l\'élan, moi !', 'Pardon ! J\'ai pas de freins, c\'est de naissance.'],
  bump_dede: ['Gégé, t\'es pas un lutin, t\'es une déviation !', 'C\'est toi l\'airbag ou c\'est moi ?', 'Aïe ! Percuté par un pull moche.'],
  hitByBall: [
    'Hé ! On vise le sapin, pas ma tête !', 'Tu m\'as pris pour un sapin ou quoi ?', 'Si tu veux te battre, on fait ça après le réveillon.',
    'Aïe ! Ça va finir aux prud\'hommes, ça.',
  ],
  catch: ['Belle passe !', 'Réception parfaite, comme à la pétanque !', 'Je l\'ai ! Merci mon gros.', 'Passe décisive !'],
  crateDenied: ['Trop lourd. J\'ai des bras de cintre, Gégé, fais-le toi.', 'Ça pèse un âne mort, cette caisse !', 'Je suis un lutin agile, pas un déménageur.'],
  crateLift: ['Laisse, c\'est pour moi. Ho hisse !', 'Ça pèse rien. Enfin, presque rien.', 'Le kiné va me facturer ça.'],
  heavyBlocked: ['Elle bouge pas. Gégé ! Viens pousser avec ton ventre !', 'Je pousse, je pousse… rien. Gégé, à toi.'],
  heavyPush: ['Ho hisse ! C\'est ça, la force tranquille.', 'Pousse-toi, caisse, j\'arrive.', 'Ça, c\'est du foie gras qui a bien mangé.'],
  stoodOn: ['Enlève tes pieds de ma tête, t\'as marché dans quoi ?', 'La courte échelle, c\'est deux euros la minute.', 'Fais vite, j\'ai le bonnet qui s\'écrase.'],
  squash: ['GÉGÉ !! T\'as mangé la bûche entière ou quoi ?!', 'Je suis un lutin, pas un tabouret !', 'Mes vertèbres ! Elles sont où mes vertèbres ?'],
  distance: ['Hé les boulets, restez groupés !', 'Revenez ! La caméra a pas la fibre !', 'On se sépare pas, on n\'est pas un groupe de rock !'],
  leash_gege: ['Dédé, attends-moi, j\'ai pas le cardio !', 'Moins vite, je suis en mode diesel.'],
  leash_dede: ['Allez Gégé, bouge-toi le popotin !', 'Gégé, t\'avances ou t\'hibernes ?'],
  ice: ['Ça glisse comme le carrelage de mémé !', 'J\'ai plus de freins !', 'Holiday on Ice, édition intérimaire !'],
  plateLight: ['Rien. Je suis trop léger pour cette plaque, c\'est vexant.', 'La plaque m\'ignore. Comme mon ex.'],
  plateHeavy: ['Ça y est, la plaque a senti mon poids !', 'Plaque enfoncée. Faut dire que j\'ai le gabarit.'],
  leverAlone: ['Le levier est tiré mais la plaque est vide. En même temps, banane !', 'Raté. Plaque ET levier, en même temps !'],
  leverLocked: ['Touche pas à mon levier, toi ! Le Père Noël m\'a rien demandé.', 'Pas touche ! D\'abord les boules du sapin, après ma grange.'],
  giantAlone: ['Elle bouge pas d\'un poil. Faut être deux pour manier une boule pareille.', 'Seul, j\'y arrive pas. Viens m\'aider, on la roule à deux !'],
  giantTogether: ['Ho hisse !', 'Elle roule, elle roule !', 'À trois on pousse… TROIS !', 'Doucement, c\'est fragile, une boule de cette taille !'],
  giantTooSoon: ['Pas si vite ! Il me faut d\'abord 8 boules rouges sur le sapin.'],
  dropFar: ['Oups. Elle a glissé.', 'C\'est pas moi, c\'est la gravité.'],
  respawn: ['Où je suis ? J\'ai fait un trou noir.', 'On n\'en parle plus.'],
  // --- Étape 2 ---
  glued: ['Beurk ! Je suis collé ! C\'est de la mûre ?', 'Je bouge plus ! Comme une moule sur un rocher.', 'Mémé met de la glu dans sa confiture, c\'est pas possible !', 'Au secours, je suis devenu une tartine !'],
  blasted: ['Je vois des étoiles… et c\'est même pas Noël.', 'J\'ai les oreilles qui sifflent « Vive le vent ».', 'Qui a allumé la mèche ? QUI ?!', 'J\'ai plus de sourcils. J\'en avais ?'],
  blownUpInHands: ['ÇA M\'A PÉTÉ À LA FIGURE !', 'Vingt secondes, qu\'il disait. VINGT SECONDES !', 'Je crois que je l\'ai gardé un peu trop longtemps.'],
  petardTake: ['Mèche allumée ! On a vingt secondes, Dédé, COURS !', 'C\'est normal que ça fasse pschitt ?', 'Ça sent le 14 juillet !'],
  stickyTake: ['C\'est collant… J\'espère que c\'est de la confiture.', 'Confiture de mûres de Mémé. Ça colle aux doigts, aux dents, à tout.', 'Faut viser les cloches avec ça ? Et après on la mange ?'],
  discoTake: ['Boule à facettes en main : c\'est parti pour la soirée disco !', 'Ça brille, ça tourne : c\'est le PMU en 1987.'],
  petanqueTake: ['Tu tires ou tu pointes ?', 'Une boule de pétanque. Je me sens chez moi.', 'Attention, champion du canton en approche.'],
  carrotTake: ['Une carotte bien fraîche. Enfin, bien froide.', 'Désolé Kévin, c\'est pour la bonne cause.'],
  hotPotato: ['Patate chaude ! PATATE CHAUDE !', 'Pourquoi tu me passes le pétard ?!', 'Je l\'ai ! Et maintenant, je le lance OÙ ?'],
  bellHit: ['DING ! Dans le mille !', 'Une cloche de collée !', 'Ça, c\'est du lancer de confiture.'],
  fuseOn: ['Clac ! Un fusible de réarmé.', 'Et la lumière fut… enfin, presque.', 'Encore un, on chauffe !'],
  gnome: ['Un nain de jardin ! Mémé en a perdu cinq. Enfin, perdu… on les lui a piqués.', 'Salut toi. Tu t\'appelles Raymond ? T\'as une tête de Raymond.', 'Un nain ! Il était bien caché, le bougre.', 'Encore un nain. On va ouvrir une jardinerie.'],
  gnomesAll: ['Les cinq nains ! Mémé va pouvoir refaire son jardin… sous la neige.'],
  iceBroken: ['Et BOUM ! Le mur est tombé ! Comme à Berlin, mais en plus froid.', 'Le mur de glace a fondu… d\'un coup.', 'Y\'avait un poisson dedans ! Il a l\'air surpris.'],
  kevinNose: ['Hé ! Rends-moi mon nez, voleur !', 'MON NEZ ! Je vais porter plainte !', 'Sans mon nez, je suis juste… un tas de neige.'],
  dark: ['J\'y vois que dalle !', 'Qui m\'a touché ?! … Ah, c\'est le chat.', 'Il fait noir comme dans la cave à Tonton Jacky.', 'Gégé, c\'est ta main ou c\'est une araignée ?'],
  darkLit: ['Ah, on y voit ! Enfin… on voit la poussière.', 'Disco dans la remise ! Qui l\'eût cru ?'],
  petanqueGood: ['Bien pointé, petit !', 'Elle est devant, elle est bien !', 'Ça, c\'est une boule de champion !'],
  petanqueClose: ['Pas mal… mais pas assez.', 'Elle est longue, elle est longue…', 'Presque ! Comme moi au tiercé.'],
  petanqueFar: ['À la rue !', 'T\'as visé la mairie ou quoi ?', 'Oh là là… T\'es tanqué, là.'],
  petanqueOut: ['Hors du terrain ! Ça compte pas, ça.', 'On joue à la pétanque, pas au bowling !'],
  petanqueFail: ['Allez, on remet ça. Moi à ton âge, je pointais les yeux fermés.', 'C\'est raté ! Je ramasse les boules, on recommence.', 'Même ma belle-mère pointe mieux. On recommence !'],
  notTree: ['On va pas accrocher ça au sapin, quand même !'],
};

/** Répliques des habitants, selon l'étape de la mission. */
export const NPC_LINES = {
  santa: {
    collect: [
      'Il en manque encore {n}. Allez, on se bouge les boules… euh, les pieds !',
      'Les boules sont partout dans le village. Regardez en hauteur : Dédé saute haut.',
      'Une boule lancée dans le sapin, ça rapporte des points bonus. Et du style.',
      'Passez-vous les boules ! Un lutin aux mains vides les attrape au vol.',
    ],
    barn: ['La grange, au nord. Plaque + levier, en même temps !', 'Gégé sur la plaque, Dédé au levier. C\'est pas sorcier… enfin, pour des lutins normaux.'],
    giant: ['Poussez-la ensemble ! Une boule pareille, ça se manie à deux.', 'Si vous la cassez, c\'est retenu sur votre salaire. Ah, vous n\'avez pas de salaire.'],
    done: ['Ho ho ho ! Bon boulot les gars.'],
  },
  ginette: {
    any: [
      'Moi, mes boules de Noël, je les sors qu\'une fois par an. Comme mon dentier du dimanche.',
      'Ma grange ? Faut du poids sur la plaque et quelqu\'un au levier. En même temps. Comme pour faire démarrer feu mon mari.',
      'Le petit maigre, là, il me rappelle mon premier. Il sautait partout, lui aussi.',
      'Vous voulez une madeleine ? Elle date de 2003, mais elle a bien tenu.',
    ],
  },
  jeanmi: {
    any: [
      'Ici, on aime les boules bien brillantes et bien accrochées !',
      'Un petit vin chaud ? Non ? Tant mieux, j\'ai plus de gobelets.',
      'Y\'a une boule sur le toit du stand d\'à côté. Le tonneau, là, ça fait un bon marchepied.',
      'La dernière fois qu\'on a perdu nos boules, c\'était au loto de la paroisse.',
      'Une dorée sur mes tonneaux ? Faut sauter haut. Ou empiler des caisses, si t\'es costaud.',
    ],
  },
  jacky: {
    any: [
      'Tonton Jacky, champion de pétanque du canton 87, 88… et une moitié de 89.',
      'Le secret de la pétanque ? Le dosage. Comme pour le pastis.',
      'Mes pétards ? Des restes du 14 juillet. Ils sont un peu nerveux, faites gaffe.',
      'Un pétard, ça se lance vite. Le garder en main, c\'est pour les amateurs.',
    ],
  },
  maire: {
    any: [
      'Mes illuminations sont en panne : le disjoncteur est dans la remise, et la remise est fermée.',
      'Pour ouvrir la remise, il faut faire sonner les trois cloches du carillon EN MÊME TEMPS. C\'est un vieux système.',
      'Une boule de confiture collée sur chaque cloche, et hop ! Mémé Ginette vend les meilleures, à côté.',
      'La confiture finit par couler, alors faut être rapide. Et être deux, c\'est mieux.',
    ],
  },
  momo: {
    any: [
      'Bienvenue au Grelot ! Ici on parie sur les chevaux, sur la météo et sur le prochain divorce du village.',
      'La boule à facettes ? Elle date de la grande époque du karaoké. Si vous savez sauter, servez-vous.',
      'Un café ? Non ? Un vin chaud ? Non ? Vous êtes en service ? Ah, les jeunes…',
      'Le baby-foot est en panne depuis que Jacky a « perdu » une partie contre la chatte de Mémé.',
    ],
  },
  rudolphe: {
    any: [
      'Pas de carotte, pas de traîneau ! On veut des carottes et des RTT !',
      'Je suis le renne au nez rouge, pas le renne au compte rouge.',
      'Une seule carotte et je reprends le boulot. Une vraie, hein, pas une promesse.',
      'Le bonhomme de neige, là-bas, il a une carotte au milieu de la figure. Je dis ça…',
    ],
  },
  croquette: {
    any: ['Miaou. (Traduction : vous êtes dans ma remise.)', 'Mrrr… (Traduction : la lumière, là, ça me fait mal aux yeux.)', 'Miaaa. (Traduction : c\'est moi qui ai cassé le baby-foot.)'],
  },
  kevin: {
    any: [
      'Je suis un bonhomme de neige qui parle. Ne posez pas de questions.',
      'Y\'a une boule dorée sur le cadeau géant. Faut être grand. Ou tricher à deux : la courte échelle, ça marche.',
      'Vous avez vu ma carotte ? Non mais c\'est mon nez, hein.',
      'La cour derrière la maison rouge est bloquée par une grosse caisse. Faut un gros pour la pousser. Je dis ça, je dis rien.',
      'Il fait froid, hein ? Ah non, c\'est moi.',
    ],
  },
};

export const TIPS = [
  'Astuce : Dédé peut monter sur la tête de Gégé. L\'inverse est fortement déconseillé.',
  'Astuce : lancer une boule dans le sapin rapporte plus que de l\'accrocher à la main.',
  'Astuce : Gégé peut pousser et soulever les caisses. Dédé, lui, peut les regarder.',
  'Astuce : passez-vous les boules ! Un lutin aux mains vides attrape au vol.',
  'Astuce : sur la glace, ça glisse. Merci Captain Obvious.',
  'Astuce : la Boule Géante ne bouge que si vous poussez à deux.',
  'Astuce : un pétard explose au contact… ou dans vos mains au bout de 20 secondes.',
  'Astuce : la confiture de Mémé colle à tout. Vraiment à tout.',
  'Astuce : la remise est plongée dans le noir. La boule à facettes du PMU, elle, brille.',
];
