import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import './HomePage.css';
import './CineSwipe.css';

const GENRES = [
    { id: 'Action', label: 'Acțiune', icon: '💥' },
    { id: 'Comedy', label: 'Comedie', icon: '😂' },
    { id: 'Drama', label: 'Dramă', icon: '🎭' },
    { id: 'Horror', label: 'Horror', icon: '👻' },
    { id: 'Science Fiction', label: 'Sci-Fi', icon: '🚀' },
    { id: 'Romance', label: 'Romantic', icon: '💕' },
    { id: 'Thriller', label: 'Thriller', icon: '🔪' },
    { id: 'Animation', label: 'Animație', icon: '🎨' },
];

const CineSwipe = () => {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user')) || {};

    // Faze: 'setup' | 'swipe' | 'result'
    const [phase, setPhase] = useState('setup');

    // Setup choices
    const [contentType, setContentType] = useState('all');
    const [genre, setGenre] = useState('');
    const [source, setSource] = useState('popular');

    // Deck & swipe state
    const [deck, setDeck] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [shortlist, setShortlist] = useState([]);
    const [loading, setLoading] = useState(false);
    const [stats, setStats] = useState({ liked: 0, skipped: 0, seen: 0 });
    const [flipped, setFlipped] = useState(false);

    // Drag state
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [exitDirection, setExitDirection] = useState(null);
    const dragStart = useRef({ x: 0, y: 0 });
    const cardRef = useRef(null);

    // Result state
    const [winner, setWinner] = useState(null);
    const [isSpinning, setIsSpinning] = useState(false);
    const [decideMode, setDecideMode] = useState(null); // 'roulette' | 'bestmatch'
    const [toast, setToast] = useState(null);

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 2500);
    };

    // ═══════════════════════════════════════════════════════════
    // Auth check
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        if (!user.email) navigate('/login');
    }, []);

    // ═══════════════════════════════════════════════════════════
    // Load deck
    // ═══════════════════════════════════════════════════════════
    const startSwiping = () => {
        setLoading(true);
        const params = new URLSearchParams({
            type: contentType,
            source: source,
            limit: 20,
        });
        if (genre) params.append('genre', genre);
        if (user.email) params.append('email', user.email);

        fetch(`http://localhost:5000/api/cineswipe/deck?${params}`)
            .then(res => res.json())
            .then(data => {
                if (!data.deck || data.deck.length === 0) {
                    showToast('Nu am găsit filme cu aceste filtre 😢', 'error');
                    setLoading(false);
                    return;
                }
                setDeck(data.deck);
                setCurrentIndex(0);
                setShortlist([]);
                setStats({ liked: 0, skipped: 0, seen: 0 });
                setPhase('swipe');
                setLoading(false);
            })
            .catch(err => {
                console.error(err);
                showToast('Eroare la încărcare', 'error');
                setLoading(false);
            });
    };

    // ═══════════════════════════════════════════════════════════
    // Swipe decisions
    // ═══════════════════════════════════════════════════════════
    const handleDecision = useCallback((decision) => {
        if (exitDirection) return; // deja în animație
        const movie = deck[currentIndex];
        if (!movie) return;

        setExitDirection(decision);
        setFlipped(false);

        if (decision === 'like') {
            setShortlist(prev => [...prev, movie]);
            setStats(prev => ({ ...prev, liked: prev.liked + 1 }));
            // Adaugă în watchlist
            if (user.email) {
                fetch('http://localhost:5000/api/watchlist/add', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: user.email, movie }),
                }).catch(() => {});
            }
        } else if (decision === 'seen') {
            setStats(prev => ({ ...prev, seen: prev.seen + 1 }));
            if (user.email) {
                fetch('http://localhost:5000/api/watched/add', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: user.email, movie }),
                }).catch(() => {});
            }
        } else {
            setStats(prev => ({ ...prev, skipped: prev.skipped + 1 }));
        }

        // După animație, trecem la următorul
        setTimeout(() => {
            const nextIndex = currentIndex + 1;
            setExitDirection(null);
            setDragOffset({ x: 0, y: 0 });

            if (nextIndex >= deck.length) {
                // Gata deck-ul → result
                finishSwiping();
            } else {
                setCurrentIndex(nextIndex);
            }
        }, 350);
    }, [currentIndex, deck, exitDirection, user.email]);

    const finishSwiping = () => {
        setPhase('result');
    };

    // ═══════════════════════════════════════════════════════════
    // Drag handlers
    // ═══════════════════════════════════════════════════════════
    const handleDragStart = (clientX, clientY) => {
        if (exitDirection) return;
        setIsDragging(true);
        dragStart.current = { x: clientX, y: clientY };
    };

    const handleDragMove = (clientX, clientY) => {
        if (!isDragging) return;
        setDragOffset({
            x: clientX - dragStart.current.x,
            y: clientY - dragStart.current.y,
        });
    };

    const handleDragEnd = () => {
        if (!isDragging) return;
        setIsDragging(false);

        const { x, y } = dragOffset;
        const threshold = 120;

        if (x > threshold) {
            handleDecision('like');
        } else if (x < -threshold) {
            handleDecision('skip');
        } else if (y < -threshold) {
            handleDecision('seen');
        } else {
            // Revine la centru
            setDragOffset({ x: 0, y: 0 });
        }
    };

    // Mouse events
    const onMouseDown = (e) => handleDragStart(e.clientX, e.clientY);
    useEffect(() => {
        const onMouseMove = (e) => handleDragMove(e.clientX, e.clientY);
        const onMouseUp = () => handleDragEnd();
        if (isDragging) {
            window.addEventListener('mousemove', onMouseMove);
            window.addEventListener('mouseup', onMouseUp);
        }
        return () => {
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
        };
    }, [isDragging, dragOffset]);

    // Touch events
    const onTouchStart = (e) => {
        const t = e.touches[0];
        handleDragStart(t.clientX, t.clientY);
    };
    const onTouchMove = (e) => {
        const t = e.touches[0];
        handleDragMove(t.clientX, t.clientY);
    };
    const onTouchEnd = () => handleDragEnd();

    // ═══════════════════════════════════════════════════════════
    // Keyboard support
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        if (phase !== 'swipe') return;
        const handler = (e) => {
            if (e.key === 'ArrowRight') handleDecision('like');
            else if (e.key === 'ArrowLeft') handleDecision('skip');
            else if (e.key === 'ArrowUp') handleDecision('seen');
            else if (e.key === ' ') { e.preventDefault(); setFlipped(f => !f); }
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [phase, handleDecision]);

    // ═══════════════════════════════════════════════════════════
    // Final decision
    // ═══════════════════════════════════════════════════════════
    const decideByRoulette = () => {
        if (shortlist.length === 0) return;
        setDecideMode('roulette');
        setIsSpinning(true);
        setWinner(null);

        let spins = 0;
        const maxSpins = 20 + Math.floor(Math.random() * 10);
        const interval = setInterval(() => {
            setWinner(shortlist[spins % shortlist.length]);
            spins++;
            if (spins >= maxSpins) {
                clearInterval(interval);
                const finalWinner = shortlist[Math.floor(Math.random() * shortlist.length)];
                setWinner(finalWinner);
                setIsSpinning(false);
            }
        }, 100);
    };

    const decideByBestMatch = () => {
        if (shortlist.length === 0) return;
        setDecideMode('bestmatch');
        // Sortăm după match_percent (dacă există) sau vote_average
        const sorted = [...shortlist].sort((a, b) => {
            if (a.match_percent != null && b.match_percent != null) {
                return b.match_percent - a.match_percent;
            }
            return (b.vote_average || 0) - (a.vote_average || 0);
        });
        setWinner(sorted[0]);
    };

    const resetGame = () => {
        setPhase('setup');
        setDeck([]);
        setShortlist([]);
        setWinner(null);
        setDecideMode(null);
        setCurrentIndex(0);
    };

    const openMovie = (movie) => {
        window.dispatchEvent(new CustomEvent('openMovieModal', { detail: movie }));
    };

    // ═══════════════════════════════════════════════════════════
    // Card style calculation (drag rotation)
    // ═══════════════════════════════════════════════════════════
    const getCardStyle = () => {
        if (exitDirection) {
            const exitX = exitDirection === 'like' ? 1000 : exitDirection === 'skip' ? -1000 : 0;
            const exitY = exitDirection === 'seen' ? -1000 : 0;
            const rot = exitDirection === 'like' ? 30 : exitDirection === 'skip' ? -30 : 0;
            return {
                transform: `translate(${exitX}px, ${exitY}px) rotate(${rot}deg)`,
                transition: 'transform 0.35s cubic-bezier(0.25, 0.8, 0.25, 1)',
                opacity: 0,
            };
        }
        const rotation = dragOffset.x * 0.08;
        return {
            transform: `translate(${dragOffset.x}px, ${dragOffset.y}px) rotate(${rotation}deg)`,
            transition: isDragging ? 'none' : 'transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)',
        };
    };

    // Indicator opacity based on drag
    const likeOpacity = Math.max(0, Math.min(1, dragOffset.x / 120));
    const skipOpacity = Math.max(0, Math.min(1, -dragOffset.x / 120));
    const seenOpacity = Math.max(0, Math.min(1, -dragOffset.y / 120));

    const currentMovie = deck[currentIndex];
    const nextMovies = deck.slice(currentIndex + 1, currentIndex + 4);

    // ═══════════════════════════════════════════════════════════
    // RENDER
    // ═══════════════════════════════════════════════════════════
    return (
        <div className="cs-page">
            <div className="cs-grain"></div>

            {toast && (
                <div className={`cs-toast cs-toast-${toast.type}`}>
                    <span>{toast.type === 'success' ? '✓' : '✕'}</span>
                    {toast.msg}
                </div>
            )}

            {/* NAVBAR */}
            <nav className="dashboard-nav scrolled">
                <div className="nav-left">
                    <span className="nav-link" onClick={() => navigate('/home')}>Home</span>
                    <span className="nav-link" onClick={() => navigate('/categorii')}>Categorii</span>
                    <span className="nav-link" onClick={() => navigate('/forum')}>Forum</span>
                    <span className="nav-link" onClick={() => navigate('/news')}>News</span>
                    <span className="nav-link" onClick={() => navigate('/pentru-tine')}>Pentru Tine</span>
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

            {/* ═════════════════ FAZA 1: SETUP ═════════════════ */}
            {phase === 'setup' && (
                <div className="cs-setup">
                    <div className="cs-setup-header">
                        <div className="cs-logo-icon">🎴</div>
                        <h1 className="cs-title">Cine<em>Swipe</em></h1>
                        <p className="cs-subtitle">
                            Nu știi ce să vezi diseară? Lasă-ne să te ajutăm să decizi.
                            Glisează prin filme și îți găsim alegerea perfectă! 🍿
                        </p>
                    </div>

                    <div className="cs-setup-section">
                        <h3 className="cs-setup-label">1. Ce vrei să vezi?</h3>
                        <div className="cs-options-row">
                            <button
                                className={`cs-option ${contentType === 'all' ? 'active' : ''}`}
                                onClick={() => setContentType('all')}
                            >
                                <span className="cs-option-icon">🎬</span>
                                <span>Orice</span>
                            </button>
                            <button
                                className={`cs-option ${contentType === 'movie' ? 'active' : ''}`}
                                onClick={() => setContentType('movie')}
                            >
                                <span className="cs-option-icon">🍿</span>
                                <span>Film</span>
                            </button>
                            <button
                                className={`cs-option ${contentType === 'tv' ? 'active' : ''}`}
                                onClick={() => setContentType('tv')}
                            >
                                <span className="cs-option-icon">📺</span>
                                <span>Serial</span>
                            </button>
                        </div>
                    </div>

                    <div className="cs-setup-section">
                        <h3 className="cs-setup-label">2. Ce gen ai chef? <span className="cs-optional">(opțional)</span></h3>
                        <div className="cs-genres-grid">
                            <button
                                className={`cs-genre ${genre === '' ? 'active' : ''}`}
                                onClick={() => setGenre('')}
                            >
                                <span>🎲</span>
                                <span>Surprinde-mă</span>
                            </button>
                            {GENRES.map(g => (
                                <button
                                    key={g.id}
                                    className={`cs-genre ${genre === g.id ? 'active' : ''}`}
                                    onClick={() => setGenre(g.id)}
                                >
                                    <span>{g.icon}</span>
                                    <span>{g.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="cs-setup-section">
                        <h3 className="cs-setup-label">3. De unde alegem?</h3>
                        <div className="cs-options-row">
                            <button
                                className={`cs-option wide ${source === 'popular' ? 'active' : ''}`}
                                onClick={() => setSource('popular')}
                            >
                                <span className="cs-option-icon">🔥</span>
                                <span>Populare</span>
                                <span className="cs-option-desc">Cele mai apreciate filme</span>
                            </button>
                            <button
                                className={`cs-option wide ${source === 'recommended' ? 'active' : ''}`}
                                onClick={() => setSource('recommended')}
                            >
                                <span className="cs-option-icon">🎯</span>
                                <span>Pentru mine</span>
                                <span className="cs-option-desc">Bazat pe gusturile tale</span>
                            </button>
                            <button
                                className={`cs-option wide ${source === 'random' ? 'active' : ''}`}
                                onClick={() => setSource('random')}
                            >
                                <span className="cs-option-icon">🎲</span>
                                <span>Random</span>
                                <span className="cs-option-desc">Surprize totale</span>
                            </button>
                        </div>
                    </div>

                    <button className="cs-start-btn" onClick={startSwiping} disabled={loading}>
                        {loading ? 'Se pregătește...' : '🎬 Începe să Glisezi'}
                    </button>
                </div>
            )}

            {/* ═════════════════ FAZA 2: SWIPE ═════════════════ */}
            {phase === 'swipe' && currentMovie && (
                <div className="cs-swipe">
                    {/* Progress + stats */}
                    <div className="cs-swipe-header">
                        <button className="cs-back-btn" onClick={resetGame}>← Înapoi</button>
                        <div className="cs-progress">
                            <span className="cs-progress-text">
                                {currentIndex + 1} / {deck.length}
                            </span>
                            <div className="cs-progress-bar">
                                <div
                                    className="cs-progress-fill"
                                    style={{ width: `${((currentIndex + 1) / deck.length) * 100}%` }}
                                ></div>
                            </div>
                        </div>
                        <div className="cs-likes-count">
                            ❤️ {shortlist.length}
                        </div>
                    </div>

                    {/* Card stack */}
                    <div className="cs-card-area">
                        {/* Next cards (background stack) */}
                        {nextMovies.map((movie, idx) => (
                            <div
                                key={movie._id}
                                className="cs-card cs-card-bg"
                                style={{
                                    transform: `scale(${1 - (idx + 1) * 0.05}) translateY(${(idx + 1) * 18}px)`,
                                    zIndex: 5 - idx,
                                    opacity: 1 - (idx + 1) * 0.25,
                                }}
                            >
                                <img
                                    src={`https://image.tmdb.org/t/p/w780${movie.backdrop_path}`}
                                    alt=""
                                    draggable="false"
                                />
                            </div>
                        ))}

                        {/* Current card (draggable) */}
                        <div
                            ref={cardRef}
                            className={`cs-card cs-card-active ${flipped ? 'flipped' : ''}`}
                            style={{ ...getCardStyle(), zIndex: 10 }}
                            onMouseDown={onMouseDown}
                            onTouchStart={onTouchStart}
                            onTouchMove={onTouchMove}
                            onTouchEnd={onTouchEnd}
                        >
                            {/* Drag indicators */}
                            <div className="cs-indicator cs-indicator-like" style={{ opacity: likeOpacity }}>
                                ❤️ ÎMI PLACE
                            </div>
                            <div className="cs-indicator cs-indicator-skip" style={{ opacity: skipOpacity }}>
                                ✕ NU ACUM
                            </div>
                            <div className="cs-indicator cs-indicator-seen" style={{ opacity: seenOpacity }}>
                                ⭐ VĂZUT
                            </div>

                            {/* Front */}
                            <div className="cs-card-front">
                                <img
                                    src={`https://image.tmdb.org/t/p/w780${currentMovie.backdrop_path}`}
                                    alt={currentMovie.title}
                                    draggable="false"
                                    className="cs-card-img"
                                />
                                <div className="cs-card-gradient"></div>

                                {currentMovie.match_percent != null && (
                                    <div className="cs-match-badge">
                                        🎯 {currentMovie.match_percent}% potrivire
                                    </div>
                                )}

                                <div className="cs-card-poster-wrap">
                                    <img
                                        src={`https://image.tmdb.org/t/p/w200${currentMovie.poster_path}`}
                                        alt=""
                                        draggable="false"
                                        className="cs-card-poster"
                                    />
                                </div>

                                <div className="cs-card-info">
                                    <h2 className="cs-card-title">{currentMovie.title}</h2>
                                    <div className="cs-card-meta">
                                        <span className="cs-card-rating">⭐ {currentMovie.vote_average?.toFixed(1)}</span>
                                        <span>{currentMovie.release_date?.split('-')[0]}</span>
                                        <span className="cs-card-type">
                                            {currentMovie.type === 'tv' ? '📺 Serial' : '🎬 Film'}
                                        </span>
                                    </div>
                                    <button
                                        className="cs-flip-btn"
                                        onClick={(e) => { e.stopPropagation(); setFlipped(true); }}
                                    >
                                        ℹ️ Vezi sinopsis
                                    </button>
                                </div>
                            </div>

                            {/* Back (flipped) */}
                            <div className="cs-card-back">
                                <h2 className="cs-card-title">{currentMovie.title}</h2>
                                <div className="cs-card-meta" style={{ marginBottom: '15px' }}>
                                    <span className="cs-card-rating">⭐ {currentMovie.vote_average?.toFixed(1)}</span>
                                    <span>{currentMovie.release_date?.split('-')[0]}</span>
                                </div>
                                <p className="cs-card-overview">
                                    {currentMovie.overview || 'Nu există descriere disponibilă pentru acest titlu.'}
                                </p>
                                {currentMovie.matched_genres?.length > 0 && (
                                    <div className="cs-card-genres">
                                        {currentMovie.matched_genres.slice(0, 3).map(g => (
                                            <span key={g} className="cs-genre-tag">{g}</span>
                                        ))}
                                    </div>
                                )}
                                <button
                                    className="cs-flip-btn"
                                    onClick={(e) => { e.stopPropagation(); setFlipped(false); }}
                                >
                                    ← Înapoi la poster
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Action buttons */}
                    <div className="cs-actions">
                        <button
                            className="cs-action cs-action-skip"
                            onClick={() => handleDecision('skip')}
                            title="Nu acum (←)"
                        >
                            <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
                                <path d="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z" />
                            </svg>
                        </button>
                        <button
                            className="cs-action cs-action-seen"
                            onClick={() => handleDecision('seen')}
                            title="Văzut deja (↑)"
                        >
                            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                <path d="M12,17.27L18.18,21L16.54,13.97L22,9.24L14.81,8.62L12,2L9.19,8.62L2,9.24L7.45,13.97L5.82,21L12,17.27Z" />
                            </svg>
                        </button>
                        <button
                            className="cs-action cs-action-info"
                            onClick={() => setFlipped(f => !f)}
                            title="Detalii (space)"
                        >
                            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                <path d="M11,9H13V7H11M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M11,17H13V11H11V17Z" />
                            </svg>
                        </button>
                        <button
                            className="cs-action cs-action-like"
                            onClick={() => handleDecision('like')}
                            title="Îmi place (→)"
                        >
                            <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
                                <path d="M12,21.35L10.55,20.03C5.4,15.36 2,12.27 2,8.5C2,5.41 4.42,3 7.5,3C9.24,3 10.91,3.81 12,5.08C13.09,3.81 14.76,3 16.5,3C19.58,3 22,5.41 22,8.5C22,12.27 18.6,15.36 13.45,20.03L12,21.35Z" />
                            </svg>
                        </button>
                    </div>

                    {/* Hint + finish early */}
                    <div className="cs-hint">
                        Glisează cardul sau folosește butoanele · 
                        {shortlist.length > 0 && (
                            <button className="cs-finish-early" onClick={finishSwiping}>
                                Gata, alege din {shortlist.length} favorite →
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* ═════════════════ FAZA 3: RESULT ═════════════════ */}
            {phase === 'result' && (
                <div className="cs-result">
                    {shortlist.length === 0 ? (
                        <div className="cs-no-likes">
                            <div className="cs-no-likes-icon">🤔</div>
                            <h2>Nu ai ales niciun film</h2>
                            <p>Se pare că niciunul nu te-a convins. Hai să încercăm din nou!</p>
                            <button className="cs-start-btn" onClick={resetGame}>
                                🔄 Încearcă din nou
                            </button>
                        </div>
                    ) : !winner ? (
                        <div className="cs-decide">
                            <div className="cs-decide-header">
                                <h1 className="cs-title">Ai <em>{shortlist.length}</em> favorite! 🎉</h1>
                                <p className="cs-subtitle">
                                    Acum hai să alegem UNUL pentru diseară. Cum vrei să decidem?
                                </p>
                            </div>

                            <div className="cs-decide-options">
                                <button className="cs-decide-card" onClick={decideByRoulette}>
                                    <div className="cs-decide-icon">🎰</div>
                                    <h3>Ruleta Norocului</h3>
                                    <p>Lasă soarta să aleagă! Animație de ruletă care se oprește pe un câștigător aleator.</p>
                                </button>
                                {shortlist.some(m => m.match_percent != null) && (
                                    <button className="cs-decide-card" onClick={decideByBestMatch}>
                                        <div className="cs-decide-icon">🎯</div>
                                        <h3>Cea Mai Bună Potrivire</h3>
                                        <p>Algoritmul alege filmul cu cel mai mare scor de potrivire cu gusturile tale.</p>
                                    </button>
                                )}
                                <button className="cs-decide-card" onClick={decideByBestMatch}>
                                    <div className="cs-decide-icon">⭐</div>
                                    <h3>Cel Mai Apreciat</h3>
                                    <p>Filmul cu cel mai mare rating din lista ta de favorite.</p>
                                </button>
                            </div>

                            {/* Shortlist preview */}
                            <div className="cs-shortlist">
                                <h4 className="cs-shortlist-title">Favoritele tale:</h4>
                                <div className="cs-shortlist-row">
                                    {shortlist.map((m, i) => (
                                        <div key={i} className="cs-shortlist-item" onClick={() => openMovie(m)}>
                                            <img src={`https://image.tmdb.org/t/p/w200${m.poster_path}`} alt={m.title} />
                                            <span>{m.title}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="cs-winner">
                            <div className={`cs-winner-label ${isSpinning ? 'spinning' : ''}`}>
                                {isSpinning ? '🎰 Se alege...' : '🏆 Alegerea ta pentru diseară'}
                            </div>

                            <div className={`cs-winner-card ${isSpinning ? 'spinning' : 'revealed'}`}>
                                <img
                                    src={`https://image.tmdb.org/t/p/w780${winner.backdrop_path}`}
                                    alt={winner.title}
                                    className="cs-winner-img"
                                />
                                <div className="cs-winner-gradient"></div>
                                <img
                                    src={`https://image.tmdb.org/t/p/w200${winner.poster_path}`}
                                    alt=""
                                    className="cs-winner-poster"
                                />
                                <div className="cs-winner-info">
                                    <h1 className="cs-winner-title">{winner.title}</h1>
                                    <div className="cs-winner-meta">
                                        <span className="cs-card-rating">⭐ {winner.vote_average?.toFixed(1)}</span>
                                        <span>{winner.release_date?.split('-')[0]}</span>
                                        {winner.match_percent != null && (
                                            <span className="cs-winner-match">🎯 {winner.match_percent}%</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {!isSpinning && (
                                <>
                                    <p className="cs-winner-overview">{winner.overview?.substring(0, 180)}...</p>
                                    <div className="cs-winner-actions">
                                        <button className="cs-winner-btn primary" onClick={() => openMovie(winner)}>
                                            🎬 Vezi detalii & trailer
                                        </button>
                                        <button className="cs-winner-btn" onClick={() => { setWinner(null); setDecideMode(null); }}>
                                            🔄 Alege altfel
                                        </button>
                                        <button className="cs-winner-btn ghost" onClick={resetGame}>
                                            Joc nou
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default CineSwipe;
