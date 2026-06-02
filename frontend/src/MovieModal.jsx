import React, { useEffect, useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import './MovieModal.css';

// ═══════════════════════════════════════════════════════════
// COMPONENT: Circular Rating (IMDB-style)
// ═══════════════════════════════════════════════════════════
const CircularRating = ({ value, size = 60 }) => {
    const percentage = (value / 10) * 100;
    const radius = (size - 8) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;

    const color = value >= 7.5 ? '#43a047' : value >= 5.5 ? '#fdd835' : value >= 4 ? '#fb8c00' : '#e53935';

    return (
        <div className="mm-circular-rating" style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                <circle
                    cx={size / 2} cy={size / 2} r={radius}
                    fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="4"
                />
                <circle
                    cx={size / 2} cy={size / 2} r={radius}
                    fill="none" stroke={color} strokeWidth="4"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                    style={{ transition: 'stroke-dashoffset 1.5s cubic-bezier(0.25, 0.8, 0.25, 1)' }}
                />
            </svg>
            <div className="mm-circular-value">
                <span className="mm-circular-num">{value?.toFixed(1) || '—'}</span>
                <span className="mm-circular-max">/10</span>
            </div>
        </div>
    );
};

// ═══════════════════════════════════════════════════════════
// COMPONENT: Skeleton loader pentru cast cards
// ═══════════════════════════════════════════════════════════
const CastSkeleton = () => (
    <>
        {[...Array(6)].map((_, i) => (
            <div key={i} className="mm-actor-skeleton">
                <div className="mm-skeleton-circle"></div>
                <div className="mm-skeleton-line short"></div>
                <div className="mm-skeleton-line"></div>
            </div>
        ))}
    </>
);

// ═══════════════════════════════════════════════════════════
// MODAL PRINCIPAL
// ═══════════════════════════════════════════════════════════
const MovieModal = ({
    movie,
    onClose,
    isLoggedIn,
    onAddToWatchlist,
    onMarkWatched,
    isInWatchlist,
    isWatched,
}) => {
    const [trailerKey, setTrailerKey] = useState(null);
    const [extraDetails, setExtraDetails] = useState(null);
    const [similarMovies, setSimilarMovies] = useState([]);
    const [loadingDetails, setLoadingDetails] = useState(true);
    const [loadingSimilar, setLoadingSimilar] = useState(true);
    const [copiedLink, setCopiedLink] = useState(false);
    const [showAllCast, setShowAllCast] = useState(false);

    const justOpenedRef = useRef(false);

    // Just-opened guard pentru prevenirea ghost click
    useEffect(() => {
        justOpenedRef.current = true;
        const t = setTimeout(() => { justOpenedRef.current = false; }, 400);
        return () => clearTimeout(t);
    }, [movie]);

    // Block body scroll cât modalul e deschis
    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = 'auto'; };
    }, []);

    // ESC key to close
    useEffect(() => {
        const handleEsc = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [onClose]);

    // Fetch trailer + details + similar
    useEffect(() => {
        if (!movie?.tmdb_id) return;

        setLoadingDetails(true);
        setLoadingSimilar(true);
        setTrailerKey(null);
        setExtraDetails(null);
        setSimilarMovies([]);

        const type = movie.type || 'movie';

        // Trailer
        fetch(`http://localhost:5000/api/trailer/${movie.tmdb_id}`)
            .then(res => res.json())
            .then(data => { if (data.trailer_key) setTrailerKey(data.trailer_key); })
            .catch(err => console.error(err));

        // Details (cast, genres, runtime, etc.)
        fetch(`http://localhost:5000/api/details/${movie.tmdb_id}/${type}`)
            .then(res => res.json())
            .then(data => {
                setExtraDetails(data);
                setLoadingDetails(false);
            })
            .catch(err => { console.error(err); setLoadingDetails(false); });

        // Similar — folosim primul genre_id pentru filme asemănătoare
        if (movie.genre_ids && movie.genre_ids.length > 0) {
            fetch(`http://localhost:5000/api/genre/${movie.genre_ids[0]}`)
                .then(res => res.json())
                .then(data => {
                    // Excludem filmul curent
                    const filtered = (data || []).filter(m => m.tmdb_id !== movie.tmdb_id).slice(0, 8);
                    setSimilarMovies(filtered);
                    setLoadingSimilar(false);
                })
                .catch(err => { console.error(err); setLoadingSimilar(false); });
        } else {
            setLoadingSimilar(false);
        }
    }, [movie]);

    const handleOverlayClick = (e) => {
        if (justOpenedRef.current) return;
        if (e.target === e.currentTarget) onClose();
    };

    const handleShare = (platform) => {
        const title = movie.title || movie.name;
        const text = `Am găsit "${title}" pe CineLounge! 🎬`;
        const url = window.location.href;

        if (platform === 'twitter') {
            window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank');
        } else if (platform === 'facebook') {
            window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank');
        } else if (platform === 'copy') {
            navigator.clipboard.writeText(`${text} ${url}`);
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 2000);
        }
    };

    // Extragem director din crew (dacă vine de la backend)
    const director = useMemo(() => {
        if (!extraDetails?.crew) return null;
        return extraDetails.crew.find(person => person.job === 'Director');
    }, [extraDetails]);

    if (!movie) return null;

    const year = movie.release_date?.split('-')[0];
    const title = movie.title || movie.name;
    const isSeries = movie.type === 'tv';
    const displayedCast = showAllCast ? extraDetails?.cast || [] : (extraDetails?.cast || []).slice(0, 8);

    return createPortal(
        <div className="mm-overlay" onClick={handleOverlayClick}>
            <div className="mm-modal" onClick={(e) => e.stopPropagation()}>

                {/* Close button flotant */}
                <button className="mm-close" onClick={onClose} aria-label="Close">
                    <svg viewBox="0 0 24 24" width="20" height="20">
                        <path fill="currentColor" d="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z"/>
                    </svg>
                </button>

                {/* ═══════ HERO SECTION (Trailer + Backdrop) ═══════ */}
                <div className="mm-hero">
                    {trailerKey ? (
                        <div className="mm-trailer">
                            <iframe
                                src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=0&rel=0&modestbranding=1`}
                                title="Trailer"
                                allow="autoplay; encrypted-media"
                                allowFullScreen
                            ></iframe>
                        </div>
                    ) : (
                        <div className="mm-no-trailer">
                            <div
                                className="mm-no-trailer-bg"
                                style={{
                                    backgroundImage: movie.backdrop_path
                                        ? `url(https://image.tmdb.org/t/p/original${movie.backdrop_path})`
                                        : `url(https://image.tmdb.org/t/p/w500${movie.poster_path})`
                                }}
                            ></div>
                            <div className="mm-no-trailer-fade"></div>
                            <div className="mm-no-trailer-content">
                                <div className="mm-no-trailer-icon">🎬</div>
                                <div className="mm-no-trailer-text">
                                    Trailer indisponibil momentan
                                </div>
                            </div>
                        </div>
                    )}
                    <div className="mm-hero-gradient"></div>
                </div>

                {/* ═══════ MAIN CONTENT ═══════ */}
                <div className="mm-content">

                    {/* Title Bar */}
                    <div className="mm-title-bar">
                        <div className="mm-title-left">
                            <div className="mm-tags-row">
                                <span className={`mm-type-tag ${isSeries ? 'series' : 'movie'}`}>
                                    {isSeries ? '📺 SERIAL' : '🎬 FILM'}
                                </span>
                                {year && <span className="mm-year-tag">{year}</span>}
                                {extraDetails?.runtime && (
                                    <span className="mm-runtime-tag">
                                        ⏱ {Math.floor(extraDetails.runtime / 60)}h {extraDetails.runtime % 60}m
                                    </span>
                                )}
                                {isWatched && <span className="mm-status-tag watched">✓ Deja vizionat</span>}
                                {isInWatchlist && !isWatched && <span className="mm-status-tag listed">👁 În watchlist</span>}
                            </div>
                            <h1 className="mm-title">{title}</h1>
                            {extraDetails?.tagline && (
                                <p className="mm-tagline">"{extraDetails.tagline}"</p>
                            )}
                        </div>

                        {movie.vote_average > 0 && (
                            <div className="mm-rating-container">
                                <CircularRating value={movie.vote_average} size={72} />
                                <div className="mm-votes-count">
                                    {movie.vote_count ? `${(movie.vote_count / 1000).toFixed(1)}k voturi` : ''}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Genres */}
                    {extraDetails?.genres && extraDetails.genres.length > 0 && (
                        <div className="mm-genres">
                            {extraDetails.genres.map((g, i) => (
                                <span key={i} className="mm-genre-pill">{g}</span>
                            ))}
                        </div>
                    )}

                    {/* Actions Bar */}
                    <div className="mm-actions">
                        {isLoggedIn && (
                            <>
                                {!isWatched && (
                                    <button className="mm-btn mm-btn-primary" onClick={() => onMarkWatched?.(movie)}>
                                        <svg viewBox="0 0 24 24" width="18" height="18">
                                            <path fill="currentColor" d="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z"/>
                                        </svg>
                                        L-am văzut
                                    </button>
                                )}
                                {!isWatched && !isInWatchlist && (
                                    <button className="mm-btn mm-btn-secondary" onClick={() => onAddToWatchlist?.(movie)}>
                                        <svg viewBox="0 0 24 24" width="18" height="18">
                                            <path fill="currentColor" d="M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z"/>
                                        </svg>
                                        Adaugă în watchlist
                                    </button>
                                )}
                            </>
                        )}

                        {/* Share buttons */}
                        <div className="mm-share">
                            <span className="mm-share-label">Distribuie:</span>
                            <button
                                className="mm-share-btn twitter"
                                onClick={() => handleShare('twitter')}
                                title="Distribuie pe Twitter"
                            >
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                </svg>
                            </button>
                            <button
                                className="mm-share-btn facebook"
                                onClick={() => handleShare('facebook')}
                                title="Distribuie pe Facebook"
                            >
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                                </svg>
                            </button>
                            <button
                                className={`mm-share-btn copy ${copiedLink ? 'copied' : ''}`}
                                onClick={() => handleShare('copy')}
                                title="Copiază link"
                            >
                                {copiedLink ? (
                                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                        <path d="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z"/>
                                    </svg>
                                ) : (
                                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                        <path d="M16,1H4C2.9,1 2,1.9 2,3V17H4V3H16V1M19,5H8C6.9,5 6,5.9 6,7V21C6,22.1 6.9,23 8,23H19C20.1,23 21,22.1 21,21V7C21,5.9 20.1,5 19,5M19,21H8V7H19V21Z"/>
                                    </svg>
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Overview */}
                    <div className="mm-section">
                        <h3 className="mm-section-title">Despre</h3>
                        <p className="mm-overview">
                            {movie.overview || 'Nu există descriere disponibilă pentru acest titlu.'}
                        </p>

                        {/* Director chip */}
                        {director && (
                            <div className="mm-director">
                                <span className="mm-director-label">Regizor:</span>
                                <span className="mm-director-name">{director.name}</span>
                            </div>
                        )}
                    </div>

                    {/* Cast section */}
                    <div className="mm-section">
                        <div className="mm-section-header">
                            <h3 className="mm-section-title">Distribuție</h3>
                            {extraDetails?.cast && extraDetails.cast.length > 8 && (
                                <button
                                    className="mm-toggle-cast"
                                    onClick={() => setShowAllCast(!showAllCast)}
                                >
                                    {showAllCast ? 'Mai puțin' : `Vezi toți (${extraDetails.cast.length})`}
                                </button>
                            )}
                        </div>
                        <div className="mm-cast-grid">
                            {loadingDetails ? (
                                <CastSkeleton />
                            ) : displayedCast.length > 0 ? (
                                displayedCast.map(actor => (
                                    <div key={actor.id} className="mm-actor">
                                        <div className="mm-actor-img-wrap">
                                            {actor.profile_path ? (
                                                <img
                                                    src={`https://image.tmdb.org/t/p/w200${actor.profile_path}`}
                                                    alt={actor.name}
                                                    loading="lazy"
                                                />
                                            ) : (
                                                <div className="mm-actor-placeholder">
                                                    {actor.name?.charAt(0) || '?'}
                                                </div>
                                            )}
                                        </div>
                                        <div className="mm-actor-name">{actor.name}</div>
                                        {actor.character && (
                                            <div className="mm-actor-character">{actor.character}</div>
                                        )}
                                    </div>
                                ))
                            ) : (
                                <p className="mm-empty-section">Nu există informații despre distribuție.</p>
                            )}
                        </div>
                    </div>

                    {/* Similar Movies */}
                    {(loadingSimilar || similarMovies.length > 0) && (
                        <div className="mm-section">
                            <h3 className="mm-section-title">Ți-ar mai putea plăcea</h3>
                            <div className="mm-similar-grid">
                                {loadingSimilar ? (
                                    [...Array(6)].map((_, i) => (
                                        <div key={i} className="mm-similar-skeleton"></div>
                                    ))
                                ) : (
                                    similarMovies.map(m => (
                                        <div
                                            key={m._id}
                                            className="mm-similar-card"
                                            onClick={() => {
                                                // Reopen modal cu noul film
                                                onClose();
                                                setTimeout(() => {
                                                    window.dispatchEvent(new CustomEvent('openMovieModal', { detail: m }));
                                                }, 100);
                                            }}
                                        >
                                            <img
                                                src={`https://image.tmdb.org/t/p/w300${m.poster_path}`}
                                                alt={m.title || m.name}
                                                loading="lazy"
                                            />
                                            <div className="mm-similar-overlay">
                                                {m.vote_average > 0 && (
                                                    <div className="mm-similar-rating">
                                                        ⭐ {m.vote_average.toFixed(1)}
                                                    </div>
                                                )}
                                                <div className="mm-similar-title">{m.title || m.name}</div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>,
        document.body
    );
};

export default MovieModal;
