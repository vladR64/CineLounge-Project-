import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import './HomePage.css';
import './NewsPage.css';

// ═══════════════════════════════════════════════════════════
// Helper: Timestamp relativ (premium)
// ═══════════════════════════════════════════════════════════
const timeAgo = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const seconds = Math.floor((new Date() - date) / 1000);

    if (seconds < 60) return 'chiar acum';
    if (seconds < 3600) {
        const m = Math.floor(seconds / 60);
        return `acum ${m} ${m === 1 ? 'minut' : 'minute'}`;
    }
    if (seconds < 86400) {
        const h = Math.floor(seconds / 3600);
        return `acum ${h} ${h === 1 ? 'oră' : 'ore'}`;
    }
    if (seconds < 604800) {
        const d = Math.floor(seconds / 86400);
        return `acum ${d} ${d === 1 ? 'zi' : 'zile'}`;
    }
    return date.toLocaleDateString('ro-RO');
};

// Verifică dacă o știre e "Breaking" (< 1h)
const isBreaking = (dateStr) => {
    if (!dateStr) return false;
    const date = new Date(dateStr);
    const hours = (new Date() - date) / 3600000;
    return hours < 1;
};

// Skeleton loader placeholder
const SkeletonCard = () => (
    <div className="news-skeleton">
        <div className="news-skel-img"></div>
        <div className="news-skel-content">
            <div className="news-skel-line short"></div>
            <div className="news-skel-line"></div>
            <div className="news-skel-line"></div>
            <div className="news-skel-line half"></div>
        </div>
    </div>
);

const NewsPage = () => {
    const navigate = useNavigate();

    const [articles, setArticles] = useState([]);
    const [featured, setFeatured] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingFeatured, setLoadingFeatured] = useState(true);
    const [category, setCategory] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [displayLimit, setDisplayLimit] = useState(12);
    const [savedArticles, setSavedArticles] = useState([]);
    const [activeFeaturedIdx, setActiveFeaturedIdx] = useState(0);
    const [shareMenuOpen, setShareMenuOpen] = useState(null);
    const [copiedUrl, setCopiedUrl] = useState(null);
    const [toast, setToast] = useState(null);
    const [newsletterEmail, setNewsletterEmail] = useState('');
    const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);
    const [isScrolled, setIsScrolled] = useState(false);
    const [cacheInfo, setCacheInfo] = useState(null);
    const [hasFallback, setHasFallback] = useState(false);

    const user = JSON.parse(localStorage.getItem('user')) || {};

    const categories = [
        { id: 'all',         name: 'Toate',       icon: '🌐' },
        { id: 'movies',      name: 'Filme',       icon: '🎬' },
        { id: 'tv',          name: 'Seriale',     icon: '📺' },
        { id: 'celebrities', name: 'Celebrități', icon: '⭐' },
        { id: 'trailers',    name: 'Trailere',    icon: '🎞️' },
    ];

    // ═══════════════════════════════════════════════════════════
    // Load saved articles din localStorage
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        const saved = JSON.parse(localStorage.getItem('savedNews') || '[]');
        setSavedArticles(saved);

        const subscribed = localStorage.getItem('newsletterSubscribed') === 'true';
        setNewsletterSubscribed(subscribed);
    }, []);

    // Debounce search
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
        return () => clearTimeout(t);
    }, [searchQuery]);

    // Scroll listener
    useEffect(() => {
        const handleScroll = () => setIsScrolled(window.scrollY > 50);
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Close share menu on outside click
    useEffect(() => {
        const handler = () => setShareMenuOpen(null);
        document.addEventListener('click', handler);
        return () => document.removeEventListener('click', handler);
    }, []);

    // ═══════════════════════════════════════════════════════════
    // Fetch featured (hero carousel)
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        setLoadingFeatured(true);
        fetch('http://localhost:5000/api/news/featured')
            .then(res => res.json())
            .then(data => {
                setFeatured(data.featured || []);
                setLoadingFeatured(false);
                if (data.fallback) setHasFallback(true);
            })
            .catch(err => {
                console.error(err);
                setLoadingFeatured(false);
            });
    }, []);

    // Auto-rotate featured hero la 8s
    useEffect(() => {
        if (featured.length <= 1) return;
        const interval = setInterval(() => {
            setActiveFeaturedIdx(prev => (prev + 1) % Math.min(featured.length, 5));
        }, 8000);
        return () => clearInterval(interval);
    }, [featured]);

    // ═══════════════════════════════════════════════════════════
    // Fetch articles bazat pe category + search
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        setLoading(true);
        setDisplayLimit(12);

        let url = 'http://localhost:5000/api/news';
        const params = new URLSearchParams();
        if (debouncedSearch) params.append('search', debouncedSearch);
        else if (category !== 'all') params.append('category', category);

        if (params.toString()) url += `?${params.toString()}`;

        fetch(url)
            .then(res => res.json())
            .then(data => {
                setArticles(data.articles || []);
                setLoading(false);
                setCacheInfo({
                    cached: data.cached,
                    cachedAt: data.cached_at,
                    stale: data.stale,
                    fallback: data.fallback,
                });
                if (data.fallback) setHasFallback(true);
            })
            .catch(err => {
                console.error(err);
                setLoading(false);
            });
    }, [category, debouncedSearch]);

    // ═══════════════════════════════════════════════════════════
    // Toast helper
    // ═══════════════════════════════════════════════════════════
    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    // ═══════════════════════════════════════════════════════════
    // Handlere
    // ═══════════════════════════════════════════════════════════
    const toggleSave = (article, e) => {
        if (e) e.stopPropagation();
        const saved = JSON.parse(localStorage.getItem('savedNews') || '[]');
        const existsIdx = saved.findIndex(s => s.url === article.url);

        let updated;
        if (existsIdx >= 0) {
            updated = saved.filter((_, i) => i !== existsIdx);
            showToast('Scos din salvate');
        } else {
            updated = [...saved, {
                url: article.url,
                title: article.title,
                image: article.image,
                source: article.source,
                publishedAt: article.publishedAt,
                savedAt: new Date().toISOString(),
            }];
            showToast('Salvat pentru mai târziu! 🔖');
        }
        localStorage.setItem('savedNews', JSON.stringify(updated));
        setSavedArticles(updated);
    };

    const isSaved = (url) => savedArticles.some(s => s.url === url);

    const handleShare = (article, platform, e) => {
        if (e) e.stopPropagation();
        const text = `Am citit pe CineLounge: "${article.title}"`;
        const url = article.url;

        if (platform === 'twitter') {
            window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank');
        } else if (platform === 'facebook') {
            window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank');
        } else if (platform === 'copy') {
            navigator.clipboard.writeText(url);
            setCopiedUrl(url);
            setTimeout(() => setCopiedUrl(null), 2000);
            showToast('Link copiat!');
        }
        setShareMenuOpen(null);
    };

    const handleArticleClick = (article) => {
        if (article.url && article.url !== '#') {
            window.open(article.url, '_blank', 'noopener,noreferrer');
        }
    };

    const handleNewsletterSubmit = (e) => {
        e.preventDefault();
        if (!newsletterEmail.trim() || !newsletterEmail.includes('@')) {
            showToast('Email invalid!', 'error');
            return;
        }
        localStorage.setItem('newsletterSubscribed', 'true');
        localStorage.setItem('newsletterEmail', newsletterEmail);
        setNewsletterSubscribed(true);
        showToast('Te-ai abonat cu succes! 📧', 'success');
        setNewsletterEmail('');
    };

    const handleRefresh = () => {
        setLoading(true);
        fetch(`http://localhost:5000/api/news?category=${category}&refresh=true`)
            .then(res => res.json())
            .then(data => {
                setArticles(data.articles || []);
                setLoading(false);
                showToast('Știri actualizate! ⚡');
            })
            .catch(err => {
                console.error(err);
                setLoading(false);
                showToast('Eroare la actualizare', 'error');
            });
    };

    // Filtered articles based on search (client-side fallback)
    const visibleArticles = useMemo(() => {
        return articles.slice(0, displayLimit);
    }, [articles, displayLimit]);

    const currentHero = featured[activeFeaturedIdx];

    // ═══════════════════════════════════════════════════════════
    // RENDER
    // ═══════════════════════════════════════════════════════════
    return (
        <div className="news-page">

            <div className="news-grain"></div>

            {/* Toast */}
            {toast && (
                <div className={`news-toast news-toast-${toast.type}`}>
                    <span>{toast.type === 'success' ? '✓' : toast.type === 'error' ? '✕' : 'ℹ'}</span>
                    {toast.message}
                </div>
            )}

            {/* ═════════════════ NAVBAR ═════════════════ */}
            <nav className={`dashboard-nav ${isScrolled ? 'scrolled' : ''}`}>
                <div className="nav-left">
                    <span className="nav-link" onClick={() => navigate('/home')}>Home</span>
                    <span className="nav-link" onClick={() => navigate('/categorii')}>Categorii</span>
                    <span className="nav-link" onClick={() => navigate('/forum')}>Forum</span>
                    <span className="nav-link active" style={{ color: '#d580ff', fontWeight: 'bold' }}>News</span>
                    <span className="nav-link" onClick={() => navigate('/pentru-tine')}>Pentru Tine</span>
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

            {/* ═════════════════ HERO BREAKING NEWS ═════════════════ */}
            <header className="news-hero">
                {loadingFeatured ? (
                    <div className="news-hero-loading">
                        <div className="news-spinner"></div>
                    </div>
                ) : currentHero ? (
                    <>
                        {featured.slice(0, 5).map((art, idx) => (
                            <div
                                key={idx}
                                className={`news-hero-slide ${idx === activeFeaturedIdx ? 'active' : ''}`}
                                style={{ backgroundImage: `url(${art.image})` }}
                            ></div>
                        ))}
                        <div className="news-hero-fade"></div>

                        <div className="news-hero-content">
                            <div className="news-hero-badge">
                                <span className="news-live-dot"></span>
                                BREAKING NEWS
                            </div>
                            <div className="news-hero-source">
                                <span className="news-source-tag">{currentHero.source}</span>
                                <span className="news-hero-time">{timeAgo(currentHero.publishedAt)}</span>
                            </div>
                            <h1 className="news-hero-title">{currentHero.title}</h1>
                            {currentHero.description && (
                                <p className="news-hero-desc">{currentHero.description}</p>
                            )}
                            <div className="news-hero-actions">
                                <button
                                    className="news-btn-primary"
                                    onClick={() => handleArticleClick(currentHero)}
                                >
                                    Citește articolul
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M14,3V5H17.59L7.76,14.83L9.17,16.24L19,6.41V10H21V3M19,19H5V5H12V3H5C3.89,3 3,3.89 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V12H19V19Z" />
                                    </svg>
                                </button>
                                <button
                                    className={`news-btn-secondary ${isSaved(currentHero.url) ? 'saved' : ''}`}
                                    onClick={(e) => toggleSave(currentHero, e)}
                                >
                                    {isSaved(currentHero.url) ? '✓ Salvat' : '🔖 Salvează'}
                                </button>
                            </div>

                            {featured.length > 1 && (
                                <div className="news-hero-dots">
                                    {featured.slice(0, 5).map((_, idx) => (
                                        <button
                                            key={idx}
                                            className={`news-hero-dot ${idx === activeFeaturedIdx ? 'active' : ''}`}
                                            onClick={() => setActiveFeaturedIdx(idx)}
                                        ></button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="news-hero-empty">
                        <div className="news-hero-fade"></div>
                        <div className="news-hero-content">
                            <h1 className="news-hero-title">Lumea Cinematografică</h1>
                            <p className="news-hero-desc">
                                Cele mai fierbinți știri din film, TV și industria entertainment.
                            </p>
                        </div>
                    </div>
                )}
            </header>

            {/* ═════════════════ CONTROLS ═════════════════ */}
            <div className="news-controls">
                <div className="news-controls-inner">
                    {/* Search */}
                    <div className="news-search-wrap">
                        <svg className="news-search-icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z" />
                        </svg>
                        <input
                            type="text"
                            className="news-search-input"
                            placeholder="Caută știri (ex: Nolan, Dune, Marvel...)"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        {searchQuery && (
                            <button className="news-search-clear" onClick={() => setSearchQuery('')}>✕</button>
                        )}
                    </div>

                    {/* Categories pills */}
                    <div className="news-cats">
                        {categories.map(cat => (
                            <button
                                key={cat.id}
                                className={`news-cat ${category === cat.id && !debouncedSearch ? 'active' : ''}`}
                                onClick={() => {
                                    setCategory(cat.id);
                                    setSearchQuery('');
                                }}
                                disabled={!!debouncedSearch}
                            >
                                <span>{cat.icon}</span>
                                <span>{cat.name}</span>
                            </button>
                        ))}
                    </div>

                    {/* Refresh + saved count */}
                    <div className="news-actions">
                        {savedArticles.length > 0 && (
                            <div className="news-saved-count">
                                🔖 {savedArticles.length} salvate
                            </div>
                        )}
                        <button className="news-refresh" onClick={handleRefresh} title="Actualizează știri">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M17.65,6.35C16.2,4.9 14.21,4 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20C15.73,20 18.84,17.45 19.73,14H17.65C16.83,16.33 14.61,18 12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6C13.66,6 15.14,6.69 16.22,7.78L13,11H20V4L17.65,6.35Z" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Cache info banner */}
                {cacheInfo && (cacheInfo.fallback || cacheInfo.stale) && (
                    <div className="news-cache-banner">
                        {cacheInfo.fallback && '⚠️ NewsAPI nu răspunde momentan. Afișăm conținut din baza de date.'}
                        {cacheInfo.stale && '⏱️ Afișăm știri din cache. Apasă refresh pentru actualizare.'}
                    </div>
                )}
            </div>

            {/* ═════════════════ MAIN LAYOUT ═════════════════ */}
            <div className="news-main">
                {/* ═════════ ARTICLES GRID ═════════ */}
                <section className="news-section">
                    {debouncedSearch && (
                        <div className="news-section-head">
                            <h2 className="news-section-title">
                                🔍 Rezultate pentru: <em>"{debouncedSearch}"</em>
                            </h2>
                            <span className="news-result-count">
                                {articles.length} articole
                            </span>
                        </div>
                    )}

                    {loading ? (
                        <div className="news-grid">
                            {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
                        </div>
                    ) : articles.length === 0 ? (
                        <div className="news-empty">
                            <div className="news-empty-icon">📰</div>
                            <h3>Nu am găsit știri</h3>
                            <p>
                                {debouncedSearch
                                    ? `Nimic pentru "${debouncedSearch}". Încearcă alte cuvinte cheie.`
                                    : 'Categoria asta e liniștită momentan.'}
                            </p>
                            {debouncedSearch && (
                                <button className="news-btn-primary" onClick={() => setSearchQuery('')}>
                                    Șterge căutarea
                                </button>
                            )}
                        </div>
                    ) : (
                        <>
                            <div className="news-grid">
                                {visibleArticles.map((article, idx) => {
                                    const breaking = isBreaking(article.publishedAt);
                                    const saved = isSaved(article.url);

                                    return (
                                        <article
                                            key={`${article.url}-${idx}`}
                                            className="news-card"
                                            onClick={() => handleArticleClick(article)}
                                            style={{ animationDelay: `${idx * 0.05}s` }}
                                        >
                                            <div className="news-card-media">
                                                <img
                                                    src={article.image}
                                                    alt={article.title}
                                                    loading="lazy"
                                                    onError={(e) => {
                                                        e.target.style.display = 'none';
                                                    }}
                                                />
                                                {breaking && (
                                                    <div className="news-breaking-badge">
                                                        <span className="news-live-dot"></span>
                                                        BREAKING
                                                    </div>
                                                )}
                                                <button
                                                    className={`news-save-btn ${saved ? 'saved' : ''}`}
                                                    onClick={(e) => toggleSave(article, e)}
                                                    title={saved ? 'Scoate din salvate' : 'Salvează'}
                                                >
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                                        {saved ? (
                                                            <path d="M17,3H7A2,2 0 0,0 5,5V21L12,18L19,21V5C19,3.89 18.1,3 17,3Z" />
                                                        ) : (
                                                            <path d="M17,18L12,15.82L7,18V5H17M17,3H7A2,2 0 0,0 5,5V21L12,18L19,21V5C19,3.89 18.1,3 17,3Z" />
                                                        )}
                                                    </svg>
                                                </button>
                                            </div>

                                            <div className="news-card-body">
                                                <div className="news-card-meta">
                                                    <span className="news-source-chip">{article.source}</span>
                                                    <span className="news-card-time">{timeAgo(article.publishedAt)}</span>
                                                </div>

                                                <h3 className="news-card-title">{article.title}</h3>

                                                {article.description && (
                                                    <p className="news-card-desc">
                                                        {article.description.length > 140
                                                            ? article.description.substring(0, 140) + '...'
                                                            : article.description}
                                                    </p>
                                                )}

                                                <div className="news-card-footer">
                                                    {article.author && (
                                                        <span className="news-author">
                                                            ✍️ {article.author.substring(0, 30)}
                                                        </span>
                                                    )}

                                                    <div className="news-card-actions">
                                                        <button
                                                            className="news-action-btn"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setShareMenuOpen(shareMenuOpen === idx ? null : idx);
                                                            }}
                                                            title="Distribuie"
                                                        >
                                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                                                <path d="M18,16.08C17.24,16.08 16.56,16.38 16.04,16.85L8.91,12.7C8.96,12.47 9,12.24 9,12C9,11.76 8.96,11.53 8.91,11.3L15.96,7.19C16.5,7.69 17.21,8 18,8A3,3 0 0,0 21,5A3,3 0 0,0 18,2A3,3 0 0,0 15,5C15,5.24 15.04,5.47 15.09,5.7L8.04,9.81C7.5,9.31 6.79,9 6,9A3,3 0 0,0 3,12A3,3 0 0,0 6,15C6.79,15 7.5,14.69 8.04,14.19L15.16,18.34C15.11,18.55 15.08,18.77 15.08,19C15.08,20.61 16.39,21.91 18,21.91C19.61,21.91 20.92,20.61 20.92,19A2.92,2.92 0 0,0 18,16.08Z" />
                                                            </svg>
                                                        </button>
                                                        {shareMenuOpen === idx && (
                                                            <div
                                                                className="news-share-menu"
                                                                onClick={(e) => e.stopPropagation()}
                                                            >
                                                                <button onClick={(e) => handleShare(article, 'twitter', e)}>
                                                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                                                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                                                    </svg>
                                                                    Twitter
                                                                </button>
                                                                <button onClick={(e) => handleShare(article, 'facebook', e)}>
                                                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                                                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                                                                    </svg>
                                                                    Facebook
                                                                </button>
                                                                <button onClick={(e) => handleShare(article, 'copy', e)}>
                                                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                                                        {copiedUrl === article.url ? (
                                                                            <path d="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z"/>
                                                                        ) : (
                                                                            <path d="M16,1H4C2.9,1 2,1.9 2,3V17H4V3H16V1M19,5H8C6.9,5 6,5.9 6,7V21C6,22.1 6.9,23 8,23H19C20.1,23 21,22.1 21,21V7C21,5.9 20.1,5 19,5M19,21H8V7H19V21Z"/>
                                                                        )}
                                                                    </svg>
                                                                    {copiedUrl === article.url ? 'Copiat!' : 'Copy'}
                                                                </button>
                                                            </div>
                                                        )}

                                                        <button
                                                            className="news-action-btn primary"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleArticleClick(article);
                                                            }}
                                                            title="Citește"
                                                        >
                                                            Citește
                                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                                                                <path d="M4,11V13H16L10.5,18.5L11.92,19.92L19.84,12L11.92,4.08L10.5,5.5L16,11H4Z" />
                                                            </svg>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>

                            {/* Load More */}
                            {articles.length > displayLimit && (
                                <div className="news-loadmore-wrap">
                                    <button
                                        className="news-btn-loadmore"
                                        onClick={() => setDisplayLimit(prev => prev + 12)}
                                    >
                                        Încarcă mai multe
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                            <path d="M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z" />
                                        </svg>
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </section>

                {/* ═════════ NEWSLETTER SIGNUP ═════════ */}
                <section className="news-newsletter">
                    <div className="news-newsletter-card">
                        <div className="news-newsletter-icon">📧</div>
                        <h2 className="news-newsletter-title">
                            Primește știrile <em>direct pe email</em>
                        </h2>
                        <p className="news-newsletter-desc">
                            Newsletter săptămânal cu cele mai importante știri din industrie. Fără spam.
                        </p>

                        {newsletterSubscribed ? (
                            <div className="news-newsletter-success">
                                ✓ Ești abonat! Verifică inbox-ul săptămânal.
                            </div>
                        ) : (
                            <form className="news-newsletter-form" onSubmit={handleNewsletterSubmit}>
                                <input
                                    type="email"
                                    className="news-newsletter-input"
                                    placeholder="emailul.tau@exemplu.com"
                                    value={newsletterEmail}
                                    onChange={(e) => setNewsletterEmail(e.target.value)}
                                    required
                                />
                                <button type="submit" className="news-btn-primary">
                                    Abonează-mă
                                </button>
                            </form>
                        )}

                        <div className="news-newsletter-trust">
                            🔒 Datele tale sunt în siguranță · 📬 Un email pe săptămână · ✨ Te poți dezabona oricând
                        </div>
                    </div>
                </section>
            </div>

        </div>
    );
};

export default NewsPage;
