import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom'; // IMPORTĂM PORTALUL
import './HomePage.css';
import './LandingPage.css';

// --- COMPONENTA MOVIE ROW (Rămâne neschimbată) ---
const MovieRow = ({ title, fetchUrl, onMovieClick }) => {
    const [movies, setMovies] = useState([]);
    const sliderRef = useRef(null);

    useEffect(() => {
        fetch(fetchUrl)
            .then(response => response.json())
            .then(data => setMovies(data))
            .catch(error => console.error('Eroare:', error));
    }, [fetchUrl]);

    const scrollLeft = () => { if (sliderRef.current) sliderRef.current.scrollLeft -= 500; };
    const scrollRight = () => { if (sliderRef.current) sliderRef.current.scrollLeft += 500; };

    return (
        <div className="upcoming-section" style={{ marginTop: '0', paddingTop: '10px', position: 'relative' }}>
            <h3 style={{ marginLeft: '50px', marginBottom: '10px', color: '#e5e5e5', fontSize: '1.4rem' }}>{title}</h3>
            <div className="slider-container" style={{ position: 'relative' }}>
                <div className="slider-arrow left" onClick={scrollLeft}><svg viewBox="0 0 24 24"><path d="M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z" /></svg></div>
                <div className="movie-slider" ref={sliderRef}>
                    {movies.map(movie => (
                        <div key={movie._id || movie.id} className="movie-card" onClick={() => onMovieClick(movie)}>
                            <img src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`} alt={movie.title} loading="lazy" />
                            <div className="card-overlay"><button className="card-btn play">▶</button><button className="card-btn add">+</button></div>
                        </div>
                    ))}
                </div>
                <div className="slider-arrow right" onClick={scrollRight}><svg viewBox="0 0 24 24"><path d="M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z" /></svg></div>
            </div>
        </div>
    );
};

// --- PAGINA PRINCIPALĂ ---
const HomePage = () => {
    const navigate = useNavigate();
    
    // State-uri
    const [heroMovie, setHeroMovie] = useState(null);
    const [isScrolled, setIsScrolled] = useState(false);
    const [isChatOpen, setIsChatOpen] = useState(false);
    
    // State-uri Modal
    const [selectedMovie, setSelectedMovie] = useState(null);
    const [trailerKey, setTrailerKey] = useState(null);
    const [extraDetails, setExtraDetails] = useState(null); 
    const [showDetails, setShowDetails] = useState(false);  

    // --- STATE-URI NOI PENTRU SEARCH ---
    const [isSearchActive, setIsSearchActive] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => {
        fetch('http://localhost:5000/api/hero').then(res => res.json()).then(data => setHeroMovie(data)).catch(err => console.error("Eroare Hero:", err));
        const handleScroll = () => { setIsScrolled(window.scrollY > 50); };
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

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

    // Handler pentru Search (Când apeși Enter)
    const handleSearchSubmit = (e) => {
      if (e.key === 'Enter' && searchQuery.trim() !== "") {
          navigate(`/search?q=${searchQuery}`);
      }
    };

    return (
        <div style={{ backgroundColor: '#141414', minHeight: '100vh', overflowX: 'hidden' }}>
            
            {/* --- NAVBAR --- */}
            <nav className={`dashboard-nav ${isScrolled ? 'scrolled' : ''}`}>
                <div className="nav-left">
                    <span className="nav-link" onClick={() => navigate('/forum')}>Forum</span>
                    <span className="nav-link">Categorii</span>
                     <span className="nav-link" onClick={() => navigate('/mystats')} style={{ color: '#d05ce3', fontWeight: 'bold' }}> MyStats</span>
                </div>

                <div className="nav-center">
                    <div className="nav-logo" onClick={() => navigate('/home')}>CINELOUNGE</div>
                </div>

                <div className="nav-right">
                    {/* --- SEARCH BAR --- */}
                    <div className={`nav-search-container ${isSearchActive ? 'active' : ''}`}>
                        <svg 
                            className="search-icon" 
                            viewBox="0 0 24 24" 
                            onClick={() => setIsSearchActive(!isSearchActive)}
                        >
                            <path d="M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z" />
                        </svg>
                        
                        <input 
                            type="text" 
                            className="search-input" 
                            placeholder="Titluri, persoane, genuri..." 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={handleSearchSubmit}
                        />
                    </div>

                    <div className="nav-profile-wrapper" onClick={() => navigate('/profile')}>
                        <svg className="profile-icon-svg" viewBox="0 0 24 24">
                            <path d="M12,4A4,4 0 0,1 16,8A4,4 0 0,1 12,12A4,4 0 0,1 8,8A4,4 0 0,1 12,4M12,14C16.42,14 20,15.79 20,18V20H4V18C4,15.79 7.58,14 12,14Z" />
                        </svg>
                    </div>
                </div>
            </nav>

            <header className="hero-banner" style={{ backgroundImage: `url("https://image.tmdb.org/t/p/original${heroMovie?.backdrop_path || ''}")` }}>
                <div className="hero-fade-overlay"></div>
                <div className="hero-content-box">
                    <h1 className="hero-title">{heroMovie?.title || "Se încarcă..."}</h1>
                    <p className="hero-overview">{heroMovie?.overview}</p>
                    <div className="hero-buttons">
                        <button className="btn-play" onClick={() => handleMovieClick(heroMovie)}>
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="black"><path d="M8 5v14l11-7z"/></svg> Redă
                        </button>
                        <button className="btn-info" onClick={() => handleMovieClick(heroMovie)}>
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="white"><path d="M11 7h2v2h-2zm0 4h2v6h-2z"/></svg> Mai multe info
                        </button>
                    </div>
                </div>
            </header>

            <div className="rows-container">
                <MovieRow title="Popular Movies & Series" fetchUrl="http://localhost:5000/api/popular" onMovieClick={handleMovieClick} />
                <MovieRow title="Top Rated" fetchUrl="http://localhost:5000/api/top_rated" onMovieClick={handleMovieClick} />
                <MovieRow title="Action Thrillers" fetchUrl="http://localhost:5000/api/genre/28" onMovieClick={handleMovieClick} />
                <MovieRow title="Comedies" fetchUrl="http://localhost:5000/api/genre/35" onMovieClick={handleMovieClick} />
                <MovieRow title="Horror Night" fetchUrl="http://localhost:5000/api/genre/27" onMovieClick={handleMovieClick} />
            </div>

            <div className="ai-fab" onClick={() => setIsChatOpen(!isChatOpen)}>
                <svg className="ai-fab-icon" viewBox="0 0 24 24">
                    <path d="M12,2A2,2 0 0,1 14,4C14,4.74 13.6,5.39 13,5.73V7H14A7,7 0 0,1 21,14H22A1,1 0 0,1 23,15V18A1,1 0 0,1 22,19H21V20A2,2 0 0,1 19,22H5A2,2 0 0,1 3,20V19H2A1,1 0 0,1 1,18V15A1,1 0 0,1 2,14H3A7,7 0 0,1 10,7H11V5.73C10.4,5.39 10,4.74 10,4A2,2 0 0,1 12,2M7.5,13A2.5,2.5 0 0,0 5,15.5A2.5,2.5 0 0,0 7.5,18A2.5,2.5 0 0,0 10,15.5A2.5,2.5 0 0,0 7.5,13M16.5,13A2.5,2.5 0 0,0 14,15.5A2.5,2.5 0 0,0 16.5,18A2.5,2.5 0 0,0 19,15.5A2.5,2.5 0 0,0 16.5,13Z" />
                </svg>
            </div>

            <div className={`ai-chat-window ${isChatOpen ? 'open' : ''}`}>
                <div className="chat-header"><span>CineLounge AI</span><span onClick={() => setIsChatOpen(false)} style={{cursor:'pointer'}}>✕</span></div>
                <div className="chat-body"><p>Salut! 👋<br/>Sunt asistentul tău.<br/>Spune-mi cum te simți azi!</p></div>
            </div>

            {/* --- MODAL TELEPORTAT CU PORTAL --- */}
            {selectedMovie && createPortal(
                <div 
                    className="modal-overlay" 
                    onClick={(e) => {
                        // Se închide doar dacă dai click fix pe zona neagră (fundal)
                        if (e.target.className === 'modal-overlay') closeModal();
                    }}
                >
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <button className="modal-close-btn" onClick={closeModal}>✕</button>
                        
                        <div className="modal-video-container">
                            {trailerKey ? (
                                <iframe 
                                    src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=0&rel=0`} 
                                    title="Trailer" 
                                    allow="autoplay; encrypted-media" 
                                    allowFullScreen
                                ></iframe>
                            ) : (
                                <div style={{position: 'relative', width: '100%', height: '100%'}}>
                                    <img src={selectedMovie.backdrop_path ? `https://image.tmdb.org/t/p/original${selectedMovie.backdrop_path}` : `https://image.tmdb.org/t/p/w500${selectedMovie.poster_path}`} alt={selectedMovie.title} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.6 }} />
                                    <div style={{position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'white', fontSize: '1.5rem', fontWeight: 'bold'}}>Nu există trailer disponibil 😔</div>
                                </div>
                            )}
                        </div>

                        <div className="modal-info">
                            <div className="modal-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <h2 className="modal-title" style={{ marginBottom: 0, paddingRight: '20px', flex: 1 }}>
                                    {selectedMovie.title || selectedMovie.name}
                                </h2>
                                
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px', flexShrink: 0 }}>
                                    <button 
                                        className="modal-action-btn outline" 
                                        onClick={() => setShowDetails(!showDetails)}
                                    >
                                        {showDetails ? "← Înapoi la Descriere" : "Vezi Detalii & Cast →"}
                                    </button>

                                    <div style={{ display: 'flex', gap: '10px' }}>
                                        <button 
                                            className="modal-action-btn outline"
                                            onClick={() => {
                                                const userEmail = JSON.parse(localStorage.getItem('user'))?.email;
                                                if (!userEmail) return alert("Trebuie să fii logat!");
                                                fetch('http://localhost:5000/api/watchlist/add', {
                                                    method: 'POST',
                                                    headers: { 'Content-Type': 'application/json' },
                                                    body: JSON.stringify({ email: userEmail, movie: selectedMovie })
                                                }).then(res => res.json()).then(data => alert(data.message));
                                            }}
                                        >
                                            ➕ Vreau să-l văd
                                        </button>

                                        <button 
                                            className="modal-action-btn solid"
                                            onClick={() => {
                                                const userEmail = JSON.parse(localStorage.getItem('user'))?.email;
                                                if (!userEmail) return alert("Trebuie să fii logat!");
                                                fetch('http://localhost:5000/api/watched/add', {
                                                    method: 'POST',
                                                    headers: { 'Content-Type': 'application/json' },
                                                    body: JSON.stringify({ email: userEmail, movie: selectedMovie })
                                                }).then(res => res.json()).then(data => alert(data.message));
                                            }}
                                        >
                                            ✔️ L-am văzut
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {!showDetails ? (
                                <p className="modal-desc fade-in" style={{ marginTop: '20px' }}>{selectedMovie.overview}</p>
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
                </div>,
                document.body // Partea de teleportare
            )}
        </div>
    );
};

export default HomePage;