import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import './ForumPage.css';
import './HomePage.css';
import './ForumEnhanced.css';

// ═══════════════════════════════════════════════════════════
// Helper: Timestamp relativ ("acum 5 minute")
// ═══════════════════════════════════════════════════════════
const timeAgo = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const seconds = Math.floor((new Date() - date) / 1000);

    if (seconds < 60) return 'chiar acum';
    if (seconds < 3600) {
        const min = Math.floor(seconds / 60);
        return `acum ${min} ${min === 1 ? 'minut' : 'minute'}`;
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

const categoryMeta = {
    'General':    { color: '#9c27b0', icon: '💬', desc: 'Discuții libere despre film' },
    'Recenzii':   { color: '#46d369', icon: '⭐', desc: 'Recenzii personale' },
    'Teorii':     { color: '#e50914', icon: '🔍', desc: 'Teorii și interpretări' },
    'Recomandări':{ color: '#ff9800', icon: '🎯', desc: 'Ce să vedem?' },
    'News':       { color: '#2196f3', icon: '📰', desc: 'Știri din industrie' },
};

const getCategoryColor = (cat) => categoryMeta[cat]?.color || '#9c27b0';
const getCategoryIcon = (cat) => categoryMeta[cat]?.icon || '💬';

// ═══════════════════════════════════════════════════════════
// PAGINA PRINCIPALĂ FORUM
// ═══════════════════════════════════════════════════════════
const ForumPage = () => {
    const navigate = useNavigate();

    // State listă
    const [topics, setTopics] = useState([]);
    const [categoryFilter, setCategoryFilter] = useState('Toate');
    const [sortBy, setSortBy] = useState('newest');
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [viewMode, setViewMode] = useState('list'); // 'list' | 'grid'
    const [loading, setLoading] = useState(true);

    // Modal creare topic
    const [showModal, setShowModal] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newContent, setNewContent] = useState('');
    const [newCategory, setNewCategory] = useState('General');
    const [movieQuery, setMovieQuery] = useState('');
    const [movieResults, setMovieResults] = useState([]);
    const [selectedMovie, setSelectedMovie] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const categories = ['Toate', 'General', 'Recenzii', 'Teorii', 'Recomandări', 'News'];
    const user = JSON.parse(localStorage.getItem('user'));

    // ═══════════════════════════════════════════════════════════
    // Fetch topics
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        loadTopics();
    }, [categoryFilter, sortBy, debouncedSearch]);

    // Debounce search
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(searchQuery), 300);
        return () => clearTimeout(t);
    }, [searchQuery]);

    // Modal: search film (debounced)
    useEffect(() => {
        if (movieQuery.length > 2) {
            const t = setTimeout(() => {
                fetch(`http://localhost:5000/api/search?q=${movieQuery}`)
                    .then(res => res.json())
                    .then(data => setMovieResults(data))
                    .catch(err => console.error(err));
            }, 300);
            return () => clearTimeout(t);
        } else {
            setMovieResults([]);
        }
    }, [movieQuery]);

    // Block scroll când modal deschis
    useEffect(() => {
        document.body.style.overflow = showModal ? 'hidden' : 'auto';
        return () => { document.body.style.overflow = 'auto'; };
    }, [showModal]);

    const loadTopics = () => {
        setLoading(true);
        let url = `http://localhost:5000/api/forum/topics?sort=${sortBy}`;
        if (categoryFilter !== 'Toate') url += `&category=${categoryFilter}`;
        if (debouncedSearch) url += `&search=${debouncedSearch}`;

        fetch(url)
            .then(res => res.json())
            .then(data => {
                setTopics(data || []);
                setLoading(false);
            })
            .catch(err => { console.error(err); setLoading(false); });
    };

    // ═══════════════════════════════════════════════════════════
    // CALCULE: Stats, Trending, Category Counts
    // ═══════════════════════════════════════════════════════════
    const stats = useMemo(() => {
        const totalTopics = topics.length;
        const totalComments = topics.reduce((sum, t) => sum + (t.comments_count || 0), 0);
        const activeAuthors = new Set(topics.map(t => t.author)).size;
        const topicsToday = topics.filter(t => {
            const created = new Date(t.created_at);
            const today = new Date();
            return created.toDateString() === today.toDateString();
        }).length;

        return { totalTopics, totalComments, activeAuthors, topicsToday };
    }, [topics]);

    const trendingTopics = useMemo(() => {
        // Sortăm după trending score (comments * 2 + likes)
        return [...topics]
            .sort((a, b) => {
                const scoreA = (a.comments_count || 0) * 2 + (a.likes_count || (a.likes?.length || 0));
                const scoreB = (b.comments_count || 0) * 2 + (b.likes_count || (b.likes?.length || 0));
                return scoreB - scoreA;
            })
            .slice(0, 3);
    }, [topics]);

    const categoryCounts = useMemo(() => {
        const counts = { 'Toate': topics.length };
        topics.forEach(t => {
            counts[t.category] = (counts[t.category] || 0) + 1;
        });
        return counts;
    }, [topics]);

    const topAuthors = useMemo(() => {
        const authorCounts = {};
        topics.forEach(t => {
            authorCounts[t.author] = (authorCounts[t.author] || 0) + 1;
        });
        return Object.entries(authorCounts)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 5)
            .map(([name, count]) => ({ name, count }));
    }, [topics]);

    // ═══════════════════════════════════════════════════════════
    // Handlere modal creare
    // ═══════════════════════════════════════════════════════════
    const handleCreateTopic = async () => {
        if (!newTitle.trim() || !newContent.trim()) {
            alert('Te rugăm să completezi titlul și conținutul!');
            return;
        }
        if (!user) {
            alert('Trebuie să fii logat!');
            return;
        }

        setIsSubmitting(true);

        const payload = {
            title: newTitle,
            content: newContent,
            category: newCategory,
            author: user.name,
            movie_ref: selectedMovie ? {
                title: selectedMovie.title,
                poster: selectedMovie.poster_path,
                tmdb_id: selectedMovie.tmdb_id,
            } : null,
        };

        try {
            const res = await fetch('http://localhost:5000/api/forum/topics', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (res.ok) {
                setNewTitle('');
                setNewContent('');
                setNewCategory('General');
                setSelectedMovie(null);
                setMovieQuery('');
                setShowModal(false);
                loadTopics();
            } else {
                alert('Eroare la creare');
            }
        } catch (err) {
            console.error(err);
            alert('Serverul nu răspunde');
        }
        setIsSubmitting(false);
    };

    // ═══════════════════════════════════════════════════════════
    // Render helper: Topic Card
    // ═══════════════════════════════════════════════════════════
    const renderTopicCard = (topic, isTrending = false, rank = null) => {
        const meta = categoryMeta[topic.category] || categoryMeta['General'];
        const contentPreview = (topic.content || '').substring(0, 150) + ((topic.content || '').length > 150 ? '...' : '');

        return (
            <div
                key={topic._id}
                className={`fe-topic-card ${isTrending ? 'trending' : ''} ${viewMode === 'grid' ? 'grid' : ''}`}
                onClick={() => navigate(`/forum/topic/${topic._id}`)}
                style={{ '--cat-color': meta.color }}
            >
                {isTrending && rank && (
                    <div className="fe-trending-rank">
                        <span className="fe-rank-num">{rank}</span>
                        <span className="fe-rank-label">🔥 HOT</span>
                    </div>
                )}

                <div className="fe-card-header">
                    <div className="fe-cat-chip" style={{ background: `${meta.color}22`, borderColor: `${meta.color}66`, color: meta.color }}>
                        <span>{meta.icon}</span>
                        <span>{topic.category}</span>
                    </div>
                    <span className="fe-time-ago">{timeAgo(topic.created_at)}</span>
                </div>

                <h3 className="fe-card-title">{topic.title}</h3>

                {viewMode === 'list' && contentPreview && (
                    <p className="fe-card-preview">{contentPreview}</p>
                )}

                {topic.movie_ref && (
                    <div className="fe-movie-chip">
                        <img src={`https://image.tmdb.org/t/p/w200${topic.movie_ref.poster}`} alt="" />
                        <div className="fe-movie-chip-info">
                            <span className="fe-movie-chip-label">🎬 Discutie despre</span>
                            <span className="fe-movie-chip-title">{topic.movie_ref.title}</span>
                        </div>
                    </div>
                )}

                <div className="fe-card-footer">
                    <div className="fe-author-row">
                        <div className="fe-author-avatar" style={{ background: meta.color }}>
                            {topic.author?.charAt(0).toUpperCase() || '?'}
                        </div>
                        <span className="fe-author-name">{topic.author}</span>
                    </div>
                    <div className="fe-card-stats">
                        <span className="fe-stat-item">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M20,2H4A2,2 0 0,0 2,4V22L6,18H20A2,2 0 0,0 22,16V4A2,2 0 0,0 20,2Z" />
                            </svg>
                            {topic.comments_count || 0}
                        </span>
                        <span className="fe-stat-item">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12,21.35L10.55,20.03C5.4,15.36 2,12.27 2,8.5C2,5.41 4.42,3 7.5,3C9.24,3 10.91,3.81 12,5.08C13.09,3.81 14.76,3 16.5,3C19.58,3 22,5.41 22,8.5C22,12.27 18.6,15.36 13.45,20.03L12,21.35Z" />
                            </svg>
                            {topic.likes_count || (topic.likes?.length || 0)}
                        </span>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="fe-page">

            {/* Grain overlay */}
            <div className="fe-grain"></div>

            {/* ═════════════════ NAVBAR ═════════════════ */}
            <nav className="dashboard-nav scrolled">
                <div className="nav-left">
                    <span className="nav-link" onClick={() => navigate('/home')}>Home</span>
                    <span className="nav-link" onClick={() => navigate('/categorii')}>Categorii</span>
                    <span className="nav-link active" style={{ color: '#d580ff', fontWeight: 'bold' }}>Forum</span>
                    <span className="nav-link" onClick={() => navigate('/news')}>News</span>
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

            {/* ═════════════════ HERO ═════════════════ */}
            <header className="fe-hero">
                <div className="fe-hero-bg"></div>
                <div className="fe-hero-content">
                    <div className="fe-hero-eyebrow">
                        <span className="fe-pulse-dot"></span>
                        CINE-FORUM
                    </div>
                    <h1 className="fe-hero-title">
                        Unde cinefilii <em>vorbesc</em>.
                    </h1>
                    <p className="fe-hero-sub">
                        Discută teorii, lasă recenzii, recomandă filme. Fără spoileri (te rugăm).
                    </p>

                    <div className="fe-hero-stats">
                        <div className="fe-hstat">
                            <div className="fe-hstat-value">{stats.totalTopics}</div>
                            <div className="fe-hstat-label">Discuții</div>
                        </div>
                        <div className="fe-hstat-divider"></div>
                        <div className="fe-hstat">
                            <div className="fe-hstat-value">{stats.totalComments}</div>
                            <div className="fe-hstat-label">Comentarii</div>
                        </div>
                        <div className="fe-hstat-divider"></div>
                        <div className="fe-hstat">
                            <div className="fe-hstat-value">{stats.activeAuthors}</div>
                            <div className="fe-hstat-label">Membri Activi</div>
                        </div>
                        <div className="fe-hstat-divider"></div>
                        <div className="fe-hstat">
                            <div className="fe-hstat-value fe-highlight">{stats.topicsToday}</div>
                            <div className="fe-hstat-label">Azi</div>
                        </div>
                    </div>

                    <button className="fe-new-topic-btn" onClick={() => setShowModal(true)}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z" />
                        </svg>
                        Începe o Discuție
                    </button>
                </div>
            </header>

            {/* ═════════════════ MAIN LAYOUT ═════════════════ */}
            <div className="fe-main">

                {/* ═════════════ SIDEBAR (stânga) ═════════════ */}
                <aside className="fe-sidebar">
                    {/* Search */}
                    <div className="fe-search-wrap">
                        <svg className="fe-search-icon" viewBox="0 0 24 24">
                            <path fill="currentColor" d="M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z" />
                        </svg>
                        <input
                            type="text"
                            className="fe-search-input"
                            placeholder="Caută discuții..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        {searchQuery && (
                            <button className="fe-search-clear" onClick={() => setSearchQuery('')}>✕</button>
                        )}
                    </div>

                    {/* Categorii cu count */}
                    <div className="fe-sidebar-section">
                        <h4 className="fe-sidebar-title">
                            <span>🗂️</span> Categorii
                        </h4>
                        <div className="fe-cat-list">
                            {categories.map(cat => {
                                const meta = categoryMeta[cat];
                                const count = cat === 'Toate'
                                    ? stats.totalTopics
                                    : (categoryCounts[cat] || 0);

                                return (
                                    <button
                                        key={cat}
                                        className={`fe-cat-btn ${categoryFilter === cat ? 'active' : ''}`}
                                        onClick={() => setCategoryFilter(cat)}
                                        style={{ '--cat-color': meta?.color || '#9c27b0' }}
                                    >
                                        <span className="fe-cat-icon">{meta?.icon || '📂'}</span>
                                        <span className="fe-cat-name">{cat}</span>
                                        <span className="fe-cat-count">{count}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Top contributori */}
                    {topAuthors.length > 0 && (
                        <div className="fe-sidebar-section">
                            <h4 className="fe-sidebar-title">
                                <span>🏆</span> Top Contributori
                            </h4>
                            <div className="fe-authors-list">
                                {topAuthors.map((author, idx) => (
                                    <div key={author.name} className="fe-author-item">
                                        <span className="fe-author-rank">#{idx + 1}</span>
                                        <div className="fe-author-avatar-small" style={{ background: `hsl(${idx * 70}, 50%, 50%)` }}>
                                            {author.name.charAt(0).toUpperCase()}
                                        </div>
                                        <span className="fe-author-item-name">{author.name}</span>
                                        <span className="fe-author-posts">{author.count}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Rules Card */}
                    <div className="fe-sidebar-section fe-rules-card">
                        <h4 className="fe-sidebar-title">
                            <span>📜</span> Reguli
                        </h4>
                        <ul className="fe-rules-list">
                            <li>🚫 Fără spoileri fără warning</li>
                            <li>💬 Fii respectuos</li>
                            <li>🎯 Rămâi la subiect</li>
                            <li>✨ Contribuie constructiv</li>
                        </ul>
                    </div>
                </aside>

                {/* ═════════════ CONTENT (dreapta) ═════════════ */}
                <main className="fe-content">

                    {/* ═════ TRENDING TOPICS ═════ */}
                    {!debouncedSearch && categoryFilter === 'Toate' && trendingTopics.length >= 3 && (
                        <section className="fe-section">
                            <div className="fe-section-header">
                                <div className="fe-section-title-wrap">
                                    <span className="fe-section-emoji">🔥</span>
                                    <h2 className="fe-section-title">Trending Acum</h2>
                                </div>
                                <p className="fe-section-desc">Cele mai fierbinți discuții din forum</p>
                            </div>
                            <div className="fe-trending-grid">
                                {trendingTopics.map((t, idx) => renderTopicCard(t, true, idx + 1))}
                            </div>
                        </section>
                    )}

                    {/* ═════ TOOLBAR ═════ */}
                    <div className="fe-toolbar">
                        <div className="fe-toolbar-left">
                            <h2 className="fe-toolbar-title">
                                {categoryFilter === 'Toate' ? '📚 Toate Discuțiile' : `${getCategoryIcon(categoryFilter)} ${categoryFilter}`}
                            </h2>
                            <span className="fe-toolbar-count">{topics.length} rezultate</span>
                        </div>

                        <div className="fe-toolbar-controls">
                            <select
                                className="fe-sort-select"
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                            >
                                <option value="newest">🕒 Cele mai noi</option>
                                <option value="votes">❤️ Cele mai apreciate</option>
                                <option value="trending">🔥 Trending</option>
                            </select>

                            <div className="fe-view-toggle">
                                <button
                                    className={`fe-view-btn ${viewMode === 'list' ? 'active' : ''}`}
                                    onClick={() => setViewMode('list')}
                                    title="Vedere listă"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M3,4H21V8H3V4M3,10H21V14H3V10M3,16H21V20H3V16Z" />
                                    </svg>
                                </button>
                                <button
                                    className={`fe-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                                    onClick={() => setViewMode('grid')}
                                    title="Vedere grilă"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M3,11H11V3H3M3,21H11V13H3M13,21H21V13H13M13,3V11H21V3" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* ═════ TOPICS LIST ═════ */}
                    {loading ? (
                        <div className="fe-loading">
                            <div className="fe-spinner"></div>
                            <p>Se încarcă discuțiile...</p>
                        </div>
                    ) : topics.length === 0 ? (
                        <div className="fe-empty">
                            <div className="fe-empty-icon">💬</div>
                            <h3>
                                {debouncedSearch
                                    ? `Nu am găsit rezultate pentru "${debouncedSearch}"`
                                    : 'Încă nu există discuții aici'}
                            </h3>
                            <p>
                                {debouncedSearch
                                    ? 'Încearcă alte cuvinte cheie sau explorează toate categoriile.'
                                    : 'Fii primul care începe o conversație!'}
                            </p>
                            <button className="fe-empty-btn" onClick={() => setShowModal(true)}>
                                + Creează un Topic
                            </button>
                        </div>
                    ) : (
                        <div className={`fe-topics ${viewMode === 'grid' ? 'grid' : 'list'}`}>
                            {topics.map(t => renderTopicCard(t))}
                        </div>
                    )}
                </main>
            </div>

            {/* ═════════════════ FAB CREATE ═════════════════ */}
            <button className="fe-fab" onClick={() => setShowModal(true)} title="Discuție nouă">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z" />
                </svg>
            </button>

            {/* ═════════════════ MODAL CREARE ═════════════════ */}
            {showModal && (
                <div className="fe-modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="fe-modal" onClick={(e) => e.stopPropagation()}>
                        <button className="fe-modal-close" onClick={() => setShowModal(false)}>✕</button>

                        <div className="fe-modal-header">
                            <div className="fe-modal-eyebrow">CINE-FORUM</div>
                            <h2 className="fe-modal-title">Începe o discuție</h2>
                            <p className="fe-modal-sub">Spune-le celorlalți ce te preocupă.</p>
                        </div>

                        <div className="fe-modal-body">
                            <div className="fe-form-group">
                                <label className="fe-form-label">
                                    <span>Titlu</span>
                                    <span className="fe-char-count">{newTitle.length}/100</span>
                                </label>
                                <input
                                    type="text"
                                    className="fe-form-input"
                                    placeholder="Despre ce vorbim?"
                                    maxLength={100}
                                    value={newTitle}
                                    onChange={(e) => setNewTitle(e.target.value)}
                                />
                            </div>

                            <div className="fe-form-group">
                                <label className="fe-form-label">Categorie</label>
                                <div className="fe-cat-picker">
                                    {categories.filter(c => c !== 'Toate').map(cat => {
                                        const meta = categoryMeta[cat];
                                        return (
                                            <button
                                                key={cat}
                                                type="button"
                                                className={`fe-cat-pick ${newCategory === cat ? 'active' : ''}`}
                                                onClick={() => setNewCategory(cat)}
                                                style={{ '--cat-color': meta.color }}
                                            >
                                                <span>{meta.icon}</span>
                                                <span>{cat}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="fe-form-group" style={{ position: 'relative' }}>
                                <label className="fe-form-label">
                                    <span>Atașează un film <span style={{ opacity: 0.5, fontWeight: 400 }}>(opțional)</span></span>
                                </label>
                                {!selectedMovie ? (
                                    <>
                                        <input
                                            type="text"
                                            className="fe-form-input"
                                            placeholder="Caută după titlu..."
                                            value={movieQuery}
                                            onChange={(e) => setMovieQuery(e.target.value)}
                                        />
                                        {movieResults.length > 0 && (
                                            <div className="fe-dropdown">
                                                {movieResults.slice(0, 5).map(movie => (
                                                    <div
                                                        key={movie._id}
                                                        className="fe-dropdown-item"
                                                        onClick={() => {
                                                            setSelectedMovie(movie);
                                                            setMovieQuery('');
                                                            setMovieResults([]);
                                                        }}
                                                    >
                                                        <img src={`https://image.tmdb.org/t/p/w200${movie.poster_path}`} alt="" />
                                                        <div>
                                                            <div className="fe-dropdown-title">{movie.title}</div>
                                                            <div className="fe-dropdown-year">
                                                                {movie.release_date?.split('-')[0]}
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <div className="fe-selected-movie">
                                        <img src={`https://image.tmdb.org/t/p/w200${selectedMovie.poster_path}`} alt="" />
                                        <div>
                                            <div className="fe-selected-title">{selectedMovie.title}</div>
                                            <div className="fe-selected-year">
                                                {selectedMovie.release_date?.split('-')[0]}
                                            </div>
                                        </div>
                                        <button
                                            className="fe-selected-remove"
                                            onClick={() => setSelectedMovie(null)}
                                        >
                                            ✕
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="fe-form-group">
                                <label className="fe-form-label">
                                    <span>Conținut</span>
                                    <span className="fe-char-count">{newContent.length} caractere</span>
                                </label>
                                <textarea
                                    className="fe-form-textarea"
                                    placeholder="Scrie aici..."
                                    value={newContent}
                                    onChange={(e) => setNewContent(e.target.value)}
                                ></textarea>
                                <div className="fe-form-hint">
                                    💡 Poți folosi **bold** și *italic* pentru a formata textul.
                                </div>
                            </div>
                        </div>

                        <div className="fe-modal-footer">
                            <button
                                className="fe-btn-secondary"
                                onClick={() => setShowModal(false)}
                            >
                                Anulează
                            </button>
                            <button
                                className="fe-btn-primary"
                                onClick={handleCreateTopic}
                                disabled={isSubmitting || !newTitle.trim() || !newContent.trim()}
                            >
                                {isSubmitting ? 'Se publică...' : 'Publică Discuția'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ForumPage;
