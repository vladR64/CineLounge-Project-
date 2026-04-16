import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import './HomePage.css'; // Importăm stilurile comune

const SearchPage = () => {
    const [searchParams] = useSearchParams();
    const query = searchParams.get('q');
    const navigate = useNavigate();
    const [movies, setMovies] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    // --- STATE-URI PENTRU MODAL (Copiate din HomePage) ---
    const [selectedMovie, setSelectedMovie] = useState(null);
    const [trailerKey, setTrailerKey] = useState(null);
    const [extraDetails, setExtraDetails] = useState(null);
    const [showDetails, setShowDetails] = useState(false);

    // --- EFECT: Căutare în Backend ---
    useEffect(() => {
        if (query) {
            setIsLoading(true);
            fetch(`http://localhost:5000/api/search?q=${query}`)
                .then(res => res.json())
                .then(data => {
                    setMovies(data);
                    setIsLoading(false);
                })
                .catch(err => {
                    console.error(err);
                    setIsLoading(false);
                });
        }
    }, [query]);

    // --- LOGICA MODAL (Copiată din HomePage) ---
    const handleMovieClick = async (movie) => {
        if (!movie) return;
        setSelectedMovie(movie); setTrailerKey(null); setExtraDetails(null); setShowDetails(false);

        try {
            const url = `http://localhost:5000/api/trailer/${movie.tmdb_id}`;
            const response = await fetch(url);
            const data = await response.json();
            if (data.trailer_key) setTrailerKey(data.trailer_key);
        } catch (error) { console.error("Eroare FETCH Trailer:", error); }

        try {
            const type = movie.type || 'movie';
            const detailsRes = await fetch(`http://localhost:5000/api/details/${movie.tmdb_id}/${type}`);
            const detailsData = await detailsRes.json();
            setExtraDetails(detailsData);
        } catch (error) { console.error("Err detalii:", error); }
    };

    const closeModal = () => { setSelectedMovie(null); setTrailerKey(null); setExtraDetails(null); setShowDetails(false); };

    // --- RANDARE ---
    return (
        <div style={{ backgroundColor: '#141414', minHeight: '100vh', paddingBottom: '50px' }}>
            
            {/* Header cu buton Înapoi */}
            <div className="search-header">
                <button onClick={() => navigate('/home')} className="toggle-details-btn" style={{margin:0, padding: '8px 15px'}}>
                    ← Înapoi la Home
                </button>
                <h2 style={{ color: 'white', margin: 0 }}>Rezultate pentru: <span style={{color: '#9c27b0', fontStyle: 'italic'}}>{query}</span></h2>
            </div>

            {/* Zona de conținut */}
            <div className="search-grid-container">
                {isLoading ? (
                    <p style={{color: 'white', textAlign: 'center', fontSize: '1.2rem'}}>Se caută... 🔍</p>
                ) : movies.length === 0 ? (
                    <div className="no-results">
                        <p>Nu am găsit niciun film care să conțină "{query}".</p>
                        <p style={{fontSize: '1rem', marginTop: '10px'}}>Încearcă altă denumire.</p>
                    </div>
                ) : (
                    /* GRILA DE FILME CU ANIMAȚII */
                    <div className="movie-grid">
                        {movies.map((movie, index) => (
                            <div key={movie._id} style={{textAlign: 'center'}}>
                                {/* Cardul Filmului (cu funcție de click și animație staggered) */}
                                <div
                                    className="movie-card fade-in-up"
                                    // Adăugăm o întârziere la animație bazată pe index (0.1s, 0.2s, 0.3s...)
                                    style={{ animationDelay: `${index * 0.1}s` }}
                                    onClick={() => handleMovieClick(movie)}
                                >
                                    <img
                                        src={movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : 'https://via.placeholder.com/500x750?text=No+Image'}
                                        alt={movie.title}
                                        loading="lazy"
                                    />
                                    {/* Overlay-ul de Play (refolosit din HomePage) */}
                                    <div className="card-overlay">
                                        <button className="card-btn play">▶</button>
                                    </div>
                                </div>
                                <h4 className="grid-movie-title">{movie.title}</h4>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* --- MODALUL (Copiat IDENTIC din HomePage.jsx) --- */}
            {selectedMovie && (
                <div className="modal-overlay" onClick={closeModal}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <button className="modal-close-btn" onClick={closeModal}>✕</button>
                        <div className="modal-video-container">
                            {trailerKey ? (
                                <iframe src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=0&rel=0`} title="Trailer" allow="autoplay; encrypted-media" allowFullScreen></iframe>
                            ) : (
                                <div style={{position: 'relative', width: '100%', height: '100%'}}>
                                    <img src={selectedMovie.backdrop_path ? `https://image.tmdb.org/t/p/original${selectedMovie.backdrop_path}` : `https://image.tmdb.org/t/p/w500${selectedMovie.poster_path}`} alt={selectedMovie.title} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.6 }} />
                                    <div style={{position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'white', fontSize: '1.5rem', fontWeight: 'bold'}}>Nu există trailer disponibil 😔</div>
                                </div>
                            )}
                        </div>
                        <div className="modal-info">
                            <div className="modal-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <h2 className="modal-title" style={{ marginBottom: 0 }}>{selectedMovie.title || selectedMovie.name}</h2>
                                <button className="toggle-details-btn" onClick={() => setShowDetails(!showDetails)}>{showDetails ? "← Înapoi la Descriere" : "Vezi Detalii & Cast →"}</button>
                            </div>
                            {!showDetails ? (
                                <p className="modal-desc fade-in">{selectedMovie.overview}</p>
                            ) : (
                                <div className="details-container fade-in" style={{ marginTop: '20px' }}>
                                    {extraDetails?.tagline && (<p className="modal-tagline" style={{ marginTop: '0px', marginBottom: '20px', color: '#d05ce3', fontStyle: 'italic', fontSize: '1.1rem' }}>"{extraDetails.tagline}"</p>)}
                                    <div className="modal-meta">
                                        <span className="modal-rating">IMDb: {selectedMovie.vote_average?.toFixed(1)}</span>
                                        <span>An: {selectedMovie.release_date?.split('-')[0]}</span>
                                        {extraDetails?.runtime && <span>Durată: {extraDetails.runtime} min</span>}
                                        {extraDetails?.genres && (<div className="modal-genres">{extraDetails.genres.map((g, i) => <span key={i} className="genre-tag">{g}</span>)}</div>)}
                                    </div>
                                    {extraDetails?.cast && extraDetails.cast.length > 0 && (
                                        <div className="modal-cast-section">
                                            <h4 style={{ color: '#aaa', marginBottom: '15px' }}>Distribuție:</h4>
                                            <div className="cast-list">
                                                {extraDetails.cast.map(actor => (
                                                    <div key={actor.id} className="actor-card">
                                                        {actor.profile_path ? (<img src={`https://image.tmdb.org/t/p/w200${actor.profile_path}`} alt={actor.name} />) : (<div className="no-actor-img">?</div>)}
                                                        <span className="actor-name">{actor.name}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
            {/* --- FINAL MODAL --- */}

        </div>
    );
};

export default SearchPage;