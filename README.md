# KartLive · Grand Prix

Prototype de course de karts autonome en 2D, au format vertical 9:16. La régie et la vue de diffusion partagent une seule course sur le même ordinateur. La v0.3.0 utilise uniquement des pilotes et des interactions simulés. Elle n’ouvre aucun LIVE TikTok et ne traite aucun paiement.

## Lancer sur Mac ou Windows

Installer Git et Node.js 24 avec npm. Pour la première installation, lancer ces commandes dans le terminal.

```sh
git clone https://github.com/YunaraBreach/KartLive.git
cd KartLive
npm ci
npm run dev
```

Pour passer de la v0.2.0 à la v0.3.0, arrêter le serveur avec Ctrl+C, récupérer `main` avec **Pull** dans GitKraken, puis lancer `npm run dev` dans le dossier du jeu. Les dépendances restent les mêmes. Utiliser `npm ci` si elles ne sont pas encore installées. Laisser le terminal ouvert pendant la course.

1. Ouvrir la [régie locale](http://localhost:5173/admin). La course démarre après un décompte de trois secondes.
2. Choisir un pseudo, puis **Rejoindre**. Le nouveau pilote reprend un kart automatique avec sa position actuelle. **Cam** est déjà inscrit.
3. Utiliser **Repérer** pour suivre ce kart ou **Rose** pour lui offrir cinq secondes de turbo simulé.
4. Ouvrir la [vue de diffusion](http://localhost:5173/) dans une seconde fenêtre. Les commandes de la régie modifient aussi cette vue.

Pour tester dans OBS, ajouter une source navigateur avec l’adresse `http://localhost:5173/`, largeur **1080**, hauteur **1920**. La régie reste en dehors de la source. À ce format, le lien d’accès à la régie est masqué. Garder la mention « Simulation » pendant les essais.

## Circuits et météo · v0.3.0

Dans la régie, **Circuit** et **Météo** sont sur **Aléatoire** au démarrage. Au début de chaque manche, le serveur tire un tracé et une météo différents de la manche précédente. Les deux réglages sont indépendants. Chacun peut rester fixe pendant plusieurs courses.

| Tracé | Décor et profil |
| --- | --- |
| **Pixel City** | Enseignes roses, longues lignes droites et double virage au cœur de la ville |
| **Neon Bay** | Canaux, ferries et trois épingles sur le plus long tracé |
| **Col Sakura** | Forêt, cerisiers et enchaînement de virages en diagonale |
| **Sunset GP** | Toits orangés, piscines et grande diagonale avant la ligne droite |

- **Changer de circuit** relance la manche. **Relancer** effectue un nouveau tirage pour chaque réglage laissé sur Aléatoire.
- **Changer de météo** agit sur la course en cours sans réinitialiser la grille. Par temps clair, les pilotes roulent à leur allure habituelle. Le ralentissement dans les courbes atteint 4 % sous la brume, 9 % sous la pluie et 16 % sous la neige. Les changements de voie prennent aussi un peu plus de temps.
- **Pour tester à 200 karts**, sélectionner 200, laisser la caméra sur Auto et essayer les quatre météos. Passer sur Circuit pour vérifier la répartition des karts sur tout le tracé.

La chaussée fait 132 unités de jeu de large, contre 52 dans la v0.2.0. Les départs en quinconce offrent 7, 9 ou 11 trajectoires selon l’effectif. Pour compenser la distance supplémentaire des pilotes du fond, leur allure augmente progressivement entre le premier et le troisième quart de la course, selon leur place de départ. Le bonus est le même pour un bot et pour un pilote inscrit à la même place.

## Caméras et moments forts

Dans **Caméra**, choisis le cadrage de la régie et du flux de diffusion. La course continue pendant les changements de vue.

| Mode | Ce que voit le public |
| --- | --- |
| **Auto** | Le circuit entier au départ, puis une partie du peloton entre les gros plans sur les remontées, duels, changements de leader, turbos et sprint final. La mini-carte situe le groupe ou le pilote suivi. |
| **Circuit** | La piste entière, même si un pilote active un bonus. |
| **Drone** | Un suivi vertical qui conserve l’orientation du circuit. |
| **Poursuite** | Un zoom plus serré qui tourne avec le kart et montre le prochain virage. |

- Dans **Suivre**, choisis la tête de course ou un pilote, humain simulé ou bot. Choisir un pilote depuis Auto ou Circuit active le drone. Le suivi reste actif jusqu’au changement de mode. Si le pilote quitte la grille, la caméra revient sur le leader.
- **Secousses** active ou coupe les vibrations des plans rapprochés. Elles s’accentuent légèrement pendant un turbo. Le classement et la mini-carte restent fixes.
- En **Auto**, essaie **Repérer**, puis **Rose**. Le premier déclenche un plan aérien et le second une poursuite. Les commandes simulées peuvent interrompre un plan automatique. Le mode **Circuit** permet de garder une vue stable à tout moment.
- Le serveur conserve le mode, la cible et les secousses pendant les relances de course. Un redémarrage du serveur rétablit le mode Auto.

Les karts ont trois carrosseries, des phares et des traînées colorées. Les effets de dérapage, les pétales, les enseignes animées et les confettis sont dessinés localement. Les différences de carrosserie sont purement visuelles.

## Règles du prototype

- Quatre circuits, 30, 100 ou 200 karts et 16 points de turbo par tracé. Les bots complètent la grille. Les positions de départ sont tirées au sort.
- Les pilotes anticipent les karts plus lents, vérifient les distances devant et derrière, puis réservent les deux voies pendant un dépassement. La distance de sécurité tient compte du rayon des virages. Les dépassements sont simplifiés, sans moteur de collision physique.
- La course se termine quand le premier pilote boucle trois tours. Le podium reprend les trois premiers du classement à cet instant. La prochaine grille apparaît sept secondes après le podium.
- Un changement d’effectif relance la manche. Si la grille rétrécit, les premiers inscrits conservent leur place dans la limite de sa capacité.
- L’état vit en mémoire dans le processus Node. La simulation se fige lorsqu’il n’y a plus de client connecté. Fermer puis relancer le serveur efface les inscriptions.

### Commandes de la régie

Choisir le pseudo qui émet la commande, puis utiliser le champ de chat ou les boutons.

| Commande | Effet |
| --- | --- |
| `!play` | Remplacer un bot disponible ou retrouver son kart |
| `!me` | Repérer le kart et déclencher un plan drone en mode Auto |
| `!boost` | Activer le turbo pendant 3 secondes |
| `!rose` | Simuler un cadeau et activer le turbo pendant 5 secondes |
| `!eclair` | Ralentir les autres karts pendant 2,5 secondes |

Le simulateur permet de rejouer les effets librement pour les tester. Les turbos ne s’additionnent pas. Aucune plateforme externe ne reçoit les pseudos.

## Développement

- `src/components/` contient la vue de diffusion et la régie Vue 3.
- `src/game/` contient la scène Phaser, les décors et les sprites dessinés en code.
- `shared/courses.ts` décrit les tracés, la météo et la grille. Le serveur, les karts, le fond de piste et la mini-carte utilisent les mêmes coordonnées.
- `server/director.ts` choisit les temps forts pour tous les écrans. `src/game/camera.ts` calcule le cadrage et les transitions.
- `server/race.ts` gère les manches, les trajectoires et le classement à 30 pas par seconde.
- `server/live.ts` transmet 15 états par seconde via Socket.IO. Le client interpole les positions.
- `shared/protocol.ts` définit les événements et les contrôles acceptés.

| Commande | Usage |
| --- | --- |
| `npm test` | Exécuter les tests du moteur et de la liaison réseau locale |
| `npm run typecheck` | Contrôler les types Vue et TypeScript |
| `npm run build` | Contrôler les types puis compiler le client |
| `npm run preview` | Tester le client compilé avec le serveur de simulation local |

Arrêter le serveur de développement avant la prévisualisation. Les deux utilisent le port 5173. Le dossier `dist/` seul ne suffit pas pour jouer, car le serveur Socket.IO est attaché à Vite.

**Portée locale.** La régie est une interface locale sans authentification. Tout client local autorisé peut envoyer les commandes. Garder le serveur sur localhost. Ne pas l’exposer à Internet ni y ajouter de secrets dans le code ou les fichiers versionnés.
