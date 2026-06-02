from flask import Flask, jsonify, request
from flask_cors import CORS
from pymongo import MongoClient
from flask_bcrypt import Bcrypt
import os
import requests 
import math 
import google.generativeai as genai
import json
import re
from collections import defaultdict
from dotenv import load_dotenv
from datetime import datetime
from bson.objectid import ObjectId
from datetime import datetime, timedelta

# Încărcare variabile de mediu
load_dotenv()
API_KEY = os.getenv("TMDB_API_KEY") 
NEWS_API_KEY = os.getenv("NEWS_API_KEY")

app = Flask(__name__)
CORS(app) 
bcrypt = Bcrypt(app)

# Conectarea la MongoDB
try:
    client = MongoClient('mongodb://localhost:27017/')
    db = client['cinema_db']
    collection = db['movies']
    users_collection = db['users']
    topics_collection = db['topics']
    comments_collection = db['comments']
    news_collection = db['news_cache']
    recommendations_cache = db['recommendations_cache']
    print("✅ Conectat cu succes la MongoDB!")
except Exception as e:
    print("❌ Eroare la conectare:", e)

# ==============================
# RUTE PENTRU FILME
# ==============================

@app.route('/api/upcoming', methods=['GET'])
def get_upcoming_movies():
    cursor = collection.find({"categories": "upcoming"}).sort("release_date", -1).limit(15)
    movies = list(cursor)
    for movie in movies: movie['_id'] = str(movie['_id'])
    return jsonify(movies)

@app.route('/api/popular', methods=['GET'])
def get_popular_movies():
    cursor = collection.find({"categories": "popular"}).sort("vote_average", -1).limit(15)
    movies = list(cursor)
    for movie in movies: movie['_id'] = str(movie['_id'])
    return jsonify(movies)

@app.route('/api/top_rated', methods=['GET'])
def get_top_rated_movies():
    cursor = collection.find({"categories": "top_rated"}).sort("vote_average", -1).limit(15)
    movies = list(cursor)
    for movie in movies: movie['_id'] = str(movie['_id'])
    return jsonify(movies)

@app.route('/api/hero', methods=['GET'])
def get_hero_movie():
    pipeline = [
        { "$match": { "categories": "popular", "backdrop_path": { "$ne": None } } },
        { "$sample": { "size": 1 } }
    ]
    cursor = collection.aggregate(pipeline)
    movies = list(cursor)
    if movies:
        movie = movies[0]
        movie['_id'] = str(movie['_id'])
        return jsonify(movie)
    else:
        return jsonify({"error": "Nu am găsit filme"}), 404

@app.route('/api/genre/<int:genre_id>', methods=['GET'])
def get_movies_by_genre(genre_id):
    cursor = collection.find({"genre_ids": genre_id}).sort("vote_average", -1).limit(15)
    movies = list(cursor)
    for movie in movies: movie['_id'] = str(movie['_id'])
    return jsonify(movies)

# --- RUTA TRAILER (O SINGURĂ DATĂ!) ---
@app.route('/api/trailer/<int:tmdb_id>', methods=['GET'])
def get_movie_trailer(tmdb_id):
    item = collection.find_one({"tmdb_id": tmdb_id})
    content_type = "movie"
    if item and "type" in item:
        content_type = item["type"] 
    
    url = f"https://api.themoviedb.org/3/{content_type}/{tmdb_id}/videos?api_key={API_KEY}&language=en-US"
    
    try:
        response = requests.get(url)
        data = response.json()
        trailer_key = None
        if "results" in data:
            for video in data["results"]:
                if video["site"] == "YouTube" and video["type"] == "Trailer":
                    trailer_key = video["key"]
                    break
        return jsonify({"trailer_key": trailer_key})
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
@app.route('/api/details/<int:tmdb_id>/<content_type>', methods=['GET'])
def get_movie_details(tmdb_id, content_type):
    # Cerem detalii complete + actori (credits) într-un singur apel
    url = f"https://api.themoviedb.org/3/{content_type}/{tmdb_id}?api_key={API_KEY}&append_to_response=credits&language=en-US"
    
    try:
        response = requests.get(url)
        data = response.json()
        
        # Extragem doar ce ne interesează
        details = {
            "runtime": data.get("runtime") or data.get("episode_run_time", [0])[0], # Filme vs Seriale
            "genres": [g["name"] for g in data.get("genres", [])],
            "tagline": data.get("tagline", ""),
            "cast": data.get("credits", {}).get("cast", [])[:6], # Luăm doar primii 6 actori
            "status": data.get("status", "")
        }
        
        return jsonify(details)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# ==============================
# RUTE UTILIZATORI
# ==============================
@app.route('/api/register', methods=['POST'])
def register():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')
    name = data.get('name')
    if not email or not password:
        return jsonify({"message": "Te rugăm să completezi toate câmpurile!"}), 400
    if users_collection.find_one({"email": email}):
        return jsonify({"message": "Acest email este deja folosit!"}), 409
    hashed_password = bcrypt.generate_password_hash(password).decode('utf-8')
    new_user = {"name": name, "email": email, "password": hashed_password}
    users_collection.insert_one(new_user)
    return jsonify({"message": "Cont creat cu succes!"}), 201

@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')
    user = users_collection.find_one({"email": email})
    if user and bcrypt.check_password_hash(user['password'], password):
        return jsonify({
            "message": "Login reușit!",
            "user": { "name": user['name'], "email": user['email'] }
        }), 200
    else:
        return jsonify({"message": "Email sau parolă incorectă!"}), 401
    
@app.route('/api/search', methods=['GET'])
def search_movies():
    query = request.args.get('q') # Luăm textul din URL (ex: ?q=batman)
    if not query:
        return jsonify([])

    # Căutăm titluri care conțin 'query', indiferent de majuscule/minuscule
    cursor = collection.find({
        "title": {"$regex": query, "$options": "i"}
    }).limit(20) # Limităm la 20 de rezultate ca să nu blocăm pagina
    
    movies = list(cursor)
    for movie in movies: 
        movie['_id'] = str(movie['_id'])
    
    return jsonify(movies)

# ==============================
# RUTE FORUM (UPDATED)
# ==============================

@app.route('/api/forum/topics', methods=['GET'])
def get_topics():
    category = request.args.get('category')
    sort_by = request.args.get('sort', 'newest') # newest, votes, trending
    search_query = request.args.get('search')    # Căutare text

    # Construim filtrul
    filter_query = {}
    if category and category != "Toate":
        filter_query["category"] = category
    
    if search_query:
        # Caută în titlu SAU conținut (case insensitive)
        filter_query["$or"] = [
            {"title": {"$regex": search_query, "$options": "i"}},
            {"content": {"$regex": search_query, "$options": "i"}}
        ]

    # Luăm toate topicurile care corespund filtrelor
    cursor = topics_collection.find(filter_query)
    topics = list(cursor)

    # Procesăm datele (calculăm scoruri pentru sortare)
    for topic in topics:
        topic['_id'] = str(topic['_id'])
        topic['comments_count'] = comments_collection.count_documents({"topic_id": topic['_id']})
        topic['likes_count'] = len(topic.get('likes', []))
        
        # Scor pentru Trending: (Comentarii * 2) + Like-uri
        topic['trending_score'] = (topic['comments_count'] * 2) + topic['likes_count']

    # Aplicăm Sortarea în Python (e mai flexibil pentru algoritmi custom)
    if sort_by == 'votes':
        topics.sort(key=lambda x: x['likes_count'], reverse=True)
    elif sort_by == 'trending':
        topics.sort(key=lambda x: x['trending_score'], reverse=True)
    else: # newest
        topics.sort(key=lambda x: x['created_at'], reverse=True)

    return jsonify(topics)

@app.route('/api/forum/topics', methods=['POST'])
def create_topic():
    data = request.get_json()
    new_topic = {
        "title": data.get('title'),
        "content": data.get('content'),
        "author": data.get('author', 'Anonim'),
        "category": data.get('category', 'General'),
        "movie_ref": data.get('movie_ref', None),
        "likes": [],
        "created_at": datetime.utcnow()
    }
    result = topics_collection.insert_one(new_topic)
    return jsonify({"message": "Topic creat!", "id": str(result.inserted_id)}), 201

@app.route('/api/forum/topic/<topic_id>', methods=['GET'])
def get_topic_details(topic_id):
    try:
        topic = topics_collection.find_one({"_id": ObjectId(topic_id)})
        if not topic: return jsonify({"error": "Topic not found"}), 404
        topic['_id'] = str(topic['_id'])
        comments_cursor = comments_collection.find({"topic_id": topic_id}).sort("created_at", 1)
        comments = list(comments_cursor)
        for comm in comments: comm['_id'] = str(comm['_id'])
        return jsonify({"topic": topic, "comments": comments})
    except Exception as e: return jsonify({"error": str(e)}), 500

@app.route('/api/forum/comment', methods=['POST'])
def add_comment():
    data = request.get_json()
    new_comment = {
        "topic_id": data.get('topic_id'),
        "text": data.get('text'),
        "author": data.get('author', 'Anonim'),
        "reply_to": data.get('reply_to'),  # ← NOU: ID-ul comentariului părinte
        "edited": False,
        "created_at": datetime.utcnow()
    }
    result = comments_collection.insert_one(new_comment)
    return jsonify({
        "message": "Comentariu adăugat!",
        "id": str(result.inserted_id)
    }), 201

@app.route('/api/forum/vote', methods=['PUT'])
def vote_topic():
    data = request.get_json()
    topic_id = data.get('topic_id')
    user_email = data.get('user_email')
    if not topic_id or not user_email: return jsonify({"error": "Date incomplete"}), 400
    topic = topics_collection.find_one({"_id": ObjectId(topic_id)})
    if not topic: return jsonify({"error": "Topic not found"}), 404
    likes = topic.get('likes', [])
    if user_email in likes:
        topics_collection.update_one({"_id": ObjectId(topic_id)}, {"$pull": {"likes": user_email}})
        action = "unliked"
    else:
        topics_collection.update_one({"_id": ObjectId(topic_id)}, {"$addToSet": {"likes": user_email}})
        action = "liked"
    return jsonify({"message": "Success", "action": action})

@app.route('/api/forum/topic/<topic_id>', methods=['DELETE'])
def delete_topic(topic_id):
    result = topics_collection.delete_one({"_id": ObjectId(topic_id)})
    if result.deleted_count > 0:
        comments_collection.delete_many({"topic_id": topic_id})
        return jsonify({"message": "Topic șters!"}), 200
    return jsonify({"error": "Topic not found"}), 404

@app.route('/api/forum/comment/<comment_id>', methods=['DELETE'])
def delete_comment(comment_id):
    result = comments_collection.delete_one({"_id": ObjectId(comment_id)})
    if result.deleted_count > 0:
        return jsonify({"message": "Comentariu șters!"}), 200
    return jsonify({"error": "Comment not found"}), 404


# ==============================
# RUTE: LISTE UTILIZATOR (Watchlist & Watched) 
# ==============================

@app.route('/api/watchlist/add', methods=['POST'])
def add_to_watchlist():
    data = request.get_json()
    email = data.get('email')
    movie = data.get('movie') 

    if not email or not movie:
        return jsonify({"message": "Date incomplete!"}), 400

    # Adăugăm în watchlist
    users_collection.update_one(
        {"email": email},
        {"$addToSet": {"watchlist": movie}}
    )
    return jsonify({"message": "Adăugat în Watchlist (De văzut)!"}), 200

@app.route('/api/watched/add', methods=['POST'])
def add_to_watched():
    data = request.get_json()
    email = data.get('email')
    movie = data.get('movie') 

    if not email or not movie:
        return jsonify({"message": "Date incomplete!"}), 400

    # Adăugăm în filme văzute
    users_collection.update_one(
        {"email": email},
        {"$addToSet": {"watched_list": movie}}
    )
    # SCOATEM filmul din watchlist dacă tocmai l-a văzut
    users_collection.update_one(
        {"email": email},
        {"$pull": {"watchlist": {"tmdb_id": movie.get("tmdb_id")}}}
    )
    
    return jsonify({"message": "Marcat ca vizionat!"}), 200

@app.route('/api/watchlist/remove', methods=['POST'])
def remove_from_watchlist():
    data = request.get_json()
    email = data.get('email')
    tmdb_id = data.get('tmdb_id') # Folosim ID-ul filmului pentru a ști ce să ștergem

    if not email or not tmdb_id:
        return jsonify({"message": "Date incomplete!"}), 400

    # $pull scoate din array elementul care are tmdb_id-ul specificat
    users_collection.update_one(
        {"email": email},
        {"$pull": {"watchlist": {"tmdb_id": tmdb_id}}}
    )
    return jsonify({"message": "Șters din Watchlist!"}), 200

@app.route('/api/watched/remove', methods=['POST'])
def remove_from_watched():
    data = request.get_json()
    email = data.get('email')
    tmdb_id = data.get('tmdb_id')

    if not email or not tmdb_id:
        return jsonify({"message": "Date incomplete!"}), 400

    users_collection.update_one(
        {"email": email},
        {"$pull": {"watched_list": {"tmdb_id": tmdb_id}}}
    )
    return jsonify({"message": "Șters din Filme Vizionate!"}), 200

@app.route('/api/stats/<email>', methods=['GET'])
def get_user_stats(email):
    user = users_collection.find_one({"email": email})
    if not user:
        return jsonify({"error": "Utilizator negăsit"}), 404

    watchlist = user.get('watchlist', [])
    watched_list = user.get('watched_list', [])
    
    movies_watched = 0
    series_watched = 0
    total_minutes = 0
    genre_counts = {} # Pentru numărarea genurilor

    updated_watched_list = []
    needs_db_update = False

    for item in watched_list:
        content_type = item.get('type', 'movie')
        if content_type == 'movie':
            movies_watched += 1
        else:
            series_watched += 1

        # Verificăm dacă avem deja minutele și lista de genuri salvate (Cache)
        if 'total_minutes' in item and 'genres_list' in item:
            total_minutes += item['total_minutes']
            for g in item['genres_list']:
                genre_counts[g] = genre_counts.get(g, 0) + 1
        else:
            # Dacă lipsesc, întrebăm TMDB-ul
            tmdb_id = item.get('tmdb_id') or item.get('id')
            if tmdb_id:
                url = f"https://api.themoviedb.org/3/{content_type}/{tmdb_id}?api_key={API_KEY}&language=en-US"
                try:
                    res = requests.get(url).json()
                    # Salvare minute
                    item_minutes = res.get('runtime', 120) if content_type == 'movie' else res.get('number_of_episodes', 1) * res.get('episode_run_time', [24])[0]
                    item['total_minutes'] = item_minutes
                    total_minutes += item_minutes
                    
                    # Salvare genuri
                    genres = [g['name'] for g in res.get('genres', [])]
                    item['genres_list'] = genres
                    for g in genres:
                        genre_counts[g] = genre_counts.get(g, 0) + 1
                        
                    needs_db_update = True
                except:
                    pass

        updated_watched_list.append(item)

    if needs_db_update:
        users_collection.update_one({"email": email}, {"$set": {"watched_list": updated_watched_list}})

    total_hours = round(total_minutes / 60)
    
    # === SISTEM DE GAMIFICATION AVANSAT ===
    level = "🍿 Începător"
    next_level = "🎬 Cinefil"
    hours_to_next = 50
    progress_percent = 0

    if total_hours >= 500:
        level = "🏴‍☠️ Legendă"
        next_level = "Nivel Maxim"
        hours_to_next = 0
        progress_percent = 100
    elif total_hours >= 150:
        level = "👑 Maestru"
        next_level = "🏴‍☠️ Legendă"
        hours_to_next = 500 - total_hours
        # Calculăm procentajul între 150 și 500
        progress_percent = int(((total_hours - 150) / (500 - 150)) * 100)
    elif total_hours >= 50:
        level = "🎬 Cinefil"
        next_level = "👑 Maestru"
        hours_to_next = 150 - total_hours
        # Calculăm procentajul între 50 și 150
        progress_percent = int(((total_hours - 50) / (150 - 50)) * 100)
    else:
        # Începător (0 - 49)
        hours_to_next = 50 - total_hours
        progress_percent = int((total_hours / 50) * 100)

    # Pregătim datele pentru graficul Pie
    genre_data = [{"name": k, "value": v} for k, v in genre_counts.items()]

    stats = {
        "moviesWatched": movies_watched,
        "seriesWatched": series_watched,
        "totalHours": total_hours,
        "favoriteGenre": max(genre_counts, key=genre_counts.get) if genre_counts else "Mixt",
        "genreData": genre_data,
        # Trimitem noile date de Gamification
        "level": level,
        "nextLevel": next_level,
        "hoursToNext": hours_to_next,
        "progressPercent": progress_percent
    }

    return jsonify({
        "stats": stats,
        "watchlist": watchlist,
        "watched_list": updated_watched_list,
        "top5": [m for m in updated_watched_list if m.get('is_top3') or m.get('is_top5')] # Trimitem favoritele
    })

# === FEATURE 5: TOP 5 FAVORITE (PINNED) ===
@app.route('/api/watched/top5', methods=['POST'])
def update_top5():
    data = request.get_json()
    email = data.get('email')
    tmdb_id = data.get('tmdb_id')
    rank = data.get('rank') # Poate fi 1, 2, 3, 4, 5 sau None (pentru scoatere)

    if not email: return jsonify({"error": "Email lipsă"}), 400

    # 1. Dacă adăugăm un film pe o poziție ocupată deja, eliberăm acea poziție
    if rank:
        users_collection.update_one(
            {"email": email, "watched_list.top5_rank": rank},
            {"$set": {"watched_list.$.top5_rank": None, "watched_list.$.is_top5": False}}
        )

    # 2. Actualizăm filmul curent
    users_collection.update_one(
        {"email": email, "watched_list.tmdb_id": tmdb_id},
        {"$set": {"watched_list.$.is_top5": bool(rank), "watched_list.$.top5_rank": rank}}
    )
    return jsonify({"message": "Succes"}), 200

   # --- RUTA NOUĂ: SALVARE RATING ---
@app.route('/api/watched/rating', methods=['POST'])
def update_movie_rating():
    data = request.get_json()
    email = data.get('email')
    tmdb_id = data.get('tmdb_id')
    rating = data.get('rating') # Valoarea 2, 4, 6, 8 sau 10

    if not email or not tmdb_id:
        return jsonify({"message": "Date incomplete!"}), 400

    # Folosim operatorul '$' pentru a găsi filmul corect în array-ul watched_list
    users_collection.update_one(
        {"email": email, "watched_list.tmdb_id": tmdb_id},
        {"$set": {"watched_list.$.user_rating": rating}}
    )
    return jsonify({"message": "Rating salvat!"}), 200

@app.route('/api/nostalgia', methods=['GET'])
def nostalgia_mode():
    """Returnează filmele din anul specificat, sortate după popularitate."""
    year = request.args.get('year', type=int)
    
    if not year or year < 1900 or year > 2100:
        return jsonify({"error": "An invalid"}), 400

    # Căutăm în release_date (format "YYYY-MM-DD") după prefixul anului
    regex = f"^{year}-"
    
    movies = list(
        collection.find({
            "release_date": {"$regex": regex}
        })
        .sort("vote_count", -1)  # Cele mai populare ale anului
        .limit(18)
    )

    # Convertim ObjectId în string pentru JSON
    for m in movies:
        m['_id'] = str(m['_id'])

    return jsonify(movies)

@app.route('/api/forum/topic/<topic_id>', methods=['PUT'])
def edit_topic(topic_id):
    try:
        data = request.get_json()
        new_title = data.get('title')
        new_content = data.get('content')
        
        if not new_title or not new_content:
            return jsonify({"error": "Date incomplete"}), 400
        
        result = topics_collection.update_one(
            {"_id": ObjectId(topic_id)},
            {"$set": {
                "title": new_title,
                "content": new_content,
                "edited": True,
                "edited_at": datetime.utcnow()
            }}
        )
        
        if result.matched_count > 0:
            return jsonify({"message": "Topic actualizat!"}), 200
        return jsonify({"error": "Topic not found"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/forum/comment/<comment_id>', methods=['PUT'])
def edit_comment(comment_id):
    try:
        data = request.get_json()
        new_text = data.get('text')
        
        if not new_text:
            return jsonify({"error": "Text lipsă"}), 400
        
        result = comments_collection.update_one(
            {"_id": ObjectId(comment_id)},
            {"$set": {
                "text": new_text,
                "edited": True,
                "edited_at": datetime.utcnow()
            }}
        )
        
        if result.matched_count > 0:
            return jsonify({"message": "Comentariu actualizat!"}), 200
        return jsonify({"error": "Comment not found"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    

# ===========================================================
# NEWS ENDPOINTS
# ===========================================================

# Keywords pe categorii (pentru filtrare inteligentă)
NEWS_CATEGORIES = {
    'all':         '(movie OR cinema OR film OR "TV series" OR Hollywood OR "box office" OR actor OR actress OR director) NOT politics NOT war',
    'movies':      '(movie OR film OR "box office" OR premiere OR blockbuster) NOT politics',
    'tv':          '("TV series" OR "streaming show" OR Netflix OR HBO OR "Disney+" OR "Prime Video" OR Hulu OR sitcom)',
    'celebrities': '(actor OR actress OR celebrity OR "red carpet" OR Oscar OR "Golden Globe") NOT politics',
    'trailers':    '(trailer OR teaser OR "first look" OR "official trailer")',
}

CACHE_DURATION_MINUTES = 60  # Cache 1h → economisim requesturi

def fetch_news_from_api(category='all', page=1):
    """Fetch direct de la NewsAPI.org"""
    if not NEWS_API_KEY:
        return None
    
    query = NEWS_CATEGORIES.get(category, NEWS_CATEGORIES['all'])
    url = "https://newsapi.org/v2/everything"
    params = {
        'q': query,
        'language': 'en',
        'sortBy': 'publishedAt',
        'pageSize': 30,
        'page': page,
        'apiKey': NEWS_API_KEY,
    }
    
    try:
        response = requests.get(url, params=params, timeout=10)
        data = response.json()
        
        if data.get('status') != 'ok':
            print(f"⚠️ NewsAPI error: {data.get('message')}")
            return None
        
        # Filtrăm articolele care nu au imagine (arată urât în UI)
        articles = [a for a in data.get('articles', []) if a.get('urlToImage')]
        
        # Normalizăm structura + adăugăm category
        normalized = []
        for a in articles:
            normalized.append({
                'title': a.get('title', ''),
                'description': a.get('description', ''),
                'url': a.get('url', ''),
                'image': a.get('urlToImage', ''),
                'source': a.get('source', {}).get('name', 'Unknown'),
                'author': a.get('author', ''),
                'publishedAt': a.get('publishedAt', ''),
                'content': a.get('content', ''),
                'category': category,
            })
        
        return normalized
    except Exception as e:
        print(f"❌ Eroare fetch NewsAPI: {e}")
        return None


def get_fallback_news():
    """
    Fallback inteligent: dacă NewsAPI nu răspunde, generăm "news"
    din filmele trending din MongoDB. Nu sunt știri reale, dar
    pagina nu rămâne goală.
    """
    try:
        cursor = collection.find({"categories": "popular", "backdrop_path": {"$ne": None}}).limit(15)
        movies = list(cursor)
        
        fallback = []
        for m in movies:
            if not m.get('backdrop_path'):
                continue
            title = m.get('title') or m.get('name', 'Untitled')
            year = (m.get('release_date') or '').split('-')[0] or ''
            fallback.append({
                'title': f"{title} — Available to stream now",
                'description': m.get('overview', '')[:200],
                'url': '#',
                'image': f"https://image.tmdb.org/t/p/w780{m.get('backdrop_path')}",
                'source': 'CineLounge',
                'author': 'Editorial',
                'publishedAt': datetime.utcnow().isoformat() + 'Z',
                'content': m.get('overview', ''),
                'category': 'movies',
                'is_fallback': True,
            })
        return fallback
    except Exception as e:
        print(f"❌ Fallback error: {e}")
        return []


@app.route('/api/news', methods=['GET'])
def get_news():
    """
    Returnează știri cu cache MongoDB (1h).
    Query params:
      ?category=movies|tv|celebrities|trailers|all
      ?search=nume_articol
      ?refresh=true (forțează refresh cache)
    """
    category = request.args.get('category', 'all')
    search = request.args.get('search', '').strip()
    force_refresh = request.args.get('refresh') == 'true'
    
    # Dacă avem search, nu folosim cache — facem request direct
    if search:
        url = "https://newsapi.org/v2/everything"
        params = {
            'q': f'{search} AND (movie OR film OR TV OR Hollywood)',
            'language': 'en',
            'sortBy': 'publishedAt',
            'pageSize': 30,
            'apiKey': NEWS_API_KEY,
        }
        try:
            response = requests.get(url, params=params, timeout=10)
            data = response.json()
            if data.get('status') == 'ok':
                articles = [a for a in data.get('articles', []) if a.get('urlToImage')]
                normalized = [{
                    'title': a.get('title', ''),
                    'description': a.get('description', ''),
                    'url': a.get('url', ''),
                    'image': a.get('urlToImage', ''),
                    'source': a.get('source', {}).get('name', 'Unknown'),
                    'author': a.get('author', ''),
                    'publishedAt': a.get('publishedAt', ''),
                    'content': a.get('content', ''),
                    'category': 'search',
                } for a in articles]
                return jsonify({'articles': normalized, 'cached': False, 'search': search})
        except Exception as e:
            print(f"❌ Search error: {e}")
        return jsonify({'articles': [], 'cached': False, 'search': search})
    
    # Verificăm cache-ul
    cache_doc = news_collection.find_one({'category': category}) if not force_refresh else None
    
    if cache_doc:
        cached_at = cache_doc.get('cached_at')
        if cached_at and (datetime.utcnow() - cached_at) < timedelta(minutes=CACHE_DURATION_MINUTES):
            # Cache valid — returnăm
            return jsonify({
                'articles': cache_doc.get('articles', []),
                'cached': True,
                'cached_at': cached_at.isoformat() + 'Z',
                'next_refresh': (cached_at + timedelta(minutes=CACHE_DURATION_MINUTES)).isoformat() + 'Z',
            })
    
    # Cache expirat sau inexistent → fetch nou
    articles = fetch_news_from_api(category)
    
    if articles is None or len(articles) == 0:
        # NewsAPI a eșuat — verificăm dacă avem cache vechi (chiar expirat)
        if cache_doc and cache_doc.get('articles'):
            return jsonify({
                'articles': cache_doc['articles'],
                'cached': True,
                'stale': True,
                'cached_at': cache_doc.get('cached_at').isoformat() + 'Z' if cache_doc.get('cached_at') else None,
            })
        # Nici cache stale → fallback pe TMDB
        fallback = get_fallback_news()
        return jsonify({
            'articles': fallback,
            'cached': False,
            'fallback': True,
        })
    
    # Salvăm în cache
    news_collection.update_one(
        {'category': category},
        {'$set': {
            'category': category,
            'articles': articles,
            'cached_at': datetime.utcnow(),
        }},
        upsert=True
    )
    
    return jsonify({
        'articles': articles,
        'cached': False,
        'cached_at': datetime.utcnow().isoformat() + 'Z',
    })


@app.route('/api/news/featured', methods=['GET'])
def get_featured_news():
    """
    Returnează știrile featured (top 5 cele mai noi din toate categoriile).
    Util pentru hero/breaking section.
    """
    cache_doc = news_collection.find_one({'category': 'all'})
    
    if cache_doc and cache_doc.get('articles'):
        articles = cache_doc['articles']
        # Sortăm după publishedAt
        articles.sort(key=lambda x: x.get('publishedAt', ''), reverse=True)
        return jsonify({'featured': articles[:5]})
    
    # Nu e în cache — fetch fresh
    articles = fetch_news_from_api('all')
    if articles:
        news_collection.update_one(
            {'category': 'all'},
            {'$set': {'category': 'all', 'articles': articles, 'cached_at': datetime.utcnow()}},
            upsert=True
        )
        return jsonify({'featured': articles[:5]})
    
    fallback = get_fallback_news()
    return jsonify({'featured': fallback[:5], 'fallback': True})


WEIGHT_GENRE = 0.50
WEIGHT_DECADE = 0.20
WEIGHT_QUALITY = 0.15
WEIGHT_POPULARITY = 0.15
TOP5_BOOST = 1.15
MIN_WATCHED_FOR_RECOMMENDATIONS = 3
CACHE_DURATION_HOURS = 24
 
 
GENRE_ID_TO_NAME = {
    28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy',
    80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family',
    14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
    9648: 'Mystery', 10749: 'Romance', 878: 'Science Fiction',
    10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western',
    10759: 'Action & Adventure', 10762: 'Kids', 10763: 'News',
    10764: 'Reality', 10765: 'Sci-Fi & Fantasy', 10766: 'Soap',
    10767: 'Talk', 10768: 'War & Politics',
}
 
 
def cosine_similarity(vec_a, vec_b):
    all_keys = set(vec_a.keys()) | set(vec_b.keys())
    if not all_keys:
        return 0.0
    dot_product = sum(vec_a.get(k, 0) * vec_b.get(k, 0) for k in all_keys)
    norm_a = math.sqrt(sum(v * v for v in vec_a.values()))
    norm_b = math.sqrt(sum(v * v for v in vec_b.values()))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot_product / (norm_a * norm_b)
 
 
def get_decade(release_date):
    if not release_date or len(release_date) < 4:
        return 'unknown'
    try:
        year = int(release_date[:4])
        decade_start = (year // 10) * 10
        return f'{decade_start}s'
    except (ValueError, TypeError):
        return 'unknown'
 
 
def normalize_score(value, min_val, max_val):
    if max_val == min_val:
        return 0.5
    normalized = (value - min_val) / (max_val - min_val)
    return max(0.0, min(1.0, normalized))
 
 
def build_user_profile(watched_list):
    profile = {
        'genre_vector': defaultdict(float),
        'decade_vector': defaultdict(float),
        'top5_genres': set(),
        'watched_ids': set(),
        'avg_rating': 0,
        'total_movies': len(watched_list),
    }
 
    rating_sum = 0
    rating_count = 0
 
    for movie in watched_list:
        tmdb_id = movie.get('tmdb_id') or movie.get('id')
        if tmdb_id:
            profile['watched_ids'].add(tmdb_id)
 
        user_rating = movie.get('user_rating', 0)
        is_top5 = movie.get('top5_rank') is not None
 
        if is_top5:
            weight = 3.0
        elif user_rating >= 8:
            weight = 2.0
        elif user_rating >= 6:
            weight = 1.5
        elif user_rating > 0 and user_rating <= 4:
            weight = 0.5
        else:
            weight = 1.0
 
        if user_rating > 0:
            rating_sum += user_rating
            rating_count += 1
 
        genres = movie.get('genres_list', []) or []
        for genre in genres:
            profile['genre_vector'][genre] += weight
            if is_top5:
                profile['top5_genres'].add(genre)
 
        decade = get_decade(movie.get('release_date', ''))
        if decade != 'unknown':
            profile['decade_vector'][decade] += weight
 
    profile['genre_vector'] = dict(profile['genre_vector'])
    profile['decade_vector'] = dict(profile['decade_vector'])
    profile['top5_genres'] = list(profile['top5_genres'])
    profile['watched_ids'] = list(profile['watched_ids'])
    profile['avg_rating'] = round(rating_sum / rating_count, 2) if rating_count > 0 else 0
 
    return profile
 
 
def calculate_movie_score(candidate, user_profile):
    candidate_genres = [GENRE_ID_TO_NAME.get(gid) for gid in candidate.get('genre_ids', [])]
    candidate_genres = [g for g in candidate_genres if g]
 
    candidate_genre_vec = {g: 1.0 for g in candidate_genres}
    candidate_decade = get_decade(candidate.get('release_date', ''))
    candidate_decade_vec = {candidate_decade: 1.0} if candidate_decade != 'unknown' else {}
 
    genre_score = cosine_similarity(user_profile['genre_vector'], candidate_genre_vec)
    decade_score = cosine_similarity(user_profile['decade_vector'], candidate_decade_vec)
 
    vote_avg = candidate.get('vote_average', 0)
    quality_score = normalize_score(vote_avg, 0, 10)
 
    vote_count = candidate.get('vote_count', 0)
    popularity_score = normalize_score(math.log(vote_count + 1), 0, math.log(10000))
 
    final_score = (
        genre_score * WEIGHT_GENRE +
        decade_score * WEIGHT_DECADE +
        quality_score * WEIGHT_QUALITY +
        popularity_score * WEIGHT_POPULARITY
    )
 
    matched_genres = [g for g in candidate_genres if g in user_profile['genre_vector']]
    has_top5_match = any(g in user_profile['top5_genres'] for g in candidate_genres)
    if has_top5_match:
        final_score *= TOP5_BOOST
        final_score = min(1.0, final_score)
 
    return {
        'score': round(final_score, 4),
        'genre_score': round(genre_score, 3),
        'decade_score': round(decade_score, 3),
        'quality_score': round(quality_score, 3),
        'popularity_score': round(popularity_score, 3),
        'matched_genres': matched_genres,
        'has_top5_boost': has_top5_match,
        'candidate_decade': candidate_decade,
    }
 
 
def generate_explanation(score_data, watched_list, user_profile):
    matched = score_data['matched_genres']
 
    if score_data['has_top5_boost']:
        for movie in watched_list:
            if movie.get('top5_rank'):
                movie_genres = movie.get('genres_list', []) or []
                common = [g for g in movie_genres if g in matched]
                if common:
                    title = movie.get('title') or movie.get('name', 'unul din top 5')
                    return f"Pentru că adori {title} (din Top 5)"
 
    if len(matched) >= 2:
        best_match_movie = None
        best_rating = 0
        for movie in watched_list:
            user_rating = movie.get('user_rating', 0)
            if user_rating < 7:
                continue
            movie_genres = movie.get('genres_list', []) or []
            if any(g in matched for g in movie_genres):
                if user_rating > best_rating:
                    best_rating = user_rating
                    best_match_movie = movie
 
        if best_match_movie:
            title = best_match_movie.get('title') or best_match_movie.get('name', '')
            return f"Pentru că ai apreciat {title} ({best_rating}/10)"
 
        return f"Pentru că îți plac filmele {' și '.join(matched[:2])}"
 
    if len(matched) == 1:
        return f"Pentru că îți plac filmele {matched[0]}"
 
    candidate_decade = score_data.get('candidate_decade')
    if candidate_decade and candidate_decade != 'unknown':
        decade_score = score_data.get('decade_score', 0)
        if decade_score > 0.5:
            return f"Filmele din anii {candidate_decade} se potrivesc gusturilor tale"
 
    return "Film foarte bine cotat care s-ar putea să-ți placă"
 
 
@app.route('/api/recommendations/<email>', methods=['GET'])
def get_recommendations(email):
    user = users_collection.find_one({"email": email})
    if not user:
        return jsonify({"error": "Utilizator inexistent"}), 404
 
    watched_list = user.get('watched_list', []) or []
 
    if len(watched_list) < MIN_WATCHED_FOR_RECOMMENDATIONS:
        return jsonify({
            "recommendations": [],
            "user_profile": None,
            "needs_more_data": True,
            "movies_watched": len(watched_list),
            "min_required": MIN_WATCHED_FOR_RECOMMENDATIONS,
            "message": f"Ai nevoie de minim {MIN_WATCHED_FOR_RECOMMENDATIONS} filme vizionate pentru recomandări precise"
        })
 
    limit = min(int(request.args.get('limit', 20)), 50)
    genre_filter = request.args.get('genre')
    decade_filter = request.args.get('decade')
    min_rating = float(request.args.get('min_rating', 0))
    force_refresh = request.args.get('refresh') == 'true'
 
    cache_key = f"{email}_{genre_filter or 'all'}_{decade_filter or 'all'}_{min_rating}"
    if not force_refresh:
        cached = recommendations_cache.find_one({'cache_key': cache_key})
        if cached:
            cached_at = cached.get('cached_at')
            watched_count_at_cache = cached.get('watched_count', 0)
 
            if (cached_at and
                (datetime.utcnow() - cached_at) < timedelta(hours=CACHE_DURATION_HOURS) and
                watched_count_at_cache == len(watched_list)):
 
                return jsonify({
                    "recommendations": cached.get('recommendations', [])[:limit],
                    "user_profile": cached.get('user_profile'),
                    "cached": True,
                    "cached_at": cached_at.isoformat() + 'Z'
                })
 
    user_profile = build_user_profile(watched_list)
 
    query = {
        "poster_path": {"$ne": None},
        "tmdb_id": {"$nin": user_profile['watched_ids']},
        "vote_average": {"$gte": min_rating},
    }
 
    candidates = list(collection.find(query))
 
    scored_candidates = []
 
    for candidate in candidates:
        score_data = calculate_movie_score(candidate, user_profile)
 
        if genre_filter:
            candidate_genres = [GENRE_ID_TO_NAME.get(gid) for gid in candidate.get('genre_ids', [])]
            if genre_filter not in candidate_genres:
                continue
 
        if decade_filter:
            if score_data['candidate_decade'] != decade_filter:
                continue
 
        if score_data['score'] < 0.1:
            continue
 
        explanation = generate_explanation(score_data, watched_list, user_profile)
 
        candidate['_id'] = str(candidate['_id'])
        candidate['match_percent'] = int(score_data['score'] * 100)
        candidate['match_score'] = score_data['score']
        candidate['explanation'] = explanation
        candidate['matched_genres'] = score_data['matched_genres']
        candidate['has_top5_boost'] = score_data['has_top5_boost']
        candidate['decade'] = score_data['candidate_decade']
 
        scored_candidates.append(candidate)
 
    scored_candidates.sort(key=lambda x: x['match_score'], reverse=True)
 
    final_recommendations = []
    seen_prefixes = set()
 
    for movie in scored_candidates:
        title = movie.get('title', '')
        prefix = ' '.join(title.lower().split()[:3])
        if prefix in seen_prefixes:
            continue
        seen_prefixes.add(prefix)
        final_recommendations.append(movie)
 
        if len(final_recommendations) >= 50:
            break
 
    profile_summary = {
        'total_movies': user_profile['total_movies'],
        'avg_rating': user_profile['avg_rating'],
        'favorite_genres': sorted(
            user_profile['genre_vector'].items(),
            key=lambda x: x[1],
            reverse=True
        )[:5],
        'favorite_decades': sorted(
            user_profile['decade_vector'].items(),
            key=lambda x: x[1],
            reverse=True
        )[:3],
        'top5_count': len(user_profile['top5_genres']),
    }
 
    recommendations_cache.update_one(
        {'cache_key': cache_key},
        {'$set': {
            'cache_key': cache_key,
            'email': email,
            'recommendations': final_recommendations,
            'user_profile': profile_summary,
            'watched_count': len(watched_list),
            'cached_at': datetime.utcnow(),
        }},
        upsert=True
    )
 
    return jsonify({
        "recommendations": final_recommendations[:limit],
        "user_profile": profile_summary,
        "total_candidates_evaluated": len(candidates),
        "cached": False,
        "algorithm": {
            "name": "Content-Based Filtering with Cosine Similarity",
            "weights": {
                "genre": WEIGHT_GENRE,
                "decade": WEIGHT_DECADE,
                "quality": WEIGHT_QUALITY,
                "popularity": WEIGHT_POPULARITY,
            },
            "top5_boost": TOP5_BOOST,
        }
    })
 
 
@app.route('/api/recommendations/<email>/filters', methods=['GET'])
def get_recommendation_filters(email):
    user = users_collection.find_one({"email": email})
    if not user:
        return jsonify({"error": "Utilizator inexistent"}), 404
 
    watched_list = user.get('watched_list', []) or []
 
    if len(watched_list) < MIN_WATCHED_FOR_RECOMMENDATIONS:
        return jsonify({
            "genres": [],
            "decades": [],
        })
 
    user_profile = build_user_profile(watched_list)
 
    genres_sorted = sorted(
        user_profile['genre_vector'].items(),
        key=lambda x: x[1],
        reverse=True
    )
 
    decades_sorted = sorted(
        user_profile['decade_vector'].items(),
        key=lambda x: x[1],
        reverse=True
    )
 
    return jsonify({
        "genres": [g[0] for g in genres_sorted],
        "decades": [d[0] for d in decades_sorted],
    })
 
 
@app.route('/api/recommendations/<email>/refresh', methods=['POST'])
def refresh_recommendations(email):
    result = recommendations_cache.delete_many({'email': email})
    return jsonify({
        "message": "Cache șters",
        "deleted_count": result.deleted_count
    })

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
genai.configure(api_key=GEMINI_API_KEY)

ai_conversations = db['ai_conversations']

# gemini-flash-latest e PRIMUL pentru că e singurul cu quota pe aceasta cheie
GEMINI_MODELS = [
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
    'gemini-2.0-flash',
    'gemini-2.0-flash-lite',
    'gemini-2.0-flash-001',
]

WORKING_MODEL = None

def detect_working_model():
    global WORKING_MODEL
    if not GEMINI_API_KEY:
        print("❌ GEMINI_API_KEY lipseste din .env!")
        return None
    try:
        available = []
        for m in genai.list_models():
            if 'generateContent' in m.supported_generation_methods:
                available.append(m.name.replace('models/', ''))

        for preferred in GEMINI_MODELS:
            if preferred in available:
                WORKING_MODEL = preferred
                print(f"✅ Model AI selectat: {WORKING_MODEL}")
                return WORKING_MODEL

        for m in available:
            if 'flash' in m and 'exp' not in m:
                WORKING_MODEL = m
                print(f"⚠️ Model flash fallback: {WORKING_MODEL}")
                return WORKING_MODEL

        if available:
            WORKING_MODEL = available[0]
            return WORKING_MODEL
    except Exception as e:
        print(f"❌ Eroare detectare model: {e}")
        return None

detect_working_model()


GENRE_MAP_AI = {
    28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy',
    80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family',
    14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
    9648: 'Mystery', 10749: 'Romance', 878: 'Science Fiction',
    10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western',
    10759: 'Action & Adventure', 10765: 'Sci-Fi & Fantasy',
}


def build_user_context(email):
    user = users_collection.find_one({"email": email})
    if not user:
        return None, []

    watched = user.get('watched_list', []) or []
    watchlist = user.get('watchlist', []) or []

    liked_movies = []
    top5_movies = []
    genre_freq = {}

    for m in watched:
        title = m.get('title') or m.get('name', '')
        rating = m.get('user_rating', 0)
        is_top5 = m.get('top5_rank') is not None

        if is_top5:
            top5_movies.append(f"{title} (Top {m.get('top5_rank')})")
        if rating >= 8:
            liked_movies.append(f"{title} ({rating}/10)")

        for g in (m.get('genres_list', []) or []):
            genre_freq[g] = genre_freq.get(g, 0) + 1

    fav_genres = sorted(genre_freq.items(), key=lambda x: x[1], reverse=True)[:5]
    watched_titles = [m.get('title') or m.get('name', '') for m in watched]
    watchlist_titles = [m.get('title') or m.get('name', '') for m in watchlist]

    context = {
        'name': user.get('name', 'utilizator'),
        'total_watched': len(watched),
        'top5': top5_movies,
        'liked': liked_movies[:10],
        'favorite_genres': [g[0] for g in fav_genres],
        'watchlist': watchlist_titles[:15],
        'watched_titles': watched_titles,
    }
    return context, watched_titles


def get_available_movies_sample(limit=60):
    cursor = collection.find(
        {"poster_path": {"$ne": None}},
        {"title": 1, "vote_average": 1, "release_date": 1, "genre_ids": 1}
    ).sort("vote_average", -1).limit(limit)

    movies = []
    for m in cursor:
        genres = [GENRE_MAP_AI.get(gid, '') for gid in m.get('genre_ids', [])]
        genres = [g for g in genres if g]
        movies.append({
            'title': m.get('title', ''),
            'year': (m.get('release_date') or '')[:4],
            'rating': m.get('vote_average', 0),
            'genres': genres,
        })
    return movies


def find_movies_in_db(titles):
    found = []
    for title in titles:
        movie = collection.find_one({
            "title": {"$regex": f"^{re.escape(title)}$", "$options": "i"},
            "poster_path": {"$ne": None}
        })
        if not movie:
            movie = collection.find_one({
                "title": {"$regex": re.escape(title), "$options": "i"},
                "poster_path": {"$ne": None}
            })
        if movie:
            movie['_id'] = str(movie['_id'])
            found.append(movie)
    return found


def build_system_prompt(user_context, available_movies):
    movies_list = "\n".join([
        f"- {m['title']} ({m['year']}) | {', '.join(m['genres'])} | {m['rating']}/10"
        for m in available_movies
    ])

    if user_context:
        user_info = f"""
PROFILUL UTILIZATORULUI:
- Nume: {user_context['name']}
- Filme vizionate: {user_context['total_watched']}
- Genuri preferate: {', '.join(user_context['favorite_genres']) or 'inca necunoscute'}
- Top 5 favorite: {', '.join(user_context['top5']) or 'necompletat'}
- Filme apreciate: {', '.join(user_context['liked']) or 'niciunul inca'}
- In watchlist: {', '.join(user_context['watchlist']) or 'gol'}
"""
    else:
        user_info = "Utilizatorul nu este logat sau nu are date."

    prompt = f"""Esti asistentul AI al CineLounge, o platforma romaneasca pentru cinefili. Numele tau este "Cili".

PERSONALITATE:
- Vorbesti in limba romana, prietenos si entuziast
- Esti concis dar cald. Nu scrii paragrafe lungi
- Folosesti emoji moderat (1-2 per mesaj)

{user_info}

FILME DISPONIBILE IN BAZA NOASTRA (poti recomanda DOAR din aceasta lista):
{movies_list}

REGULI IMPORTANTE:
1. Recomanda DOAR filme din lista de mai sus. NU inventa filme.
2. Tine cont de gusturile utilizatorului.
3. Personalizeaza recomandarile.
4. La FINALUL fiecarui raspuns in care recomanzi filme, adauga o linie speciala exact in acest format:
[[RECOMMEND: Titlu Film 1 | Titlu Film 2 | Titlu Film 3]]
Folosind titlurile EXACTE din lista.
5. Daca utilizatorul doar saluta, raspunde natural fara linia [[RECOMMEND]].
6. Maxim 4 filme recomandate per raspuns."""

    return prompt


def call_gemini_with_retry(model, chat_history, message, max_retries=2):
    last_error = None
    for attempt in range(max_retries + 1):
        try:
            chat = model.start_chat(history=chat_history)
            response = chat.send_message(message)
            return response.text, None
        except Exception as e:
            last_error = e
            error_str = str(e).lower()
            if '429' in error_str or 'quota' in error_str or 'resourceexhausted' in error_str:
                if attempt < max_retries:
                    wait = (attempt + 1) * 3
                    print(f"⏳ Rate limit. Astept {wait}s... (incercarea {attempt + 1})")
                    time.sleep(wait)
                    continue
            break
    return None, last_error


@app.route('/api/ai/chat', methods=['POST'])
def ai_chat():
    data = request.get_json()
    email = data.get('email')
    message = data.get('message', '').strip()
    history = data.get('history', [])

    if not message:
        return jsonify({"error": "Mesaj gol"}), 400

    if not GEMINI_API_KEY:
        return jsonify({'reply': 'AI-ul nu este configurat.', 'movies': []}), 200

    if not WORKING_MODEL:
        detect_working_model()
        if not WORKING_MODEL:
            return jsonify({'reply': 'Nu am gasit niciun model Gemini.', 'movies': []}), 200

    user_context, watched_titles = build_user_context(email)
    available_movies = get_available_movies_sample(60)
    system_prompt = build_system_prompt(user_context, available_movies)

    try:
        model = genai.GenerativeModel(
            model_name=WORKING_MODEL,
            system_instruction=system_prompt
        )

        gemini_history = []
        for msg in history[-6:]:
            role = 'user' if msg.get('role') == 'user' else 'model'
            gemini_history.append({'role': role, 'parts': [msg.get('content', '')]})

        ai_text, error = call_gemini_with_retry(model, gemini_history, message)

        if error is not None:
            error_str = str(error).lower()
            if '429' in error_str or 'quota' in error_str or 'resourceexhausted' in error_str:
                return jsonify({
                    'reply': '🕐 Am atins limita de cereri. Te rog asteapta ~30 secunde si incearca din nou!',
                    'movies': [],
                    'rate_limited': True
                }), 200
            print(f"❌ Eroare Gemini: {error}")
            return jsonify({'reply': 'A aparut o eroare. Mai incearca! 🎬', 'movies': []}), 200

        recommended_titles = []
        match = re.search(r'\[\[RECOMMEND:(.*?)\]\]', ai_text)
        if match:
            titles_str = match.group(1)
            recommended_titles = [t.strip() for t in titles_str.split('|') if t.strip()]
            ai_text = re.sub(r'\[\[RECOMMEND:.*?\]\]', '', ai_text).strip()

        recommended_movies = find_movies_in_db(recommended_titles) if recommended_titles else []

        if email:
            ai_conversations.update_one(
                {'email': email},
                {'$push': {'messages': {'$each': [
                    {'role': 'user', 'content': message, 'timestamp': datetime.utcnow()},
                    {'role': 'assistant', 'content': ai_text, 'timestamp': datetime.utcnow()}
                ]}}},
                upsert=True
            )

        return jsonify({'reply': ai_text, 'movies': recommended_movies})

    except Exception as e:
        import traceback
        print("❌ ════════ EROARE GEMINI ════════")
        print(f"❌ Model: {WORKING_MODEL}")
        print(f"❌ {type(e).__name__}: {str(e)}")
        traceback.print_exc()
        error_str = str(e).lower()
        if '429' in error_str or 'quota' in error_str or 'resourceexhausted' in error_str:
            msg = '🕐 Am atins limita de cereri. Asteapta ~30 secunde!'
        else:
            msg = 'A aparut o eroare. Mai incearca! 🎬'
        return jsonify({'reply': msg, 'movies': [], 'error': str(e)}), 200


@app.route('/api/ai/test', methods=['GET'])
def ai_test():
    result = {
        'api_key_present': bool(GEMINI_API_KEY),
        'working_model': WORKING_MODEL,
        'available_models': [],
    }
    try:
        for m in genai.list_models():
            if 'generateContent' in m.supported_generation_methods:
                result['available_models'].append(m.name.replace('models/', ''))
    except Exception as e:
        result['error'] = str(e)
    return jsonify(result)


@app.route('/api/ai/history/<email>', methods=['GET'])
def ai_history(email):
    conv = ai_conversations.find_one({'email': email})
    if not conv:
        return jsonify({'messages': []})
    messages = conv.get('messages', [])[-20:]
    for m in messages:
        if 'timestamp' in m and hasattr(m['timestamp'], 'isoformat'):
            m['timestamp'] = m['timestamp'].isoformat() + 'Z'
    return jsonify({'messages': messages})


@app.route('/api/ai/history/<email>', methods=['DELETE'])
def clear_ai_history(email):
    ai_conversations.delete_one({'email': email})
    return jsonify({'message': 'Istoric sters'})

import random

GENRE_NAME_TO_ID_SWIPE = {
    'Action': 28, 'Adventure': 12, 'Animation': 16, 'Comedy': 35,
    'Crime': 80, 'Documentary': 99, 'Drama': 18, 'Family': 10751,
    'Fantasy': 14, 'History': 36, 'Horror': 27, 'Music': 10402,
    'Mystery': 9648, 'Romance': 10749, 'Science Fiction': 878,
    'Thriller': 53, 'War': 10752, 'Western': 37,
}


@app.route('/api/cineswipe/deck', methods=['GET'])
def cineswipe_deck():
    content_type = request.args.get('type', 'all')
    genre = request.args.get('genre')
    source = request.args.get('source', 'popular')
    email = request.args.get('email')
    limit = min(int(request.args.get('limit', 20)), 40)

    if source == 'recommended' and email:
        user = users_collection.find_one({"email": email})
        if user and len(user.get('watched_list', []) or []) >= MIN_WATCHED_FOR_RECOMMENDATIONS:
            watched_list = user.get('watched_list', []) or []
            user_profile = build_user_profile(watched_list)

            query = {
                "poster_path": {"$ne": None},
                "backdrop_path": {"$ne": None},
                "tmdb_id": {"$nin": user_profile['watched_ids']},
            }
            if content_type != 'all':
                query['type'] = content_type
            if genre and genre in GENRE_NAME_TO_ID_SWIPE:
                query['genre_ids'] = GENRE_NAME_TO_ID_SWIPE[genre]

            candidates = list(collection.find(query))
            scored = []
            for candidate in candidates:
                score_data = calculate_movie_score(candidate, user_profile)
                if score_data['score'] < 0.1:
                    continue
                candidate['_id'] = str(candidate['_id'])
                candidate['match_percent'] = int(score_data['score'] * 100)
                candidate['match_score'] = score_data['score']
                candidate['matched_genres'] = score_data['matched_genres']
                scored.append(candidate)

            scored.sort(key=lambda x: x['match_score'], reverse=True)
            deck = scored[:limit]
            return jsonify({'deck': deck, 'source': 'recommended', 'count': len(deck)})

    query = {
        "poster_path": {"$ne": None},
        "backdrop_path": {"$ne": None},
    }
    if content_type != 'all':
        query['type'] = content_type
    if genre and genre in GENRE_NAME_TO_ID_SWIPE:
        query['genre_ids'] = GENRE_NAME_TO_ID_SWIPE[genre]

    if email:
        user = users_collection.find_one({"email": email})
        if user:
            watched_ids = [m.get('tmdb_id') for m in (user.get('watched_list', []) or [])]
            if watched_ids:
                query['tmdb_id'] = {"$nin": watched_ids}

    if source == 'popular':
        pool = list(collection.find(query).sort("vote_average", -1).limit(100))
    else:
        pool = list(collection.find(query).limit(200))

    random.shuffle(pool)
    deck = pool[:limit]

    for m in deck:
        m['_id'] = str(m['_id'])
        m['match_percent'] = None

    return jsonify({'deck': deck, 'source': source, 'count': len(deck)})




if __name__ == '__main__':
    app.run(debug=True, port=5000)

   