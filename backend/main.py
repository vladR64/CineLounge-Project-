from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware  # <--- Import Nou
from sqlalchemy.orm import Session
import models
from database import engine, get_db

models.Base.metadata.create_all(bind=engine)

app = FastAPI()

# --- CONFIGURARE CORS (Permisiuni) ---
# Asta permite React-ului să ceară date de la noi
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In productie punem domeniul site-ului, aici lasam totul liber (*)
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# -------------------------------------

@app.get("/")
def read_root():
    return {"mesaj": "Salut! Backend-ul functioneaza!"}

@app.get("/movies/")
def get_movies(db: Session = Depends(get_db)):
    # Returnam filmele in ordinea descrescatoare a popularitatii (sau ID-ului)
    return db.query(models.Movie).order_by(models.Movie.id.desc()).all()