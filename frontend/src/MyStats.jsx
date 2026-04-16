import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Sector } from 'recharts';
import { createPortal } from 'react-dom'; // IMPORTĂM PORTALUL
import './HomePage.css';
import './MyStats.css';

// ================= COMPONENTE GRAFIC =================
const renderActiveShape = (props) => {
    const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, payload, value } = props;
    return (
        <g>
            <text x={cx} y={cy - 10} dy={8} textAnchor="middle" fill="#fff" style={{ fontSize: '16px', fontWeight: 'bold' }}>
                {payload.name}
            </text>
            <text x={cx} y={cy + 15} dy={8} textAnchor="middle" fill="#9c27b0" style={{ fontSize: '14px' }}>
                {`${value} filme`}
            </text>
            <Sector cx={cx} cy={cy} innerRadius={innerRadius} outerRadius={outerRadius + 8} startAngle={startAngle} endAngle={endAngle} fill={fill} />
        </g>
    );
};

// ================= COMPONENTA SLOT =================
const TopSlot = ({ rank, movie, onRemove, onAddClick }) => {
    return (
        <div className="top5-slot">
            <div className="top5-rank">{rank}</div>
            {movie ? (
                <div className="slot-content">
                    <img src={`https://image.tmdb.org/t/p/w200${movie.poster_path}`} alt="" />
                    <button className="btn-unpin" onClick={() => onRemove(movie.tmdb_id || movie.id)}>Scoate</button>
                </div>
            ) : (
                <div className="slot-placeholder">
                    <button className="btn-add-to-slot" onClick={() => onAddClick(rank)}>+</button>
                    <span style={{marginTop: '10px'}}>Adaugă film</span>
                </div>
            )}
        </div>
    );
};

const MyStats = () => {
    const navigate = useNavigate();
    const [userData, setUserData] = useState({ stats: { genreData: [] }, watchlist: [], watched_list: [] });
    const [loading, setLoading] = useState(true);
    const [removingId, setRemovingId] = useState(null); 
    const [activeRatingId, setActiveRatingId] = useState(null);
    const [activeIndex, setActiveIndex] = useState(0);
    const [selectingForRank, setSelectingForRank] = useState(null);

    const COLORS = ['#9c27b0', '#e50914', '#00bcd4', '#ffeb3b', '#4caf50', '#ff9800', '#2196f3'];

    const fetchStats = () => {
        const user = JSON.parse(localStorage.getItem('user'));
        if (!user) { navigate('/login'); return; }
        fetch(`http://localhost:5000/api/stats/${user.email}`)
            .then(res => res.json())
            .then(data => { setUserData(data); setLoading(false); })
            .catch(err => console.error(err));
    };

    useEffect(() => { fetchStats(); }, [navigate]);

    const handleRating = (tmdb_id, rating) => {
        const user = JSON.parse(localStorage.getItem('user'));
        fetch(`http://localhost:5000/api/watched/rating`, {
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
        }, 500); 
    };

    const assignToTop5 = (tmdb_id, rank) => {
        const user = JSON.parse(localStorage.getItem('user'));
        fetch(`http://localhost:5000/api/watched/top5`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: user.email, tmdb_id, rank: rank })
        }).then(() => {
            fetchStats();
            setSelectingForRank(null);
        });
    };

    if (loading) return <div className="mystats-page" style={{padding: '100px', textAlign: 'center'}}>Se încarcă...</div>;

    const availableMoviesForTop = userData.watched_list?.filter(m => !m.top5_rank) || [];

    return (
        <div className="mystats-page">
            <nav className="dashboard-nav scrolled">
                <div className="nav-left">
                    <span className="nav-link" onClick={() => navigate('/forum')}>Forum</span>
                    <span className="nav-link active" onClick={() => navigate('/mystats')}>MyStats</span>
                </div>
                <div className="nav-center"><div className="nav-logo" onClick={() => navigate('/home')}>CINELOUNGE</div></div>
                <div className="nav-right"><div className="nav-profile-wrapper" onClick={() => navigate('/profile')}><svg className="profile-icon-svg" viewBox="0 0 24 24"><path d="M12,4A4,4 0 0,1 16,8A4,4 0 0,1 12,12A4,4 0 0,1 8,8A4,4 0 0,1 12,4M12,14C16.42,14 20,15.79 20,18V20H4V18C4,15.79 7.58,14 12,14Z" /></svg></div></div>
            </nav>

            <div className="stats-container">
                <div className="dashboard-header-flex">
                    <h1 className="stats-title">Panoul Meu <span className="level-badge">{userData.stats?.level || "🍿 Începător"}</span></h1>
                    {userData.stats && userData.stats.progressPercent !== undefined && (
                        <div className="gamification-container">
                            <div className="gamification-info">
                                <span>Progres către <strong>{userData.stats.nextLevel}</strong></span>
                                <span>{userData.stats.hoursToNext > 0 ? `Mai ai ${userData.stats.hoursToNext}h` : 'Nivel Maxim!'}</span>
                            </div>
                            <div className="progress-bar-bg"><div className="progress-bar-fill" style={{ width: `${userData.stats.progressPercent}%` }}></div></div>
                        </div>
                    )}
                </div>
                
                <div className="stats-visual-layout">
                    <div className="stats-grid">
                        <div className="stat-card"><h3>Filme</h3><p className="stat-number">{userData.stats?.moviesWatched || 0}</p></div>
                        <div className="stat-card"><h3>Seriale</h3><p className="stat-number">{userData.stats?.seriesWatched || 0}</p></div>
                        <div className="stat-card"><h3>Ore Vizionate</h3><p className="stat-number">{userData.stats?.totalHours || 0}h</p></div>
                        <div className="stat-card"><h3>Gen Favorit</h3><p className="stat-number genre">{userData.stats?.favoriteGenre || 'Mixt'}</p></div>
                    </div>
                    <div className="chart-container-card premium-chart">
                        <h3>Analiza Genurilor</h3>
                        <div style={{ width: '100%', height: 300 }}>
                            <ResponsiveContainer>
                                <PieChart>
                                    <Pie activeIndex={activeIndex} activeShape={renderActiveShape} data={userData.stats?.genreData || []} cx="50%" cy="50%" innerRadius={70} outerRadius={95} dataKey="value" onMouseEnter={(_, index) => setActiveIndex(index)} animationBegin={0} animationDuration={1500} animationEasing="ease-out">
                                        {(userData.stats?.genreData || []).map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="none" />)}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* ZONA TOP 5 */}
                <div className="top5-section">
                    <h2 className="section-title">🏆 Hall of Fame: Top 5 Personal</h2>
                    <div className="top5-drop-area">
                        {[1, 2, 3, 4, 5].map(rank => (
                            <TopSlot 
                                key={rank} 
                                rank={rank} 
                                movie={userData.watched_list?.find(m => m.top5_rank === rank)} 
                                onRemove={(id) => assignToTop5(id, null)} 
                                onAddClick={setSelectingForRank}
                            />
                        ))}
                    </div>
                </div>

                {/* WATCHLIST */}
                <div className="watchlist-section" style={{marginBottom: '40px'}}>
                    <h2>Vreau să vizionez</h2>
                    <div className="watchlist-grid list-animated">
                        {userData.watchlist?.map(movie => (
                            <div key={movie.tmdb_id || movie.id} className={`movie-card ${removingId === (movie.tmdb_id || movie.id) ? 'removing' : ''}`}>
                                <button className="btn-remove btn-corner" onClick={() => removeMovie('watchlist', movie.tmdb_id || movie.id)}>✕</button>
                                <img src={`https://image.tmdb.org/t/p/w200${movie.poster_path}`} alt="" />
                            </div>
                        ))}
                    </div>
                </div>

                {/* VIZIONATE */}
                <div className="watchlist-section highlighted-section">
                    <h2>Filme & Seriale Vizionate</h2>
                    <div className="watchlist-grid list-animated">
                        {userData.watched_list?.map(movie => {
                            const mid = movie.tmdb_id || movie.id;
                            if (movie.top5_rank) return null;
                            return (
                                <div key={mid} className={`movie-card ${removingId === mid ? 'removing' : ''}`}>
                                    <button className="btn-remove btn-corner" onClick={() => removeMovie('watched', mid)}>✕</button>
                                    <div className="rating-wrapper" onMouseEnter={() => setActiveRatingId(mid)} onMouseLeave={() => setActiveRatingId(null)}>
                                        <button className={`btn-rating-toggle btn-corner ${movie.user_rating ? 'has-rating' : ''}`}>★</button>
                                        {activeRatingId === mid && (
                                            <div className="rating-popup-box">
                                                <div className="stars-row">
                                                    {[1, 2, 3, 4, 5].map((s) => (
                                                        <span key={s} className={movie.user_rating >= s * 2 ? "star active" : "star"} onClick={() => handleRating(mid, s * 2)}>★</span>
                                                    ))}
                                                </div>
                                                <div className="rating-value">{movie.user_rating ? `${movie.user_rating}/10` : 'Fără notă'}</div>
                                            </div>
                                        )}
                                    </div>
                                    <img src={`https://image.tmdb.org/t/p/w200${movie.poster_path}`} alt="" style={{opacity: 0.8}} />
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* TELEPORTAREA MODALULUI (Evită orice problemă de CSS/Z-index) */}
            {selectingForRank && createPortal(
                <div 
                    className="modal-overlay" 
                    onClick={(e) => {
                        if (e.target.className === 'modal-overlay') setSelectingForRank(null);
                    }}
                >
                    <div className="safe-modal-content">
                        <div className="modal-header">
                            <h3>Selectează pentru Locul {selectingForRank}</h3>
                            <button type="button" className="btn-close-modal" onClick={() => setSelectingForRank(null)}>✕</button>
                        </div>
                        <div className="modal-movie-grid">
                            {availableMoviesForTop.length > 0 ? (
                                availableMoviesForTop.map(movie => (
                                    <div 
                                        key={movie.tmdb_id || movie.id} 
                                        className="modal-movie-card"
                                        onClick={() => assignToTop5(movie.tmdb_id || movie.id, selectingForRank)}
                                    >
                                        <img src={`https://image.tmdb.org/t/p/w200${movie.poster_path}`} alt="" />
                                        <div className="modal-movie-title">{movie.title || movie.name}</div>
                                    </div>
                                ))
                            ) : (
                                <p style={{color: '#888', gridColumn: '1 / -1', textAlign: 'center', padding: '20px'}}>
                                    Nu ai alte filme vizionate disponibile.
                                </p>
                            )}
                        </div>
                    </div>
                </div>,
                document.body // Asta e magia care îl lipește de body, la suprafață!
            )}
        </div>
    );
};

export default MyStats;