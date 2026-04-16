from sqlalchemy import Column, Integer, String, Text, Float
from database import Base

class Movie(Base):
    __tablename__ = "movies"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    overview = Column(Text) # Descrierea lungă pentru AI
    release_date = Column(String)
    poster_path = Column(String)
    rating = Column(Float)