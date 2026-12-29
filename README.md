# KartLive · Pixel City

Prototype de course de karts autonome en 2D, au format vertical 9:16. La régie et la vue de diffusion partagent une seule course sur le même ordinateur. La v0.2.0 utilise uniquement des pilotes et des interactions simulés. Elle n’ouvre aucun LIVE TikTok et ne traite aucun paiement.

## Lancer sur Mac ou Windows

Installer Git et Node.js 24 avec npm. Dans le terminal, pour la première installation :

```sh
git clone https://github.com/YunaraBreach/KartLive.git
cd KartLive
npm ci
npm run dev
```

Si le dépôt est déjà cloné, ouvrir un terminal dans son dossier et commencer à `npm ci`. Aux lancements suivants, `npm run dev` suffit. Laisser le terminal ouvert. Pour arrêter, utiliser Ctrl+C.

1. Ouvrir la [régie locale](http://localhost:5173/admin). La course démarre après un décompte de trois secondes.
2. Choisir un pseudo, puis **Rejoindre**. Le nouveau pilote reprend un kart automatique avec sa position actuelle. **Cam** est déjà inscrit.
3. Utiliser **Repérer** pour suivre ce kart ou **Rose** pour lui offrir cinq secondes de turbo simulé.
4. Ouvrir la [vue de diffusion](http://localhost:5173/) dans une seconde fenêtre. Les commandes de la régie modifient aussi cette vue.

Pour tester dans OBS, ajouter une source navigateur avec l’adresse `http://localhost:5173/`, largeur **1080**, hauteur **1920**. La régie reste en dehors de la source. À ce format, le lien d’accès à la régie est masqué. Garder la mention « Simulation » pendant les essais.

## Caméras et moments forts · v0.2.0

Dans **Caméra**, choisis le cadrage de la régie et du flux de diffusion. La course continue pendant les changements de vue.

| Mode | Ce que voit le public |
| --- | --- |
| **Auto** | Le circuit entier puis des gros plans de quelques secondes sur les remontées, duels, changements de leader, turbos et le sprint final. |
| **Circuit** | La piste entière, même si un pilote active un bonus. |
| **Drone** | Un suivi vertical qui conserve l’orientation du circuit. |
| **Poursuite** | Un zoom plus serré qui tourne avec le kart et montre le prochain virage. |

- Dans **Suivre**, choisis la tête de course ou un pilote, humain simulé ou bot. Choisir un pilote depuis Auto ou Circuit active le drone. Le suivi reste actif jusqu’au changement de mode. Si le pilote quitte la grille, la caméra revient sur le leader.
- **Secousses** active ou coupe les vibrations des plans rapprochés. Elles s’accentuent légèrement pendant un turbo. Le classement et la mini-carte restent fixes.
- En **Auto**, essaie **Repérer**, puis **Rose**. Le premier déclenche un plan aérien et le second une poursuite. Les commandes simulées peuvent interrompre un plan automatique. Le mode **Circuit** permet de garder une vue stable à tout moment.
- Le serveur conserve le mode, la cible et les secousses pendant les relances de course. Un redémarrage du serveur rétablit le mode Auto.

Les karts ont trois carrosseries, des phares et des traînées colorées. Les effets de dérapage, les pétales, les enseignes animées et les confettis sont dessinés localement. Les différences de carrosserie sont purement visuelles.

## Règles du prototype

- Circuit unique, 30, 100 ou 200 karts, cinq secondes de repérage par commande. Les bots complètent la grille. Les positions de départ sont tirées au sort.
- Les pilotes suivent des trajectoires automatiques, changent de voie et ramassent des turbos. Les dépassements sont simplifiés, sans moteur de collision physique.
- La course se termine quand le premier pilote boucle trois tours. Le podium reprend les trois premiers du classement à cet instant. La prochaine grille apparaît sept secondes après.
- Un changement d’effectif relance la manche. Si la grille rétrécit, les premiers inscrits conservent leur place dans la limite de sa capacité.
- L’état vit en mémoire dans le processus Node. La simulation se fige lorsqu’il n’y a plus de client connecté. Fermer puis relancer le serveur efface les inscriptions.

### Commandes de la régie

Choisir le pseudo qui émet la commande, puis utiliser le champ de chat ou les boutons.

| Commande | Effet |
| --- | --- |
| `!play` | Remplacer un bot disponible ou retrouver son kart |
| `!me` | Entourer le kart et afficher son pseudo |
| `!boost` | Activer le turbo pendant 3 secondes |
| `!rose` | Simuler un cadeau et activer le turbo pendant 5 secondes |
| `!eclair` | Ralentir les autres karts pendant 2,5 secondes |

Le simulateur permet de rejouer les effets librement pour les tester. Les turbos ne s’additionnent pas. Aucune plateforme externe ne reçoit les pseudos.

## Développement

- `src/components/` contient la vue de diffusion et la régie Vue 3.
- `src/game/` contient la scène Phaser, le circuit et les sprites dessinés en code.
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
