import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import './HomePage.css';
import './HomePageEnhanced.css';
import MovieModal from './MovieModal';

// ═══════════════════════════════════════════════════════════
// Mapare nume-gen → ID-uri TMDB (pentru "Pentru Tine")
// ═══════════════════════════════════════════════════════════
const GENRE_NAME_TO_ID = {
    'action': 28, 'adventure': 12, 'animation': 16, 'comedy': 35,
    'crime': 80, 'documentary': 99, 'drama': 18, 'family': 10751,
    'fantasy': 14, 'history': 36, 'horror': 27, 'music': 10402,
    'mystery': 9648, 'romance': 10749, 'science fiction': 878,
    'thriller': 53, 'war': 10752, 'western': 37,
};

// ═══════════════════════════════════════════════════════════
// COMPONENTĂ: Movie Card cu rating, badges, quick actions
// ═══════════════════════════════════════════════════════════
const MovieCard = ({ movie, onMovieClick, watchedIds, watchlistIds, onAddToWatchlist, onMarkWatched, isLoggedIn }) => {
    const mid = movie.tmdb_id || movie.id;
    const isWatched = watchedIds.has(mid);
    const isInWatchlist = watchlistIds.has(mid);

    // Determinăm badge-uri
    const isNew = useMemo(() => {
        const year = parseInt((movie.release_date || '').split('-')[0]);
        return year && year >= new Date().getFullYear() - 1;
    }, [movie.release_date]);

    const isTrending = (movie.vote_count || 0) > 5000;
    const rating = movie.vote_average?.toFixed(1);

    return (
        <div className="hp-card" onClick={() => onMovieClick(movie)}>
            <div className="hp-card-poster">
                <img
                    src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                    alt={movie.title || movie.name}
                    loading="lazy"
                />

                {/* Badges colțul stânga-sus */}
                <div className="hp-badges">
                    {isWatched && <span className="hp-badge watched">✓ VĂZUT</span>}
                    {!isWatched && isInWatchlist && <span className="hp-badge watchlist">👁 LIST</span>}
                    {isNew && !isWatched && !isInWatchlist && <span className="hp-badge new">✨ NEW</span>}
                    {isTrending && !isNew && !isWatched && !isInWatchlist && <span className="hp-badge trending">🔥 HOT</span>}
                </div>

                {/* Rating colțul dreapta-sus */}
                {rating && rating > 0 && (
                    <div className="hp-card-rating">
                        ⭐ {rating}
                    </div>
                )}

                {/* Overlay hover cu info & quick actions */}
                <div className="hp-card-overlay">
                    <div className="hp-card-overlay-content">
                        <button className="hp-card-play" title="Vezi trailer">▶</button>
                        {isLoggedIn && !isWatched && (
                            <div className="hp-card-quick-actions">
                                {!isInWatchlist && (
                                    <button
                                        className="hp-card-mini-btn"
                                        onClick={(e) => { e.stopPropagation(); onAddToWatchlist(movie); }}
                                        title="Adaugă în watchlist"
                                    >
                                        +
                                    </button>
                                )}
                                <button
                                    className="hp-card-mini-btn check"
                                    onClick={(e) => { e.stopPropagation(); onMarkWatched(movie); }}
                                    title="Marchează ca văzut"
                                >
                                    ✓
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            <div className="hp-card-info">
                <h4 className="hp-card-title">{movie.title || movie.name}</h4>
                <span className="hp-card-year">{movie.release_date?.split('-')[0] || '—'}</span>
            </div>
        </div>
    );
};

// ═══════════════════════════════════════════════════════════
// COMPONENTĂ: Movie Row (redesignat)
// ═══════════════════════════════════════════════════════════
const MovieRow = ({ title, icon, movies, onMovieClick, watchedIds, watchlistIds,
                   onAddToWatchlist, onMarkWatched, isLoggedIn, emptyMessage }) => {
    const sliderRef = useRef(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(true);

    const updateScrollButtons = () => {
        if (!sliderRef.current) return;
        const { scrollLeft, scrollWidth, clientWidth } = sliderRef.current;
        setCanScrollLeft(scrollLeft > 10);
        setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    };

    useEffect(() => {
        const handler = (e) => {
            setTimeout(() => setSelectedMovie(e.detail), 150);
        };
        window.addEventListener('openMovieModal', handler);
        return () => window.removeEventListener('openMovieModal', handler);
    }, []);

    const scrollBy = (amount) => {
        if (sliderRef.current) sliderRef.current.scrollLeft += amount;
    };

    if (!movies || movies.length === 0) {
        if (emptyMessage) {
            return (
                <div className="hp-row">
                    <div className="hp-row-header">
                        <span className="hp-row-icon">{icon}</span>
                        <h3 className="hp-row-title">{title}</h3>
                    </div>
                    <div className="hp-row-empty">{emptyMessage}</div>
                </div>
            );
        }
        return null;
    }

    return (
        <div className="hp-row">
            <div className="hp-row-header">
                <span className="hp-row-icon">{icon}</span>
                <h3 className="hp-row-title">{title}</h3>
                <span className="hp-row-count">{movies.length}</span>
            </div>
            <div className="hp-row-slider-wrap">
                {canScrollLeft && (
                    <button className="hp-arrow hp-arrow-left" onClick={() => scrollBy(-600)}>
                        <svg viewBox="0 0 24 24"><path d="M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z" /></svg>
                    </button>
                )}
                <div className="hp-row-slider" ref={sliderRef}>
                    {movies.map(movie => (
                        <MovieCard
                            key={movie._id || movie.tmdb_id || movie.id}
                            movie={movie}
                            onMovieClick={onMovieClick}
                            watchedIds={watchedIds}
                            watchlistIds={watchlistIds}
                            onAddToWatchlist={onAddToWatchlist}
                            onMarkWatched={onMarkWatched}
                            isLoggedIn={isLoggedIn}
                        />
                    ))}
                </div>
                {canScrollRight && (
                    <button className="hp-arrow hp-arrow-right" onClick={() => scrollBy(600)}>
                        <svg viewBox="0 0 24 24"><path d="M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z" /></svg>
                    </button>
                )}
            </div>
        </div>
    );
};



// ═══════════════════════════════════════════════════════════
// PAGINA PRINCIPALĂ
// ═══════════════════════════════════════════════════════════
const HomePage = () => {
    const navigate = useNavigate();

    // Hero carousel
    const [heroMovies, setHeroMovies] = useState([]);
    const [heroIndex, setHeroIndex] = useState(0);

    // Date rânduri
    const [popularMovies, setPopularMovies] = useState([]);
    const [topRatedMovies, setTopRatedMovies] = useState([]);
    const [actionMovies, setActionMovies] = useState([]);
    const [comedyMovies, setComedyMovies] = useState([]);
    const [horrorMovies, setHorrorMovies] = useState([]);
    const [forYouMovies, setForYouMovies] = useState([]);
    const [dailyPick, setDailyPick] = useState(null);

    // Date user
    const [userStats, setUserStats] = useState(null);
    const [watchlist, setWatchlist] = useState([]);
    const [watchedList, setWatchedList] = useState([]);

    // UI State
    const [isScrolled, setIsScrolled] = useState(false);
    const [scrollProgress, setScrollProgress] = useState(0);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [isSearchActive, setIsSearchActive] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [isSpinning, setIsSpinning] = useState(false);

    // Modal state
    const [selectedMovie, setSelectedMovie] = useState(null);
    
    const justOpenedModal = useRef(false);

    const user = JSON.parse(localStorage.getItem('user'));
    const isLoggedIn = !!user;

    // Seturi pentru lookup rapid (badges pe carduri)
    const watchedIds = useMemo(() => new Set(watchedList.map(m => m.tmdb_id || m.id)), [watchedList]);
    const watchlistIds = useMemo(() => new Set(watchlist.map(m => m.tmdb_id || m.id)), [watchlist]);

    // ═══════════════════════════════════════════════════════════
    // FETCH: Datele principale
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        // Hero carousel
        fetch('http://localhost:5000/api/popular')
            .then(res => res.json())
            .then(data => {
                const withBackdrop = data.filter(m => m.backdrop_path);
                setHeroMovies(withBackdrop.slice(0, 5));
            })
            .catch(err => console.error(err));

        // Rânduri
        fetch('http://localhost:5000/api/popular').then(r => r.json()).then(setPopularMovies);
        fetch('http://localhost:5000/api/top_rated').then(r => r.json()).then(data => {
            setTopRatedMovies(data);
            if (data && data.length > 0) setDailyPick(data[0]); // Filmul zilei = top rated #1
        });
        fetch('http://localhost:5000/api/genre/28').then(r => r.json()).then(setActionMovies);
        fetch('http://localhost:5000/api/genre/35').then(r => r.json()).then(setComedyMovies);
        fetch('http://localhost:5000/api/genre/27').then(r => r.json()).then(setHorrorMovies);

        // User data (dacă logat)
        if (user?.email) {
            fetch(`http://localhost:5000/api/stats/${user.email}`)
                .then(res => res.json())
                .then(data => {
                    setUserStats(data.stats);
                    setWatchlist(data.watchlist || []);
                    setWatchedList(data.watched_list || []);

                    // "Pentru Tine" — bazat pe gen favorit
                    const favGenre = data.stats?.favoriteGenre?.toLowerCase();
                    if (favGenre && GENRE_NAME_TO_ID[favGenre]) {
                        fetch(`http://localhost:5000/api/genre/${GENRE_NAME_TO_ID[favGenre]}`)
                            .then(r => r.json())
                            .then(setForYouMovies);
                    }
                })
                .catch(err => console.error(err));
        }
    }, []);

    // ═══════════════════════════════════════════════════════════
    // Auto-rotate carousel hero
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        if (heroMovies.length === 0) return;
        const interval = setInterval(() => {
            setHeroIndex(prev => (prev + 1) % heroMovies.length);
        }, 7000);
        return () => clearInterval(interval);
    }, [heroMovies]);

    // Scroll handler + progress bar
    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 50);
            const scrolled = window.scrollY;
            const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
            const progress = maxScroll > 0 ? (scrolled / maxScroll) * 100 : 0;
            setScrollProgress(progress);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Live clock
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    // Block scroll când modal e deschis
    useEffect(() => {
        document.body.style.overflow = selectedMovie ? 'hidden' : 'auto';
        return () => { document.body.style.overflow = 'auto'; };
    }, [selectedMovie]);

    // ═══════════════════════════════════════════════════════════
    // Greeting dinamic bazat pe oră
    // ═══════════════════════════════════════════════════════════
    const greeting = useMemo(() => {
        const hour = currentTime.getHours();
        if (hour < 6) return { text: 'Bună seara', emoji: '🌙' };
        if (hour < 12) return { text: 'Bună dimineața', emoji: '☀️' };
        if (hour < 18) return { text: 'Bună ziua', emoji: '🌤️' };
        return { text: 'Bună seara', emoji: '🌆' };
    }, [currentTime]);

    // ═══════════════════════════════════════════════════════════
    // Handlere
    // ═══════════════════════════════════════════════════════════
    const handleMovieClick = (movie) => {
        if (!movie) return;
        setSelectedMovie(movie);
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

    const handleAddToWatchlist = (movie) => {
        if (!isLoggedIn) return alert('Trebuie să fii logat!');
        fetch('http://localhost:5000/api/watchlist/add', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: user.email, movie })
        })
            .then(res => res.json())
            .then(() => {
                setWatchlist(prev => [...prev, movie]);
            });
    };

    const handleMarkWatched = (movie) => {
        if (!isLoggedIn) return alert('Trebuie să fii logat!');
        fetch('http://localhost:5000/api/watched/add', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: user.email, movie })
        })
            .then(res => res.json())
            .then(() => {
                setWatchedList(prev => [...prev, movie]);
                setWatchlist(prev => prev.filter(m => (m.tmdb_id || m.id) !== (movie.tmdb_id || movie.id)));
            });
    };

    const handleSearchSubmit = (e) => {
        if (e.key === 'Enter' && searchQuery.trim() !== '') {
            navigate(`/search?q=${searchQuery}`);
        }
    };

    // Wheel Spinner — alege random
    const handleRandomPick = () => {
        setIsSpinning(true);
        // Pool: watchlist dacă logat + have items, altfel popular
        let pool = [];
        if (isLoggedIn && watchlist.length > 0) {
            pool = watchlist;
        } else {
            pool = [...popularMovies, ...topRatedMovies].filter(m => m.poster_path);
        }
        if (pool.length === 0) {
            setIsSpinning(false);
            return alert('Nu există filme în pool! Adaugă câteva în watchlist.');
        }

        // Efect vizual de rotire timp de 1.5s
        setTimeout(() => {
            const random = pool[Math.floor(Math.random() * pool.length)];
            setIsSpinning(false);
            handleMovieClick(random);
        }, 1500);
    };

    const currentHero = heroMovies[heroIndex];
    const hasWatchlistRow = isLoggedIn && watchlist.length > 0;
    const hasWatchedRow = isLoggedIn && watchedList.length > 0;
    const lastWatched = watchedList.slice(-10).reverse();

    return (
        <div className="hp-page">

            {/* Scroll progress bar */}
            <div className="hp-scroll-progress" style={{ width: `${scrollProgress}%` }}></div>

            {/* Grain overlay */}
            <div className="hp-grain"></div>

            {/* ═════════════════ NAVBAR ═════════════════ */}
            <nav className={`dashboard-nav ${isScrolled ? 'scrolled' : ''}`}>
                <div className="nav-left">
                    <span className="nav-link" onClick={() => navigate('/categorii')}>Categorii</span>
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
                    <div className="hp-clock">
                        {currentTime.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                    <div className={`nav-search-container ${isSearchActive ? 'active' : ''}`}>
                        <svg className="search-icon" viewBox="0 0 24 24" onClick={() => setIsSearchActive(!isSearchActive)}>
                            <path d="M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z" />
                        </svg>
                        <input
                            type="text"
                            className="search-input"
                            placeholder="Caută titluri..."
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

            {/* ═════════════════ HERO CAROUSEL ═════════════════ */}
            <header className="hp-hero">
                {heroMovies.map((movie, idx) => (
                    <div
                        key={movie._id}
                        className={`hp-hero-slide ${idx === heroIndex ? 'active' : ''}`}
                        style={{ backgroundImage: `url(https://image.tmdb.org/t/p/original${movie.backdrop_path})` }}
                    ></div>
                ))}
                <div className="hp-hero-fade"></div>

                {currentHero && (
                    <div className="hp-hero-content" key={heroIndex}>
                        <div className="hp-hero-eyebrow">
                            <span className="hp-hero-eyebrow-dot"></span>
                            FEATURED {heroIndex + 1} / {heroMovies.length}
                        </div>
                        <h1 className="hp-hero-title">{currentHero.title || currentHero.name}</h1>
                        <div className="hp-hero-meta">
                            <span className="hp-hero-rating">⭐ {currentHero.vote_average?.toFixed(1)}</span>
                            <span className="hp-hero-year">{currentHero.release_date?.split('-')[0]}</span>
                            <span className="hp-hero-type">
                                {currentHero.type === 'tv' ? 'SERIAL' : 'FILM'}
                            </span>
                        </div>
                        <p className="hp-hero-overview">{currentHero.overview}</p>
                        <div className="hp-hero-actions">
                            <button className="hp-hero-btn primary" onClick={() => handleMovieClick(currentHero)}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M8 5v14l11-7z" />
                                </svg>
                                Vezi Trailer
                            </button>
                            {isLoggedIn && !watchlistIds.has(currentHero.tmdb_id) && !watchedIds.has(currentHero.tmdb_id) && (
                                <button
                                    className="hp-hero-btn secondary"
                                    onClick={() => handleAddToWatchlist(currentHero)}
                                >
                                    + Watchlist
                                </button>
                            )}
                            {watchlistIds.has(currentHero.tmdb_id) && (
                                <button className="hp-hero-btn secondary" disabled>
                                    ✓ În Watchlist
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* Dots indicator */}
                <div className="hp-hero-dots">
                    {heroMovies.map((_, idx) => (
                        <button
                            key={idx}
                            className={`hp-hero-dot ${idx === heroIndex ? 'active' : ''}`}
                            onClick={() => setHeroIndex(idx)}
                        ></button>
                    ))}
                </div>
            </header>

            {/* ═════════════════ GREETING & QUICK STATS ═════════════════ */}
            {isLoggedIn && (
                <section className="hp-greeting-section">
                    <div className="hp-greeting-wrap">
                        <div className="hp-greeting-left">
                            <div className="hp-greeting-emoji">{greeting.emoji}</div>
                            <div>
                                <div className="hp-greeting-text">
                                    {greeting.text}, <span className="hp-greeting-name">{user.name}</span>
                                </div>
                                <div className="hp-greeting-sub">
                                    Ce urmează să vizionezi azi?
                                </div>
                            </div>
                        </div>

                        {userStats && (
                            <div className="hp-quick-stats">
                                <div className="hp-quick-stat">
                                    <div className="hp-qs-value">{userStats.moviesWatched || 0}</div>
                                    <div className="hp-qs-label">Filme</div>
                                </div>
                                <div className="hp-qs-divider"></div>
                                <div className="hp-quick-stat">
                                    <div className="hp-qs-value">{userStats.totalHours || 0}h</div>
                                    <div className="hp-qs-label">Vizionate</div>
                                </div>
                                <div className="hp-qs-divider"></div>
                                <div className="hp-quick-stat">
                                    <div className="hp-qs-value hp-qs-level">{userStats.level?.split(' ')[1] || 'Începător'}</div>
                                    <div className="hp-qs-label">Nivel</div>
                                </div>
                                <button className="hp-qs-goto" onClick={() => navigate('/mystats')}>
                                    Statistici →
                                </button>
                            </div>
                        )}
                    </div>
                </section>
            )}

            {/* ═════════════════ RÂNDURILE CU FILME ═════════════════ */}
            <div className="hp-rows-container">

                {/* Continuă de unde ai rămas (watchlist) */}
                {hasWatchlistRow && (
                    <MovieRow
                        title="Continuă de unde ai rămas"
                        icon="📌"
                        movies={watchlist}
                        onMovieClick={handleMovieClick}
                        watchedIds={watchedIds}
                        watchlistIds={watchlistIds}
                        onAddToWatchlist={handleAddToWatchlist}
                        onMarkWatched={handleMarkWatched}
                        isLoggedIn={isLoggedIn}
                    />
                )}

                {/* Ultimele vizionări */}
                {hasWatchedRow && (
                    <MovieRow
                        title="Ultimele tale vizionări"
                        icon="🎬"
                        movies={lastWatched}
                        onMovieClick={handleMovieClick}
                        watchedIds={watchedIds}
                        watchlistIds={watchlistIds}
                        onAddToWatchlist={handleAddToWatchlist}
                        onMarkWatched={handleMarkWatched}
                        isLoggedIn={isLoggedIn}
                    />
                )}

                {/* Pentru Tine — bazat pe genul favorit */}
                {forYouMovies.length > 0 && (
                    <MovieRow
                        title={`Pentru Tine ${userStats?.favoriteGenre ? `• ${userStats.favoriteGenre}` : ''}`}
                        icon="💜"
                        movies={forYouMovies}
                        onMovieClick={handleMovieClick}
                        watchedIds={watchedIds}
                        watchlistIds={watchlistIds}
                        onAddToWatchlist={handleAddToWatchlist}
                        onMarkWatched={handleMarkWatched}
                        isLoggedIn={isLoggedIn}
                    />
                )}

                {/* Popular */}
                <MovieRow
                    title="Populare acum"
                    icon="🔥"
                    movies={popularMovies}
                    onMovieClick={handleMovieClick}
                    watchedIds={watchedIds}
                    watchlistIds={watchlistIds}
                    onAddToWatchlist={handleAddToWatchlist}
                    onMarkWatched={handleMarkWatched}
                    isLoggedIn={isLoggedIn}
                />

                {/* ══════ DAILY PICK ══════ */}
                {dailyPick && (
                    <section className="hp-daily-pick" onClick={() => handleMovieClick(dailyPick)}>
                        <div
                            className="hp-daily-bg"
                            style={{ backgroundImage: `url(https://image.tmdb.org/t/p/original${dailyPick.backdrop_path})` }}
                        ></div>
                        <div className="hp-daily-fade"></div>
                        <div className="hp-daily-content">
                            <div className="hp-daily-badge">
                                <span className="hp-daily-badge-pulse"></span>
                                FILMUL ZILEI
                            </div>
                            <h2 className="hp-daily-title">{dailyPick.title || dailyPick.name}</h2>
                            <div className="hp-daily-meta">
                                <span>⭐ {dailyPick.vote_average?.toFixed(1)}</span>
                                <span>•</span>
                                <span>{dailyPick.release_date?.split('-')[0]}</span>
                            </div>
                            <p className="hp-daily-overview">{dailyPick.overview}</p>
                            <button className="hp-daily-btn">
                                Vezi Trailer ▶
                            </button>
                        </div>
                        <img
                            className="hp-daily-poster"
                            src={`https://image.tmdb.org/t/p/w500${dailyPick.poster_path}`}
                            alt=""
                        />
                    </section>
                )}

                {/* Restul rândurilor */}
                <MovieRow
                    title="Top Rated Forever"
                    icon="👑"
                    movies={topRatedMovies}
                    onMovieClick={handleMovieClick}
                    watchedIds={watchedIds}
                    watchlistIds={watchlistIds}
                    onAddToWatchlist={handleAddToWatchlist}
                    onMarkWatched={handleMarkWatched}
                    isLoggedIn={isLoggedIn}
                />

                <MovieRow
                    title="Action Thrillers"
                    icon="💥"
                    movies={actionMovies}
                    onMovieClick={handleMovieClick}
                    watchedIds={watchedIds}
                    watchlistIds={watchlistIds}
                    onAddToWatchlist={handleAddToWatchlist}
                    onMarkWatched={handleMarkWatched}
                    isLoggedIn={isLoggedIn}
                />

                <MovieRow
                    title="Pentru Râs"
                    icon="😂"
                    movies={comedyMovies}
                    onMovieClick={handleMovieClick}
                    watchedIds={watchedIds}
                    watchlistIds={watchlistIds}
                    onAddToWatchlist={handleAddToWatchlist}
                    onMarkWatched={handleMarkWatched}
                    isLoggedIn={isLoggedIn}
                />

                <MovieRow
                    title="Horror Night"
                    icon="👻"
                    movies={horrorMovies}
                    onMovieClick={handleMovieClick}
                    watchedIds={watchedIds}
                    watchlistIds={watchlistIds}
                    onAddToWatchlist={handleAddToWatchlist}
                    onMarkWatched={handleMarkWatched}
                    isLoggedIn={isLoggedIn}
                />
            </div>

            {/* ═════════════════ WHEEL SPINNER FAB ═════════════════ */}
            <button
                className={`hp-wheel-fab ${isSpinning ? 'spinning' : ''}`}
                onClick={handleRandomPick}
                title="Alege pentru mine"
                disabled={isSpinning}
            >
                <div className="hp-wheel-inner">
                    🎲
                </div>
                <div className="hp-wheel-ring"></div>
            </button>

            {/* ═════════════════ FOOTER ═════════════════ */}
            <footer className="hp-footer">
                <div className="hp-footer-content">
                    <div className="hp-footer-brand">
                        <div className="hp-footer-logo">CINELOUNGE</div>
                        <p className="hp-footer-tagline">
                            Locul unde filmele prind viață.
                        </p>
                    </div>

                    <div className="hp-footer-links">
                        <div className="hp-footer-col">
                            <h5>Explorează</h5>
                            <span onClick={() => navigate('/categorii')}>Categorii</span>
                            <span onClick={() => navigate('/forum')}>Forum</span>
                            <span onClick={() => navigate('/mystats')}>MyStats</span>
                        </div>
                        <div className="hp-footer-col">
                            <h5>Cont</h5>
                            <span onClick={() => navigate('/profile')}>Profilul Meu</span>
                            <span onClick={() => navigate('/mystats')}>Realizări</span>
                        </div>
                        <div className="hp-footer-col">
                            <h5>Despre</h5>
                            <span>TMDB API</span>
                            <span>Licență</span>
                        </div>
                    </div>
                </div>
                <div className="hp-footer-bottom">
                    © {new Date().getFullYear()} CineLounge · Proiect de Licență
                </div>
            </footer>

            {/* ═════════════════ MODAL TRAILER ═════════════════ */}
            {selectedMovie && (
    <MovieModal
        movie={selectedMovie}
        onClose={() => setSelectedMovie(null)}
        isLoggedIn={isLoggedIn}
        onAddToWatchlist={handleAddToWatchlist}
        onMarkWatched={handleMarkWatched}
        isInWatchlist={watchlistIds.has(selectedMovie.tmdb_id)}
        isWatched={watchedIds.has(selectedMovie.tmdb_id)}
    />
)}
        </div>
    );
};

export default HomePage;
