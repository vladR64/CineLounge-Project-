from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import os
from dotenv import load_dotenv

# Încărcăm variabilele din fișierul .env
load_dotenv()

# Luăm URL-ul bazei de date
SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL")

# Creăm motorul de conectare
# (Dacă folosești Neon/Postgres, uneori linkul începe cu postgres://, 
# dar SQLAlchemy vrea postgresql://, așa că facem un mic replace preventiv)
if SQLALCHEMY_DATABASE_URL and SQLALCHEMY_DATABASE_URL.startswith("postgres://"):
    SQLALCHEMY_DATABASE_URL = SQLALCHEMY_DATABASE_URL.replace("postgres://", "postgresql://", 1)

engine = create_engine(SQLALCHEMY_DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

# Funcție utilitară pentru a primi o sesiune de DB în alte fișiere
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()