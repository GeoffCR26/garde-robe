# Ma garde-robe

Application web installable (PWA) pour photographier ses vêtements, les détourer et composer des tenues, à la main ou selon le mood du jour.

React + TypeScript + Vite. Les données restent sur le téléphone (IndexedDB). Il n'y a ni compte ni serveur.

## Lancer le projet

```bash
npm install
npm run dev        # serveur de développement sur http://localhost:5173
npm run build      # version de production dans dist/
npm run preview    # sert dist/ pour la tester
```

## Mise en ligne avec GitHub Pages

Le dépôt contient un workflow (`.github/workflows/deploy.yml`) qui compile l'app et la publie sur GitHub Pages à chaque push sur `main`.

À faire une seule fois : dans le dépôt GitHub, aller dans **Settings › Pages** et choisir **GitHub Actions** comme *Source*. L'app est ensuite disponible à l'adresse `https://<ton-pseudo>.github.io/garde-robe/`.

## Installer l'app sur iPhone

L'appareil photo, la position (pour la météo) et le mode hors ligne ne marchent qu'en **HTTPS**. Il faut donc mettre l'app en ligne. C'est gratuit et ça prend quelques minutes.

1. Lancer `npm run build`.
2. Mettre le dossier `dist/` en ligne, au choix :
   - **Netlify Drop** (app.netlify.com/drop) : on glisse le dossier `dist/` dans la page et c'est en ligne ;
   - **Vercel** ou **GitHub Pages** depuis un dépôt GitHub (l'app fonctionne dans un sous-dossier grâce à `base: './'`).
3. Sur l'iPhone, ouvrir l'adresse dans **Safari**, appuyer sur *Partager*, puis *Sur l'écran d'accueil*.

L'app s'ouvre ensuite en plein écran, avec son icône, comme une app classique. Chaque nouveau déploiement est récupéré automatiquement à l'ouverture suivante.

## Fonctionnement

| Écran | Rôle |
|---|---|
| Aujourd'hui (`src/pages/Today.tsx`) | Mood du jour, occasion, météo, accès aux suggestions ou au créateur |
| Suggestions (`src/pages/Suggestions.tsx`) | Trois tenues proposées avec une explication ; « Autres idées » en propose d'autres |
| Créer (`src/pages/Creator.tsx`) | Les vêtements sur la silhouette, flèches par zone, liste en bas, tenue aléatoire, enregistrement |
| Garde-robe (`src/pages/Wardrobe.tsx`) | Pièces en mosaïque (recherche, filtres), tenues enregistrées, sauvegarde et restauration |
| Ajout / modification (`src/pages/AddItem.tsx`) | Photo, détourage automatique, couleur détectée, étiquettes |

**Détourage** (`src/lib/image.ts`) : il se fait dans le navigateur avec `@imgly/background-removal`. La première fois, le modèle est téléchargé (quelques dizaines de Mo), puis il reste en cache. Si on importe une image déjà détourée, par exemple un sujet extrait depuis l'app Photos d'iOS, l'étape est sautée. Si le détourage échoue, la photo est gardée telle quelle.

**Suggestions** (`src/lib/suggest.ts`) : elles reposent sur des règles. Chaque vêtement reçoit un score selon le mood (styles et couleurs favorisés), l'occasion, la météo (niveau de chaleur) et la date de la dernière fois où il a été porté. Ensuite, les meilleures combinaisons haut + bas sont associées à des chaussures et, s'il fait froid, à une veste. Pour changer le comportement d'un mood, il suffit de modifier `MOOD_RULES`.

**Météo** (`src/lib/weather.ts`) : Open-Meteo, gratuit et sans clé.

**Données** (`src/db.ts`) : Dexie (IndexedDB). C'est le seul fichier qui touche au stockage, donc c'est lui qu'il faudra réécrire pour passer à Supabase. Le bouton *Sauvegarder* exporte toute la garde-robe dans un fichier JSON (images comprises), qu'on peut ranger dans Fichiers ou iCloud. *Restaurer* recharge ce fichier.

**Style** : les couleurs et les formes sont définies dans `src/styles.css` (variables en haut du fichier).

## Essayage virtuel

Le bouton « Essayer sur moi » (onglet Créer) envoie la photo de Marie et le haut ou la veste choisis à la démo publique d'**IDM-VTON** sur Hugging Face (`src/lib/tryon.ts`). C'est gratuit mais limité : le quota journalier de GPU est petit, il peut y avoir de l'attente, et la démo ne gère que le haut du corps. La photo d'essayage et un jeton Hugging Face facultatif se règlent dans *Garde-robe › Ma photo d'essayage*. Les résultats sont gardés en cache sur le téléphone. Le modèle IDM-VTON est sous licence non commerciale.

## Licence à connaître

`@imgly/background-removal` est sous licence AGPL-3.0. Pour un usage personnel, ça ne pose aucun problème. Si l'app devenait un jour un service public ou commercial, il faudrait soit publier le code source, soit passer par leur licence commerciale ou par un autre outil de détourage.

## Pistes pour la suite

- Synchronisation avec Supabase pour partager la garde-robe entre plusieurs téléphones.
- Photos avant / arrière et bouton pour retourner la silhouette, puis la 3D en V2.
- Suggestions par un LLM à partir des étiquettes.
- Accessoires sur la silhouette.
