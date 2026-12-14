<div align="center">

# 🌇 Sunset Drift

**Le monde est ton terrain de jeu.**

Un jeu de conduite et de drift dans les rues d’OpenStreetMap, directement dans ton navigateur.

[Prendre le volant](#-prendre-le-volant) · [Commandes](#-commandes) · [Garage](#-garage) · [Sous le capot](#-sous-le-capot)

![Sunset Drift : une voiture dans les rues de Los Angeles](docs/sunset-drift.png)

</div>

## 🏁 Prendre le volant

Ouvre **[Sunset-Drift.html](Sunset-Drift.html)** dans un navigateur récent : aucune installation ni aucun serveur applicatif ne sont nécessaires.

Los Angeles, Paris et New York sont inclus pour démarrer hors ligne. Pour découvrir une autre ville, une adresse, des coordonnées GPS ou le circuit de l’Anneau du Rhin, une connexion Internet est nécessaire.

**Sur téléphone**, lance un serveur depuis le dossier du jeu :

```sh
python3 -m http.server 8282
```

Depuis le même réseau, ouvre `http://ADRESSE-IP-DE-L-ORDINATEUR:8282` sur ton téléphone. Les commandes tactiles apparaissent à l’écran.

### Jouer avec GitHub Pages

Le fichier `index.html` est le point d’entrée du site. Dans les réglages du dépôt,
ouvre **Settings → Pages**, puis choisis **GitHub Actions** comme source. Le
workflow publie automatiquement le site à chaque envoi sur `main`. Le jeu est
accessible à l’adresse `https://pyrou.github.io/sunset-drift/`.

La carte et la recherche en ligne utilisent des services externes ; les quartiers
de départ restent disponibles si ces services ne répondent pas.

## 🕹️ Commandes

| Action | Clavier |
| --- | --- |
| Accélérer, freiner et reculer | ↑ / ↓ ou Z / S ou W / S |
| Tourner | ← / → ou Q / D ou A / D |
| Drifter / frein du camion | Espace |
| Ouvrir le garage | G |
| Pause et réparation | P ou Échap |
| Recommencer | R |
| Zoomer / dézoomer | + / − |
| Réinitialiser le zoom | 0 |

Le zoom va de 65 % à 175 %, s’ajuste aussi avec les boutons à l’écran et reste mémorisé par le navigateur. La caméra dézoome progressivement avec la vitesse.

### Fais monter le score

Maintiens **Espace** dans un virage pour partir en glisse, puis relâche pour reprendre ta trajectoire. Enchaîne les drifts pour faire monter le multiplicateur jusqu’à **×5**. Les points sont validés après 2,15 secondes sans glisser ; un choc important annule le combo.

La fumée apparaît à 65 % d’état et devient sombre à 30 %. À 0 %, le véhicule prend feu puis est dépanné automatiquement après quatre secondes. Le menu pause permet aussi de le réparer.

### Choisis ta route

Clique sur le nom du lieu ou sur la mini-carte pour choisir une destination ou toucher une rue sur le plan. Le point blanc représente ta position, les points roses les feux et les points verts les giratoires détectés. Lorsqu’une entrée accessible est trouvée, **Rejoindre un giratoire** te propose de t’y rendre directement.

Changer de départ relance la partie ; ton record reste enregistré dans le navigateur. Le bouton haut-parleur active le son.

## 🚗 Garage

Quatre véhicules, quatre façons de prendre la route :

| Véhicule | Style | Vitesse maximale |
| --- | --- | --- |
| **Sirocco S** | Coupé de départ, souple en glisse | 155 km/h |
| **Alpine 4R** | Rallye à quatre roues motrices, plus adhérente | 186 km/h |
| **Vortex GT** | Supercar à forte accélération | 243 km/h |
| **Atlas 460** | Semi-remorque européenne articulée | 90 km/h |

Changer de véhicule l’arrête et interrompt le combo, mais conserve les points validés et les dégâts. Pour le camion, le jeu cherche une portion de rue libre à proximité.

### Au volant de l’Atlas

**Espace** immobilise le camion ; pour reculer, maintiens **↓** et donne de courtes impulsions de direction. La marche arrière atteint 14 km/h. Les guides montrent la trajectoire prévue des coins arrière à braquage constant, sans détecter les obstacles. Le compteur indique le sens de marche et l’angle d’articulation : à **78°**, avance pour redresser l’ensemble.

Le modèle cinématique représente le tracteur à deux essieux et une semi-remorque de 13,6 m avec un essieu équivalent. Les collisions couvrent la cabine et la remorque ; la charge et la déformation des pneus ne sont pas simulées.

## 🗺️ Un monde à explorer

Les routes, bâtiments et cours d’eau proviennent de tuiles vectorielles. Les couleurs, les arbres, les toits et les largeurs de chaussée sont interprétés pour le jeu. Les circuits cartographiés `highway=raceway` sont praticables, y compris lorsqu’ils sont privés.

Le trafic suit les connexions et les sens des voies OSM. Il ralentit aux stops, cède le passage aux giratoires et réagit aux feux. Les phases des feux, la densité du trafic et les itinéraires sont simulés. Si le service de signalisation ne répond pas, le jeu utilise les lignes et les sens uniques des tuiles, sans inventer de feux ; le menu pause indique le mode actif.

Les ponts sont dessinés au-dessus des routes qu’ils franchissent lorsque les données indiquent leur niveau. La voiture peut passer visuellement sous le tablier, et les véhicules à des niveaux différents ne se percutent pas. Le suivi des niveaux est approximatif : le terrain reste plat, les tunnels sont exclus et les restrictions complexes de virage, les voies individuelles et la conduite à gauche ne sont pas modélisées.

> Sunset Drift est un jeu : il ne doit pas servir à la navigation.

### Connexion et données

Les quartiers de départ sont inclus ; la recherche libre et le chargement de nouveaux secteurs nécessitent Internet. [Photon](https://photon.komoot.io/) reçoit les termes de recherche, [OpenFreeMap](https://openfreemap.org/) les numéros des tuiles consultées et Overpass (VK Maps) les coordonnées des secteurs demandés. Le jeu ne géolocalise pas automatiquement le joueur.

## 🔧 Sous le capot

Le jeu est composé de fichiers HTML et JavaScript, sans serveur applicatif. Après modification des sources, reconstruis le fichier autonome avec :

```sh
node build.cjs
```

Pour lancer les tests avec Node et Playwright :

```sh
npm install --no-save playwright
npx playwright install chromium
node test.cjs
```

Les tests fonctionnent hors ligne. Pour vérifier aussi le chargement en ligne à Lyon, démarre le serveur local puis lance :

```sh
LIVE=1 URL=http://localhost:8282/ node test.cjs
```

## 📍 Données et crédits

- Données © [contributeurs OpenStreetMap](https://www.openstreetmap.org/copyright), sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Les extraits et adaptations de base de données inclus sont diffusés sous ODbL.
- `starts.js` contient trois tuiles MVT z14 encodées en gzip/base64, fournies par [OpenFreeMap](https://openfreemap.org/) selon le schéma [OpenMapTiles](https://openmaptiles.org/). `controls.js` contient des nœuds et chemins de circulation avec une sélection de leurs étiquettes ; la requête Overpass figure dans `traffic.js`.
- Le décodeur vectoriel local regroupe `@mapbox/vector-tile`, `@mapbox/point-geometry` et `pbf` ; leurs licences figurent dans `vendor/LICENSE`. La police **Racing Sans One** et sa licence sont dans `fonts/`.
