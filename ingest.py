import hashlib
import json
import os
import sys

import chromadb
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

#Transforme le texte en vecteur 
EMBEDDING_MODEL = "models/gemini-embedding-001"
COLLECTION_NAME = "passeport_senegal"
#Cache des embeddings par fiche (id -> hash du texte + vecteur) : evite de rappeler l'API pour les fiches inchangees
CACHE_PATH = "data/embeddings.json"


def embed_text(text: str) -> list[float]:
    if not GOOGLE_API_KEY:
        raise RuntimeError("GOOGLE_API_KEY manquante — vérifiez votre fichier .env")
    genai.configure(api_key=GOOGLE_API_KEY)
    result = genai.embed_content(
        model=EMBEDDING_MODEL,
        content=text,
        task_type="retrieval_document",
    )
    return result["embedding"]


def empreinte(texte: str) -> str:
    return hashlib.sha256(texte.encode("utf-8")).hexdigest()


def charger_cache() -> dict:
    if not os.path.exists(CACHE_PATH):
        return {"model": EMBEDDING_MODEL, "items": {}}
    with open(CACHE_PATH, "r", encoding="utf-8") as f:
        cache = json.load(f)
    if cache.get("model") != EMBEDDING_MODEL:
        return {"model": EMBEDDING_MODEL, "items": {}}
    return cache


def sauvegarder_cache(cache: dict) -> None:
    with open(CACHE_PATH, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, separators=(",", ":"))


#La fonction main() lit le fichier JSON, crée une collection ChromaDB et insère les embeddings.
#Avec --from-cache (ou INGEST_FROM_CACHE=1), aucun appel API : uniquement le cache data/embeddings.json (utilisé au build Docker).
def main():
    mode_cache_seul = "--from-cache" in sys.argv or os.getenv("INGEST_FROM_CACHE") == "1"

    #Lecture
    with open("data/knowledge_base.json", "r", encoding="utf-8") as f:
        chunks = json.load(f)

    #Cette ligne crée (ou ouvre, si elle existe déjà) une base de données vectorielle ChromaDB stockée sur le disque, dans le dossier
    client = chromadb.PersistentClient(path="./chromadb")
    print(f"{len(chunks)} chunks chargés")

    #Collection : get_or_create + upsert pour garder la même collection
    #(les fiches existantes sont mises à jour, les nouvelles ajoutées ; redémarrer main.py pour qu'il voie les nouveaux ids)
    collection = client.get_or_create_collection(COLLECTION_NAME)

    #Les embeddings (depuis le cache si le texte n'a pas changé, sinon via l'API Gemini)
    cache = charger_cache()
    cache_modifie = False
    ids, embeddings, documents = [], [], []

    for chunk in chunks:
        texte = chunk["text"]
        entree = cache["items"].get(chunk["id"])
        if entree and entree.get("sha256") == empreinte(texte):
            vector = entree["embedding"]
            print(f" {chunk['id']} depuis le cache")
        elif mode_cache_seul:
            raise RuntimeError(
                f"Embedding absent du cache pour '{chunk['id']}' — lancez d'abord : python ingest.py"
            )
        else:
            vector = embed_text(texte)
            cache["items"][chunk["id"]] = {"sha256": empreinte(texte), "embedding": vector}
            cache_modifie = True
            print(f" {chunk['id']} traité !")
        ids.append(chunk["id"])
        embeddings.append(vector)
        documents.append(texte)

    #Supprime les fiches retirées de la base de connaissances (collection et cache)
    ids_connus = set(ids)
    obsoletes = [i for i in collection.get(include=[])["ids"] if i not in ids_connus]
    if obsoletes:
        collection.delete(ids=obsoletes)
        print(f" {len(obsoletes)} ancienne(s) fiche(s) supprimée(s) : {', '.join(obsoletes)}")
    obsoletes_cache = [i for i in cache["items"] if i not in ids_connus]
    if obsoletes_cache:
        for i in obsoletes_cache:
            del cache["items"][i]
        cache_modifie = True

    collection.upsert(embeddings=embeddings, ids=ids, documents=documents)
    if cache_modifie:
        sauvegarder_cache(cache)
    print(f"Indexation terminée : {collection.count()} fiches dans '{COLLECTION_NAME}'")


if __name__ == "__main__":
    main()
