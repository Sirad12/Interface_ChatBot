from typing import Literal
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
import google.generativeai as genai
from dotenv import load_dotenv
import uvicorn
import os 
import chromadb
from chromadb.errors import NotFoundError

load_dotenv()

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
if not GOOGLE_API_KEY: 
    raise RuntimeError("GOOGLE_API_KEY manquante — vérifiez votre fichier .env")

#transport="rest" change simplement le protocole réseau utilisé pour parler aux serveurs de Google
genai.configure(api_key=GOOGLE_API_KEY, transport="rest")

EMBEDDING_MODEL = "models/gemini-embedding-001"
COLLECTION_NAME = "passeport_senegal"
CHROMA_PATH = "./chromadb"
GENERATION_MODEL = "gemini-3.5-flash-lite" #Le modele qui va rediger la reponse

#Au-dela de cette distance Chroma (L2) la fiche est hors sujet : questions passeport <= 0,60, hors-sujet >= 0,67
SEUIL_PERTINENCE = 0.67
#Memoire conversationnelle : 3 echanges (6 messages) au plus, tronques
HISTORIQUE_MAX_TOURS = 6
HISTORIQUE_MAX_CARACTERES = 1500



#Creation de l'application
app = FastAPI(title="Chatbot RAG - Bureau des Passeports du Sénégal")

#CORS pour le frontend en développement (Vite sur le port 5173)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv("FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
        if origin.strip()
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)



client = chromadb.PersistentClient(path=CHROMA_PATH)
try:
    collection = client.get_collection(COLLECTION_NAME)
except NotFoundError as exc:
    raise RuntimeError(
        "Collection ChromaDB 'passeport_senegal' introuvable — lancez d'abord : python ingest.py"
    ) from exc

class Tour(BaseModel):
    role: Literal["user", "assistant"]
    contenu: str = ""


class Question(BaseModel):
    question: str
    historique: list[Tour] = Field(default_factory=list)


#Reformule une question de suivi ("c'est tout ?", "et comment les contacter ?") en question autonome
REFORMULATION_PROMPT = """Tu prépares la recherche documentaire d'un assistant du Bureau des Passeports du Sénégal,
dont la base documentaire est rédigée en français.
À partir des derniers échanges ci-dessous et de la dernière question de la personne, réécris cette
dernière question en français, sous forme de question autonome et compréhensible sans le contexte
(résous « ça », « eux », « les », les sous-entendus).
Règles :
- Ne réponds pas à la question.
- Si la dernière question est déjà une question claire en français, renvoie-la telle quelle.
- Réponds uniquement par la question reformulée, sans guillemets ni préambule.

Échanges précédents :
{historique}

Dernière question :
{question}
"""


def _historique_propre(historique):
    tours = []
    for tour in historique[-HISTORIQUE_MAX_TOURS:]:
        contenu = tour.contenu.strip()[:HISTORIQUE_MAX_CARACTERES]
        if contenu:
            tours.append({"role": tour.role, "contenu": contenu})
    #La conversation Gemini doit commencer par un tour utilisateur
    while tours and tours[0]["role"] != "user":
        tours.pop(0)
    return tours


def _reformuler(question, historique):
    if not historique:
        return question
    echange = "\n".join(
        f"{'Utilisateur' if tour['role'] == 'user' else 'Assistant'} : {tour['contenu']}"
        for tour in historique
    )
    prompt = REFORMULATION_PROMPT.format(historique=echange, question=question)
    try:
        modele = genai.GenerativeModel(model_name=GENERATION_MODEL)
        reformulee = (modele.generate_content(prompt).text or "").strip().strip('"«»').strip()
    except Exception:
        #La reformulation est un confort : en cas d'échec on cherche avec la question d'origine
        return question
    if not reformulee or len(reformulee) > 400:
        return question
    return reformulee


#On utilise post ici au lieu de get car l'utilisateur doit nous envoyer des donnees (ses questions)
@app.post("/chat")
def chat(payload: Question):
    historique = _historique_propre(payload.historique)
    question_recherche = _reformuler(payload.question, historique)

    #Embedding de la question de l'utilisateur 
    result = genai.embed_content(
        model = EMBEDDING_MODEL,
        content = question_recherche,
        task_type= "retrieval_query"
    )
    question_vector = result["embedding"]

    #Retrieval : chercher les chunks pertinents dans chromadb
    resultats = collection.query(
        query_embeddings= [question_vector],
        n_results=5,
    )

    #Ne garder que les fiches réellement proches de la question (pas de fiches hors sujet)
    documents = resultats["documents"][0]
    distances = (resultats.get("distances") or [[]])[0]
    fiches = [
        {"id": chunk_id, "extrait": extrait}
        for i, (chunk_id, extrait) in enumerate(zip(resultats["ids"][0], documents))
        if not distances or distances[i] <= SEUIL_PERTINENCE
    ]
    context = "\n\n".join(fiche["extrait"] for fiche in fiches) or (
        "Aucune fiche pertinente n'a été trouvée dans la base documentaire."
    )

    SYSTEM_PROMPT =  """Tu es l'assistant virtuel du Bureau des Passeports du Sénégal.
    Tu réponds UNIQUEMENT à partir du contexte fourni ci-dessous, en français,
    de façon claire et concise.

    Règles strictes :
    - Si la personne salue (bonjour, coucou, salut, bonsoir…) ou envoie une
    petite phrase sociale (merci, comment vas-tu…) sans poser de question sur
    les démarches, réponds poliment et brièvement — en saluant ou en remerciant
    — puis invite-la à poser sa question sur les passeports (documents, tarifs,
    rendez-vous, contacts).
    - Sinon, réponds directement à la question, sans salutation d'ouverture
    (pas de « Bonjour », « Bonsoir » en tête de réponse).
    - Si le contexte ne contient pas l'information demandée, dis clairement
    que tu ne disposes pas de cette information, invite la personne à préciser
    sa question (documents, tarifs, rendez-vous, contacts) et à contacter le
    commissariat ou le consulat compétent.
    - Si la question demande si une liste est complète (« quels documents ? »,
    « c'est tout ? », « y a-t-il autre chose ? »), réponds avec ce que le
    contexte indique, puis précise que tu ne disposes pas d'autres informations
    dans la base documentaire et invite à vérifier auprès du commissariat ou
    du consulat compétent.
    - Ne donne jamais d'information que tu n'es pas certain de trouver dans
    le contexte fourni.
    - Reste toujours poli, précis et orienté vers l'aide administrative.

    Contexte :
    {context}
    """
    prompt_final = SYSTEM_PROMPT.format(context=context)

    #Avec un historique, le modèle reçoit les derniers échanges pour garder le fil et la langue
    contenu = [
        {"role": "user" if tour["role"] == "user" else "model", "parts": [{"text": tour["contenu"]}]}
        for tour in historique
    ]
    contenu.append({"role": "user", "parts": [{"text": payload.question}]})

    #Appel du modele de generation et renvoi de la reponse 
    model = genai.GenerativeModel(
        model_name=GENERATION_MODEL,
        system_instruction=prompt_final,
    )
    response = model.generate_content(contenu if historique else payload.question)

    return {"reponse": response.text, "sources": fiches}




#Sert le frontend React compilé (frontend/dist) sur la racine si le build est présent
FRONTEND_DIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "frontend", "dist")
if os.path.isdir(FRONTEND_DIST):
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")


if __name__ == "__main__":
    uvicorn.run(app, host="localhost", port=8500)








