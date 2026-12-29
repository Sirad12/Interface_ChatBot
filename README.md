# Chatbot RAG — Bureau des Passeports du Sénégal

Chatbot conversationnel basé sur une architecture **RAG (Retrieval-Augmented
Generation)**, répondant aux questions administratives sur les démarches de
passeport au Sénégal (documents requis, tarifs, délais, renouvellement,
perte/vol, etc.).

## Pourquoi ce cas d'usage ?

Les démarches de passeport génèrent de nombreuses questions récurrentes de
la part des citoyens (documents à fournir, délais, prise de rendez-vous),
souvent posées sur les réseaux sociaux faute de réponse rapide et
centralisée. Un chatbot RAG permet de répondre instantanément à partir
d'une base de connaissances fiable, sans surcharger les commissariats de
demandes d'information simples.

## Architecture

```
Question utilisateur
       │
       ▼
POST /chat (FastAPI)
       │
       ▼
Embedding de la question — Gemini-embedding-001
       │
       ▼
Retrieval — recherche des chunks les plus proches (ChromaDB, ./chromadb)
       │
       ▼
Génération — Gemini 3.5 Flash-Lite répond à partir du contexte récupéré
       │
       ▼
Réponse JSON { "reponse": "...", "sources": [{ "id": "...", "extrait": "..." }] }
```

- **Données** : fiches rassemblées à partir des informations officielles
  du Ministère de l'Intérieur et de la Sécurité publique, de la Direction
  générale des Impôts et des Domaines (DGID, application SenTimbre), de la
  Direction générale de la Police nationale, du Ministère des Affaires
  étrangères et du Consulat général du Sénégal à Paris (documents requis,
  tarifs, délais, procédures, contacts et numéros utiles)
- **Chunking** : découpage manuel par thématique — un chunk = une
  information autonome
- **Retriever** : ChromaDB (base vectorielle locale, persistante dans
  `./chromadb`)
- **Modèle d'embedding** : `Gemini-embedding-001` (Google)
- **Génération** : `gemini-3.5-flash-lite` (Google AI Studio), appelé en
  transport REST (`transport="rest"`) pour éviter les blocages réseau liés
  au protocole gRPC

## Lancer le projet en local

### 1. Backend (API RAG)

```bash
pip install -r requirements.txt
cp .env.example .env          # puis coller votre clé API Gemini
python ingest.py              # vectorise et indexe la base de connaissances
```

Après une modification de `data/knowledge_base.json`, relancez `python ingest.py`
puis redémarrez `python main.py` pour que l'API charge les nouvelles fiches.

Les embeddings sont mis en cache dans `data/embeddings.json` (versionné) : seules les fiches
nouvelles ou modifiées appellent l'API Gemini. Après un `python ingest.py`, committez aussi
ce fichier pour que le build Docker puisse indexer sans clé API.

### 2. Frontend (interface de chat React)

```bash
cd frontend
npm install
npm run build                 # génère frontend/dist, servi par FastAPI sur /
cd ..
python main.py                # démarre l'application sur http://localhost:8500
```

Ouvrir **http://localhost:8500** : l'interface de chat est servie directement par
l'API, aucune page vitrine.

Pour développer l'interface avec rechargement à chaud :

```bash
python main.py                # terminal 1 — API sur http://localhost:8500
cd frontend && npm run dev    # terminal 2 — http://localhost:5173 (proxy /chat vers 8500)
```

L'interface peut aussi pointer vers une API distante via `VITE_API_URL` au build
(`VITE_API_URL=https://mon-api.exemple.fr npm run build`).

## Tester l'API

Documentation interactive : `http://localhost:8500/docs`

Ou en ligne de commande :

```bash
curl -X POST http://localhost:8500/chat \
  -H "Content-Type: application/json" \
  -d '{"question": "Quels documents pour une première demande de passeport ?"}'
```

Réponse attendue (exemple) :
```json
{
  "reponse": "Voici les documents requis pour une première demande de passeport, selon la situation du demandeur : Pour un majeur : la carte nationale d'identité (CNI) originale en cours de validité ; une copie certifiée conforme de la CNI ; un certificat de nationalité ou un ancien passeport ; une quittance attestant du paiement des frais. Pour un enfant mineur : une autorisation parentale ; la copie certifiée conforme de la carte nationale d'identité du père ou de la mère ; un certificat de prise en charge délivré par la mairie ou la justice...",
  "sources": [
    { "id": "doc-majeur", "extrait": "Pour une première demande de passeport, un majeur doit fournir : ..." },
    { "id": "doc-mineur", "extrait": "Pour un enfant mineur, la demande de passeport doit être accompagnée : ..." }
  ]
}
```

Le champ `sources` contient les fiches réellement récupérées dans ChromaDB pour la
question (identifiant de la fiche + extrait) ; il est exposé par l'API mais n'est pas
affiché dans l'interface de chat.

## Lancer avec Docker

```bash
docker login
docker build -t votre_pseudo/chatbot-rag .
docker run -p 8500:8500 -e GOOGLE_API_KEY=votre_cle_gemini votre_pseudo/chatbot-rag
```

Le conteneur écoute sur le port `$PORT` s'il est fourni par l'hébergeur, sinon 8500.
L'index ChromaDB est construit au build de l'image à partir de `data/embeddings.json` :
le conteneur démarre directement sur uvicorn, sans ré-indexation ni appel Gemini au lancement.

## Déploiement (backend hébergé + interface sur GitHub Pages)

Le backend (FastAPI + ChromaDB + Gemini) doit tourner sur un hébergeur qui exécute Docker ;
GitHub Pages ne sert que l'interface statique (frontend compilé).

### 1. Backend (Render, Railway, Fly.io…)

1. Créer un service Docker à partir du dépôt GitHub.
2. Variables d'environnement :
   - `GOOGLE_API_KEY` : la clé API Gemini (jamais dans le dépôt) ;
   - `FRONTEND_ORIGINS` : `https://sirad12.github.io` pour autoriser le frontend GitHub Pages
     (séparer plusieurs origines par des virgules).
3. Noter l'URL publique du service, par exemple `https://chatbot-bdpp.onrender.com`.

### 2. Interface sur GitHub Pages

Le workflow `.github/workflows/pages.yml` compile `frontend/` et le publie sur GitHub Pages
à chaque push, avec `VITE_BASE=/<nom-du-depot>/` et l'API pointée vers la variable de dépôt
`VITE_API_URL`.

1. GitHub : Settings → Secrets and variables → Actions → Variables → New repository variable
   `VITE_API_URL` = l'URL du backend (sans `/chat` à la fin).
2. GitHub : Settings → Pages → Build and deployment → Source : **GitHub Actions**.
3. Pousser sur la branche par défaut (ou Actions → « Déployer l'interface sur GitHub Pages » →
   Run workflow). L'interface est publiée sur `https://<pseudo>.github.io/<nom-du-depot>/`.

Pour un build manuel vers GitHub Pages (sans le workflow) :

```bash
cd frontend
VITE_API_URL=https://chatbot-bdpp.onrender.com VITE_BASE=/Interface_ChatBot/ npm run build
npx gh-pages -d dist
```

## Structure du projet

```
Chatbot-BDPP/
├── data/                    # base de connaissances (chunks) + embeddings.json (cache)
├── chromadb/                 # base vectorielle persistante (générée par ingest.py)
├── ingest.py                  # vectorisation + indexation ChromaDB
├── main.py                    # API FastAPI (route /chat, sert le frontend compilé)
├── requirements.txt
├── Dockerfile                 # build multi-étapes (frontend + backend)
├── frontend/                  # interface de chat React + Vite
│   ├── public/mascot/         # mascotte 3D (PNG transparents)
│   ├── src/
│   │   ├── components/        # sidebar, chat, modales, mascotte
│   │   ├── hooks/             # conversations, thème, media queries
│   │   ├── lib/               # client API, stockage local
│   │   └── styles/            # tokens de thème (clair/sombre), base
│   └── vite.config.js
├── .github/workflows/pages.yml # publication de l'interface sur GitHub Pages
├── .gitignore
├── .env.example
└── README.md
```

### Fonctionnalités de l'interface

- Discussion immédiate (écran d'accueil avec mascotte et suggestions cliquables)
- Historique des conversations enregistré dans le navigateur (localStorage) :
  rouvrir, nouvelle discussion, supprimer avec confirmation
- Réponses mises en forme ; bouton « Copier » sur les réponses et sur les messages envoyés
- Modifier un message envoyé : le message est remplacé, la réponse est régénérée et
  les échanges suivants sont retirés (si c'est le premier message, le titre de la
  conversation suit)
- Message vocal : dictée dans la zone de saisie (Web Speech API, Chrome / Edge en
  français) ; la transcription se fait sur l'appareil lorsque le navigateur dispose du
  pack français (plus réactive, le pack est préparé automatiquement au premier usage),
  sinon via le service en ligne du navigateur ; l'écoute reste active pendant les pauses
  et c'est vous qui l'arrêtez (bouton carré), le texte reconnu est alors envoyé
  automatiquement ; le bouton micro est masqué si le navigateur ne propose pas la dictée
- Indicateur de génération avec la mascotte, états d'erreur avec « Réessayer »
- Thème clair / sombre, responsive (sidebar en panneau latéral sur mobile),
  animations douces respectant `prefers-reduced-motion`

---
*Réalisée par Ndeye Sira Dia — Étudiante en Licence 3 Big Data & IA*
