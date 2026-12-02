// Textes de l'étape 3 : l'usine, la montagne, le Yéti et le grand final.
// Ils complètent les tables de dialogues.js (même format).
import { SPEAKERS, SCRIPTS, BARKS, NPC_LINES, TIPS } from './dialogues.js';

Object.assign(SPEAKERS, {
  bernard: { name: 'Bernard, chef d\'atelier', color: '#ffb300', voice: 140, wave: 'square', initials: 'B' },
  jeanclaude: { name: 'Jean-Claude, moniteur de ski', color: '#d32f2f', voice: 230, wave: 'sawtooth', initials: 'JC' },
  yeti: { name: 'Le Yéti', color: '#90caf9', voice: 70, wave: 'sawtooth', initials: 'Y' },
});

Object.assign(SCRIPTS, {
  blackout: [
    { who: 'narrator', text: 'Le sapin s\'illumine… une seconde. Puis PFFZZT. Tout le village s\'éteint.', shot: 'treeNight' },
    { who: 'santa', text: 'NON NON NON ! Le disjoncteur général a sauté ! Et il est où, le disjoncteur général ?' },
    { who: 'gege', text: 'Dans le général ?' },
    { who: 'santa', text: 'À L\'USINE ! Toute l\'électricité du village vient de l\'usine. Et regardez ce sapin : il manque la moitié des boules.' },
    { who: 'dede', text: 'Y\'a des traces de pas énormes qui partent vers la montagne. Pointure 58, au moins.' },
    { who: 'santa', text: 'Le Yéti… Je le savais. Prenez le traîneau, il est au piquet de grève. Montez-y tous les DEUX, sinon il ne démarre pas.' },
  ],
  sleigh: [
    { who: 'rudolphe', text: 'Exceptionnellement je reprends du service. Mais je compte les heures, et je compte double.', shot: 'greve' },
    { who: 'gege', text: 'Rudolphe, tu sais conduire ?' },
    { who: 'rudolphe', text: 'Non. Mais je sais voler. C\'est presque pareil, en moins de freins.' },
  ],
  sleighWorking: [
    { who: 'rudolphe', text: 'Grâce à vous, j\'ai eu ma carotte. Montez, je vous emmène à l\'usine. Et c\'est pas compté dans mes heures.', shot: 'greve' },
    { who: 'dede', text: 'Un renne syndiqué qui fait des heures sup\' gratuites. C\'est ça, la magie de Noël.' },
  ],
  factoryIntro: [
    { who: 'narrator', text: 'Zone 2 : l\'usine du Père Noël. Ça sent l\'huile de moteur et le pain d\'épices.', shot: 'factoryHall' },
    { who: 'bernard', text: 'Ah, les intérimaires ! Bernard, chef d\'atelier. Trente-deux ans de maison, zéro jour d\'arrêt. Enfin, deux.' },
    { who: 'bernard', text: 'Le Yéti est passé cette nuit. Il a tout déréglé : le tapis tourne tout seul, les presses tapent n\'importe quand.' },
    { who: 'bernard', text: 'Récupérez les boules qui défilent sur le tapis. Elles iront dans votre hotte. Et pas les doigts sous les presses, hein. Douze tonnes.' },
    { who: 'gege', text: 'Douze tonnes ? C\'est presque mon poids après le réveillon.' },
  ],
  factoryBelt: [
    { who: 'bernard', text: 'Bravo ! Maintenant, la porte du stock. Sécurité anti-vol : deux boutons à presser EN MÊME TEMPS.' },
    { who: 'bernard', text: 'Un en bas, à gauche. Un en haut, à droite, perché sur le mur. C\'est pour le grand maigre qui saute.' },
    { who: 'dede', text: 'Le grand maigre, il a un prénom.' },
    { who: 'bernard', text: 'Oui, mais je l\'ai oublié.' },
  ],
  factoryDoor: [
    { who: 'narrator', text: 'Le rideau métallique remonte en grinçant. Le stock !', shot: 'factoryStock' },
    { who: 'bernard', text: 'Le passage vers les machines est bouché par un mur de cartons. Faut le faire sauter.' },
    { who: 'bernard', text: 'Les pétards de l\'usine sont en haut, sur la mezzanine. Le monte-charge, lui, veut 150 kilos sur son contrepoids.' },
    { who: 'gege', text: 'Je fais 100. Avec Dédé, 145.' },
    { who: 'bernard', text: 'Et avec la grosse caisse de boules, 200. Comme quoi, les maths, ça sert.' },
  ],
  factoryCartons: [
    { who: 'bernard', text: 'Joli ! Derrière, c\'est la salle des machines : le tapis roule à l\'envers, faudra courir. Et au fond, la salle des coffres.' },
    { who: 'bernard', text: 'Il y fait noir, le Yéti a mangé les ampoules. Prenez le prototype n°7, la boule lumineuse, dans sa vitrine.' },
    { who: 'dede', text: 'Il mange des ampoules ?' },
    { who: 'bernard', text: 'Il mange tout. Sauf les légumes.' },
  ],
  yetiLetter: [
    { who: 'narrator', text: 'Une lettre, écrite au chocolat, sur du papier toilette.' },
    { who: 'yeti', text: '« Cher Père Noël, je t\'emprunte tes boules et tes guirlandes pour décorer ma grotte. Elle est triste. Moi aussi. »' },
    { who: 'yeti', text: '« Je te les rendrai l\'année prochaine. Ou jamais. Bisous glacés, le Yéti. P.S. : ton chocolat chaud est trop sucré. J\'ai tout bu quand même. »' },
    { who: 'gege', text: 'Il a pris le Grand Fusible ?' },
    { who: 'dede', text: 'Non, il l\'a laissé. Il a dû le trouver trop lourd. On le prend : il servira à rallumer le sapin.' },
  ],
  mountainIntro: [
    { who: 'narrator', text: 'Zone 3 : la montagne des cadeaux. Les traces du Yéti grimpent vers les sommets.', shot: 'mountain' },
    { who: 'jeanclaude', text: 'Salut les jeunes ! Jean-Claude, moniteur de ski depuis 1974. Vous montez chez le Yéti ? En pull et en collants ?' },
    { who: 'dede', text: 'C\'est des bas de contention. Pour la circulation.' },
    { who: 'jeanclaude', text: 'Le couloir est verglacé : montez-le en courant. Et gare aux boules de neige qui descendent, le Yéti fait le ménage.' },
    { who: 'jeanclaude', text: 'Après, c\'est les cadeaux suspendus, les ponts, et le sucre d\'orge géant. Les refuges vous serviront de point de reprise.' },
  ],
  yetiIntro: [
    { who: 'narrator', text: 'Au sommet, devant une grotte décorée avec les boules du village… le Yéti. Et son chaudron de chocolat chaud.', shot: 'yetiArena' },
    { who: 'yeti', text: 'Qui ose déranger le Yéti pendant son goûter ?!' },
    { who: 'gege', text: 'Rends les boules du Père Noël, grosse peluche !' },
    { who: 'yeti', text: 'Jamais ! Elles vont trop bien avec ma moquette. *hic*' },
    { who: 'dede', text: 'Il a le hoquet… au chocolat chaud ? Il en a bu combien ?' },
    { who: 'yeti', text: 'Pas assez ! Préparez-vous, les petits verts !' },
    { who: 'narrator', text: 'Il pare tout ce qui arrive de face avec sa tasse. Un lutin l\'occupe, l\'autre vise son DOS avec des boules de neige. Une fois sonné : les deux pompes à chocolat, ensemble !' },
  ],
  yetiKO: [
    { who: 'narrator', text: 'Trois chaudrons plus tard, le Yéti s\'effondre dans la neige comme un gros flan.', shot: 'yetiArena' },
    { who: 'yeti', text: 'Pardon… J\'voulais juste un sapin pour ma grotte. Elle est si triste… *hic*' },
    { who: 'gege', text: 'Viens fêter Noël au village, grosse boule de poils. Y\'a du chocolat.' },
    { who: 'yeti', text: 'Du… chocolat ? Je vous rends tout ! Les boules, la guirlande… Je vous redescends même en luge.' },
    { who: 'dede', text: 'En luge, avec un Yéti ivre de chocolat. Qu\'est-ce qui pourrait mal tourner ?' },
  ],
  finalIntro: [
    { who: 'narrator', text: '23 h 41. Retour au village, en luge. Personne n\'est mort. C\'est déjà ça.', shot: 'treeNight' },
    { who: 'santa', text: 'Vous êtes vivants ! Et… vous avez ramené le Yéti ?!' },
    { who: 'yeti', text: 'Bonsoir. Je suis désolé. J\'ai apporté du chocolat.' },
    { who: 'santa', text: 'Bon. On verra ça après. Videz la hotte, raccrochez TOUTES les boules au sapin. Il reste dix-neuf minutes !' },
  ],
  finalPower: [
    { who: 'santa', text: 'Toutes les boules sont là ! Maintenant, le courant.', shot: 'treeNight' },
    { who: 'santa', text: 'Gégé, le Grand Fusible dans l\'armoire électrique. Dédé, le câble qui pendouille en haut du poteau.' },
    { who: 'santa', text: 'Et ensuite, le Grand Interrupteur : une manette chacun, de chaque côté du sapin. ENSEMBLE.' },
  ],
  finale: [
    { who: 'santa', text: 'IL BRILLE ! Le sapin brille ! Noël est sauvé ! Pour de vrai, cette fois !', shot: 'treeWide' },
    { who: 'yeti', text: 'C\'est beau… *snif* C\'est le chocolat qui me fait pleurer.' },
    { who: 'gege', text: 'On est des héros, Dédé !' },
    { who: 'dede', text: 'On est des intérimaires, Gégé. Mais des intérimaires qui brillent.' },
    { who: 'santa', text: 'Pour la prime… je vous offre un CDI. Lutins titulaires. Avec mutuelle.' },
    { who: 'gege', text: 'Une mutuelle ?! Dédé… je crois que je vais pleurer aussi.', shot: 'treeWide' },
  ],
});

Object.assign(BARKS, {
  hotte: ['Hop, dans la hotte !', 'Une de plus pour le sapin.', 'La hotte se remplit, comme le ventre de Gégé.', 'Rangée, emballée, c\'est pesé.'],
  pressed: ['AÏE ! Je suis devenu un paquet cadeau !', 'Douze tonnes sur le bonnet !', 'Je suis tout plat ! Comme une galette des rois !', 'C\'est pas une presse, c\'est une claque !'],
  fuseTake: ['Le Grand Fusible ! Lourd comme une bûche au beurre.', 'Je l\'ai ! Avec ça, le sapin va faire « bzzz ».'],
  drawbridge: ['Pont-levis abaissé ! Gégé, tu peux passer… doucement.', 'Viens, mon gros, c\'est du costaud.'],
  bridgeHint: ['Gégé, ce pont va pas tenir sous ton poids. Je passe, j\'abaisse le pont-levis pour toi.'],
  plankBreak_gege: ['CRAC ! J\'ai pas grossi, c\'est la planche qui est fragile !', 'Le pont de la belle-mère… elle me supporte pas non plus.', 'Je tombe ! Dis à ma mère que je l\'aime !'],
  plankBreak_dede: ['Trop lent ! Faut courir sur ce pont !', 'Ça craque ! Ça craque !'],
  snowballHit: ['Prends ça dans la tronche !', 'Une boule de neige géante ! C\'est déloyal !', 'Je glisse, je glisse… je redescends.'],
  sweeperHit: ['Balayé comme un vieux confetti !', 'Le sucre d\'orge m\'a mis une claque !', 'Faut SAUTER, Gégé ! … Ah, c\'était moi.'],
  rampWalk: ['Je fais du surplace ! Faut courir, sur cette patinoire !', 'Ça glisse ! Je cours, je cours !'],
  yetiHit: ['Il lance fort, le gros !', 'Boule de neige dans la figure ! J\'ai le nez gelé.', 'Ouille ! Il a un bras de catapulte.'],
  shockwave: ['Il fait trembler la montagne !', 'Faut sauter quand il tape du pied !'],
  yetiFront: ['De face, il pare tout. Faut le prendre à revers !', 'Occupe-le, je passe derrière !', 'Dans le dos ! Il voit rien derrière lui !'],
  yetiBack: ['Dans le dos ! Comme au collège !', 'Touché ! Il a rien vu venir.', 'Bim ! Dans le bas du dos.'],
  pumpAlone: ['Pompe avec moi, en même temps ! Un, deux, trois… POMPE !', 'Faut les deux pompes ensemble !'],
  snowballTake: ['Une boule de neige bien tassée.', 'Ça, c\'est pour le Yéti.', 'Elle est froide ! Normal.'],
  fuseIn: ['Fusible enfoncé ! Ça chauffe, ça chauffe…', 'Clac ! Et ça, c\'est du travail de pro.'],
  plugIn: ['Câble rebranché ! J\'ai les cheveux qui frisent.', 'Bzzzt ! Ça marche ! Je crois.'],
  sleighOne: ['Il faut monter à deux dans le traîneau, sinon Rudolphe ne bouge pas.', 'Viens, on monte ensemble !'],
});

Object.assign(NPC_LINES.santa, {
  toFactory: [
    'Le traîneau est au piquet de grève ! Montez-y tous les deux.',
    'L\'usine, vite ! Sans courant, ce sapin c\'est un portemanteau.',
    'Je veux des résultats, pas des guirlandes de promesses ! Au traîneau !',
  ],
  final: [
    'Les boules au sapin, puis le courant ! Il reste quelques minutes !',
    'Le Yéti ? On en reparlera. Pour l\'instant, ACCROCHEZ !',
    'Le fusible dans l\'armoire, le câble sur le poteau, et les deux manettes ensemble !',
  ],
});

// ---------------------------------------------------------------- étape 4 : finitions
Object.assign(BARKS, {
  idle_gege: ['On attend quoi, la Saint-Glinglin ?', 'Je fais une pause digestive. Depuis 1998.', 'Dédé, tu bouges ou t\'as pris racine ?', 'Si on attend encore, c\'est Pâques.'],
  idle_dede: ['Il est quelle heure ? Ah oui : l\'heure de bouger.', 'On est payés à l\'heure ou à la boule ?', 'Gégé, tu dors debout ? Comme un cheval ?', 'Je m\'ennuie. Même la neige bouge plus que nous.'],
  sleighGo: ['Accroche-toi, Gégé !', 'On vole ! On VOLE !', 'Rudolphe, les clignotants !'],
  yetiSnore: ['Zzz… chocolat… Zzz…', 'Rrrrrr… encore une tasse… rrrr…'],
});

TIPS.push(
  'Astuce : en écran scindé (Options ou menu pause), chacun a sa propre caméra.',
  'Astuce : sur la pente verglacée, il faut courir. Marcher, c\'est faire du surplace avec style.',
  'Astuce : le Yéti pare tout ce qui arrive de face. Visez le dos, c\'est déloyal mais efficace.',
  'Astuce : le pont de la belle-mère ne supporte pas Gégé. Personne ne supporte Gégé, d\'ailleurs.',
  'Astuce : les refuges de la montagne servent de point de reprise. Une chute, et hop, retour au refuge.',
  'Astuce : le monte-charge veut 150 kg. Gégé et Dédé n\'en font que 145. Gros dilemme.',
);

export const CREDITS = [
  '# Les Boules de Noël',
  'Opération Sapin en Péril',
  '',
  '# Dans le rôle de Gégé',
  'Gégé, 100 kg de muscles (et de bûche)',
  '# Dans le rôle de Dédé',
  'Dédé, 45 kg tout mouillé',
  '',
  '# Avec la participation de',
  'Le Père Noël, dans son propre rôle',
  'Mémé Ginette et ses confitures',
  'Jean-Mi et son vin chaud',
  'Kévin, bonhomme de neige et ex-propriétaire d\'une carotte',
  'Tonton Jacky, champion du canton 1987',
  'Monsieur le Maire, et son écharpe',
  'Momo, patron du PMU « Le Grelot »',
  'Croquette, la chatte (non rémunérée)',
  'Rudolphe, renne syndiqué',
  'Bernard, 32 ans de maison, deux jours d\'arrêt',
  'Jean-Claude, moniteur de ski depuis 1974',
  'Et le Yéti, désormais déneigeur en CDI',
  '',
  '# Cascadeurs',
  'Les presses de 12 tonnes de l\'usine',
  'Le pont de la belle-mère',
  'Le sucre d\'orge rotatif',
  '',
  '# Aucun lutin n\'a été blessé',
  'Enfin, presque. Gégé a eu un bleu.',
  '',
  '# Musique',
  'Jingle Bells (James Lord Pierpont, 1857), version fanfare éméchée',
  'La Valse du Grelot qui a trop bu',
  'La Marche du Yéti',
  '',
  '# Restauration',
  'Chocolat chaud : le Yéti (tout bu)',
  'Foie gras : 200 kg, poussés par Gégé',
  '',
  '# Remerciements',
  'Aux rennes, pour la grève',
  'À la belle-mère, pour le pont',
  'Et à vous deux, pour avoir joué ensemble',
  '',
  '# Joyeux Noël !',
  'Et ne lâchez jamais vos boules.',
];
