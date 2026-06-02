import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import './HomePage.css';
import './ForYouPage.css';
import AiAssistant from './AiAssistant';

// ═══════════════════════════════════════════════════════════
// COMPONENTĂ: Match Circle (procentaj animat)
// ═══════════════════════════════════════════════════════════
const MatchCircle = ({ percent, size = 60 }) => {
    const radius = (size - 8) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (percent / 100) * circumference;

    // Culoare bazată pe scor
    const getColor = () => {
        if (percent >= 80) return '#43a047';
        if (percent >= 60) return '#9c27b0';
        if (percent >= 40) return '#fb8c00';
        return '#757575';
    };

    return (
        <div className="fy-match-circle" style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke="rgba(255, 255, 255, 0.1)"
                    strokeWidth="4"
                    fill="none"
                />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={getColor()}
                    strokeWidth="4"
                    fill="none"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                    style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.25, 0.8, 0.25, 1)' }}
                />
            </svg>
            <div className="fy-match-text" style={{ color: getColor() }}>
                {percent}%
            </div>
        </div>
    );
};

// Skeleton loader
const SkeletonCard = () => (
    <div className="fy-skeleton">
        <div className="fy-skel-poster"></div>
        <div className="fy-skel-info">
            <div className="fy-skel-line"></div>
            <div className="fy-skel-line short"></div>
        </div>
    </div>
);

// ═══════════════════════════════════════════════════════════
// PAGINA PRINCIPALĂ
// ═══════════════════════════════════════════════════════════
const ForYouPage = () => {
    const navigate = useNavigate();
    const [recommendations, setRecommendations] = useState([]);
    const [userProfile, setUserProfile] = useState(null);
    const [filters, setFilters] = useState({ genres: [], decades: [] });
    const [loading, setLoading] = useState(true);
    const [needsMoreData, setNeedsMoreData] = useState(false);
    const [moviesWatchedCount, setMoviesWatchedCount] = useState(0);

    // Active filters
    const [genreFilter, setGenreFilter] = useState('');
    const [decadeFilter, setDecadeFilter] = useState('');
    const [minRating, setMinRating] = useState(0);
    const [displayLimit, setDisplayLimit] = useState(12);

    const [toast, setToast] = useState(null);
    const [refreshing, setRefreshing] = useState(false);
    const [cacheInfo, setCacheInfo] = useState(null);
    const [showAlgoInfo, setShowAlgoInfo] = useState(false);

    const user = JSON.parse(localStorage.getItem('user'));

    // ═══════════════════════════════════════════════════════════
    // Auth check & initial load
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        if (!user) {
            navigate('/login');
            return;
        }
        loadRecommendations();
        loadFilters();
    }, []);

    // Reload când se schimbă filtrele
    useEffect(() => {
        if (user) loadRecommendations();
    }, [genreFilter, decadeFilter, minRating]);

    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    // ═══════════════════════════════════════════════════════════
    // Fetch recommendations
    // ═══════════════════════════════════════════════════════════
    const loadRecommendations = (forceRefresh = false) => {
        setLoading(true);
        const params = new URLSearchParams({ limit: 50 });
        if (genreFilter) params.append('genre', genreFilter);
        if (decadeFilter) params.append('decade', decadeFilter);
        if (minRating > 0) params.append('min_rating', minRating);
        if (forceRefresh) params.append('refresh', 'true');

        fetch(`http://localhost:5000/api/recommendations/${user.email}?${params}`)
            .then(res => res.json())
            .then(data => {
                if (data.needs_more_data) {
                    setNeedsMoreData(true);
                    setMoviesWatchedCount(data.movies_watched);
                    setLoading(false);
                    return;
                }
                setRecommendations(data.recommendations || []);
                setUserProfile(data.user_profile);
                setCacheInfo({
                    cached: data.cached,
                    cachedAt: data.cached_at,
                    candidatesEvaluated: data.total_candidates_evaluated,
                });
                setLoading(false);
                setDisplayLimit(12);
            })
            .catch(err => {
                console.error(err);
                setLoading(false);
                showToast('Eroare la încărcarea recomandărilor', 'error');
            });
    };

    const loadFilters = () => {
        fetch(`http://localhost:5000/api/recommendations/${user.email}/filters`)
            .then(res => res.json())
            .then(data => setFilters({
                genres: data.genres || [],
                decades: data.decades || [],
            }))
            .catch(err => console.error(err));
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            await fetch(`http://localhost:5000/api/recommendations/${user.email}/refresh`, {
                method: 'POST',
            });
            loadRecommendations(true);
            showToast('Recomandări actualizate! ✨');
        } catch (err) {
            showToast('Eroare la refresh', 'error');
        }
        setRefreshing(false);
    };

    const clearFilters = () => {
        setGenreFilter('');
        setDecadeFilter('');
        setMinRating(0);
    };

    const hasActiveFilters = genreFilter || decadeFilter || minRating > 0;

    // ═══════════════════════════════════════════════════════════
    // Add to watchlist
    // ═══════════════════════════════════════════════════════════
    const addToWatchlist = async (movie, e) => {
        e.stopPropagation();
        try {
            await fetch('http://localhost:5000/api/watchlist/add', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: user.email, movie }),
            });
            showToast(`${movie.title} adăugat în watchlist! 📌`);
        } catch (err) {
            showToast('Eroare la adăugare', 'error');
        }
    };

    const markAsWatched = async (movie, e) => {
        e.stopPropagation();
        try {
            await fetch('http://localhost:5000/api/watched/add', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: user.email, movie }),
            });
            showToast(`Marcat ca vizionat! Recomandările se vor actualiza ✓`);
            // Re-fetch după 1 secundă pentru noi recomandări
            setTimeout(() => loadRecommendations(true), 1000);
        } catch (err) {
            showToast('Eroare', 'error');
        }
    };

    const handleMovieClick = (movie) => {
        // Trigger MovieModal global event (definit în MovieModal.jsx)
        window.dispatchEvent(new CustomEvent('openMovieModal', { detail: movie }));
    };

    const visibleRecommendations = recommendations.slice(0, displayLimit);

    // ═══════════════════════════════════════════════════════════
    // RENDER — Empty state
    // ═══════════════════════════════════════════════════════════
    if (needsMoreData) {
        return (
            <div className="fy-page">
                <div className="fy-grain"></div>

                <nav className="dashboard-nav scrolled">
                    <div className="nav-left">
                        <span className="nav-link" onClick={() => navigate('/home')}>Home</span>
                        <span className="nav-link" onClick={() => navigate('/categorii')}>Categorii</span>
                        <span className="nav-link" onClick={() => navigate('/forum')}>Forum</span>
                        <span className="nav-link" onClick={() => navigate('/news')}>News</span>
                        <span className="nav-link active" style={{ color: '#d580ff', fontWeight: 'bold' }}>Pentru Tine</span>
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

                <div className="fy-onboarding">
                    <div className="fy-onboarding-icon">🎬</div>
                    <h1 className="fy-onboarding-title">
                        Algoritmul nostru are nevoie să te <em>cunoască</em>
                    </h1>
                    <p className="fy-onboarding-desc">
                        Pentru a-ți oferi recomandări personalizate inteligente, avem nevoie de minim
                        <strong> 3 filme vizionate</strong> în profilul tău.
                    </p>

                    <div className="fy-progress-card">
                        <div className="fy-progress-info">
                            <span>Progresul tău</span>
                            <strong>{moviesWatchedCount} / 3</strong>
                        </div>
                        <div className="fy-progress-bar">
                            <div
                                className="fy-progress-fill"
                                style={{ width: `${Math.min((moviesWatchedCount / 3) * 100, 100)}%` }}
                            ></div>
                        </div>
                    </div>

                    <div className="fy-onboarding-tips">
                        <div className="fy-tip">
                            <div className="fy-tip-num">1</div>
                            <div>
                                <strong>Marchează filme ca vizionate</strong>
                                <p>De pe Home sau MyStats, click pe filme pentru a le adăuga în lista ta.</p>
                            </div>
                        </div>
                        <div className="fy-tip">
                            <div className="fy-tip-num">2</div>
                            <div>
                                <strong>Acordă rating-uri (★)</strong>
                                <p>Cu cât evaluezi mai multe filme, cu atât recomandările devin mai precise.</p>
                            </div>
                        </div>
                        <div className="fy-tip">
                            <div className="fy-tip-num">3</div>
                            <div>
                                <strong>Construiește Top 5 personal</strong>
                                <p>Filmele din Top 5 au boost x3 în calculul recomandărilor.</p>
                            </div>
                        </div>
                    </div>

                    <div className="fy-onboarding-actions">
                        <button className="fy-btn-primary" onClick={() => navigate('/home')}>
                            🎬 Începe să explorezi filme
                        </button>
                        <button className="fy-btn-ghost" onClick={() => navigate('/mystats')}>
                            Mergi la MyStats →
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // ═══════════════════════════════════════════════════════════
    // RENDER — Pagina principală
    // ═══════════════════════════════════════════════════════════
    return (
        <div className="fy-page">
            <div className="fy-grain"></div>

            {/* Toast */}
            {toast && (
                <div className={`fy-toast fy-toast-${toast.type}`}>
                    <span>{toast.type === 'success' ? '✓' : toast.type === 'error' ? '✕' : 'ℹ'}</span>
                    {toast.message}
                </div>
            )}

            {/* NAVBAR */}
            <nav className="dashboard-nav scrolled">
                <div className="nav-left">
                    <span className="nav-link" onClick={() => navigate('/home')}>Home</span>
                    <span className="nav-link" onClick={() => navigate('/categorii')}>Categorii</span>
                    <span className="nav-link" onClick={() => navigate('/forum')}>Forum</span>
                    <span className="nav-link" onClick={() => navigate('/news')}>News</span>
                    <span className="nav-link active" style={{ color: '#d580ff', fontWeight: 'bold' }}>Pentru Tine</span>
                    <span className="nav-link" onClick={() => navigate('/mystats')}>MyStats</span>
                    <span className="nav-link" onClick={() => navigate('/cineswipe')}>CineSwipe</span>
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

            {/* ═════════════════ HERO ═════════════════ */}
            <header className="fy-hero">
                <div className="fy-hero-bg"></div>
                <div className="fy-hero-content">
                    <div className="fy-hero-eyebrow">
                        <span className="fy-pulse"></span>
                        ALGORITM PERSONALIZAT
                    </div>
                    <h1 className="fy-hero-title">
                        Recomandate pentru <em>{user?.name}</em>
                    </h1>
                    <p className="fy-hero-sub">
                        Algoritmul nostru a analizat {userProfile?.total_movies || 0} filme din istoria ta
                        și a evaluat <strong>{cacheInfo?.candidatesEvaluated || 0} candidați</strong> pentru tine.
                    </p>

                    {userProfile && (
                        <div className="fy-profile-summary">
                            <div className="fy-profile-stat">
                                <div className="fy-profile-stat-label">Genuri preferate</div>
                                <div className="fy-profile-stat-tags">
                                    {userProfile.favorite_genres?.slice(0, 3).map(([genre]) => (
                                        <span key={genre} className="fy-profile-tag">{genre}</span>
                                    ))}
                                </div>
                            </div>
                            <div className="fy-profile-divider"></div>
                            <div className="fy-profile-stat">
                                <div className="fy-profile-stat-label">Rating mediu</div>
                                <div className="fy-profile-stat-value">
                                    ⭐ {userProfile.avg_rating || 0}<span>/10</span>
                                </div>
                            </div>
                            <div className="fy-profile-divider"></div>
                            <div className="fy-profile-stat">
                                <div className="fy-profile-stat-label">Decade favorite</div>
                                <div className="fy-profile-stat-tags">
                                    {userProfile.favorite_decades?.slice(0, 2).map(([decade]) => (
                                        <span key={decade} className="fy-profile-tag">{decade}</span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="fy-hero-actions">
                        <button
                            className="fy-btn-primary"
                            onClick={handleRefresh}
                            disabled={refreshing}
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"
                                style={{ animation: refreshing ? 'fy-spin 1s linear infinite' : '' }}>
                                <path d="M17.65,6.35C16.2,4.9 14.21,4 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20C15.73,20 18.84,17.45 19.73,14H17.65C16.83,16.33 14.61,18 12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6C13.66,6 15.14,6.69 16.22,7.78L13,11H20V4L17.65,6.35Z" />
                            </svg>
                            {refreshing ? 'Se actualizează...' : 'Actualizează'}
                        </button>
                        <button
                            className="fy-btn-ghost"
                            onClick={() => setShowAlgoInfo(!showAlgoInfo)}
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M11,9H13V7H11M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M11,17H13V11H11V17Z" />
                            </svg>
                            Cum funcționează?
                        </button>
                    </div>
                </div>
            </header>

            {/* ═════════════════ INFO ALGORITM (collapsible) ═════════════════ */}
            {showAlgoInfo && (
                <div className="fy-algo-info">
                    <div className="fy-algo-card">
                        <h3 className="fy-algo-title">🧠 Algoritm: Content-Based Filtering cu Cosine Similarity</h3>
                        <p className="fy-algo-desc">
                            Pentru fiecare film candidat, calculăm un scor de potrivire ponderat:
                        </p>
                        <div className="fy-algo-formula">
                            <div className="fy-formula-item">
                                <div className="fy-formula-weight">50%</div>
                                <div>
                                    <strong>Genuri</strong>
                                    <span>Cosine similarity între gusturile tale și genurile filmului</span>
                                </div>
                            </div>
                            <div className="fy-formula-item">
                                <div className="fy-formula-weight">20%</div>
                                <div>
                                    <strong>Decadă</strong>
                                    <span>Filmele din anii preferați primesc bonus</span>
                                </div>
                            </div>
                            <div className="fy-formula-item">
                                <div className="fy-formula-weight">15%</div>
                                <div>
                                    <strong>Calitate (TMDB)</strong>
                                    <span>Rating-ul oficial al filmului</span>
                                </div>
                            </div>
                            <div className="fy-formula-item">
                                <div className="fy-formula-weight">15%</div>
                                <div>
                                    <strong>Popularitate</strong>
                                    <span>Câte voturi a primit filmul (scaled log)</span>
                                </div>
                            </div>
                            <div className="fy-formula-item highlight">
                                <div className="fy-formula-weight">+15%</div>
                                <div>
                                    <strong>BOOST Top 5</strong>
                                    <span>Bonus dacă filmul are gen comun cu Top 5-ul tău</span>
                                </div>
                            </div>
                        </div>
                        <div className="fy-algo-formula-text">
                            <code>
                                cos(θ) = (A · B) / (||A|| × ||B||)
                            </code>
                            <p>
                                A și B sunt vectorii de genuri (al tău și al filmului). Rezultat ∈ [0, 1].
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* ═════════════════ FILTERS ═════════════════ */}
            <div className="fy-filters-bar">
                <div className="fy-filters-inner">
                    <div className="fy-filter-group">
                        <label>Gen</label>
                        <select
                            value={genreFilter}
                            onChange={(e) => setGenreFilter(e.target.value)}
                            className="fy-select"
                        >
                            <option value="">Toate</option>
                            {filters.genres.map(g => (
                                <option key={g} value={g}>{g}</option>
                            ))}
                        </select>
                    </div>

                    <div className="fy-filter-group">
                        <label>Decadă</label>
                        <select
                            value={decadeFilter}
                            onChange={(e) => setDecadeFilter(e.target.value)}
                            className="fy-select"
                        >
                            <option value="">Toate</option>
                            {filters.decades.map(d => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                        </select>
                    </div>

                    <div className="fy-filter-group">
                        <label>Rating minim TMDB: <strong>{minRating || '0'}</strong></label>
                        <input
                            type="range"
                            min="0"
                            max="9"
                            step="0.5"
                            value={minRating}
                            onChange={(e) => setMinRating(parseFloat(e.target.value))}
                            className="fy-slider"
                        />
                    </div>

                    {hasActiveFilters && (
                        <button className="fy-clear-filters" onClick={clearFilters}>
                            ✕ Resetează filtre
                        </button>
                    )}

                    <div className="fy-result-count">
                        <strong>{recommendations.length}</strong> recomandări
                    </div>
                </div>
            </div>

            {/* ═════════════════ RECOMMENDATIONS GRID ═════════════════ */}
            <div className="fy-main">
                {loading ? (
                    <div className="fy-grid">
                        {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
                    </div>
                ) : recommendations.length === 0 ? (
                    <div className="fy-empty">
                        <div className="fy-empty-icon">🎯</div>
                        <h3>Nu am găsit filme cu aceste filtre</h3>
                        <p>Încearcă să relaxezi filtrele sau resetează-le.</p>
                        {hasActiveFilters && (
                            <button className="fy-btn-primary" onClick={clearFilters}>
                                Resetează filtrele
                            </button>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="fy-grid">
                            {visibleRecommendations.map((movie, idx) => (
                                <article
                                    key={movie._id || movie.tmdb_id}
                                    className="fy-card"
                                    onClick={() => handleMovieClick(movie)}
                                    style={{ animationDelay: `${idx * 0.05}s` }}
                                >
                                    <div className="fy-card-poster">
                                        <img
                                            src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                                            alt={movie.title}
                                            loading="lazy"
                                        />
                                        <div className="fy-card-match">
                                            <MatchCircle percent={movie.match_percent} />
                                        </div>
                                        {movie.has_top5_boost && (
                                            <div className="fy-top5-badge" title="Boost Top 5">
                                                ⭐ TOP 5
                                            </div>
                                        )}
                                    </div>

                                    <div className="fy-card-body">
                                        <h3 className="fy-card-title">{movie.title}</h3>

                                        <div className="fy-card-meta">
                                            <span className="fy-tmdb-rating">
                                                ⭐ {movie.vote_average?.toFixed(1) || '—'}
                                            </span>
                                            <span className="fy-card-year">
                                                {movie.release_date?.split('-')[0] || '—'}
                                            </span>
                                            {movie.decade && movie.decade !== 'unknown' && (
                                                <span className="fy-card-decade">{movie.decade}</span>
                                            )}
                                        </div>

                                        <div className="fy-explanation">
                                            <span className="fy-explanation-icon">💡</span>
                                            <span>{movie.explanation}</span>
                                        </div>

                                        {movie.matched_genres?.length > 0 && (
                                            <div className="fy-matched-genres">
                                                {movie.matched_genres.slice(0, 3).map(g => (
                                                    <span key={g} className="fy-genre-chip">{g}</span>
                                                ))}
                                            </div>
                                        )}

                                        <div className="fy-card-actions">
                                            <button
                                                className="fy-card-btn"
                                                onClick={(e) => addToWatchlist(movie, e)}
                                                title="Adaugă în Watchlist"
                                            >
                                                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                                    <path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M17,13H13V17H11V13H7V11H11V7H13V11H17V13Z" />
                                                </svg>
                                                Watchlist
                                            </button>
                                            <button
                                                className="fy-card-btn primary"
                                                onClick={(e) => markAsWatched(movie, e)}
                                                title="Marchează ca vizionat"
                                            >
                                                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                                    <path d="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z" />
                                                </svg>
                                                Văzut
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>

                        {recommendations.length > displayLimit && (
                            <div className="fy-loadmore-wrap">
                                <button
                                    className="fy-btn-loadmore"
                                    onClick={() => setDisplayLimit(prev => prev + 12)}
                                >
                                    Încarcă mai multe ({recommendations.length - displayLimit} rămase)
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z" />
                                    </svg>
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>
            <AiAssistant mode="fab" />
        </div>
    );
};

export default ForYouPage;
