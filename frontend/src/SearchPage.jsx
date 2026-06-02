import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import './HomePage.css';
import './SearchPageEnhanced.css';

const GENRE_ID_TO_NAME = {
    28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy',
    80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family',
    14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
    9648: 'Mystery', 10749: 'Romance', 878: 'Science Fiction',
    10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western',
};

const ALL_GENRES = [
    'Action', 'Comedy', 'Drama', 'Horror', 'Science Fiction',
    'Romance', 'Thriller', 'Animation', 'Crime', 'Documentary',
    'Fantasy', 'Mystery'
];

const SUGGESTED_SEARCHES = [
    'Nolan', 'Marvel', 'Batman', 'Dune', 'Oppenheimer',
    'Tarantino', 'Stranger Things', 'Breaking Bad'
];

const SkeletonCard = () => (
    <div className="sp-skeleton">
        <div className="sp-skel-img"></div>
        <div className="sp-skel-line"></div>
        <div className="sp-skel-line short"></div>
    </div>
);

const SearchPage = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const initialQuery = searchParams.get('q') || '';

    const [searchInput, setSearchInput] = useState(initialQuery);
    const [query, setQuery] = useState(initialQuery);
    const [movies, setMovies] = useState([]);
    const [people, setPeople] = useState([]);
    const [topics, setTopics] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [suggestionsOpen, setSuggestionsOpen] = useState(false);
    const [recentSearches, setRecentSearches] = useState([]);

    const [activeTab, setActiveTab] = useState('all');
    const [genreFilter, setGenreFilter] = useState('');
    const [yearFilter, setYearFilter] = useState('');
    const [minRating, setMinRating] = useState(0);
    const [sortBy, setSortBy] = useState('relevance');

    const [selectedMovie, setSelectedMovie] = useState(null);
    const [trailerKey, setTrailerKey] = useState(null);
    const [extraDetails, setExtraDetails] = useState(null);
    const [showDetails, setShowDetails] = useState(false);

    const searchInputRef = useRef(null);

    useEffect(() => {
        const recent = JSON.parse(localStorage.getItem('recentSearches') || '[]');
        setRecentSearches(recent);
    }, []);

    useEffect(() => {
        const urlQ = searchParams.get('q') || '';
        if (urlQ !== query) {
            setQuery(urlQ);
            setSearchInput(urlQ);
        }
    }, [searchParams]);

    const performSearch = (q) => {
        if (!q || q.trim().length < 1) {
            setMovies([]);
            setPeople([]);
            setTopics([]);
            return;
        }

        setIsLoading(true);

        fetch(`http://localhost:5000/api/search/global?q=${encodeURIComponent(q)}`)
            .then(res => {
                if (!res.ok) throw new Error('No global endpoint');
                return res.json();
            })
            .then(data => {
                setMovies(data.movies || []);
                setPeople(data.people || []);
                setTopics(data.topics || []);
                setIsLoading(false);
            })
            .catch(() => {
                fetch(`http://localhost:5000/api/search?q=${encodeURIComponent(q)}`)
                    .then(res => res.json())
                    .then(data => {
                        setMovies(data || []);
                        setPeople([]);
                        setTopics([]);
                        setIsLoading(false);
                    })
                    .catch(err => {
                        console.error(err);
                        setIsLoading(false);
                    });
            });
    };

    useEffect(() => {
        if (query) performSearch(query);
    }, [query]);

    const saveRecent = (term) => {
        if (!term.trim()) return;
        let recent = JSON.parse(localStorage.getItem('recentSearches') || '[]');
        recent = [term, ...recent.filter(r => r !== term)].slice(0, 8);
        localStorage.setItem('recentSearches', JSON.stringify(recent));
        setRecentSearches(recent);
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        const trimmed = searchInput.trim();
        if (!trimmed) return;
        saveRecent(trimmed);
        setSearchParams({ q: trimmed });
        setSuggestionsOpen(false);
        searchInputRef.current?.blur();
    };

    const handleQuickSearch = (term) => {
        setSearchInput(term);
        saveRecent(term);
        setSearchParams({ q: term });
        setSuggestionsOpen(false);
    };

    const clearSearch = () => {
        setSearchInput('');
        setSearchParams({});
        setMovies([]);
        setPeople([]);
        setTopics([]);
        searchInputRef.current?.focus();
    };

    const clearAllRecent = () => {
        localStorage.removeItem('recentSearches');
        setRecentSearches([]);
    };

    const removeRecent = (term, e) => {
        e.stopPropagation();
        const updated = recentSearches.filter(r => r !== term);
        localStorage.setItem('recentSearches', JSON.stringify(updated));
        setRecentSearches(updated);
    };

    const filteredMovies = useMemo(() => {
        let result = [...movies];

        if (activeTab === 'movies') {
            result = result.filter(m => m.type !== 'tv');
        } else if (activeTab === 'tv') {
            result = result.filter(m => m.type === 'tv');
        }

        if (genreFilter) {
            const genreId = Object.entries(GENRE_ID_TO_NAME).find(([id, name]) => name === genreFilter)?.[0];
            if (genreId) {
                result = result.filter(m => (m.genre_ids || []).includes(parseInt(genreId)));
            }
        }

        if (yearFilter) {
            result = result.filter(m => {
                const year = (m.release_date || '').split('-')[0];
                return year === yearFilter;
            });
        }

        if (minRating > 0) {
            result = result.filter(m => (m.vote_average || 0) >= minRating);
        }

        if (sortBy === 'rating') {
            result.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
        } else if (sortBy === 'year_new') {
            result.sort((a, b) => new Date(b.release_date || 0) - new Date(a.release_date || 0));
        } else if (sortBy === 'year_old') {
            result.sort((a, b) => new Date(a.release_date || 0) - new Date(b.release_date || 0));
        } else if (sortBy === 'title') {
            result.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
        }

        return result;
    }, [movies, activeTab, genreFilter, yearFilter, minRating, sortBy]);

    const stats = useMemo(() => {
        const totalMovies = movies.filter(m => m.type !== 'tv').length;
        const totalTV = movies.filter(m => m.type === 'tv').length;
        return {
            all: movies.length,
            movies: totalMovies,
            tv: totalTV,
            people: people.length,
            topics: topics.length,
        };
    }, [movies, people, topics]);

    const availableYears = useMemo(() => {
        const years = new Set();
        movies.forEach(m => {
            const year = (m.release_date || '').split('-')[0];
            if (year) years.add(year);
        });
        return Array.from(years).sort((a, b) => b - a);
    }, [movies]);

    const hasActiveFilters = genreFilter || yearFilter || minRating > 0 || sortBy !== 'relevance';

    const clearFilters = () => {
        setGenreFilter('');
        setYearFilter('');
        setMinRating(0);
        setSortBy('relevance');
    };

    const handleMovieClick = async (movie) => {
        if (!movie) return;
        setSelectedMovie(movie);
        setTrailerKey(null);
        setExtraDetails(null);
        setShowDetails(false);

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

    const closeModal = () => {
        setSelectedMovie(null);
        setTrailerKey(null);
        setExtraDetails(null);
        setShowDetails(false);
    };

    const getCategoryColor = (cat) => ({
        'Recenzii': '#46d369', 'Teorii': '#e50914', 'News': '#2196f3',
        'Recomandări': '#ff9800', 'General': '#9c27b0'
    }[cat] || '#9c27b0');

    return (
        <div className="sp-page">
            <div className="sp-grain"></div>

            {/* NAVBAR */}
            <nav className="dashboard-nav scrolled">
                <div className="nav-left">
                    <span className="nav-link" onClick={() => navigate('/home')}>Home</span>
                    <span className="nav-link" onClick={() => navigate('/categorii')}>Categorii</span>
                    <span className="nav-link" onClick={() => navigate('/forum')}>Forum</span>
                    <span className="nav-link" onClick={() => navigate('/mystats')}>MyStats</span>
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

            {/* ═════════════════ HERO SEARCH ═════════════════ */}
            <header className="sp-hero">
                <div className="sp-hero-bg"></div>
                <div className="sp-hero-content">
                    <div className="sp-hero-eyebrow">EXPLOREAZĂ BIBLIOTECA</div>
                    <h1 className="sp-hero-title">
                        Ce <em>cauți</em> astăzi?
                    </h1>

                    <form className="sp-search-form" onSubmit={handleSearchSubmit}>
                        <div className="sp-search-wrap">
                            <svg className="sp-search-icon" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z" />
                            </svg>
                            <input
                                ref={searchInputRef}
                                type="text"
                                className="sp-search-input"
                                placeholder="Caută filme, seriale, actori..."
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                onFocus={() => setSuggestionsOpen(true)}
                                onBlur={() => setTimeout(() => setSuggestionsOpen(false), 200)}
                            />
                            {searchInput && (
                                <button type="button" className="sp-search-clear" onClick={clearSearch} title="Șterge">
                                    ✕
                                </button>
                            )}
                            <button type="submit" className="sp-search-submit">Caută</button>
                        </div>

                        {suggestionsOpen && (recentSearches.length > 0 || !query) && (
                            <div className="sp-suggestions">
                                {recentSearches.length > 0 && (
                                    <>
                                        <div className="sp-sugg-header">
                                            <span>🕐 Căutări recente</span>
                                            <button type="button" className="sp-sugg-clear" onClick={clearAllRecent}>
                                                Șterge tot
                                            </button>
                                        </div>
                                        {recentSearches.map((term, i) => (
                                            <div key={i} className="sp-sugg-item" onMouseDown={() => handleQuickSearch(term)}>
                                                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                                    <path d="M13.5,8H12V13L16.28,15.54L17,14.33L13.5,12.25V8M13,3A9,9 0 0,0 4,12H1L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3" />
                                                </svg>
                                                <span>{term}</span>
                                                <button type="button" className="sp-sugg-remove" onClick={(e) => removeRecent(term, e)}>✕</button>
                                            </div>
                                        ))}
                                    </>
                                )}

                                <div className="sp-sugg-header">
                                    <span>💡 Sugestii populare</span>
                                </div>
                                <div className="sp-sugg-chips">
                                    {SUGGESTED_SEARCHES.map(term => (
                                        <button key={term} type="button" className="sp-sugg-chip" onMouseDown={() => handleQuickSearch(term)}>
                                            {term}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </form>

                    {query && (
                        <div className="sp-hero-meta">
                            Cauți: <strong>"{query}"</strong>
                        </div>
                    )}
                </div>
            </header>

            {/* ═════════════════ MAIN CONTENT ═════════════════ */}
            {query && (
                <div className="sp-main">
                    {!isLoading && stats.all === 0 && stats.people === 0 && stats.topics === 0 && (
                        <div className="sp-empty">
                            <div className="sp-empty-icon">🔍</div>
                            <h3>Nu am găsit nimic pentru "{query}"</h3>
                            <p>Încearcă alte cuvinte cheie sau verifică ortografia.</p>
                            <div className="sp-empty-suggestions">
                                <span>Încearcă:</span>
                                {SUGGESTED_SEARCHES.slice(0, 5).map(term => (
                                    <button key={term} className="sp-sugg-chip" onClick={() => handleQuickSearch(term)}>
                                        {term}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {(stats.all > 0 || isLoading) && (
                        <div className="sp-tabs-bar">
                            <div className="sp-tabs">
                                <button className={`sp-tab ${activeTab === 'all' ? 'active' : ''}`} onClick={() => setActiveTab('all')}>
                                    Toate <span className="sp-tab-count">{stats.all}</span>
                                </button>
                                <button className={`sp-tab ${activeTab === 'movies' ? 'active' : ''}`} onClick={() => setActiveTab('movies')}>
                                    🎬 Filme <span className="sp-tab-count">{stats.movies}</span>
                                </button>
                                <button className={`sp-tab ${activeTab === 'tv' ? 'active' : ''}`} onClick={() => setActiveTab('tv')}>
                                    📺 Seriale <span className="sp-tab-count">{stats.tv}</span>
                                </button>
                            </div>

                            <div className="sp-sort">
                                <label>Sortează:</label>
                                <select className="sp-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                                    <option value="relevance">🎯 Relevanță</option>
                                    <option value="rating">⭐ Rating</option>
                                    <option value="year_new">📅 Cel mai nou</option>
                                    <option value="year_old">🕐 Cel mai vechi</option>
                                    <option value="title">🔤 Alfabetic</option>
                                </select>
                            </div>
                        </div>
                    )}

                    {stats.all > 0 && (
                        <div className="sp-filters">
                            <div className="sp-filter-group">
                                <label>Gen:</label>
                                <select className="sp-select" value={genreFilter} onChange={(e) => setGenreFilter(e.target.value)}>
                                    <option value="">Toate genurile</option>
                                    {ALL_GENRES.map(g => (
                                        <option key={g} value={g}>{g}</option>
                                    ))}
                                </select>
                            </div>

                            {availableYears.length > 0 && (
                                <div className="sp-filter-group">
                                    <label>An:</label>
                                    <select className="sp-select" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
                                        <option value="">Toți anii</option>
                                        {availableYears.map(y => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className="sp-filter-group">
                                <label>Rating min: <strong>{minRating || '0'}</strong></label>
                                <input
                                    type="range"
                                    min="0" max="9" step="0.5"
                                    value={minRating}
                                    onChange={(e) => setMinRating(parseFloat(e.target.value))}
                                    className="sp-slider"
                                />
                            </div>

                            {hasActiveFilters && (
                                <button className="sp-clear-filters" onClick={clearFilters}>
                                    ✕ Resetează
                                </button>
                            )}
                        </div>
                    )}

                    {/* PEOPLE */}
                    {people.length > 0 && activeTab === 'all' && (
                        <section className="sp-section">
                            <h2 className="sp-section-title">
                                <span>⭐</span> Actori & Regizori
                                <span className="sp-section-count">{people.length}</span>
                            </h2>
                            <div className="sp-people-row">
                                {people.map(person => (
                                    <div key={person.id} className="sp-person-card" onClick={() => handleQuickSearch(person.name)}>
                                        <img src={`https://image.tmdb.org/t/p/w200${person.profile_path}`} alt={person.name} loading="lazy" />
                                        <div className="sp-person-name">{person.name}</div>
                                        <div className="sp-person-dept">{person.known_for_department}</div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    {/* TOPICS */}
                    {topics.length > 0 && activeTab === 'all' && (
                        <section className="sp-section">
                            <h2 className="sp-section-title">
                                <span>💬</span> Discuții Forum
                                <span className="sp-section-count">{topics.length}</span>
                            </h2>
                            <div className="sp-topics-list">
                                {topics.map(topic => (
                                    <div
                                        key={topic._id}
                                        className="sp-topic-card"
                                        onClick={() => navigate(`/forum/topic/${topic._id}`)}
                                    >
                                        <div className="sp-topic-cat" style={{
                                            background: `${getCategoryColor(topic.category)}22`,
                                            color: getCategoryColor(topic.category),
                                        }}>
                                            {topic.category}
                                        </div>
                                        <div className="sp-topic-info">
                                            <h4>{topic.title}</h4>
                                            <div className="sp-topic-meta">
                                                <span>de {topic.author}</span>
                                                <span>💬 {topic.comments_count || 0}</span>
                                                <span>❤️ {topic.likes_count || 0}</span>
                                            </div>
                                        </div>
                                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" className="sp-topic-arrow">
                                            <path d="M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z" />
                                        </svg>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    {/* MOVIES GRID */}
                    {(stats.movies > 0 || stats.tv > 0 || isLoading) && (
                        <section className="sp-section">
                            <h2 className="sp-section-title">
                                <span>{activeTab === 'tv' ? '📺' : '🎬'}</span>
                                {activeTab === 'movies' ? 'Filme' : activeTab === 'tv' ? 'Seriale' : 'Filme & Seriale'}
                                <span className="sp-section-count">{filteredMovies.length}</span>
                            </h2>

                            {isLoading ? (
                                <div className="sp-grid">
                                    {[...Array(10)].map((_, i) => <SkeletonCard key={i} />)}
                                </div>
                            ) : filteredMovies.length === 0 ? (
                                <div className="sp-no-filtered">
                                    <p>Niciun rezultat cu aceste filtre.</p>
                                    {hasActiveFilters && (
                                        <button className="sp-clear-filters" onClick={clearFilters}>
                                            Resetează filtre
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div className="sp-grid">
                                    {filteredMovies.map((movie, index) => {
                                        const genres = (movie.genre_ids || [])
                                            .map(id => GENRE_ID_TO_NAME[id])
                                            .filter(Boolean)
                                            .slice(0, 2);

                                        return (
                                            <article
                                                key={movie._id || movie.tmdb_id}
                                                className="sp-card"
                                                onClick={() => handleMovieClick(movie)}
                                                style={{ animationDelay: `${(index % 12) * 0.04}s` }}
                                            >
                                                <div className="sp-card-poster">
                                                    <img
                                                        src={movie.poster_path
                                                            ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                                                            : 'https://via.placeholder.com/500x750/1f1525/8a7899?text=No+Image'}
                                                        alt={movie.title}
                                                        loading="lazy"
                                                    />
                                                    {movie.vote_average > 0 && (
                                                        <div className="sp-card-rating">
                                                            ⭐ {movie.vote_average.toFixed(1)}
                                                        </div>
                                                    )}
                                                    {movie.type === 'tv' && (
                                                        <div className="sp-card-type">SERIAL</div>
                                                    )}
                                                    <div className="sp-card-overlay">
                                                        <button className="sp-play-btn">
                                                            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                                                                <path d="M8 5v14l11-7z"/>
                                                            </svg>
                                                        </button>
                                                    </div>
                                                </div>
                                                <div className="sp-card-info">
                                                    <h3 className="sp-card-title">{movie.title}</h3>
                                                    <div className="sp-card-meta">
                                                        {movie.release_date && (
                                                            <span>{movie.release_date.split('-')[0]}</span>
                                                        )}
                                                        {genres.length > 0 && (
                                                            <>
                                                                <span className="sp-meta-dot">·</span>
                                                                <span>{genres[0]}</span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    )}
                </div>
            )}

            {/* ═════════════════ MODAL (păstrat din original) ═════════════════ */}
            {selectedMovie && (
                <div className="modal-overlay" onClick={closeModal}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <button className="modal-close-btn" onClick={closeModal}>✕</button>
                        <div className="modal-video-container">
                            {trailerKey ? (
                                <iframe
                                    src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=0&rel=0`}
                                    title="Trailer" allow="autoplay; encrypted-media" allowFullScreen
                                ></iframe>
                            ) : (
                                <div style={{position: 'relative', width: '100%', height: '100%'}}>
                                    <img
                                        src={selectedMovie.backdrop_path
                                            ? `https://image.tmdb.org/t/p/original${selectedMovie.backdrop_path}`
                                            : `https://image.tmdb.org/t/p/w500${selectedMovie.poster_path}`}
                                        alt={selectedMovie.title}
                                        style={{width: '100%', height: '100%', objectFit: 'cover'}}
                                    />
                                </div>
                            )}
                        </div>
                        <div className="modal-info">
                            <div className="modal-header-row">
                                <h2 className="modal-title">{selectedMovie.title}</h2>
                                <button className="toggle-details-btn" onClick={() => setShowDetails(!showDetails)}>
                                    {showDetails ? "← Înapoi la Descriere" : "Vezi Detalii & Cast →"}
                                </button>
                            </div>
                            {!showDetails ? (
                                <p className="modal-desc fade-in">{selectedMovie.overview}</p>
                            ) : (
                                <div className="details-container fade-in" style={{marginTop: '20px'}}>
                                    {extraDetails?.tagline && (
                                        <p className="modal-tagline" style={{
                                            marginTop: '0px', marginBottom: '20px',
                                            color: '#d05ce3', fontStyle: 'italic', fontSize: '1.1rem'
                                        }}>
                                            "{extraDetails.tagline}"
                                        </p>
                                    )}
                                    <div className="modal-meta">
                                        <span className="modal-rating">IMDb: {selectedMovie.vote_average?.toFixed(1)}</span>
                                        <span>An: {selectedMovie.release_date?.split('-')[0]}</span>
                                        {extraDetails?.runtime && <span>Durată: {extraDetails.runtime} min</span>}
                                        {extraDetails?.genres && (
                                            <div className="modal-genres">
                                                {extraDetails.genres.map((g, i) => (
                                                    <span key={i} className="genre-tag">{g}</span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    {extraDetails?.cast && extraDetails.cast.length > 0 && (
                                        <div className="modal-cast-section">
                                            <h4 style={{color: '#aaa', marginBottom: '15px'}}>Distribuție:</h4>
                                            <div className="cast-list">
                                                {extraDetails.cast.map(actor => (
                                                    <div key={actor.id} className="actor-card">
                                                        {actor.profile_path ? (
                                                            <img src={`https://image.tmdb.org/t/p/w200${actor.profile_path}`} alt={actor.name} />
                                                        ) : (
                                                            <div className="no-actor-img">?</div>
                                                        )}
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
        </div>
    );
};

export default SearchPage;
