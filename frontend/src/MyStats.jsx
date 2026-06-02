import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Sector } from 'recharts';
import { createPortal } from 'react-dom';
import './HomePage.css';
import './MyStats.css';
import MovieModal from './MovieModal';

// ═══════════════════════════════════════════════════════════
// COMPONENTĂ: Counter care se animează de la 0 la valoare
// ═══════════════════════════════════════════════════════════
const AnimatedCounter = ({ target, duration = 1200, suffix = '' }) => {
    const [count, setCount] = useState(0);

    useEffect(() => {
        if (typeof target !== 'number') return;
        const end = target;
        if (end === 0) { setCount(0); return; }

        const startTime = performance.now();
        const tick = (now) => {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
            setCount(Math.floor(eased * end));
            if (progress < 1) requestAnimationFrame(tick);
            else setCount(end);
        };
        requestAnimationFrame(tick);
    }, [target, duration]);

    return <>{count}{suffix}</>;
};

// ═══════════════════════════════════════════════════════════
// Shape activ pentru PieChart (donut cu label)
// ═══════════════════════════════════════════════════════════
const renderActiveShape = (props) => {
    const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, payload, value } = props;
    return (
        <g>
            <text x={cx} y={cy - 8} textAnchor="middle" fill="#fff" style={{ fontSize: '15px', fontWeight: 'bold' }}>
                {payload.name}
            </text>
            <text x={cx} y={cy + 12} textAnchor="middle" fill="#d05ce3" style={{ fontSize: '12px' }}>
                {value} titluri
            </text>
            <Sector cx={cx} cy={cy} innerRadius={innerRadius} outerRadius={outerRadius + 6}
                    startAngle={startAngle} endAngle={endAngle} fill={fill} />
        </g>
    );
};

// ═══════════════════════════════════════════════════════════
// Slot individual pentru Top 5 Podium
// ═══════════════════════════════════════════════════════════
const PodiumSlot = ({ rank, movie, onRemove, onAddClick, size = 'normal' }) => {
    const sizeClass = size === 'large' ? 'podium-slot-large' : size === 'small' ? 'podium-slot-small' : '';

    return (
        <div className={`podium-slot ${sizeClass}`}>
            <div className={`podium-rank rank-${rank}`}>
                {rank === 1 && '🥇'}
                {rank === 2 && '🥈'}
                {rank === 3 && '🥉'}
                {rank > 3 && `#${rank}`}
            </div>
            {movie ? (
                <div className="podium-content">
                    <img
                        src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                        alt={movie.title}
                        className="podium-poster"
                    />
                    <button
                        className="podium-remove-btn"
                        onClick={() => onRemove(movie.tmdb_id || movie.id)}
                        title="Scoate din Top 5"
                    >
                        ✕
                    </button>
                    <div className="podium-movie-title">{movie.title || movie.name}</div>
                </div>
            ) : (
                <div className="podium-placeholder" onClick={() => onAddClick(rank)}>
                    <div className="podium-plus">+</div>
                    <span>Adaugă</span>
                </div>
            )}
        </div>
    );
};

// Stiluri inline pentru modaluri (anti-conflict CSS)
const modalOverlayInline = {
    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
    width: '100vw', height: '100vh',
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    zIndex: 99999,
    display: 'flex', justifyContent: 'center', alignItems: 'center',
    padding: '20px', opacity: 1, visibility: 'visible',
    backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
};

const modalContentInline = {
    backgroundColor: '#1a0f1f',
    width: '100%', maxWidth: '900px',
    borderRadius: '18px', position: 'relative',
    boxShadow: '0 0 80px rgba(156, 39, 176, 0.3)',
    maxHeight: '85vh', overflow: 'hidden',
    border: '1px solid rgba(156, 39, 176, 0.25)',
    display: 'flex', flexDirection: 'column',
};

const MyStats = () => {
    const navigate = useNavigate();
    const [userData, setUserData] = useState({ stats: { genreData: [] }, watchlist: [], watched_list: [] });
    const [loading, setLoading] = useState(true);
    const [removingId, setRemovingId] = useState(null);
    const [activeRatingId, setActiveRatingId] = useState(null);
    const [activeIndex, setActiveIndex] = useState(0);
    const [selectingForRank, setSelectingForRank] = useState(null);
    const [activeListTab, setActiveListTab] = useState('watched');
    const [surpriseMovie, setSurpriseMovie] = useState(null);

    const justOpenedModal = useRef(false);

    const COLORS = ['#d05ce3', '#9c27b0', '#6a1b9a', '#e91e63', '#ff6ec7', '#ba68c8', '#7b1fa2'];

    const fetchStats = () => {
        const user = JSON.parse(localStorage.getItem('user'));
        if (!user) { navigate('/login'); return; }
        fetch(`http://localhost:5000/api/stats/${user.email}`)
            .then(res => res.json())
            .then(data => { setUserData(data); setLoading(false); })
            .catch(err => console.error(err));
    };

    useEffect(() => { fetchStats(); }, [navigate]);

    useEffect(() => {
        document.body.style.overflow = (selectingForRank || surpriseMovie) ? 'hidden' : 'auto';
        return () => { document.body.style.overflow = 'auto'; };
    }, [selectingForRank, surpriseMovie]);

    const watched = userData.watched_list || [];
    const watchlist = userData.watchlist || [];

    // ─────────────────────────────────────────────
    // ACHIEVEMENTS — 8 condiții calculate client-side
    // ─────────────────────────────────────────────
    const achievements = useMemo(() => {
        const ratedCount = watched.filter(m => m.user_rating).length;
        const uniqueGenres = new Set();
        watched.forEach(m => (m.genres_list || []).forEach(g => uniqueGenres.add(g)));
        const hasVintage = watched.some(m => {
            const year = parseInt((m.release_date || '').split('-')[0]);
            return year && year < 2000;
        });
        const hasPerfectRating = watched.some(m => m.user_rating === 10);
        const top5Filled = watched.filter(m => m.top5_rank).length;
        const totalHours = userData.stats?.totalHours || 0;

        return [
            { id: 'starter', icon: '🎬', name: 'Începător', desc: 'Primul film vizionat', unlocked: watched.length >= 1 },
            { id: 'collector', icon: '📚', name: 'Colecționar', desc: '10+ filme în watchlist', unlocked: watchlist.length >= 10 },
            { id: 'eclectic', icon: '🎭', name: 'Eclectic', desc: '5+ genuri diferite', unlocked: uniqueGenres.size >= 5 },
            { id: 'critic', icon: '⭐', name: 'Critic', desc: '10+ filme notate', unlocked: ratedCount >= 10 },
            { id: 'curator', icon: '🏆', name: 'Curator', desc: 'Top 5 complet', unlocked: top5Filled === 5 },
            { id: 'marathon', icon: '🕐', name: 'Maratonist', desc: '100+ ore vizionate', unlocked: totalHours >= 100 },
            { id: 'vintage', icon: '🎞️', name: 'Istoric', desc: 'Film pre-2000', unlocked: hasVintage },
            { id: 'perfect', icon: '🌟', name: 'Perfecționist', desc: 'Rating de 10/10', unlocked: hasPerfectRating },
        ];
    }, [watched, watchlist, userData.stats]);

    // ─────────────────────────────────────────────
    // TASTE DNA — interpretarea gusturilor
    // ─────────────────────────────────────────────
    const tasteDNA = useMemo(() => {
        const genreData = userData.stats?.genreData || [];
        if (genreData.length === 0) return null;

        const total = genreData.reduce((sum, g) => sum + g.value, 0);
        const sorted = [...genreData].sort((a, b) => b.value - a.value);
        const top3 = sorted.slice(0, 3).map(g => ({
            name: g.name,
            percent: Math.round((g.value / total) * 100)
        }));

        const topGenre = top3[0]?.name?.toLowerCase() || '';
        let vibe = 'Un cinefil cu gusturi echilibrate, deschis la orice poveste bună.';
        if (topGenre.includes('drama')) vibe = 'Ești un romantic cu suflet profund. Poveștile care mișcă te captivează.';
        else if (topGenre.includes('action')) vibe = 'Adrenalina e combustibilul tău. Acțiunea nu se discută — se trăiește.';
        else if (topGenre.includes('horror')) vibe = 'Iubești fiorii reci și senzaționalul întunecat. Normalul e prea plictisitor.';
        else if (topGenre.includes('comedy')) vibe = 'Viața e prea scurtă ca să fie luată în serios. Râsul e medicamentul tău.';
        else if (topGenre.includes('science') || topGenre.includes('fiction')) vibe = 'Viitorul, spațiul, imposibilul — acolo te simți acasă.';
        else if (topGenre.includes('romance')) vibe = 'Crezi în iubire, chiar și când lumea spune că nu mai există.';
        else if (topGenre.includes('thriller')) vibe = 'Suspansul e drog curat. Îți place să nu știi ce urmează.';
        else if (topGenre.includes('animation')) vibe = 'Magia desenelor nu are vârstă. Aici imaginația nu are limite.';
        else if (topGenre.includes('fantasy')) vibe = 'Lumile imaginare sunt mai reale decât realitatea. Altfel de ce-ar exista?';

        return { top3, vibe };
    }, [userData.stats]);

    // Rating distribution
    const ratingDistribution = useMemo(() => {
        const buckets = [
            { range: '1-2', label: 'Groaznic', color: '#e53935', count: 0 },
            { range: '3-4', label: 'Slab', color: '#fb8c00', count: 0 },
            { range: '5-6', label: 'Ok', color: '#fdd835', count: 0 },
            { range: '7-8', label: 'Bun', color: '#7cb342', count: 0 },
            { range: '9-10', label: 'Excelent', color: '#43a047', count: 0 },
        ];
        watched.forEach(m => {
            const r = m.user_rating;
            if (!r) return;
            if (r <= 2) buckets[0].count++;
            else if (r <= 4) buckets[1].count++;
            else if (r <= 6) buckets[2].count++;
            else if (r <= 8) buckets[3].count++;
            else buckets[4].count++;
        });
        const max = Math.max(...buckets.map(b => b.count), 1);
        return { buckets, max };
    }, [watched]);

    // Decade breakdown
    const decadeData = useMemo(() => {
        const decades = {};
        watched.forEach(m => {
            const year = parseInt((m.release_date || '').split('-')[0]);
            if (!year) return;
            const decade = Math.floor(year / 10) * 10;
            decades[decade] = (decades[decade] || 0) + 1;
        });
        const sorted = Object.entries(decades)
            .map(([d, count]) => ({ decade: `${d}s`, count: count, year: parseInt(d) }))
            .sort((a, b) => a.year - b.year);
        const max = Math.max(...sorted.map(d => d.count), 1);
        return { items: sorted, max };
    }, [watched]);

    // Hero backdrop
    const heroBackdrop = useMemo(() => {
        const top1 = watched.find(m => m.top5_rank === 1);
        if (top1?.backdrop_path) return top1.backdrop_path;
        const withBackdrop = watched.filter(m => m.backdrop_path);
        if (withBackdrop.length > 0) {
            return withBackdrop[Math.floor(Math.random() * withBackdrop.length)].backdrop_path;
        }
        return null;
    }, [watched]);

    // Handlere
    const handleRating = (tmdb_id, rating) => {
        const user = JSON.parse(localStorage.getItem('user'));
        fetch('http://localhost:5000/api/watched/rating', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: user.email, tmdb_id, rating })
        }).then(() => { fetchStats(); setActiveRatingId(null); });
    };

    const removeMovie = (listType, tmdb_id) => {
        setRemovingId(tmdb_id);
        setTimeout(() => {
            const user = JSON.parse(localStorage.getItem('user'));
            const endpoint = listType === 'watchlist' ? '/api/watchlist/remove' : '/api/watched/remove';
            fetch(`http://localhost:5000${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: user.email, tmdb_id })
            }).then(() => { fetchStats(); setRemovingId(null); });
        }, 400);
    };

    const assignToTop5 = (tmdb_id, rank) => {
        const user = JSON.parse(localStorage.getItem('user'));
        fetch('http://localhost:5000/api/watched/top5', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: user.email, tmdb_id, rank })
        }).then(() => { fetchStats(); setSelectingForRank(null); });
    };

    const handleOpenTop5Modal = (rank) => {
        justOpenedModal.current = true;
        setTimeout(() => { justOpenedModal.current = false; }, 400);
        setSelectingForRank(rank);
    };

    const handleModalOverlayClick = (e, closeFn) => {
        if (justOpenedModal.current) return;
        if (e.target === e.currentTarget) closeFn();
    };

    const handleSurpriseMe = () => {
        if (watchlist.length === 0) {
            alert('Watchlist-ul tău este gol! Adaugă câteva filme mai întâi.');
            return;
        }
        justOpenedModal.current = true;
        setTimeout(() => { justOpenedModal.current = false; }, 400);
        const random = watchlist[Math.floor(Math.random() * watchlist.length)];
        setSurpriseMovie(random);
    };

    // Loading state
    if (loading) {
        return (
            <div className="mystats-page">
                <nav className="dashboard-nav scrolled">
                    <div className="nav-center">
                        <div className="nav-logo">CINELOUNGE</div>
                    </div>
                </nav>
                <div className="ms-loading-screen">
                    <div className="ms-spinner"></div>
                    <p>Construim panoul tău...</p>
                </div>
            </div>
        );
    }

    const stats = userData.stats || {};
    const availableMovies = watched.filter(m => !m.top5_rank);
    const displayList = activeListTab === 'watched'
        ? watched.filter(m => !m.top5_rank)
        : watchlist;

    const unlockedCount = achievements.filter(a => a.unlocked).length;
    const user = JSON.parse(localStorage.getItem('user')) || {};

    return (
        <div className="mystats-page">

            <nav className="dashboard-nav scrolled">
                <div className="nav-left">
                    <span className="nav-link" onClick={() => navigate('/home')}>Home</span>
                    <span className="nav-link" onClick={() => navigate('/categorii')}>Categorii</span>
                    <span className="nav-link" onClick={() => navigate('/forum')}>Forum</span>
                    <span className="nav-link" onClick={() => navigate('/news')}>News</span>
                    <span className="nav-link" onClick={() => navigate('/pentru-tine')}>Pentru Tine</span>
                    <span className="nav-link" onClick={() => navigate('/cineswipe')}>CineSwipe</span>
                    <span className="nav-link active" style={{ color: '#d580ff', fontWeight: 'bold' }}>MyStats</span>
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

            <div className="ms-grain-overlay"></div>

            {/* HERO CINEMATIC */}
            <header className="ms-hero">
                {heroBackdrop && (
                    <div
                        className="ms-hero-backdrop"
                        style={{ backgroundImage: `url(https://image.tmdb.org/t/p/original${heroBackdrop})` }}
                    ></div>
                )}
                <div className="ms-hero-fade"></div>

                <div className="ms-hero-content">
                    <div className="ms-hero-avatar">
                        {(user.name || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div className="ms-hero-info">
                        <div className="ms-hero-eyebrow">BUN VENIT ÎNAPOI</div>
                        <h1 className="ms-hero-name">{user.name || 'Utilizator'}</h1>
                        <div className="ms-hero-level-row">
                            <span className="ms-hero-level">{stats.level || '🍿 Începător'}</span>
                            <span className="ms-hero-divider">•</span>
                            <span className="ms-hero-meta">
                                <AnimatedCounter target={unlockedCount} /> / {achievements.length} realizări
                            </span>
                        </div>

                        {stats.progressPercent !== undefined && (
                            <div className="ms-hero-progress">
                                <div className="ms-progress-labels">
                                    <span>Progres către <strong>{stats.nextLevel}</strong></span>
                                    <span className="ms-hours-left">
                                        {stats.hoursToNext > 0 ? `${stats.hoursToNext}h rămase` : '🏆 MAX'}
                                    </span>
                                </div>
                                <div className="ms-progress-track">
                                    <div
                                        className="ms-progress-fill"
                                        style={{ width: `${stats.progressPercent}%` }}
                                    ></div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            <div className="ms-container">

                {/* STATS GRID */}
                <section className="ms-section">
                    <div className="ms-stats-grid">
                        <div className="ms-stat-card" style={{ '--accent': '#d05ce3' }}>
                            <div className="ms-stat-icon">🎬</div>
                            <div className="ms-stat-label">Filme Vizionate</div>
                            <div className="ms-stat-value">
                                <AnimatedCounter target={stats.moviesWatched || 0} />
                            </div>
                        </div>
                        <div className="ms-stat-card" style={{ '--accent': '#ff6ec7' }}>
                            <div className="ms-stat-icon">📺</div>
                            <div className="ms-stat-label">Seriale</div>
                            <div className="ms-stat-value">
                                <AnimatedCounter target={stats.seriesWatched || 0} />
                            </div>
                        </div>
                        <div className="ms-stat-card" style={{ '--accent': '#ba68c8' }}>
                            <div className="ms-stat-icon">⏱️</div>
                            <div className="ms-stat-label">Ore Totale</div>
                            <div className="ms-stat-value">
                                <AnimatedCounter target={stats.totalHours || 0} suffix="h" />
                            </div>
                        </div>
                        <div className="ms-stat-card genre-card" style={{ '--accent': '#9c27b0' }}>
                            <div className="ms-stat-icon">💫</div>
                            <div className="ms-stat-label">Gen Favorit</div>
                            <div className="ms-stat-value-text">{stats.favoriteGenre || 'Mixt'}</div>
                        </div>
                    </div>
                </section>

                {/* TASTE DNA & CHART */}
                <section className="ms-section ms-two-col">
                    {tasteDNA && (
                        <div className="ms-panel ms-taste-panel">
                            <div className="ms-panel-header">
                                <span className="ms-panel-icon">🧬</span>
                                <h2 className="ms-panel-title">Taste DNA</h2>
                            </div>
                            <p className="ms-taste-vibe">{tasteDNA.vibe}</p>
                            <div className="ms-taste-bars">
                                {tasteDNA.top3.map((g, i) => (
                                    <div key={g.name} className="ms-taste-row">
                                        <div className="ms-taste-row-label">
                                            <span>{g.name}</span>
                                            <span className="ms-taste-percent">{g.percent}%</span>
                                        </div>
                                        <div className="ms-taste-bar">
                                            <div
                                                className="ms-taste-bar-fill"
                                                style={{
                                                    width: `${g.percent}%`,
                                                    animationDelay: `${i * 0.15}s`
                                                }}
                                            ></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="ms-panel ms-chart-panel">
                        <div className="ms-panel-header">
                            <span className="ms-panel-icon">📊</span>
                            <h2 className="ms-panel-title">Analiza Genurilor</h2>
                        </div>
                        {stats.genreData && stats.genreData.length > 0 ? (
                            <div style={{ width: '100%', height: 260 }}>
                                <ResponsiveContainer>
                                    <PieChart>
                                        <Pie
                                            activeIndex={activeIndex}
                                            activeShape={renderActiveShape}
                                            data={stats.genreData}
                                            cx="50%" cy="50%"
                                            innerRadius={65} outerRadius={90}
                                            dataKey="value"
                                            onMouseEnter={(_, idx) => setActiveIndex(idx)}
                                            animationBegin={0} animationDuration={1200}
                                        >
                                            {stats.genreData.map((_, idx) => (
                                                <Cell key={idx} fill={COLORS[idx % COLORS.length]} stroke="none" />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            contentStyle={{
                                                background: '#1a0f1f',
                                                border: '1px solid #9c27b0',
                                                borderRadius: '8px'
                                            }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        ) : (
                            <div className="ms-empty-mini">
                                <p>Vezi câteva filme ca să vedem ce-ți place! 🎬</p>
                            </div>
                        )}
                    </div>
                </section>

                {/* ACHIEVEMENTS */}
                <section className="ms-section">
                    <div className="ms-section-header">
                        <span className="ms-section-icon">🏅</span>
                        <h2 className="ms-section-title">Realizări</h2>
                        <div className="ms-section-line"></div>
                        <span className="ms-section-count">{unlockedCount} / {achievements.length}</span>
                    </div>
                    <div className="ms-achievements-grid">
                        {achievements.map((a, i) => (
                            <div
                                key={a.id}
                                className={`ms-achievement ${a.unlocked ? 'unlocked' : 'locked'}`}
                                style={{ animationDelay: `${i * 0.06}s` }}
                            >
                                <div className="ms-ach-icon">{a.unlocked ? a.icon : '🔒'}</div>
                                <div className="ms-ach-name">{a.name}</div>
                                <div className="ms-ach-desc">{a.desc}</div>
                                {a.unlocked && <div className="ms-ach-shine"></div>}
                            </div>
                        ))}
                    </div>
                </section>

                {/* TOP 5 PODIUM */}
                <section className="ms-section">
                    <div className="ms-section-header">
                        <span className="ms-section-icon">🏆</span>
                        <h2 className="ms-section-title">Hall of Fame</h2>
                        <div className="ms-section-line"></div>
                        <span className="ms-section-count">Top 5 Personal</span>
                    </div>

                    <div className="ms-podium-wrapper">
                        <div className="ms-podium-stage">
                            <PodiumSlot
                                rank={4}
                                movie={watched.find(m => m.top5_rank === 4)}
                                onRemove={(id) => assignToTop5(id, null)}
                                onAddClick={handleOpenTop5Modal}
                                size="small"
                            />
                            <PodiumSlot
                                rank={2}
                                movie={watched.find(m => m.top5_rank === 2)}
                                onRemove={(id) => assignToTop5(id, null)}
                                onAddClick={handleOpenTop5Modal}
                            />
                            <PodiumSlot
                                rank={1}
                                movie={watched.find(m => m.top5_rank === 1)}
                                onRemove={(id) => assignToTop5(id, null)}
                                onAddClick={handleOpenTop5Modal}
                                size="large"
                            />
                            <PodiumSlot
                                rank={3}
                                movie={watched.find(m => m.top5_rank === 3)}
                                onRemove={(id) => assignToTop5(id, null)}
                                onAddClick={handleOpenTop5Modal}
                            />
                            <PodiumSlot
                                rank={5}
                                movie={watched.find(m => m.top5_rank === 5)}
                                onRemove={(id) => assignToTop5(id, null)}
                                onAddClick={handleOpenTop5Modal}
                                size="small"
                            />
                        </div>
                    </div>
                </section>

                {/* RATINGS & DECADES */}
                <section className="ms-section ms-two-col">
                    <div className="ms-panel">
                        <div className="ms-panel-header">
                            <span className="ms-panel-icon">⭐</span>
                            <h2 className="ms-panel-title">Distribuția Notelor</h2>
                        </div>
                        <div className="ms-rating-chart">
                            {ratingDistribution.buckets.map((b, i) => (
                                <div key={b.range} className="ms-rating-row">
                                    <div className="ms-rating-label">
                                        <span>{b.range}</span>
                                        <span className="ms-rating-tag" style={{ color: b.color }}>
                                            {b.label}
                                        </span>
                                    </div>
                                    <div className="ms-rating-bar-bg">
                                        <div
                                            className="ms-rating-bar"
                                            style={{
                                                width: `${(b.count / ratingDistribution.max) * 100}%`,
                                                background: `linear-gradient(90deg, ${b.color}, ${b.color}cc)`,
                                                animationDelay: `${i * 0.1}s`,
                                            }}
                                        ></div>
                                    </div>
                                    <div className="ms-rating-count">{b.count}</div>
                                </div>
                            ))}
                            {watched.filter(m => m.user_rating).length === 0 && (
                                <p className="ms-empty-inline">Nu ai notat niciun film încă. Acordă note ca să vezi distribuția!</p>
                            )}
                        </div>
                    </div>

                    <div className="ms-panel">
                        <div className="ms-panel-header">
                            <span className="ms-panel-icon">📅</span>
                            <h2 className="ms-panel-title">Călătorie în Decenii</h2>
                        </div>
                        <div className="ms-decades-chart">
                            {decadeData.items.length > 0 ? (
                                decadeData.items.map((d, i) => (
                                    <div
                                        key={d.decade}
                                        className="ms-decade-col"
                                        style={{ animationDelay: `${i * 0.08}s` }}
                                    >
                                        <div className="ms-decade-count">{d.count}</div>
                                        <div
                                            className="ms-decade-bar"
                                            style={{ height: `${(d.count / decadeData.max) * 100}%` }}
                                        ></div>
                                        <div className="ms-decade-label">{d.decade}</div>
                                    </div>
                                ))
                            ) : (
                                <p className="ms-empty-inline">Nu avem date suficiente încă.</p>
                            )}
                        </div>
                    </div>
                </section>

                {/* QUICK ACTIONS */}
                <section className="ms-section">
                    <div className="ms-quick-actions">
                        <button className="ms-qa-btn primary" onClick={handleSurpriseMe}>
                            <span className="ms-qa-icon">🎲</span>
                            <div className="ms-qa-text">
                                <div className="ms-qa-title">Surprinde-mă!</div>
                                <div className="ms-qa-desc">Un film random din watchlist</div>
                            </div>
                        </button>
                        <button className="ms-qa-btn" onClick={() => navigate('/categorii')}>
                            <span className="ms-qa-icon">🔍</span>
                            <div className="ms-qa-text">
                                <div className="ms-qa-title">Descoperă</div>
                                <div className="ms-qa-desc">Explorează categorii</div>
                            </div>
                        </button>
                        <button className="ms-qa-btn" onClick={() => navigate('/forum')}>
                            <span className="ms-qa-icon">💬</span>
                            <div className="ms-qa-text">
                                <div className="ms-qa-title">Discută</div>
                                <div className="ms-qa-desc">Cine-Forum</div>
                            </div>
                        </button>
                    </div>
                </section>

                {/* LISTS TABS */}
                <section className="ms-section">
                    <div className="ms-tabs">
                        <button
                            className={`ms-tab ${activeListTab === 'watched' ? 'active' : ''}`}
                            onClick={() => setActiveListTab('watched')}
                        >
                            ✓ Vizionate <span className="ms-tab-count">{watched.filter(m => !m.top5_rank).length}</span>
                        </button>
                        <button
                            className={`ms-tab ${activeListTab === 'watchlist' ? 'active' : ''}`}
                            onClick={() => setActiveListTab('watchlist')}
                        >
                            👁 Vreau să văd <span className="ms-tab-count">{watchlist.length}</span>
                        </button>
                    </div>

                    {displayList.length === 0 ? (
                        <div className="ms-empty-state">
                            <div className="ms-empty-icon">
                                {activeListTab === 'watched' ? '🎬' : '📋'}
                            </div>
                            <h3>
                                {activeListTab === 'watched'
                                    ? 'Nu ai marcat niciun film ca vizionat'
                                    : 'Watchlist gol'}
                            </h3>
                            <p>
                                {activeListTab === 'watched'
                                    ? 'Explorează categorii și marchează filmele pe care le-ai văzut!'
                                    : 'Adaugă filme pe care vrei să le vezi mai târziu.'}
                            </p>
                            <button className="ms-empty-btn" onClick={() => navigate('/categorii')}>
                                Explorează Categorii →
                            </button>
                        </div>
                    ) : (
                        <div className="ms-movies-grid">
                            {displayList.map((movie, i) => {
                                const mid = movie.tmdb_id || movie.id;
                                return (
                                    <div
                                        key={mid}
                                        className={`ms-movie-card ${removingId === mid ? 'removing' : ''}`}
                                        style={{ animationDelay: `${i * 0.03}s` }}
                                    >
                                        <div className="ms-movie-poster">
                                            <img
                                                src={`https://image.tmdb.org/t/p/w300${movie.poster_path}`}
                                                alt=""
                                            />

                                            <button
                                                className="ms-card-btn ms-btn-remove"
                                                onClick={() => removeMovie(activeListTab, mid)}
                                                title="Șterge"
                                            >
                                                ✕
                                            </button>

                                            {activeListTab === 'watched' && (
                                                <div
                                                    className="ms-rating-wrap"
                                                    onMouseEnter={() => setActiveRatingId(mid)}
                                                    onMouseLeave={() => setActiveRatingId(null)}
                                                >
                                                    <button
                                                        className={`ms-card-btn ms-btn-rate ${movie.user_rating ? 'rated' : ''}`}
                                                    >
                                                        ★
                                                    </button>
                                                    {activeRatingId === mid && (
                                                        <div className="ms-rating-popup">
                                                            <div className="ms-stars-row">
                                                                {[1, 2, 3, 4, 5].map(s => (
                                                                    <span
                                                                        key={s}
                                                                        className={`ms-star ${movie.user_rating >= s * 2 ? 'active' : ''}`}
                                                                        onClick={() => handleRating(mid, s * 2)}
                                                                    >
                                                                        ★
                                                                    </span>
                                                                ))}
                                                            </div>
                                                            <div className="ms-rating-value">
                                                                {movie.user_rating ? `${movie.user_rating}/10` : 'Apasă o stea'}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            <div className="ms-movie-overlay">
                                                <div className="ms-movie-title-small">
                                                    {movie.title || movie.name}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            </div>

            {/* MODAL SELECȚIE TOP 5 */}
            {selectingForRank && createPortal(
                <div style={modalOverlayInline} onClick={(e) => handleModalOverlayClick(e, () => setSelectingForRank(null))}>
                    <div style={modalContentInline} onClick={(e) => e.stopPropagation()}>
                        <div className="ms-modal-header">
                            <h3>Alege filmul pentru locul <span className="ms-modal-rank">{selectingForRank}</span></h3>
                            <button
                                className="ms-modal-close"
                                onClick={() => setSelectingForRank(null)}
                            >
                                ✕
                            </button>
                        </div>
                        <div className="ms-modal-body">
                            {availableMovies.length > 0 ? (
                                <div className="ms-modal-grid">
                                    {availableMovies.map(movie => (
                                        <div
                                            key={movie.tmdb_id || movie.id}
                                            className="ms-modal-card"
                                            onClick={() => assignToTop5(movie.tmdb_id || movie.id, selectingForRank)}
                                        >
                                            <img
                                                src={`https://image.tmdb.org/t/p/w300${movie.poster_path}`}
                                                alt=""
                                            />
                                            <div className="ms-modal-card-title">
                                                {movie.title || movie.name}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="ms-empty-state" style={{ padding: '40px 20px' }}>
                                    <div className="ms-empty-icon">🎬</div>
                                    <h3>Nu ai alte filme disponibile</h3>
                                    <p>Marchează mai multe filme ca vizionate mai întâi!</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL SURPRIZĂ */}
            {surpriseMovie && createPortal(
                <div style={modalOverlayInline} onClick={(e) => handleModalOverlayClick(e, () => setSurpriseMovie(null))}>
                    <div style={{ ...modalContentInline, maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
                        <button
                            className="ms-modal-close"
                            onClick={() => setSurpriseMovie(null)}
                            style={{ position: 'absolute', top: '20px', right: '20px', zIndex: 10 }}
                        >
                            ✕
                        </button>
                        <div className="ms-surprise-wrap">
                            <div className="ms-surprise-eyebrow">✨ SURPRIZA TA ✨</div>
                            <img
                                className="ms-surprise-poster"
                                src={`https://image.tmdb.org/t/p/w500${surpriseMovie.poster_path}`}
                                alt=""
                            />
                            <h2 className="ms-surprise-title">
                                {surpriseMovie.title || surpriseMovie.name}
                            </h2>
                            {surpriseMovie.overview && (
                                <p className="ms-surprise-overview">{surpriseMovie.overview}</p>
                            )}
                            <div className="ms-surprise-actions">
                                <button
                                    className="ms-surprise-btn primary"
                                    onClick={() => {
                                        const u = JSON.parse(localStorage.getItem('user'));
                                        fetch('http://localhost:5000/api/watched/add', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({ email: u.email, movie: surpriseMovie })
                                        }).then(() => {
                                            setSurpriseMovie(null);
                                            fetchStats();
                                        });
                                    }}
                                >
                                    ✔️ L-am văzut
                                </button>
                                <button className="ms-surprise-btn" onClick={handleSurpriseMe}>
                                    🎲 Altă surpriză
                                </button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default MyStats;
