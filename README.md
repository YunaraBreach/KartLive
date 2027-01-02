# KartLive · Grand Prix

Prototype de course de karts autonome en 2D, au format vertical 9:16. La v0.12.1 permet de garder la régie sur l’ordinateur et d’afficher la même course sur un téléphone via un QR code. KartLive démarre en simulation et peut lire les commentaires et les cadeaux d’un LIVE TikTok public. La diffusion vidéo et la gestion des paiements restent chez TikTok.

## Lancer sur Mac ou Windows

Installer Git et Node.js 24 avec npm. Pour la première installation, lancer ces commandes dans le terminal.

```sh
git clone https://github.com/YunaraBreach/KartLive.git
cd KartLive
npm ci
npm run dev
```

Pour passer à la v0.12.1, arrêter le serveur avec Ctrl+C, récupérer `main` avec **Pull** dans GitKraken, puis lancer **`npm ci`** et **`npm run dev`** dans le dossier du jeu. Cette version ajoute une dépendance pour générer le QR code localement. Laisser le terminal ouvert pendant la course.

1. Ouvrir la [régie locale](http://localhost:5173/admin). La course démarre après un décompte de trois secondes.
2. Dans **Simuler le chat**, garder le pseudo proposé **Cam** ou en choisir un autre, puis cliquer sur **Rejoindre**. Le compteur passe de 30 à 29 bots.
3. Utiliser **Repérer** pour suivre ce kart ou **Rose** pour lui offrir cinq secondes de turbo simulé.
4. Ouvrir la [vue de diffusion](http://localhost:5173/) dans une seconde fenêtre. Les commandes de la régie modifient aussi cette vue.

Pour tester dans OBS, ajouter une source navigateur avec l’adresse `http://localhost:5173/`, largeur **1080**, hauteur **1920**. La régie reste en dehors de la source. À ce format, le lien d’accès à la régie est masqué. Garder la mention « Simulation » pendant les essais.

## Diffusion mobile · v0.12.1

### Essai sur téléphone sans lancer de LIVE

1. Relie le téléphone et l’ordinateur à la même box sur un réseau privé de confiance. L’ordinateur peut utiliser un câble Ethernet. Garde le téléphone en Wi-Fi.
2. Sur le PC ou le Mac, ouvre [la régie](http://localhost:5173/admin). Dans **Écran mobile**, choisis le réseau de ta box si plusieurs cartes sont proposées. Clique sur **Afficher le QR code**. La préparation de la page peut prendre quelques secondes.
3. Scanne le code avec l’appareil photo du téléphone. Ouvre le lien dans le navigateur où tu comptes rester. Le premier onglet connecté utilise le code. Attends **Téléphone connecté** dans la régie.
4. Tiens le téléphone en portrait. Choisis **Plein écran avec son** ou **Continuer sans son**. Touche la piste pour rétablir le plein écran si le navigateur l’a quitté. Sur un écran plus haut que le 9:16, le jeu laisse des bandes en haut et en bas pour conserver tout le circuit et le classement. Si le navigateur refuse le plein écran, la course reste visible dans l’onglet.
5. Sur l’ordinateur, clique sur **TikTok LIVE → Tester hors ligne**. La mention **TEST LOCAL** et les trois pilotes fictifs doivent apparaître sur le téléphone. Clique sur **Quitter le test** avant de passer en direct.

### Diffuser avec Jeu mobile

- Branche le téléphone, ajuste le délai de mise en veille, active **Ne pas déranger** et ferme les autres onglets. Le navigateur peut refuser le maintien automatique de l’écran allumé en HTTP.
- Au moment de diffuser, ouvre **TikTok → + → LIVE → Jeu mobile**. Garde le mode portrait. Vérifie le titre, le sujet, la caméra désactivée, le micro et le son de l’appareil. Vérifie ce que TikTok propose de partager. Si Android permet de choisir une seule application, sélectionne le navigateur du jeu. Sinon, tout ce qui s’affiche à l’écran risque d’être diffusé.
- Démarre toi-même le LIVE et reviens à la course. Sur l’ordinateur, connecte le **@pseudo** une fois le direct public actif, comme expliqué ci-dessous. Commence en **Observation** et vérifie la commande `!play`. Fais vérifier l’image et le son depuis un autre appareil. La capture du son interne et les options de partage dépendent du téléphone et de TikTok.
- Pour terminer, arrête le LIVE dans TikTok. Dans la régie, déconnecte le chat puis clique sur **Écran mobile → Arrêter**. Ce dernier bouton coupe uniquement le partage local. Il ne termine pas le direct TikTok.

### Réseau et confidentialité

- Le partage est désactivé au démarrage. Il ouvre un serveur HTTP distinct sur l’adresse IPv4 privée choisie et le port TCP 5174. Utilise uniquement un réseau de confiance, car la liaison locale est en clair. Garde le lien et le QR code privés. Ne redirige aucun port sur la box et ne lance pas Vite avec `--host`.
- Le code expire au bout de cinq minutes ou à la première connexion. L’onglet reçoit une clé de reprise distincte. Le partage reste disponible pendant la course. En cas de courte coupure, reviens au même onglet dans les cinq minutes. Pour changer d’appareil ou de navigateur, arrête le partage et génère un nouveau code. Fermer la régie ne coupe pas un partage en cours. Arrêter le serveur le coupe.
- Seule la vue de course est accessible sur le téléphone. Les pseudos et les scores affichés font partie du flux. Les identifiants TikTok, le journal du chat, les profils et les commandes de régie restent sur l’ordinateur.
- **Aucune adresse** — Vérifie que le PC est connecté à la box, puis clique sur **Actualiser**. Choisis la carte Wi-Fi ou Ethernet de la box. Les réseaux invités, les cartes virtuelles et certains VPN peuvent empêcher la connexion.
- **Page inaccessible** — Vérifie que les appareils peuvent communiquer. Si le pare-feu le demande, autorise Node.js pour le réseau privé uniquement. Si le port 5174 est déjà occupé, ferme l’autre instance de partage. Le port 5173 reste réservé à l’ordinateur.

## Commentaires et cadeaux TikTok · v0.12.0

### Essai gratuit sans direct

Dans **[Régie](http://localhost:5173/admin) → TikTok LIVE → Tester hors ligne**, regarde les compteurs pendant une vingtaine de secondes. Trois pilotes entrent en piste, une série de deux Roses déclenche deux turbos espacés et un Finger Heart donne un bouclier. Même si la répétition injecte des notifications en double, le total attendu reste **3 cadeaux et 3 activations**. Clique sur **Quitter le test** pour retrouver la simulation précédente. Les essais de cette répétition restent en mémoire.

### Premier direct

1. Prépare la [vue de diffusion](http://localhost:5173/) au format vertical. Garde la régie hors champ. Le bouton **Connecter** lit les interactions d’un direct existant. Il ne lance aucune diffusion, ne demande aucune clé de stream et ne débloque pas LIVE Studio.
2. Une fois ton LIVE public démarré, saisis le **@pseudo de ton profil** dans la régie puis clique sur **Connecter**. Utilise le nom d’utilisateur du lien TikTok, par exemple `@kart_exemple`, même si le nom affiché est « Kart Live ».
3. Vérifie le statut **Connecté** et le bandeau **TIKTOK LIVE**. La grille commence avec 30 bots. Demande à un spectateur d’écrire `!play`, puis `!me` et `left` ou `right` après le départ. Vérifie son nom et le passage à 29 bots. Les commandes `!boost` et `!éclair` sont gratuites. Le serveur lit uniquement les commandes exactes, sans tenir compte de la casse, avec 300 ms entre deux commandes du même compte. `!rose` reste réservé au simulateur.
4. Commence en **Observation**. Les commentaires pilotent la course et la diffusion présente les commandes gratuites. Les cadeaux éventuellement reçus apparaissent dans le journal sans activer de bonus. Ce réglage ne désactive pas l’achat ou l’envoi de cadeaux dans TikTok. Aucun achat n’est nécessaire pour tester le chat.
5. Pour les prochains cadeaux, active **Bonus des cadeaux** après avoir vérifié les correspondances et les règles applicables à ton LIVE. Les cadeaux précédents ne sont pas rejoués. Un cadeau reconnu inscrit automatiquement son auteur si la grille le permet. Le guide de la diffusion affiche alors les 15 bonus. Le compteur « Activés » indique combien de bonus sont entrés en jeu.
6. Clique sur **Déconnecter** pour revenir à la simulation locale. Termine la vidéo séparément dans ton logiciel de diffusion. Fermer la régie laisse le connecteur actif tant que le serveur tourne.

### Limites et diagnostic

- **Pas de connexion** — Vérifie que le compte est en direct public et le pseudo correct. Le [connecteur Node.js non officiel](https://github.com/zerodytrash/TikTok-Live-Connector) utilise Euler Stream pour établir la connexion. Il peut être indisponible ou limité. Le pseudo de la chaîne ou son identifiant de salle peut être transmis au service. KartLive n’utilise aucun mot de passe, cookie de session TikTok ou clé de diffusion. La validation sur un compte en direct reste à faire.
- **Coupure** — Le jeu se fige pendant les tentatives de reconnexion au même direct, après 5, 15, 30 puis 60 secondes. Les anciennes notifications de démarrage sont ignorées. Les événements manqués pendant une coupure ne sont pas récupérés. Une fin de LIVE, un changement de salle ou l’épuisement des tentatives arrête la liaison.
- **Cadeaux** — Les noms reçus et le catalogue de la salle servent à reconnaître les cadeaux. Les libellés peuvent varier. Le journal signale les cadeaux inconnus avec leur numéro. Pour fixer les correspondances, définis la variable d’environnement serveur `KARTLIVE_GIFT_IDS` avant `npm run dev`. Exemple fictif sous PowerShell, `$env:KARTLIVE_GIFT_IDS="rose=12345,addLap=67890"`, ou sous macOS, `export KARTLIVE_GIFT_IDS="rose=12345,addLap=67890"`. Remplace les numéros par ceux du journal. Les clés figurent dans [shared/gifts.ts](shared/gifts.ts). Aucun prix ne sert à identifier un cadeau.
- **Séries et délais** — Le serveur attend le total final des séries et mémorise les 20 000 dernières clés de détection des doublons en mémoire. Chaque unité reconnue attend son tour selon les règles de la course, y compris les recharges. La file accepte 500 unités. Un bonus peut expirer après trois manches, au départ du pilote, à la désactivation des bonus, à la fin de la liaison ou à l’arrêt du serveur. Aucun remboursement automatique. Le journal local indique les refus et les expirations.
- **Confidentialité et classement** — Les 16 dernières interactions restent dans la régie, sans fichier de chat. Les pseudonymes des pilotes sont publics dans le jeu, limités à 14 caractères et distingués par un suffixe en cas de doublon. Le serveur conserve l’identifiant numérique du spectateur sous forme de texte, le pseudo de course, les statistiques et les récompenses dans SQLite. La simulation reste dans `.kartlive/kartlive.sqlite`. Chaque pseudo de chaîne utilise sa propre base dans `.kartlive/tiktok/`, dans le dossier personnel. Un changement de pseudo de la chaîne ouvre donc un nouveau classement. Un changement de pseudo d’un joueur conserve son profil sur la même chaîne.
- **Spectateurs** — La régie affiche la valeur instantanée transmise par la salle quand elle est disponible. Les simples arrivées ne créent pas de kart. Le retrait des joueurs repose sur l’inactivité pendant trois courses.

## Courses événementielles · v0.11.0

**Les courses 5, 10, 15 et suivantes, toutes les cinq manches, sont spéciales.** La régie indique le numéro de la prochaine manche spéciale. Le serveur tire au sort son effet à l’arrivée précédente. Seules les courses terminées avancent le compteur. Une relance manuelle ou un redémarrage du serveur conserve le tirage.

| Événement | Effet pendant la course |
| --- | --- |
| 🌋 Apocalypse | Des cibles au sol annoncent la chute des météorites. L’impact ralentit les karts et les fait partir en tête-à-queue. Un saut, un bouclier ou une transformation invincible protège le pilote. |
| 🧊 Verglas | L’adhérence passe à 45 % de celle de la météo en cours. Les karts glissent davantage en changeant de voie. |
| ⚡ HyperSpeed | La vitesse de course est doublée. Les contacts et les ralentissements restent actifs. |
| 💣 Chaos | Les bombes roulantes et les missiles guidés de piste réapparaissent trois fois plus souvent. Les cadeaux et les bonus rares gardent leurs règles habituelles. |
| 🌙 Blackout | Le circuit s’assombrit. Les phares suivent les karts dans les virages. |
| 🏆 Grand Prix | Le vainqueur marque deux points au classement du jour et au général. Sa fiche enregistre une seule victoire et un seul podium. |

## Profils et inactivité · v0.11.0

**Tester un changement de pseudo** dans la [régie](http://localhost:5173/admin) en ouvrant **Simuler le chat → ID TikTok simulé**. Saisis un numéro fictif comme `7312345678991234567`, choisis un pseudo et clique sur **Rejoindre**. Change le pseudo en gardant le même ID, puis clique sur **Identifier ce pilote**. Le kart, les résultats et les récompenses restent associés au même profil. Sans ID, la simulation utilise le pseudo local, sans distinguer les majuscules. En mode connecté, le serveur utilise l’ID transmis par le connecteur et masque les commandes simulées.

**En mode Live**, après trois courses complètes sans commande ni cadeau, le pilote quitte la grille au départ suivant. La course de sa dernière interaction ne compte pas dans les trois. Pendant le podium, `!play` ou **Garder ma place** permet encore de rester. Les bots complètent la grille jusqu’à 30 karts. Avec 30 joueurs actifs ou plus, aucun bot n’est ajouté. Un pilote retiré peut revenir avec `!play` et retrouver son historique.

**Sauvegarde locale** dans `.kartlive/kartlive.sqlite`, dans le dossier personnel de l’utilisateur. Le jeu y conserve les profils, les courses disputées, les victoires, les podiums, la meilleure place, les points, le dernier podium et le prochain événement. Les récompenses du top 10 suivent le classement. Les récompenses du podium restent valables pour la manche suivante uniquement. Après un redémarrage, il faut se réinscrire pour reprendre le volant.

Au premier lancement, le jeu importe les scores encore disponibles dans `.kartlive/daily.json` et laisse ce fichier intact. Les anciens profils locaux restent distincts des profils avec ID, même à pseudo égal. Les anciens scores comptent comme des victoires. Le nombre de courses, les podiums, la meilleure place et le compteur des manches spéciales commencent avec la v0.11.0, car l’ancien fichier ne les enregistrait pas.

## Cadeaux et bonus rares · v0.10.2

En bas à gauche, le guide **1 cadeau = 1 bonus** affiche les 15 cadeaux sur deux colonnes. À droite, les victoires du jour restent visibles au-dessus des commandes `!play`, `left` et `right`. Le chat simulé reste disponible dans la régie.

**Pour tester les tours**, rejoins la course dans la régie. Trois secondes après le feu vert, clique sur **🎮 GG**. Le compteur passe de 4 à 5 tours. Attends 15 secondes, puis clique sur **🎵 TikTok** pour revenir à 4 tours. Le nom du pilote et le nouveau nombre de tours apparaissent sur la diffusion. Les deux cadeaux valent chacun 1 pièce dans la simulation.

**Pour ramasser un bonus rare**, surveille le repère sur la mini-carte et le cercle lumineux sur la piste. Le guide de voie indique le prochain objet rare aux pilotes qui ont le bon classement si l’objet précède la prochaine bande ou rampe. Passe dessus au sol, sur la bonne voie. Le serveur vérifie la place au moment du passage. Un kart en vol, mal classé ou en recharge laisse le bonus disponible pour le suivant. Les mêmes règles s’appliquent aux bots.

| Bonus gratuit | Chance par tour | Qui peut le prendre | Effet |
| --- | ---: | --- | --- |
| Géant | 12 % | Dernier quart | Invincible, +50 % et écrasement pendant 6 s |
| Étoile | 10 % | Dernier quart | Invincible, +60 % et carrosserie arc-en-ciel pendant 8 s |
| Bombe du leader | 2 % | Tous sauf le premier | Vise le premier au ramassage et l’immobilise 1,5 s après un vol de 2,4 s |
| Aucun | 76 % | — | Les objets habituels restent disponibles |

Le serveur fait **un seul tirage pour toute la grille**, 5 secondes après le départ puis à chaque nouveau tour du leader. Il place au maximum un objet rare devant un pilote admissible. L’objet disparaît au prochain tirage ou quand le premier entre dans les 30 % restants du dernier tour. Le dernier quart comprend les places **23 à 30** à 30 karts, **76 à 100** à 100 karts et **151 à 200** à 200 karts.

La bombe du leader conserve sa cible en cas de dépassement. Le bouclier, l’invisibilité, le Géant et l’Étoile protègent à l’impact. Elle partage les 10 s de recharge du missile Casquette. Les transformations gratuites partagent les 15 s de recharge par pilote des cadeaux Lunettes et Confettis. Les cadeaux Lunettes et Confettis restent accessibles à toutes les places. La régie affiche les probabilités et signale le bonus présent sous **Bonus rares gratuits**.

## Grille Live · v0.10.1

La régie démarre en **Live** avec 30 bots et aucun joueur inscrit. Le compteur indique séparément les joueurs, les bots et le total de karts. Pour simuler une arrivée, utilise **Rejoindre** ou tape `!play` sous un nouveau pseudo. Ouvrir la diffusion ou la régie ne crée aucun pilote.

| Joueurs inscrits | Bots en piste | Karts en piste |
| --- | --- | --- |
| 0 | 30 | 30 |
| 12 | 18 | 30 |
| 30 | 0 | 30 |
| 31 à 200 | 0 | Un par joueur |

- Chaque nouveau joueur prend le volant d’un bot et garde sa position, sa vitesse et ses effets en cours. Un deuxième `!play` avec le même ID ou, en mode local, le même pseudo retrouve le même kart.
- À partir du 31ᵉ joueur, chaque inscription ajoute un kart en fond de peloton sans relancer la manche. Les voies et les objets restent ceux du départ jusqu’à la course suivante. À 200 joueurs, la grille est complète.
- Pendant les sept secondes du podium, `!play` réserve une place pour la prochaine grille. Les résultats restent affichés au nom des pilotes qui ont terminé la course.
- Les bots peuvent gagner, monter sur le podium et figurer dans les classements du jour et général. Un petit robot les identifie dans les deux classements. Les 30 pseudos fictifs sont définis dans [server/bots.ts](server/bots.ts). Leurs victoires précédentes suivent leur nouveau pseudo. Un joueur homonyme conserve ses propres scores et récompenses.
- Les inscriptions restent actives tant que le pilote interagit au moins une fois toutes les trois courses. Les arrivées et les départs de spectateurs TikTok ne sont pas encore détectés.

Les boutons **30**, **100** et **200** servent aux essais à effectif fixe. Les bots y remplissent toutes les places libres, avec **Cam** comme pilote de démonstration si personne ne participe. Revenir sur **Live** retire le pilote de démonstration et rétablit la limite de 30 bots.

## Classement général et podium · v0.10.0

À l’arrivée, le podium présente les voitures de la prochaine manche. En dessous, le **top 10 général** cumule les points de victoire depuis le début du suivi local. Les places vacantes restent libres. Trois portraits de pilotes en pixel art sont attribués selon le pseudo. La simulation ne reçoit aucune photo TikTok.

| Podium de la manche | Voiture pour la manche suivante | Étoile |
| --- | --- | --- |
| 1er | Aurore GT, berline blanche à toit panoramique | Or |
| 2e | Volta GTI, compacte orange | Argent |
| 3e | Lagoon S, berline sportive turquoise | Bronze |

**La voiture du classement général a priorité** sur les trois voitures de manche. Le pilote conserve son étoile de podium. Le jeu recalcule le classement dès la victoire. Sur une installation neuve, le tout premier gagnant reçoit donc directement la Solis Or. Les récompenses sont cosmétiques.

| Rang général | Titre | Voiture et effets |
| --- | --- | --- |
| 1 | Le Roi du circuit | Solis Or, couronne animée et traînée dorée |
| 2 | Le Challenger | Vortex Chrome, pseudo argenté et arcs bleus |
| 3 | Le Pilote d’élite | Inferno Bronze, pseudo cuivré et flammes orange |
| 4 à 10 | Les Légendes | Spectre Néon, losange violet et éclairage sous la voiture |

Au premier `!play` d’un membre du top 3 général dans la session du serveur, la diffusion affiche son portrait, son titre et son pseudo pendant quatre secondes. En mode Auto, la caméra peut aussi le suivre. Pour rejouer la séquence, ouvre **Simuler l’arrivée d’un champion** sous les cadeaux. La régie propose les membres du top 3 en piste, bots compris.

Les deux classements sont enregistrés dans SQLite. Le général survit à minuit et aux redémarrages. À nombre de points égal, la victoire la plus récente l’emporte.

## Cadeaux simulés et distance

Les prix sont des repères saisis pour le prototype. Les boutons de la régie simulent un cadeau du pilote sélectionné. Les commandes de chat ne déclenchent aucun paiement.

| Cadeau | Pièces | Prix indicatif | Effet |
| --- | ---: | ---: | --- |
| Rose | 1 | 0,012 € | Turbo de 5 s |
| 🎮 GG | 1 | 0,012 € | +1 tour pour tous |
| 🎵 TikTok | 1 | 0,012 € | −1 tour pour tous |
| Finger Heart | 5 | 0,059 € | Bouclier, une parade pendant 5 s |
| Rosa | 10 | 0,12 € | Trois turbos de 2 s espacés de 1 s |
| Parfum | 20 | 0,24 € | Invisibilité pendant 8 s |
| Donut | 30 | 0,36 € | Bombe roulante jusqu’au mur |
| Casquette | 99 | 1,17 € | Missile qui vise le premier |
| Confettis | 100 | 1,19 € | Étoile, invincibilité et +60 % pendant 8 s |
| Lunettes | 199 | 2,36 € | Géant, écrasement et +50 % pendant 6 s |
| Gants de boxe | 299 | 3,54 € | Échange royal avec le premier |
| Money Gun | 500 | 5,93 € | Super turbo, vitesse cible ×2,2 pendant 6 s |
| Galaxy | 1 000 | 11,85 € | Tempête cosmique, +20 % pour tous pendant 8 s |
| Baleine | 2 150 | 25,48 € | Inondation, −25 % pour les adversaires au sol sans invincibilité pendant 8 s |
| Lion | 29 999 | 355,49 € | Hommage au pilote, pluie d’or et feu d’artifice pendant 8 s |

Un seul événement Galaxy, Baleine ou Lion peut être actif à la fois. Le Lion est purement visuel. Le super turbo prend le dessus sur les autres turbos pendant sa durée.

**GG** ajoute un tour et **TikTok** en retire un pour tout le peloton. Chaque manche commence à **4 tours**. La régie permet de passer de 2 à 6 tours dès la troisième seconde de course. Un délai partagé de 15 s sépare deux changements. Le leader doit avoir plus de 30 % d’un tour à parcourir avant et après le changement.

## Victoires du jour et turbos de piste · v0.9.0

En bas à droite de la diffusion, **Victoires du jour** affiche les trois pilotes ayant le plus de points. Le premier à parcourir la distance prévue marque un point, ou deux en Grand Prix. À égalité, la victoire la plus récente passe devant. Un petit robot distingue les bots des joueurs inscrits. Un joueur qui reprend le pseudo d’un bot conserve son propre score.

Le classement repart de zéro à **minuit, heure de Paris**. En cas de redémarrage du serveur, les résultats du jour sont relus dans `.kartlive/kartlive.sqlite`, dans le dossier personnel de l’utilisateur qui lance le jeu. Le classement reste local à cet ordinateur. Une course interrompue ne donne aucune victoire. Une pause ou une reconnexion ne recompte jamais une arrivée.

Pour laisser plus de place aux changements de voie, chaque manche propose **9 ou 10 turbos à ramasser**. Sur cinq manches, chaque emplacement est actif trois fois, soit **48 emplacements actifs sur 80** au total (−40 %). Les cinq bandes à chevrons, la commande `!boost` et la Rose conservent leurs effets habituels.

## Rampes et changements de voie · v0.8.0

Pour un premier essai, rejoins la course sous le pseudo **Cam**. Dans **Caméra → Suivre**, sélectionne **Cam** et active **Poursuite**. Après le feu vert, ouvre **Simuler le chat** et garde le même pseudo. Les deux boutons fléchés et le champ de chat font la même chose. Tu peux aussi rejoindre la course sous un autre pseudo.

- Les **cinq bandes orange et rose** couvrent chacune deux voies. Les flèches défilent dans le sens de la course. Passe dessus pour obtenir **2 s de turbo**. Les bandes restent disponibles pour tout le peloton. Le serveur tire leurs positions au sort à chaque nouvelle manche, même sur le même circuit. Elles restent fixes pendant toute la manche.
- Les **deux rampes turquoise** couvrent chacune trois voies. Au bout de la rampe, le kart décolle pendant **2,2 s**. Son ombre suit sa trajectoire. Il passe au-dessus du trafic et des objets au sol, puis rebondit à l’atterrissage.
- Le guide indique la distance et les voies à viser. Le petit kart blanc indique ta position. Les cases jaunes annoncent une bande, les cases turquoise une rampe. Si tu lis **← left ×2**, envoie deux fois `left`. Un contour blanc marque la voie demandée pendant la manœuvre.

`left` et `right` déplacent la cible d’**une voie** par message, du point de vue du pilote. Le préfixe `!` est facultatif. Espace deux commandes d’au moins **0,25 s**. Le kart essaie de rejoindre et de garder cette voie pendant **5 s** à partir de la dernière commande. Si elle est occupée, il attend une ouverture. En vol, il attend de se poser. Le pilotage automatique reprend ensuite. L’échange royal annule les consignes des deux pilotes concernés.

En **Auto**, la caméra peut suivre un changement de voie. Les rampes ne déclenchent plus de changement de plan. La régie affiche toujours le guide du pseudo choisi. La diffusion montre celui du pilote suivi quand aucun bandeau de bonus ne le recouvre.

## Géant, Étoile et Aurore GT · v0.7.0

Dans la [régie](http://localhost:5173/admin), choisis un pilote inscrit sous **Simuler le chat**. Trois secondes après le feu vert, utilise **Cadeaux simulés → Lunettes** ou **Confettis**. Les cadeaux permettent de se transformer à toutes les places. Les versions gratuites sur la piste sont réservées au dernier quart. Les essais sont gratuits, sans transaction TikTok.

| Cadeau | Durée | Effet |
| --- | --- | --- |
| **Géant** | 6 s | Le kart double de taille et roule 50 % plus vite. Chaque pilote touché au sol s’aplatit et perd 50 % de sa vitesse pendant 2,5 s. Un même Géant ne peut écraser un adversaire qu’une fois par activation. |
| **Étoile** | 8 s | La carrosserie change de couleur, des étoiles tournent autour du kart et une traînée arc-en-ciel suit sa trajectoire. La vitesse augmente de 60 %. |

Les deux transformations annulent les pénalités en cours, permettent de traverser le peloton et protègent des tirs, du missile du leader, des pièges, de l’éclair et des autres Géants. **L’échange royal fonctionne toujours** et chaque pilote garde sa transformation. Un bouclier classique déjà présent reste disponible jusqu’à son expiration.

Le leader peut aussi se transformer grâce à un cadeau. Le délai entre deux transformations est de **15 s par pilote** à partir de l’activation. Les autres pilotes peuvent utiliser leur cadeau en même temps. Le sprint protégé commence à 70 % du dernier tour. La pause fige les compteurs. En **Auto**, la caméra passe en Drone pour le Géant et en Poursuite pour l’Étoile. Les vues manuelles restent prioritaires.

### La voiture du champion

Le vainqueur conserve son étoile dorée sur la grille suivante. La caméra Auto peut suivre ses quatre premières secondes de course. Sa voiture dépend du classement général indiqué plus haut.

Le jeu conserve la récompense pendant les changements de grille avant le feu vert. Elle reste liée au pilote, même si sa position dans la liste change. Un joueur qui reprend la place d’un bot champion ne reçoit pas sa voiture. Une nouvelle victoire renouvelle la récompense. Une manche interrompue après le départ ne désigne aucun vainqueur.

## Son du live · v0.6.0

La [diffusion](http://localhost:5173/) joue une boucle instrumentale originale. Si le navigateur bloque le démarrage, clique une fois dans la vue de course ou sur **Activer le son**. Dans OBS, utilise **Interagir** sur la source navigateur pour cliquer dans la course si nécessaire. Aucun bouton ne se superpose à la vidéo verticale.

Dans la [régie](http://localhost:5173/admin), **Son du live** règle la musique (20 % au départ) et les bruitages (30 %) séparément. **Couper le son** garde les niveaux en mémoire. Les réglages s’appliquent aux fenêtres connectées et restent actifs entre les courses, jusqu’à l’arrêt du serveur. La pause de la course coupe aussi le son.

**Écouter ici** active le son sur cet onglet de régie uniquement. Laisse l’écoute locale coupée si tu entends déjà la diffusion sur tes enceintes pour éviter un écho. **Arrêter l’écoute** laisse la diffusion intacte.

- **Circuit** et les plans larges en **Auto** laissent la musique seule.
- **Drone**, **Poursuite** et les gros plans en **Auto** font entendre les turbos, les tirs, les explosions, les contacts, les sauts et les bonus proches. Le son s’atténue vers les bords de l’image et suit la position gauche ou droite à l’écran. Les impacts rapprochés sont regroupés.
- Pour comparer, active **Écouter ici**, suis **Cam** en **Drone**, puis teste **Turbo** et **Bombe roulante** en course. Repasse en **Circuit** pour entendre la musique seule.

## Missile, bombe et invisibilité · v0.5.0

Les trois nouveaux bonus se ramassent et se déclenchent automatiquement pour les pilotes et les bots. Ils sont gratuits. Pour les tester sans attendre, sélectionne un pilote inscrit dans la [régie](http://localhost:5173/admin) et clique sur un des trois boutons **Bonus de piste**. Ces boutons simulent un ramassage sans retirer d’objet du circuit.

| Objet | Effet |
| --- | --- |
| **Missile guidé** | Verrouille le kart classé juste devant pendant 0,7 s, puis le poursuit, même si les places changent. Une mire rouge signale la cible. Un mur arrête le missile. Le premier ou un pilote précédé d’un kart invisible laisse le bonus disponible. |
| **Bombe roulante** | Part dans l’axe du kart au moment du tir. Elle traverse le groupe en ligne droite, sans limite de temps ni de distance. Chaque adversaire dans sa trajectoire subit au maximum un impact. La bombe disparaît au premier mur. |
| **Invisibilité** | Protège pendant 8 s contre les deux nouvelles attaques. Les missiles déjà lancés perdent leur cible et les bombes traversent le kart sans le ralentir. Le public voit encore une silhouette translucide. |

Un impact provoque une explosion et un tête-à-queue de 0,8 s avec perte de vitesse. Le tireur est épargné. Le bouclier classique conserve son rôle contre les caisses pièges et le missile du leader. En mode **Auto**, la caméra cadre certains tirs, suit la bombe et affiche le nombre de karts touchés. Les vues manuelles gardent leur cadrage.

Le nombre d’emplacements et le délai de retour dépendent de l’effectif à la création de la grille, bots compris. Ces trois bonus s’ajoutent aux 21 ou 22 autres objets disponibles par manche. Les missiles et les bombes apparaissent trois secondes après le départ.

| Karts | Missiles | Bombes | Invisibilités | Retour après ramassage |
| --- | --- | --- | --- | --- |
| 30 à 99 | 2 | 2 | 2 | 8 s |
| 100 à 199 | 3 | 3 | 3 | 7 s |
| 200 | 4 | 4 | 4 | 6 s |

## Pseudos au-dessus des karts · v0.4.1

Dans **Caméra → Pseudos**, change l’affichage pendant la course. Le choix s’applique à la régie et à la diffusion. Il reste actif pendant les relances jusqu’à l’arrêt du serveur.

| Réglage | Affichage sur la piste |
| --- | --- |
| **Adaptatif** (par défaut) | Les pseudos qui se chevaucheraient disparaissent temporairement. Priorité au pilote suivi, aux inscrits puis au leader. |
| **Tous** | Chaque kart à l’écran porte son pseudo. Les noms peuvent se recouvrir dans les groupes serrés. |
| **Aucun** | Les étiquettes disparaissent. Le cercle de suivi, le classement et la mini-carte restent disponibles. |

Les pseudos restent horizontaux en virage. Une pointe colorée indique le kart et un liseré met le pilote suivi en évidence. Au bord supérieur, le pseudo passe sous le kart. Pour comparer, essaie **Tous** puis **Adaptatif** avec 200 karts en vue **Circuit**, puis suis **Cam** en **Poursuite**.

## Objets, cadeaux et collisions · v0.4.0

Dans **Simuler le chat**, choisir le pilote qui envoie le cadeau. Attendre trois secondes après le feu vert. Sous **Cadeaux simulés**, les boutons indiquent quand un cadeau est disponible. Pour l’échange royal et le missile du leader, la cible est le pilote en tête au moment du clic. Pour tester une riposte après un échange, inscrire un second pseudo et sélectionner le missile du leader.

| Cadeau simulé | Effet | Limite |
| --- | --- | --- |
| **Échange royal** | Le pilote échange sa position exacte, son tour et sa voie avec le premier. Chaque pilote garde ses objets. La compensation de départ suit la position échangée. | Une fois par pilote et par course, avec 18 s entre deux échanges sur toute la grille |
| **Missile du leader** | Il poursuit sa cible pendant 2,4 s, même si un autre kart passe en tête. Sans bouclier, la cible s’immobilise 1,5 s puis repart. | 10 s entre deux tirs sur toute la grille |

Les deux cadeaux utilisent une commande de régie distincte du chat. Ils se bloquent pendant un échange ou un tir du missile du leader, pendant la pause, pour le pilote en tête et dès que le leader a parcouru 70 % du dernier tour. L’échange attend que les deux pilotes soient au sol. Une demande refusée ne consomme aucun bonus. La simulation locale ne déclenche aucun achat.

En mode **Auto**, la caméra cadre l’échange, l’arrivée du missile et certains impacts de caisse piège. La mini-carte indique la position de l’autre kart ou du projectile. Les modes manuels conservent leur cadrage. Chaque objet utilise le temps de course partagé par la régie et la diffusion.

| Objet sur la piste | Effet au passage |
| --- | --- |
| **Turbo jaune** | Accélération de 1,8 s |
| **Caisse piège rouge** | Saut de 0,96 s, ralentissement et rebond à l’atterrissage |
| **Bouclier vert** | Absorbe une caisse piège ou un missile du leader pendant 5 s |
| **Aimant violet** | Attire les turbos des voies voisines pendant 6 s. Les pièges restent à leur place. |

Au départ, les pièges apparaissent après 2 s et les turbos après 2,5 s. Une fois consommés, les objets reviennent après 2,5 s et les pièges après 4,5 s. Un kart en vol garde sa trajectoire et ne ramasse aucun objet. Quand un dépassement est impossible et que l’écart de vitesse est important, le kart qui arrive derrière ralentit et donne une petite impulsion à celui de devant. Un court répit évite les contacts en chaîne. Les collisions sont simulées dans les voies, sans sortie de piste.

## Circuits et météo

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

Les karts standard ont trois carrosseries, des phares et des traînées colorées. Les effets de dérapage, les pétales, les enseignes animées et les confettis sont dessinés localement. Les différences de carrosserie sont purement visuelles.

## Règles du prototype

- Quatre circuits, de 30 à 200 karts et 27 à 34 objets classiques par tracé, dont 9 ou 10 turbos, plus cinq bandes de boost, deux rampes et jusqu’à un objet rare par tour. Les positions de départ sont tirées au sort.
- Les pilotes anticipent les karts plus lents, vérifient les distances devant et derrière, puis réservent les deux voies pendant un dépassement. La distance de sécurité tient compte du rayon des virages.
- La course se termine quand le premier pilote boucle le nombre de tours affiché. Le podium reprend les trois premiers du classement à cet instant. La prochaine grille apparaît sept secondes après le podium.
- Choisir une autre grille dans la régie relance la manche. Si la grille rétrécit, les pilotes humains du podium gardent la priorité, puis les premiers inscrits complètent la grille.
- La course et les inscriptions restent en mémoire dans le processus Node. Les deux classements sont sauvegardés. La simulation locale se fige lorsqu’il n’y a plus de client connecté. Une course reliée au LIVE continue côté serveur. Fermer puis relancer le serveur efface les inscriptions.

### Commandes de la régie

Choisir le pseudo qui émet la commande, puis utiliser le champ de chat ou les boutons.

| Commande | Effet |
| --- | --- |
| `!play` | Rejoindre la course, retrouver son kart ou réserver sa place pendant le podium en mode Live |
| `left` ou `!left` | Viser la voie à gauche du pilote |
| `right` ou `!right` | Viser la voie à droite du pilote |
| `!me` | Repérer le kart et déclencher un plan drone en mode Auto, toutes les 7 s par pilote |
| `!boost` | Activer le turbo pendant 3 secondes |
| `!rose` | Simuler un cadeau et activer le turbo pendant 5 secondes |
| `!éclair` ou `!eclair` | Ralentir les autres karts pendant 2 secondes |

Un pilote peut réutiliser le turbo du chat après 7 s et la rose après 6 s. L’éclair est disponible toutes les 15 s pour l’ensemble de la course. Les durées de turbo ne s’additionnent pas. Les commandes saisies dans le simulateur restent locales.

## Développement

- `src/components/` contient la vue de diffusion et la régie Vue 3.
- `src/game/` contient la scène Phaser, les décors et les sprites dessinés en code.
- `shared/courses.ts` décrit les tracés, la météo et la grille. Le serveur, les karts, le fond de piste et la mini-carte utilisent les mêmes coordonnées.
- `server/road.ts` place les rampes et les bandes et détecte les passages. `shared/road.ts` partage leurs dimensions entre le moteur, le guide et le rendu de `src/game/roadArt.ts`.
- `server/daily.ts` gère les profils, le classement général et le classement du jour à Paris. `server/dailyFile.ts` importe l’ancien JSON et sauvegarde chaque arrivée dans une transaction SQLite.
- `shared/events.ts` définit les six événements et les seuils de fréquence et d’inactivité. `server/meteors.ts` calcule les impacts et `src/game/eventLayer.ts` dessine les météorites et les phares.
- `server/director.ts` choisit les temps forts pour tous les écrans. `src/game/camera.ts` calcule le cadrage et les transitions.
- `src/audio.ts` gère l’écoute locale et le démarrage du son. `src/game/soundCues.ts` repère les nouveaux événements à proximité de la caméra. `src/game/soundMix.ts` joue la boucle locale `public/audio/pixel-night.mp3` et transforme de courts extraits de percussions et de clavier de ce morceau en bruitages avec Web Audio.
- `src/game/nameplates.ts` projette les karts à l’écran et place les pseudos en tenant compte des autres karts, des objets et de la mini-carte.
- `shared/gifts.ts` réunit les prix, les cadeaux et leurs conditions. `shared/prestige.ts` choisit les voitures. `src/game/garage.ts` dessine les nouvelles carrosseries et les portraits.
- `shared/items.ts` définit les emplacements et les durées. `server/items.ts` résout les contacts, les ramassages et les cadeaux.
- `server/rare.ts` tire le bonus rare et son emplacement. Les probabilités et les rangs admissibles se règlent dans `shared/items.ts`.
- `server/projectiles.ts` calcule le premier mur rencontré et les contacts avec les karts en mouvement entre deux pas de simulation.
- `src/game/champion.ts` dessine la berline du vainqueur. `src/game/powerFX.ts` anime les transformations, les traînées et les écrasements.
- `src/game/itemArt.ts` et `src/game/itemFX.ts` dessinent les objets et animent les effets à partir des états du serveur.
- `server/race.ts` gère les manches, les trajectoires et le classement à 30 pas par seconde.
- `server/tiktok.ts` gère la connexion et les reprises. `server/tiktokEvents.ts` associe les commentaires et cadeaux aux pilotes et applique les règles du jeu.
- `server/phone.ts` gère les invitations et les connexions en lecture seule. `server/phoneAssets.ts` compile la page `mobile.html` en mémoire à la demande. `src/Mobile.vue` affiche le même composant de course que la régie via `src/feed.ts`.
- `server/live.ts` transmet 15 états par seconde via Socket.IO. Le client interpole les positions.
- `shared/protocol.ts` définit les événements et les contrôles acceptés.

| Commande | Usage |
| --- | --- |
| `npm test` | Exécuter les tests du moteur et de la liaison réseau locale |
| `npm run typecheck` | Contrôler les types Vue et TypeScript |
| `npm run build` | Contrôler les types puis compiler le client |
| `npm run preview` | Tester le client compilé avec le serveur de simulation local |

Arrêter le serveur de développement avant la prévisualisation. Les deux utilisent le port 5173. Le dossier `dist/` seul ne suffit pas pour jouer, car le serveur Socket.IO est attaché à Vite.

**Portée locale.** La régie est une interface locale sans authentification. Tout client local autorisé peut envoyer les commandes. Garder la régie et le serveur Vite sur localhost. Le partage mobile utilise son propre serveur. Ne pas l’exposer à Internet ni y ajouter de secrets dans le code ou les fichiers versionnés.
