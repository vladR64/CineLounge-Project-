import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import './HomePage.css';       // Pentru nav & modal styles
import './CategoriesPage.css'; // Stilurile proprii ale paginii
import MovieModal from './MovieModal';

// ═══════════════════════════════════════════════════════════
// DEFINIREA CATEGORIILOR — 9 genuri principale + gradienturi tematice
// ═══════════════════════════════════════════════════════════
const CATEGORIES = [
    { id: 28, name: 'Action', icon: '🔥', gradient: 'linear-gradient(135deg, #e50914, #b71c1c, #5e0000)', accent: '#e50914' },
    { id: 27, name: 'Horror', icon: '👻', gradient: 'linear-gradient(135deg, #1a1a1a, #3d0000, #000000)', accent: '#8b0000' },
    { id: 878, name: 'Sci-Fi', icon: '🚀', gradient: 'linear-gradient(135deg, #00bcd4, #1976d2, #0d47a1)', accent: '#00bcd4' },
    { id: 35, name: 'Comedy', icon: '😂', gradient: 'linear-gradient(135deg, #ffb300, #ff6f00, #e65100)', accent: '#ff9800' },
    { id: 18, name: 'Drama', icon: '🎭', gradient: 'linear-gradient(135deg, #9c27b0, #4a148c, #1a0033)', accent: '#9c27b0' },
    { id: 10749, name: 'Romance', icon: '💕', gradient: 'linear-gradient(135deg, #ec407a, #ad1457, #4a0020)', accent: '#ec407a' },
    { id: 53, name: 'Thriller', icon: '🔪', gradient: 'linear-gradient(135deg, #37474f, #263238, #0d1b1e)', accent: '#607d8b' },
    { id: 14, name: 'Fantasy', icon: '🧙', gradient: 'linear-gradient(135deg, #00897b, #4a148c, #1a0033)', accent: '#26a69a' },
    { id: 16, name: 'Animation', icon: '🎨', gradient: 'linear-gradient(135deg, #7c4dff, #d500f9, #ff6ec7)', accent: '#d500f9' },
];

// ═══════════════════════════════════════════════════════════
// STILURI INLINE pentru modal (evit_m conflictele CSS)
// ═══════════════════════════════════════════════════════════
const modalOverlayStyle = {
    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
    width: '100vw', height: '100vh',
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    zIndex: 99999,
    display: 'flex', justifyContent: 'center', alignItems: 'center',
    padding: '20px', opacity: 1, visibility: 'visible',
    backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
};

const modalContentStyle = {
    backgroundColor: '#181818',
    width: '100%', maxWidth: '900px',
    borderRadius: '12px', position: 'relative',
    boxShadow: '0 0 80px rgba(156, 39, 176, 0.3)',
    maxHeight: '90vh', overflowY: 'auto', overflowX: 'hidden',
    display: 'flex', flexDirection: 'column',
    opacity: 1, visibility: 'visible',
    border: '1px solid rgba(156, 39, 176, 0.2)',
};

const CategoriesPage = () => {
    const navigate = useNavigate();

    // Stări pentru navigare între view-uri: 'landing' | 'category' | 'nostalgia'
    const [view, setView] = useState('landing');
    const [activeCategory, setActiveCategory] = useState(null);

    // Sample posters per category pentru landing
    const [samplePosters, setSamplePosters] = useState({});

    // Stări pentru view-ul de categorie
    const [allMovies, setAllMovies] = useState([]);
    const [displayedCount, setDisplayedCount] = useState(18);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState('popularity');
    const [typeFilter, setTypeFilter] = useState('all');

    // Stări pentru Mașina Timpului
    const [birthYear, setBirthYear] = useState('');
    const [nostalgiaResults, setNostalgiaResults] = useState([]);
    const [nostalgiaLoading, setNostalgiaLoading] = useState(false);
    const [nostalgiaRevealed, setNostalgiaRevealed] = useState(false);

    // Modal trailer
    const [selectedMovie, setSelectedMovie] = useState(null);
    const [trailerKey, setTrailerKey] = useState(null);
    const [extraDetails, setExtraDetails] = useState(null);
    const [showDetails, setShowDetails] = useState(false);
    const justOpenedModal = useRef(false);

    // ═══════════════════════════════════════════════════════════
    // Fetch sample posters pentru fiecare categorie (landing view)
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        CATEGORIES.forEach(cat => {
            fetch(`http://localhost:5000/api/genre/${cat.id}`)
                .then(res => res.json())
                .then(data => {
                    if (data && data.length > 0) {
                        setSamplePosters(prev => ({
                            ...prev,
                            [cat.id]: data[0].backdrop_path || data[0].poster_path
                        }));
                    }
                })
                .catch(err => console.error(`Err sample ${cat.name}:`, err));
        });
    }, []);

    // ═══════════════════════════════════════════════════════════
    // Blocare scroll când modalul e deschis
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        document.body.style.overflow = selectedMovie ? 'hidden' : 'auto';
        return () => { document.body.style.overflow = 'auto'; };
    }, [selectedMovie]);

    // ═══════════════════════════════════════════════════════════
    // Când utilizatorul selectează o categorie
    // ═══════════════════════════════════════════════════════════
    const handleSelectCategory = (category) => {
        setActiveCategory(category);
        setView('category');
        setLoading(true);
        setDisplayedCount(18);
        setSearchQuery('');
        setSortBy('popularity');
        setTypeFilter('all');

        fetch(`http://localhost:5000/api/genre/${category.id}`)
            .then(res => res.json())
            .then(data => {
                setAllMovies(data || []);
                setLoading(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            })
            .catch(err => { console.error(err); setLoading(false); });
    };

    // ═══════════════════════════════════════════════════════════
    // Sortare & Filtrare (client-side)
    // ═══════════════════════════════════════════════════════════
    const getFilteredMovies = () => {
        let filtered = [...allMovies];

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            filtered = filtered.filter(m =>
                (m.title || m.name || '').toLowerCase().includes(q)
            );
        }

        if (typeFilter !== 'all') {
            filtered = filtered.filter(m => (m.type || 'movie') === typeFilter);
        }

        switch (sortBy) {
            case 'rating':
                filtered.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
                break;
            case 'year_desc':
                filtered.sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));
                break;
            case 'year_asc':
                filtered.sort((a, b) => (a.release_date || '').localeCompare(b.release_date || ''));
                break;
            case 'alphabetic':
                filtered.sort((a, b) => (a.title || a.name || '').localeCompare(b.title || b.name || ''));
                break;
            default:
                filtered.sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0));
        }

        return filtered;
    };

    // ═══════════════════════════════════════════════════════════
    // Mașina Timpului
    // ═══════════════════════════════════════════════════════════
    const handleNostalgiaSubmit = () => {
        const year = parseInt(birthYear);
        if (isNaN(year) || year < 1900 || year > new Date().getFullYear()) {
            alert('Te rugăm să introduci un an valid (între 1900 și prezent).');
            return;
        }

        setNostalgiaLoading(true);
        setNostalgiaRevealed(false);

        fetch(`http://localhost:5000/api/nostalgia?year=${year}`)
            .then(res => res.json())
            .then(data => {
                setNostalgiaResults(data || []);
                setNostalgiaLoading(false);
                setTimeout(() => setNostalgiaRevealed(true), 100);
            })
            .catch(err => {
                console.error(err);
                setNostalgiaLoading(false);
                alert('Eroare la încărcare. Verifică serverul.');
            });
    };

    // ═══════════════════════════════════════════════════════════
    // Modal
    // ═══════════════════════════════════════════════════════════
    const handleMovieClick = async (movie) => {
        if (!movie) return;

        justOpenedModal.current = true;
        setTimeout(() => { justOpenedModal.current = false; }, 400);

        setSelectedMovie(movie);
        setTrailerKey(null);
        setExtraDetails(null);
        setShowDetails(false);

        try {
            const res = await fetch(`http://localhost:5000/api/trailer/${movie.tmdb_id}`);
            const data = await res.json();
            if (data.trailer_key) setTrailerKey(data.trailer_key);
        } catch (error) { console.error(error); }

        try {
            const type = movie.type || 'movie';
            const res = await fetch(`http://localhost:5000/api/details/${movie.tmdb_id}/${type}`);
            const data = await res.json();
            setExtraDetails(data);
        } catch (error) { console.error(error); }
    };

    const closeModal = () => {
        setSelectedMovie(null);
        setTrailerKey(null);
        setExtraDetails(null);
        setShowDetails(false);
    };

    const handleOverlayClick = (e) => {
        if (justOpenedModal.current) return;
        if (e.target === e.currentTarget) closeModal();
    };

    const goBackToLanding = () => {
        setView('landing');
        setActiveCategory(null);
        setAllMovies([]);
        setNostalgiaResults([]);
        setNostalgiaRevealed(false);
        setBirthYear('');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const addToWatchlist = (movie, type) => {
        const userEmail = JSON.parse(localStorage.getItem('user'))?.email;
        if (!userEmail) return alert('Trebuie să fii logat!');
        const endpoint = type === 'watched' ? 'watched/add' : 'watchlist/add';
        fetch(`http://localhost:5000/api/${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: userEmail, movie })
        }).then(res => res.json()).then(data => alert(data.message));
    };

    const filteredMovies = getFilteredMovies();
    const visibleMovies = filteredMovies.slice(0, displayedCount);
    const hasMore = displayedCount < filteredMovies.length;

    return (
        <div className="cat-page">

            {/* ═════════════ NAVBAR ═════════════ */}
            <nav className="dashboard-nav scrolled">
                <div className="nav-left">
                    <span className="nav-link" onClick={() => navigate('/home')}>Home</span>
                    <span className="nav-link" onClick={() => navigate('/forum')}>Forum</span>
                    <span className="nav-link" onClick={() => navigate('/news')}>News</span>
                    <span className="nav-link" onClick={() => navigate('/pentru-tine')}>Pentru Tine</span>
                    <span className="nav-link" onClick={() => navigate('/cineswipe')}>CineSwipe</span>
                    <span
                        className="nav-link"
                        onClick={() => navigate('/mystats')}
                        style={{ color: '#d05ce3', fontWeight: 'bold' }}
                    >
                        MyStats
                    </span>
                </div>
                <div className="nav-center">
                    <div className="nav-logo" onClick={() => navigate('/home')}>CINELOUNGE</div>
                </div>
                <div className="nav-right">
                    <div className="nav-profile-wrapper" onClick={() => navigate('/profile')}>
                        <svg className="profile-icon-svg" viewBox="0 0 24 24">
                            <path d="M12,4A4,4 0 0,1 16,8A4,4 0 0,1 12,12A4,4 0 0,1 8,8A4,4 0 0,1 12,4M12,14C16.42,14 20,15.79 20,18V20H4V18C4,15.79 7.58,14 12,14Z" />
                        </svg>
                    </div>
                </div>
            </nav>

            {/* ══════════════════════════════════════════════════ */}
            {/* VIEW 1: LANDING — Carduri mari de categorii         */}
            {/* ══════════════════════════════════════════════════ */}
            {view === 'landing' && (
                <div className="cat-landing">
                    {/* Grain overlay pentru textură cinematografică */}
                    <div className="cat-grain-overlay"></div>

                    <header className="cat-hero">
                        <div className="cat-hero-eyebrow">BROWSE BY GENRE</div>
                        <h1 className="cat-hero-title">
                            Ce <span className="cat-hero-accent">poftești</span> să vezi?
                        </h1>
                        <p className="cat-hero-subtitle">
                            Nouă genuri. Sute de titluri. Un singur click.
                        </p>
                    </header>

                    {/* MAȘINA TIMPULUI — Card Special Featured */}
                    <div
                        className="nostalgia-featured"
                        onClick={() => setView('nostalgia')}
                    >
                        <div className="nostalgia-bg-pattern"></div>
                        <div className="nostalgia-clock">🕰️</div>
                        <div className="nostalgia-content">
                            <div className="nostalgia-eyebrow">EXCLUSIV</div>
                            <h2 className="nostalgia-title">Mașina Timpului</h2>
                            <p className="nostalgia-desc">
                                Află ce rula la cinema când te-ai născut tu.
                                O călătorie în trecut, un film odată.
                            </p>
                            <div className="nostalgia-cta">
                                Pornește călătoria →
                            </div>
                        </div>
                    </div>

                    {/* Grid Categorii */}
                    <div className="cat-section-header">
                        <h2 className="cat-section-title">Toate Categoriile</h2>
                        <div className="cat-section-line"></div>
                    </div>

                    <div className="cat-grid">
                        {CATEGORIES.map((cat, idx) => (
                            <div
                                key={cat.id}
                                className="cat-card"
                                style={{
                                    background: cat.gradient,
                                    animationDelay: `${idx * 0.08}s`,
                                }}
                                onClick={() => handleSelectCategory(cat)}
                            >
                                {samplePosters[cat.id] && (
                                    <img
                                        className="cat-card-bg"
                                        src={`https://image.tmdb.org/t/p/w500${samplePosters[cat.id]}`}
                                        alt=""
                                    />
                                )}
                                <div className="cat-card-shadow"></div>
                                <div className="cat-card-content">
                                    <div className="cat-card-icon">{cat.icon}</div>
                                    <h3 className="cat-card-name">{cat.name}</h3>
                                    <div className="cat-card-explore">
                                        Explorează <span>→</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* ══════════════════════════════════════════════════ */}
            {/* VIEW 2: CATEGORY — Grid de filme cu filtre           */}
            {/* ══════════════════════════════════════════════════ */}
            {view === 'category' && activeCategory && (
                <div className="cat-browse">
                    <div
                        className="cat-browse-header"
                        style={{ background: activeCategory.gradient }}
                    >
                        <button className="cat-back-btn" onClick={goBackToLanding}>
                            ← Toate Categoriile
                        </button>
                        <div className="cat-browse-title-row">
                            <span className="cat-browse-icon">{activeCategory.icon}</span>
                            <h1 className="cat-browse-title">{activeCategory.name}</h1>
                        </div>
                        <p className="cat-browse-count">
                            {filteredMovies.length} titluri disponibile
                        </p>
                    </div>

                    {/* Toolbar Filtre */}
                    <div className="cat-toolbar">
                        <div className="cat-search-wrapper">
                            <svg className="cat-search-icon" viewBox="0 0 24 24">
                                <path d="M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z" />
                            </svg>
                            <input
                                type="text"
                                className="cat-search-input"
                                placeholder="Caută în această categorie..."
                                value={searchQuery}
                                onChange={(e) => { setSearchQuery(e.target.value); setDisplayedCount(18); }}
                            />
                        </div>

                        <div className="cat-filter-group">
                            <span className="cat-filter-label">Tip:</span>
                            <div className="cat-pill-group">
                                {[
                                    { val: 'all', label: 'Toate' },
                                    { val: 'movie', label: 'Filme' },
                                    { val: 'tv', label: 'Seriale' },
                                ].map(opt => (
                                    <button
                                        key={opt.val}
                                        className={`cat-pill ${typeFilter === opt.val ? 'active' : ''}`}
                                        onClick={() => { setTypeFilter(opt.val); setDisplayedCount(18); }}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="cat-filter-group">
                            <span className="cat-filter-label">Sortează:</span>
                            <select
                                className="cat-sort-select"
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                            >
                                <option value="popularity">🔥 Populare</option>
                                <option value="rating">⭐ Rating</option>
                                <option value="year_desc">📅 An (nou → vechi)</option>
                                <option value="year_asc">📅 An (vechi → nou)</option>
                                <option value="alphabetic">🔤 Alfabetic</option>
                            </select>
                        </div>
                    </div>

                    {/* Grid Filme */}
                    {loading ? (
                        <div className="cat-loading">
                            <div className="cat-spinner"></div>
                            <p>Se încarcă filmele...</p>
                        </div>
                    ) : visibleMovies.length === 0 ? (
                        <div className="cat-empty">
                            <div className="cat-empty-icon">🎬</div>
                            <h3>Niciun rezultat</h3>
                            <p>Încearcă alt termen de căutare sau schimbă filtrele.</p>
                        </div>
                    ) : (
                        <>
                            <div className="cat-movies-grid">
                                {visibleMovies.map((movie, idx) => (
                                    <div
                                        key={movie._id}
                                        className="cat-movie-card"
                                        style={{ animationDelay: `${(idx % 18) * 0.03}s` }}
                                        onClick={() => handleMovieClick(movie)}
                                    >
                                        <div className="cat-movie-poster-wrap">
                                            <img
                                                src={movie.poster_path
                                                    ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                                                    : 'https://via.placeholder.com/500x750?text=No+Image'}
                                                alt={movie.title}
                                                loading="lazy"
                                            />
                                            <div className="cat-movie-overlay">
                                                <button className="cat-play-btn">▶</button>
                                                <div className="cat-movie-rating">
                                                    ⭐ {movie.vote_average?.toFixed(1) || '—'}
                                                </div>
                                            </div>
                                            {movie.type === 'tv' && (
                                                <div className="cat-tv-badge">SERIAL</div>
                                            )}
                                        </div>
                                        <div className="cat-movie-info">
                                            <h4 className="cat-movie-title">{movie.title || movie.name}</h4>
                                            <span className="cat-movie-year">
                                                {movie.release_date?.split('-')[0] || '—'}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {hasMore && (
                                <div className="cat-load-more-wrap">
                                    <button
                                        className="cat-load-more-btn"
                                        onClick={() => setDisplayedCount(prev => prev + 18)}
                                    >
                                        Încarcă mai multe
                                        <span className="cat-load-more-count">
                                            ({filteredMovies.length - displayedCount} rămase)
                                        </span>
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}

            {/* ══════════════════════════════════════════════════ */}
            {/* VIEW 3: NOSTALGIA — Mașina Timpului                 */}
            {/* ══════════════════════════════════════════════════ */}
            {view === 'nostalgia' && (
                <div className="nostalgia-page">
                    <div className="nostalgia-film-grain"></div>

                    <button className="cat-back-btn nostalgia-back" onClick={goBackToLanding}>
                        ← Înapoi la Categorii
                    </button>

                    {!nostalgiaRevealed ? (
                        <div className="nostalgia-intro">
                            <div className="nostalgia-clock-big">🕰️</div>
                            <div className="nostalgia-intro-eyebrow">MAȘINA TIMPULUI</div>
                            <h1 className="nostalgia-intro-title">
                                Ia-mă <em>înapoi</em>.
                            </h1>
                            <p className="nostalgia-intro-subtitle">
                                Spune-mi când te-ai născut și îți arăt filmele
                                care făceau furori atunci.
                            </p>

                            <div className="nostalgia-input-wrap">
                                <input
                                    type="number"
                                    className="nostalgia-input"
                                    placeholder="1995"
                                    min="1900"
                                    max={new Date().getFullYear()}
                                    value={birthYear}
                                    onChange={(e) => setBirthYear(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleNostalgiaSubmit()}
                                />
                                <button
                                    className="nostalgia-submit-btn"
                                    onClick={handleNostalgiaSubmit}
                                    disabled={nostalgiaLoading}
                                >
                                    {nostalgiaLoading ? 'Călătorim...' : 'Pornește'}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="nostalgia-results">
                            <div className="nostalgia-year-badge">{birthYear}</div>
                            <h1 className="nostalgia-result-title">
                                Când te-ai născut tu, lumea stătea la coadă la cinema să vadă astea:
                            </h1>

                            {nostalgiaResults.length === 0 ? (
                                <div className="cat-empty">
                                    <div className="cat-empty-icon">📽️</div>
                                    <h3>Arhiva este goală pentru {birthYear}</h3>
                                    <p>Încearcă un alt an.</p>
                                    <button
                                        className="cat-load-more-btn"
                                        onClick={() => { setNostalgiaRevealed(false); setBirthYear(''); }}
                                        style={{ marginTop: '20px' }}
                                    >
                                        Alt an →
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <div className="cat-movies-grid">
                                        {nostalgiaResults.map((movie, idx) => (
                                            <div
                                                key={movie._id}
                                                className="cat-movie-card"
                                                style={{ animationDelay: `${idx * 0.06}s` }}
                                                onClick={() => handleMovieClick(movie)}
                                            >
                                                <div className="cat-movie-poster-wrap">
                                                    <img
                                                        src={movie.poster_path
                                                            ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                                                            : 'https://via.placeholder.com/500x750?text=No+Image'}
                                                        alt={movie.title}
                                                        loading="lazy"
                                                    />
                                                    <div className="cat-movie-overlay">
                                                        <button className="cat-play-btn">▶</button>
                                                        <div className="cat-movie-rating">
                                                            ⭐ {movie.vote_average?.toFixed(1) || '—'}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="cat-movie-info">
                                                    <h4 className="cat-movie-title">{movie.title || movie.name}</h4>
                                                    <span className="cat-movie-year">
                                                        {movie.release_date?.split('-')[0] || '—'}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div style={{ textAlign: 'center', marginTop: '40px' }}>
                                        <button
                                            className="cat-load-more-btn"
                                            onClick={() => { setNostalgiaRevealed(false); setBirthYear(''); }}
                                        >
                                            Încearcă alt an →
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* ══════════════════════════════════════════════════ */}
            {/* MODAL TRAILER (comun pentru toate view-urile)       */}
            {/* ══════════════════════════════════════════════════ */}
            {selectedMovie && createPortal(
                <div style={modalOverlayStyle} onClick={handleOverlayClick}>
                    <div style={modalContentStyle} onClick={(e) => e.stopPropagation()}>
                        <button
                            onClick={closeModal}
                            style={{
                                position: 'absolute', top: '15px', right: '15px',
                                background: 'rgba(0, 0, 0, 0.7)', color: 'white',
                                border: 'none', borderRadius: '50%',
                                width: '40px', height: '40px', fontSize: '1.5rem',
                                cursor: 'pointer', zIndex: 20,
                            }}
                        >✕</button>

                        <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, background: 'black' }}>
                            {trailerKey ? (
                                <iframe
                                    src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=0&rel=0`}
                                    title="Trailer"
                                    allow="autoplay; encrypted-media"
                                    allowFullScreen
                                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 'none' }}
                                ></iframe>
                            ) : (
                                <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
                                    <img
                                        src={selectedMovie.backdrop_path
                                            ? `https://image.tmdb.org/t/p/original${selectedMovie.backdrop_path}`
                                            : `https://image.tmdb.org/t/p/w500${selectedMovie.poster_path}`}
                                        alt={selectedMovie.title}
                                        style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.6 }}
                                    />
                                    <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'white', fontSize: '1.5rem', fontWeight: 'bold' }}>
                                        Nu există trailer disponibil 😔
                                    </div>
                                </div>
                            )}
                        </div>

                        <div style={{ padding: '30px', color: 'white', backgroundColor: '#181818' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '15px' }}>
                                <h2 style={{ marginBottom: 0, flex: 1, fontSize: '2.2rem', fontWeight: 800, minWidth: '200px' }}>
                                    {selectedMovie.title || selectedMovie.name}
                                </h2>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
                                    <button className="modal-action-btn outline" onClick={() => setShowDetails(!showDetails)}>
                                        {showDetails ? "← Descriere" : "Detalii & Cast →"}
                                    </button>
                                    <div style={{ display: 'flex', gap: '10px' }}>
                                        <button className="modal-action-btn outline" onClick={() => addToWatchlist(selectedMovie, 'watchlist')}>
                                            ➕ Vreau să-l văd
                                        </button>
                                        <button className="modal-action-btn solid" onClick={() => addToWatchlist(selectedMovie, 'watched')}>
                                            ✔️ L-am văzut
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {!showDetails ? (
                                <p style={{ marginTop: '20px', fontSize: '1.05rem', lineHeight: 1.6, color: '#ddd' }}>
                                    {selectedMovie.overview}
                                </p>
                            ) : (
                                <div style={{ marginTop: '20px' }}>
                                    {extraDetails?.tagline && (
                                        <p style={{ marginBottom: '20px', color: '#d05ce3', fontStyle: 'italic', fontSize: '1.1rem' }}>
                                            "{extraDetails.tagline}"
                                        </p>
                                    )}
                                    <div className="modal-meta">
                                        <span className="modal-rating">IMDb: {selectedMovie.vote_average?.toFixed(1)}</span>
                                        <span>An: {selectedMovie.release_date?.split('-')[0]}</span>
                                        {extraDetails?.runtime && <span>Durată: {extraDetails.runtime} min</span>}
                                        {extraDetails?.genres && (
                                            <div className="modal-genres">
                                                {extraDetails.genres.map((g, i) => <span key={i} className="genre-tag">{g}</span>)}
                                            </div>
                                        )}
                                    </div>
                                    {extraDetails?.cast && extraDetails.cast.length > 0 && (
                                        <div className="modal-cast-section">
                                            <h4 style={{ color: '#aaa', marginBottom: '15px' }}>Distribuție:</h4>
                                            <div className="cast-list">
                                                {extraDetails.cast.map(actor => (
                                                    <div key={actor.id} className="actor-card">
                                                        {actor.profile_path
                                                            ? <img src={`https://image.tmdb.org/t/p/w200${actor.profile_path}`} alt={actor.name} />
                                                            : <div className="no-actor-img">?</div>}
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
                document.body
            )}
        </div>
    );
};

export default CategoriesPage;
