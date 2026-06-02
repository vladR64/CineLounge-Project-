import requests
import os
from pymongo import MongoClient
from dotenv import load_dotenv
import time

load_dotenv()
API_KEY = os.getenv("TMDB_API_KEY")

if not API_KEY:
    print("❌ EROARE: Lipsă API Key!")
    exit()

try:
    client = MongoClient('mongodb://localhost:27017/')
    db = client['cinema_db']
    collection = db['movies']
    print("✅ Conectat la MongoDB!")
except Exception as e:
    print(f"❌ Eroare Mongo: {e}")
    exit()


def import_content():
    # ─────────────────────────────────────────────
    # FIX #7 — Confirmare înainte de ștergere totală
    # Înainte: collection.delete_many({}) rula automat fără nicio întrebare.
    # Dacă rulai accidental scriptul în producție, pierdeai tot.
    # ─────────────────────────────────────────────
    total_existing = collection.count_documents({})

    if total_existing > 0:
        print(f"\n⚠️  ATENȚIE: Există {total_existing} documente în baza de date.")
        confirm = input("Vrei să ștergi totul și să reimportezi? (scrie 'DA' pentru a confirma): ")

        if confirm.strip().upper() != "DA":
            print("❌ Import anulat. Baza de date NU a fost modificată.")
            return

    print("\n🗑️  Curățăm baza de date...")
    collection.delete_many({})
    print("✨ Baza de date este goală.\n")

    sources = [
        # --- FILME ---
        ("movie/popular", "popular"),
        ("movie/top_rated", "top_rated"),
        ("movie/upcoming", "upcoming"),
        # --- SERIALE (TV) ---
        ("tv/popular", "popular"),
        ("tv/top_rated", "top_rated"),
    ]

    total_added = 0

    for endpoint, category_tag in sources:
        type_content = "TV" if "tv/" in endpoint else "MOVIE"
        print(f"⬇️  Descărcăm {type_content} din: {endpoint} ...")

        for page in range(1, 6):
            url = (
                f"https://api.themoviedb.org/3/{endpoint}"
                f"?api_key={API_KEY}&language=en-US&page={page}"
            )

            try:
                response = requests.get(url)
                data = response.json()
            except Exception as e:
                print(f"   ⚠️ Eroare conexiune: {e}")
                continue

            if "results" not in data:
                continue

            for item in data["results"]:
                title = item.get('title') or item.get('name')
                release_date = item.get('release_date') or item.get('first_air_date')

                if not item.get('poster_path') or not item.get('backdrop_path'):
                    continue

                movie_document = {
                    "tmdb_id": item['id'],
                    "title": title,
                    "overview": item['overview'],
                    "release_date": release_date,
                    "poster_path": item['poster_path'],
                    "backdrop_path": item['backdrop_path'],
                    "vote_average": item['vote_average'],
                    "vote_count": item['vote_count'],
                    "genre_ids": item.get('genre_ids', []),
                    "type": "tv" if type_content == "TV" else "movie",
                }

                collection.update_one(
                    {"tmdb_id": item['id']},
                    {
                        "$set": movie_document,
                        "$addToSet": {"categories": category_tag},
                    },
                    upsert=True,
                )
                total_added += 1

            print(f"   ✅ Pagina {page} gata.")
            time.sleep(0.1)

    print(f"\n🎉 GATA! Total titluri: {collection.count_documents({})}")


if __name__ == "__main__":
    import_content()
