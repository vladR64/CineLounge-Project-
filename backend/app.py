from flask import Flask, jsonify, request
from flask_cors import CORS
from pymongo import MongoClient
from flask_bcrypt import Bcrypt
import os
import requests 
from dotenv import load_dotenv
from datetime import datetime
from bson.objectid import ObjectId

# Încărcare variabile de mediu
load_dotenv()
API_KEY = os.getenv("TMDB_API_KEY") 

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
        "created_at": datetime.utcnow()
    }
    comments_collection.insert_one(new_comment)
    return jsonify({"message": "Comentariu adăugat!"}), 201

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

if __name__ == '__main__':
    app.run(debug=True, port=5000)