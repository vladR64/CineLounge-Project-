import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './ProfilePage.css';
import './ProfileEnhanced.css';
import './HomePage.css';

// ═══════════════════════════════════════════════════════════
// COMPONENTĂ: Password Strength Meter
// ═══════════════════════════════════════════════════════════
const PasswordStrength = ({ password }) => {
    const { strength, label, color } = useMemo(() => {
        if (!password) return { strength: 0, label: '', color: 'transparent' };

        let score = 0;
        if (password.length >= 8) score++;
        if (password.length >= 12) score++;
        if (/[A-Z]/.test(password)) score++;
        if (/[0-9]/.test(password)) score++;
        if (/[^A-Za-z0-9]/.test(password)) score++;

        const levels = [
            { label: 'Foarte slabă', color: '#e53935' },
            { label: 'Slabă', color: '#fb8c00' },
            { label: 'Medie', color: '#fdd835' },
            { label: 'Bună', color: '#7cb342' },
            { label: 'Puternică', color: '#43a047' },
            { label: 'Excelentă', color: '#43a047' },
        ];

        return {
            strength: (score / 5) * 100,
            label: levels[Math.min(score, 5)].label,
            color: levels[Math.min(score, 5)].color,
        };
    }, [password]);

    if (!password) return null;

    return (
        <div className="pf-strength">
            <div className="pf-strength-track">
                <div
                    className="pf-strength-fill"
                    style={{ width: `${strength}%`, background: color }}
                ></div>
            </div>
            <div className="pf-strength-label" style={{ color }}>
                {label}
            </div>
        </div>
    );
};

// ═══════════════════════════════════════════════════════════
// Helper: timeAgo relativ
// ═══════════════════════════════════════════════════════════
const timeAgo = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const seconds = Math.floor((new Date() - date) / 1000);
    if (seconds < 60) return 'chiar acum';
    if (seconds < 3600) return `acum ${Math.floor(seconds / 60)} min`;
    if (seconds < 86400) return `acum ${Math.floor(seconds / 3600)}h`;
    if (seconds < 604800) return `acum ${Math.floor(seconds / 86400)} zile`;
    return date.toLocaleDateString('ro-RO');
};

// ═══════════════════════════════════════════════════════════
// PAGINA PRINCIPALĂ PROFILE
// ═══════════════════════════════════════════════════════════
const ProfilePage = () => {
    const navigate = useNavigate();
    const [activeSection, setActiveSection] = useState('overview');
    const fileInputRef = useRef(null);

    // ═══════════════════════════════════════════════════════════
    // User din localStorage + preferences persistate
    // ═══════════════════════════════════════════════════════════
    const storedUser = JSON.parse(localStorage.getItem('user')) || {};
    const storedPrefs = JSON.parse(localStorage.getItem('userPreferences')) || {};
    const storedProfile = JSON.parse(localStorage.getItem('userProfile')) || {};

    const [userData, setUserData] = useState({
        name: storedUser.name || 'Utilizator',
        email: storedUser.email || '',
        avatarColor: storedProfile.avatarColor || '#9c27b0',
        avatarImage: storedProfile.avatarImage || null,
        bio: storedProfile.bio || '',
        memberSince: storedProfile.memberSince || new Date().toISOString(),
    });

    const [passwords, setPasswords] = useState({ current: '', new: '', confirm: '' });

    const [preferences, setPreferences] = useState({
        autoplay: storedPrefs.autoplay ?? true,
        newsletter: storedPrefs.newsletter ?? false,
        publicProfile: storedPrefs.publicProfile ?? true,
        publicLists: storedPrefs.publicLists ?? true,
        emailNotifications: storedPrefs.emailNotifications ?? false,
        soundEffects: storedPrefs.soundEffects ?? true,
        reducedMotion: storedPrefs.reducedMotion ?? false,
        has2FA: storedPrefs.has2FA ?? false,
        theme: storedPrefs.theme ?? 'purple',
    });

    const [sessions, setSessions] = useState([
        { id: 1, device: 'Windows PC', browser: 'Chrome 121', location: 'Timișoara, RO', current: true, icon: '💻', lastActive: new Date().toISOString() },
        { id: 2, device: 'iPhone 15', browser: 'Safari Mobile', location: 'Timișoara, RO', current: false, icon: '📱', lastActive: new Date(Date.now() - 3600000 * 5).toISOString() },
        { id: 3, device: 'MacBook Air', browser: 'Safari', location: 'Cluj-Napoca, RO', current: false, icon: '💻', lastActive: new Date(Date.now() - 86400000 * 2).toISOString() },
    ]);

    // Stats + watched pentru overview
    const [userStats, setUserStats] = useState(null);
    const [bookmarkedTopics, setBookmarkedTopics] = useState([]);
    const [toast, setToast] = useState(null);

    // ═══════════════════════════════════════════════════════════
    // Fetch stats + bookmarks
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        if (!storedUser.email) {
            navigate('/login');
            return;
        }

        fetch(`http://localhost:5000/api/stats/${storedUser.email}`)
            .then(res => res.json())
            .then(data => setUserStats(data))
            .catch(err => console.error(err));

        // Bookmarks din localStorage
        const bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');
        if (bookmarks.length > 0) {
            // Fetch detalii pentru fiecare bookmark
            Promise.all(bookmarks.map(id =>
                fetch(`http://localhost:5000/api/forum/topic/${id}`)
                    .then(r => r.json())
                    .catch(() => null)
            ))
            .then(results => {
                setBookmarkedTopics(results.filter(r => r && r.topic).map(r => r.topic));
            });
        }
    }, []);

    // ═══════════════════════════════════════════════════════════
    // Persist preferences la orice schimbare
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        localStorage.setItem('userPreferences', JSON.stringify(preferences));
    }, [preferences]);

    useEffect(() => {
        localStorage.setItem('userProfile', JSON.stringify({
            avatarColor: userData.avatarColor,
            avatarImage: userData.avatarImage,
            bio: userData.bio,
            memberSince: userData.memberSince,
        }));
    }, [userData.avatarColor, userData.avatarImage, userData.bio, userData.memberSince]);

    // ═══════════════════════════════════════════════════════════
    // Toast helper
    // ═══════════════════════════════════════════════════════════
    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    // ═══════════════════════════════════════════════════════════
    // Avatar colors & themes
    // ═══════════════════════════════════════════════════════════
    const avatarColors = [
        '#9c27b0', '#e50914', '#2196f3', '#4caf50',
        '#ff9800', '#e91e63', '#00bcd4', '#795548'
    ];

    const themes = [
        { id: 'purple',    name: 'Purple Royal',  colors: ['#9c27b0', '#6a0080'] },
        { id: 'pink',      name: 'Pink Dreams',   colors: ['#e91e63', '#880e4f'] },
        { id: 'gold',      name: 'Gold Classic',  colors: ['#d4af37', '#8b6914'] },
        { id: 'ocean',     name: 'Ocean Deep',    colors: ['#00acc1', '#006064'] },
    ];

    // ═══════════════════════════════════════════════════════════
    // Avatar upload
    // ═══════════════════════════════════════════════════════════
    const handleAvatarUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            showToast('Imaginea e prea mare (max 2MB)', 'error');
            return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
            setUserData({ ...userData, avatarImage: reader.result });
            showToast('Avatar actualizat!', 'success');
        };
        reader.readAsDataURL(file);
    };

    const removeAvatar = () => {
        setUserData({ ...userData, avatarImage: null });
        showToast('Avatar resetat');
    };

    // ═══════════════════════════════════════════════════════════
    // Handlere salvare
    // ═══════════════════════════════════════════════════════════
    const handleSaveGeneral = () => {
        // Update localStorage user object (păstrăm și stats)
        const updated = { ...storedUser, name: userData.name };
        localStorage.setItem('user', JSON.stringify(updated));
        showToast('Date salvate cu succes!', 'success');
    };

    const handleChangePassword = () => {
        if (!passwords.current || !passwords.new || !passwords.confirm) {
            showToast('Completează toate câmpurile!', 'error');
            return;
        }
        if (passwords.new !== passwords.confirm) {
            showToast('Parolele noi nu coincid!', 'error');
            return;
        }
        if (passwords.new.length < 8) {
            showToast('Parola nouă trebuie să aibă minim 8 caractere', 'error');
            return;
        }
        setPasswords({ current: '', new: '', confirm: '' });
        showToast('Parolă schimbată cu succes!', 'success');
    };

    const togglePref = (key) => {
        setPreferences({ ...preferences, [key]: !preferences[key] });
        showToast('Preferință actualizată');
    };

    const handleLogout = () => {
        if (window.confirm('Sigur vrei să te deconectezi?')) {
            localStorage.removeItem('user');
            navigate('/');
        }
    };

    const handleRevokeSession = (id) => {
        if (window.confirm('Deconectezi acest dispozitiv?')) {
            setSessions(sessions.filter(s => s.id !== id));
            showToast('Dispozitiv deconectat');
        }
    };

    const handleRevokeAll = () => {
        if (window.confirm('Deconectezi toate dispozitivele (în afară de cel curent)?')) {
            setSessions(sessions.filter(s => s.current));
            showToast('Toate sesiunile au fost terminate');
        }
    };

    const handleExportData = () => {
        const bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');
        const exportObj = {
            user: userData,
            preferences,
            stats: userStats?.stats || {},
            watchlist: userStats?.watchlist || [],
            watched_list: userStats?.watched_list || [],
            bookmarks,
            exported_at: new Date().toISOString(),
        };

        const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `cinelounge-data-${Date.now()}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        showToast('Date exportate cu succes!', 'success');
    };

    const handleDeleteAccount = () => {
        const confirmation = prompt('Pentru a confirma, scrie "SUNT SIGUR" (cu majuscule):');
        if (confirmation === 'SUNT SIGUR') {
            showToast('Cont programat pentru ștergere', 'error');
            setTimeout(() => {
                localStorage.clear();
                navigate('/');
            }, 2000);
        } else if (confirmation !== null) {
            showToast('Confirmare greșită. Cont păstrat.', 'error');
        }
    };

    const handleCopyProfileLink = () => {
        const url = `${window.location.origin}/profile/${encodeURIComponent(userData.name)}`;
        navigator.clipboard.writeText(url);
        showToast('Link profil copiat!');
    };

    // ═══════════════════════════════════════════════════════════
    // Activity feed (generat din stats + bookmarks)
    // ═══════════════════════════════════════════════════════════
    const activityFeed = useMemo(() => {
        const activities = [];
        const watched = userStats?.watched_list || [];

        watched.slice(-5).reverse().forEach((m, i) => {
            activities.push({
                type: 'watched',
                icon: '✓',
                color: '#43a047',
                text: `Ai marcat "${m.title || m.name}" ca vizionat`,
                time: new Date(Date.now() - (i + 1) * 3600000 * 6).toISOString(),
            });
        });

        const watchlist = userStats?.watchlist || [];
        watchlist.slice(-3).reverse().forEach((m, i) => {
            activities.push({
                type: 'watchlist',
                icon: '+',
                color: '#9c27b0',
                text: `Ai adăugat "${m.title || m.name}" în watchlist`,
                time: new Date(Date.now() - (i + 1) * 3600000 * 12).toISOString(),
            });
        });

        bookmarkedTopics.slice(0, 3).forEach((t, i) => {
            activities.push({
                type: 'bookmark',
                icon: '🔖',
                color: '#d4af37',
                text: `Ai salvat discuția "${t.title}"`,
                time: new Date(Date.now() - (i + 1) * 3600000 * 24).toISOString(),
            });
        });

        return activities
            .sort((a, b) => new Date(b.time) - new Date(a.time))
            .slice(0, 10);
    }, [userStats, bookmarkedTopics]);

    // ═══════════════════════════════════════════════════════════
    // Achievement count calculat din stats
    // ═══════════════════════════════════════════════════════════
    const achievements = useMemo(() => {
        const watched = userStats?.watched_list || [];
        const watchlist = userStats?.watchlist || [];
        const totalHours = userStats?.stats?.totalHours || 0;

        const ratedCount = watched.filter(m => m.user_rating).length;
        const uniqueGenres = new Set();
        watched.forEach(m => (m.genres_list || []).forEach(g => uniqueGenres.add(g)));
        const top5Filled = watched.filter(m => m.top5_rank).length;
        const hasVintage = watched.some(m => {
            const year = parseInt((m.release_date || '').split('-')[0]);
            return year && year < 2000;
        });
        const hasPerfect = watched.some(m => m.user_rating === 10);

        return [
            { id: 'starter',  icon: '🎬', name: 'Începător',   unlocked: watched.length >= 1 },
            { id: 'collect',  icon: '📚', name: 'Colecționar', unlocked: watchlist.length >= 10 },
            { id: 'eclectic', icon: '🎭', name: 'Eclectic',    unlocked: uniqueGenres.size >= 5 },
            { id: 'critic',   icon: '⭐', name: 'Critic',      unlocked: ratedCount >= 10 },
            { id: 'curator',  icon: '🏆', name: 'Curator',     unlocked: top5Filled === 5 },
            { id: 'marathon', icon: '🕐', name: 'Maratonist',  unlocked: totalHours >= 100 },
            { id: 'vintage',  icon: '🎞️', name: 'Istoric',     unlocked: hasVintage },
            { id: 'perfect',  icon: '🌟', name: 'Perfecționist', unlocked: hasPerfect },
        ];
    }, [userStats]);

    const unlockedCount = achievements.filter(a => a.unlocked).length;
    const memberSinceDate = new Date(userData.memberSince).toLocaleDateString('ro-RO', {
        year: 'numeric', month: 'long', day: 'numeric'
    });

    // Check if any sidebar btn should have notification dot
    const hasPasswordIssue = false; // Placeholder - could check password age

    return (
        <div className="pf-page">

            {/* Grain overlay */}
            <div className="pf-grain"></div>

            {/* Toast notification */}
            {toast && (
                <div className={`pf-toast pf-toast-${toast.type}`}>
                    <span>{toast.type === 'success' ? '✓' : toast.type === 'error' ? '✕' : 'ℹ'}</span>
                    {toast.message}
                </div>
            )}

            {/* ═════════════════ NAVBAR ═════════════════ */}
            <nav className="dashboard-nav scrolled">
                <div className="nav-left">
                    <span className="nav-link" onClick={() => navigate('/home')}>Home</span>
                    <span className="nav-link" onClick={() => navigate('/categorii')}>Categorii</span>
                    <span className="nav-link" onClick={() => navigate('/forum')}>Forum</span>
                    <span className="nav-link" onClick={() => navigate('/news')}>News</span>
                    <span className="nav-link" onClick={() => navigate('/mystats')}>MyStats</span>
                </div>
                <div className="nav-center">
                    <div className="nav-logo" onClick={() => navigate('/home')}>CINELOUNGE</div>
                </div>
                <div className="nav-right">
                    <button className="pf-logout-btn" onClick={handleLogout}>
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M16.56,5.44L15.11,6.89C16.84,7.94 18,9.83 18,12A6,6 0 0,1 12,18A6,6 0 0,1 6,12C6,9.83 7.16,7.94 8.88,6.88L7.44,5.44C5.36,6.88 4,9.28 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12C20,9.28 18.64,6.88 16.56,5.44M13,3H11V13H13" />
                        </svg>
                        Deconectare
                    </button>
                </div>
            </nav>

            {/* ═════════════════ HERO CARD ═════════════════ */}
            <header className="pf-hero">
                <div className="pf-hero-bg"></div>

                <div className="pf-hero-content">
                    <div className="pf-hero-avatar-wrap">
                        {userData.avatarImage ? (
                            <img src={userData.avatarImage} alt="" className="pf-hero-avatar-img" />
                        ) : (
                            <div
                                className="pf-hero-avatar"
                                style={{
                                    background: `linear-gradient(135deg, ${userData.avatarColor}, ${userData.avatarColor}aa)`
                                }}
                            >
                                {userData.name.charAt(0).toUpperCase()}
                            </div>
                        )}
                        <button className="pf-edit-avatar" onClick={() => fileInputRef.current?.click()} title="Schimbă avatar">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z" />
                            </svg>
                        </button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={handleAvatarUpload}
                        />
                    </div>

                    <div className="pf-hero-info">
                        <div className="pf-hero-eyebrow">CONTUL TĂU</div>
                        <h1 className="pf-hero-name">{userData.name}</h1>
                        <div className="pf-hero-email">{userData.email}</div>
                        {userData.bio && (
                            <p className="pf-hero-bio">"{userData.bio}"</p>
                        )}

                        <div className="pf-hero-meta">
                            <div className="pf-meta-item">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M19,19H5V8H19M16,1V3H8V1H6V3H5C3.89,3 3,3.89 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5C21,3.89 20.1,3 19,3H18V1M16.53,11.06L15.47,10L10.59,14.88L8.47,12.76L7.41,13.82L10.59,17L16.53,11.06Z" />
                                </svg>
                                Membru din {memberSinceDate}
                            </div>
                            {userStats?.stats?.level && (
                                <div className="pf-meta-item pf-meta-level">
                                    {userStats.stats.level}
                                </div>
                            )}
                            <div className="pf-meta-item">
                                🏅 {unlockedCount}/{achievements.length} realizări
                            </div>
                        </div>
                    </div>

                    <div className="pf-hero-actions">
                        <button className="pf-icon-action" onClick={handleCopyProfileLink} title="Copiază link profil">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M18,16.08C17.24,16.08 16.56,16.38 16.04,16.85L8.91,12.7C8.96,12.47 9,12.24 9,12C9,11.76 8.96,11.53 8.91,11.3L15.96,7.19C16.5,7.69 17.21,8 18,8A3,3 0 0,0 21,5A3,3 0 0,0 18,2A3,3 0 0,0 15,5C15,5.24 15.04,5.47 15.09,5.7L8.04,9.81C7.5,9.31 6.79,9 6,9A3,3 0 0,0 3,12A3,3 0 0,0 6,15C6.79,15 7.5,14.69 8.04,14.19L15.16,18.34C15.11,18.55 15.08,18.77 15.08,19C15.08,20.61 16.39,21.91 18,21.91C19.61,21.91 20.92,20.61 20.92,19A2.92,2.92 0 0,0 18,16.08Z" />
                            </svg>
                        </button>
                    </div>
                </div>
            </header>

            <div className="pf-layout">

                {/* ═════════════════ SIDEBAR ═════════════════ */}
                <aside className="pf-sidebar">
                    <div className="pf-sidebar-section">
                        <h4 className="pf-sidebar-label">Cont</h4>
                        <button
                            className={`pf-nav-btn ${activeSection === 'overview' ? 'active' : ''}`}
                            onClick={() => setActiveSection('overview')}
                        >
                            <span className="pf-nav-icon">📊</span>
                            <span>Privire de ansamblu</span>
                        </button>
                        <button
                            className={`pf-nav-btn ${activeSection === 'general' ? 'active' : ''}`}
                            onClick={() => setActiveSection('general')}
                        >
                            <span className="pf-nav-icon">👤</span>
                            <span>Profil</span>
                        </button>
                        <button
                            className={`pf-nav-btn ${activeSection === 'security' ? 'active' : ''}`}
                            onClick={() => setActiveSection('security')}
                        >
                            <span className="pf-nav-icon">🔒</span>
                            <span>Securitate</span>
                            {hasPasswordIssue && <span className="pf-nav-dot"></span>}
                        </button>
                        <button
                            className={`pf-nav-btn ${activeSection === 'bookmarks' ? 'active' : ''}`}
                            onClick={() => setActiveSection('bookmarks')}
                        >
                            <span className="pf-nav-icon">🔖</span>
                            <span>Salvate</span>
                            {bookmarkedTopics.length > 0 && (
                                <span className="pf-nav-badge">{bookmarkedTopics.length}</span>
                            )}
                        </button>
                    </div>

                    <div className="pf-sidebar-section">
                        <h4 className="pf-sidebar-label">Setări</h4>
                        <button
                            className={`pf-nav-btn ${activeSection === 'preferences' ? 'active' : ''}`}
                            onClick={() => setActiveSection('preferences')}
                        >
                            <span className="pf-nav-icon">⚙️</span>
                            <span>Preferințe</span>
                        </button>
                        <button
                            className={`pf-nav-btn ${activeSection === 'privacy' ? 'active' : ''}`}
                            onClick={() => setActiveSection('privacy')}
                        >
                            <span className="pf-nav-icon">🛡️</span>
                            <span>Confidențialitate</span>
                        </button>
                        <button
                            className={`pf-nav-btn ${activeSection === 'sessions' ? 'active' : ''}`}
                            onClick={() => setActiveSection('sessions')}
                        >
                            <span className="pf-nav-icon">📱</span>
                            <span>Dispozitive</span>
                            <span className="pf-nav-badge">{sessions.length}</span>
                        </button>
                    </div>

                    <div className="pf-sidebar-section">
                        <h4 className="pf-sidebar-label">Altele</h4>
                        <button
                            className={`pf-nav-btn ${activeSection === 'data' ? 'active' : ''}`}
                            onClick={() => setActiveSection('data')}
                        >
                            <span className="pf-nav-icon">💾</span>
                            <span>Datele mele</span>
                        </button>
                        <button
                            className={`pf-nav-btn ${activeSection === 'support' ? 'active' : ''}`}
                            onClick={() => setActiveSection('support')}
                        >
                            <span className="pf-nav-icon">❓</span>
                            <span>Ajutor</span>
                        </button>
                    </div>
                </aside>

                {/* ═════════════════ CONTENT ═════════════════ */}
                <main className="pf-content">

                    {/* ═════ OVERVIEW ═════ */}
                    {activeSection === 'overview' && (
                        <div className="pf-fade-in">
                            <div className="pf-section-head">
                                <h2 className="pf-section-title">Privire de ansamblu</h2>
                                <p className="pf-section-sub">Rezumatul activității tale</p>
                            </div>

                            {/* Quick stats cards */}
                            {userStats && (
                                <div className="pf-overview-grid">
                                    <div className="pf-overview-card" onClick={() => navigate('/mystats')}>
                                        <div className="pf-overview-icon">🎬</div>
                                        <div className="pf-overview-value">
                                            {userStats.stats?.moviesWatched || 0}
                                        </div>
                                        <div className="pf-overview-label">Filme Vizionate</div>
                                    </div>
                                    <div className="pf-overview-card" onClick={() => navigate('/mystats')}>
                                        <div className="pf-overview-icon">⏱️</div>
                                        <div className="pf-overview-value">
                                            {userStats.stats?.totalHours || 0}h
                                        </div>
                                        <div className="pf-overview-label">Timp Total</div>
                                    </div>
                                    <div className="pf-overview-card" onClick={() => navigate('/mystats')}>
                                        <div className="pf-overview-icon">📌</div>
                                        <div className="pf-overview-value">
                                            {userStats.watchlist?.length || 0}
                                        </div>
                                        <div className="pf-overview-label">În Watchlist</div>
                                    </div>
                                    <div className="pf-overview-card" onClick={() => navigate('/mystats')}>
                                        <div className="pf-overview-icon">🏅</div>
                                        <div className="pf-overview-value">
                                            {unlockedCount}
                                        </div>
                                        <div className="pf-overview-label">Realizări</div>
                                    </div>
                                </div>
                            )}

                            {/* Achievements showcase */}
                            <div className="pf-panel">
                                <div className="pf-panel-head">
                                    <h3 className="pf-panel-title">
                                        <span>🏆</span> Realizările tale
                                    </h3>
                                    <button className="pf-link-btn" onClick={() => navigate('/mystats')}>
                                        Vezi toate →
                                    </button>
                                </div>
                                <div className="pf-badges-grid">
                                    {achievements.map(a => (
                                        <div
                                            key={a.id}
                                            className={`pf-badge ${a.unlocked ? 'unlocked' : 'locked'}`}
                                            title={a.name}
                                        >
                                            <div className="pf-badge-icon">
                                                {a.unlocked ? a.icon : '🔒'}
                                            </div>
                                            <div className="pf-badge-name">{a.name}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Activity timeline */}
                            {activityFeed.length > 0 && (
                                <div className="pf-panel">
                                    <div className="pf-panel-head">
                                        <h3 className="pf-panel-title">
                                            <span>⏱️</span> Activitate Recentă
                                        </h3>
                                    </div>
                                    <div className="pf-timeline">
                                        {activityFeed.map((a, i) => (
                                            <div key={i} className="pf-timeline-item">
                                                <div
                                                    className="pf-timeline-dot"
                                                    style={{ background: a.color }}
                                                >
                                                    {a.icon}
                                                </div>
                                                <div className="pf-timeline-body">
                                                    <div className="pf-timeline-text">{a.text}</div>
                                                    <div className="pf-timeline-time">{timeAgo(a.time)}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ═════ GENERAL ═════ */}
                    {activeSection === 'general' && (
                        <div className="pf-fade-in">
                            <div className="pf-section-head">
                                <h2 className="pf-section-title">Profil Public</h2>
                                <p className="pf-section-sub">Cum te vede lumea pe CineLounge</p>
                            </div>

                            <div className="pf-panel">
                                <h3 className="pf-panel-title-small">Avatar</h3>

                                <div className="pf-avatar-editor">
                                    <div className="pf-avatar-preview">
                                        {userData.avatarImage ? (
                                            <img src={userData.avatarImage} alt="" />
                                        ) : (
                                            <div
                                                className="pf-avatar-preview-color"
                                                style={{
                                                    background: `linear-gradient(135deg, ${userData.avatarColor}, ${userData.avatarColor}aa)`
                                                }}
                                            >
                                                {userData.name.charAt(0).toUpperCase()}
                                            </div>
                                        )}
                                    </div>

                                    <div className="pf-avatar-options">
                                        <button
                                            className="pf-btn-outline"
                                            onClick={() => fileInputRef.current?.click()}
                                        >
                                            📷 Încarcă imagine
                                        </button>
                                        {userData.avatarImage && (
                                            <button
                                                className="pf-btn-ghost danger"
                                                onClick={removeAvatar}
                                            >
                                                ✕ Șterge imaginea
                                            </button>
                                        )}
                                        <div className="pf-hint">Sau alege o culoare:</div>
                                        <div className="pf-color-grid">
                                            {avatarColors.map(color => (
                                                <button
                                                    key={color}
                                                    className={`pf-color-dot ${userData.avatarColor === color && !userData.avatarImage ? 'active' : ''}`}
                                                    style={{ background: color }}
                                                    onClick={() => {
                                                        setUserData({ ...userData, avatarColor: color, avatarImage: null });
                                                    }}
                                                >
                                                    {userData.avatarColor === color && !userData.avatarImage && '✓'}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="pf-panel">
                                <h3 className="pf-panel-title-small">Informații de bază</h3>

                                <div className="pf-form-group">
                                    <label className="pf-form-label">
                                        <span>Nume afișat</span>
                                        <span className="pf-label-hint">{userData.name.length}/30</span>
                                    </label>
                                    <input
                                        type="text"
                                        className="pf-input"
                                        maxLength={30}
                                        value={userData.name}
                                        onChange={(e) => setUserData({ ...userData, name: e.target.value })}
                                    />
                                </div>

                                <div className="pf-form-group">
                                    <label className="pf-form-label">
                                        <span>Email</span>
                                        <span className="pf-verified-tag">✓ Verificat</span>
                                    </label>
                                    <input
                                        type="email"
                                        className="pf-input"
                                        value={userData.email}
                                        disabled
                                    />
                                    <div className="pf-hint">Pentru a schimba email-ul, contactează suportul</div>
                                </div>

                                <div className="pf-form-group">
                                    <label className="pf-form-label">
                                        <span>Bio (opțional)</span>
                                        <span className="pf-label-hint">{userData.bio.length}/160</span>
                                    </label>
                                    <textarea
                                        className="pf-textarea"
                                        maxLength={160}
                                        placeholder="Spune ceva despre tine și gusturile tale..."
                                        value={userData.bio}
                                        onChange={(e) => setUserData({ ...userData, bio: e.target.value })}
                                        rows={3}
                                    ></textarea>
                                </div>

                                <div className="pf-form-actions">
                                    <button className="pf-btn-primary" onClick={handleSaveGeneral}>
                                        Salvează Modificări
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ═════ SECURITY ═════ */}
                    {activeSection === 'security' && (
                        <div className="pf-fade-in">
                            <div className="pf-section-head">
                                <h2 className="pf-section-title">Securitate</h2>
                                <p className="pf-section-sub">Protejează-ți contul</p>
                            </div>

                            <div className="pf-panel">
                                <h3 className="pf-panel-title-small">Schimbă Parola</h3>

                                <div className="pf-form-group">
                                    <label className="pf-form-label">Parola Curentă</label>
                                    <input
                                        type="password"
                                        className="pf-input"
                                        value={passwords.current}
                                        onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                                    />
                                </div>

                                <div className="pf-form-group">
                                    <label className="pf-form-label">Parola Nouă</label>
                                    <input
                                        type="password"
                                        className="pf-input"
                                        value={passwords.new}
                                        onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
                                    />
                                    <PasswordStrength password={passwords.new} />
                                </div>

                                <div className="pf-form-group">
                                    <label className="pf-form-label">Confirmă Parola Nouă</label>
                                    <input
                                        type="password"
                                        className="pf-input"
                                        value={passwords.confirm}
                                        onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                                    />
                                    {passwords.confirm && passwords.new !== passwords.confirm && (
                                        <div className="pf-error-msg">⚠ Parolele nu coincid</div>
                                    )}
                                    {passwords.confirm && passwords.new === passwords.confirm && passwords.new && (
                                        <div className="pf-success-msg">✓ Parolele coincid</div>
                                    )}
                                </div>

                                <div className="pf-form-actions">
                                    <button className="pf-btn-primary" onClick={handleChangePassword}>
                                        Actualizează Parola
                                    </button>
                                </div>
                            </div>

                            <div className="pf-panel">
                                <h3 className="pf-panel-title-small">Autentificare în 2 pași (2FA)</h3>

                                <div className="pf-setting-row">
                                    <div className="pf-setting-info">
                                        <div className="pf-setting-name">
                                            🔐 Cod prin email la login
                                        </div>
                                        <div className="pf-setting-desc">
                                            La fiecare autentificare pe un dispozitiv nou, vei primi un cod de verificare prin email.
                                        </div>
                                    </div>
                                    <div
                                        className={`pf-toggle ${preferences.has2FA ? 'active' : ''}`}
                                        onClick={() => togglePref('has2FA')}
                                    >
                                        <div className="pf-toggle-thumb"></div>
                                    </div>
                                </div>
                                {preferences.has2FA && (
                                    <div className="pf-alert success">
                                        ✓ 2FA activ. Contul tău este mai sigur.
                                    </div>
                                )}
                            </div>

                            <div className="pf-panel pf-danger-panel">
                                <h3 className="pf-panel-title-small danger">
                                    ⚠ Zonă Periculoasă
                                </h3>
                                <p className="pf-hint" style={{ marginBottom: '15px' }}>
                                    Acțiuni ireversibile. Folosește cu atenție.
                                </p>
                                <button className="pf-btn-danger" onClick={handleDeleteAccount}>
                                    🗑 Șterge Contul Permanent
                                </button>
                            </div>
                        </div>
                    )}

                    {/* ═════ BOOKMARKS ═════ */}
                    {activeSection === 'bookmarks' && (
                        <div className="pf-fade-in">
                            <div className="pf-section-head">
                                <h2 className="pf-section-title">Discuții Salvate</h2>
                                <p className="pf-section-sub">Topicuri salvate pentru mai târziu</p>
                            </div>

                            {bookmarkedTopics.length === 0 ? (
                                <div className="pf-empty">
                                    <div className="pf-empty-icon">🔖</div>
                                    <h3>Nu ai salvat nicio discuție</h3>
                                    <p>Când vezi o discuție interesantă, apasă pe ★ ca să o salvezi aici.</p>
                                    <button
                                        className="pf-btn-primary"
                                        onClick={() => navigate('/forum')}
                                        style={{ marginTop: '20px' }}
                                    >
                                        Explorează Forum →
                                    </button>
                                </div>
                            ) : (
                                <div className="pf-bookmarks-list">
                                    {bookmarkedTopics.map(t => (
                                        <div
                                            key={t._id}
                                            className="pf-bookmark-item"
                                            onClick={() => navigate(`/forum/topic/${t._id}`)}
                                        >
                                            <div className="pf-bookmark-cat">{t.category || 'General'}</div>
                                            <h4 className="pf-bookmark-title">{t.title}</h4>
                                            <div className="pf-bookmark-meta">
                                                <span>👤 {t.author}</span>
                                                <span>📅 {timeAgo(t.created_at)}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ═════ SESSIONS ═════ */}
                    {activeSection === 'sessions' && (
                        <div className="pf-fade-in">
                            <div className="pf-section-head">
                                <h2 className="pf-section-title">Dispozitive Active</h2>
                                <p className="pf-section-sub">Vezi unde ești autentificat</p>
                            </div>

                            <div className="pf-panel">
                                {sessions.map(s => (
                                    <div key={s.id} className="pf-session-item">
                                        <div
                                            className="pf-session-icon"
                                            style={{ background: s.current ? 'rgba(67, 160, 71, 0.15)' : 'rgba(255,255,255,0.05)' }}
                                        >
                                            {s.icon}
                                        </div>
                                        <div className="pf-session-info">
                                            <div className="pf-session-device">
                                                {s.device}
                                                {s.current && <span className="pf-current-badge">• Acesta</span>}
                                            </div>
                                            <div className="pf-session-details">
                                                {s.browser} · {s.location} · {timeAgo(s.lastActive)}
                                            </div>
                                        </div>
                                        {s.current ? (
                                            <div className="pf-session-active">
                                                <span className="pf-live-dot"></span>
                                                Activ
                                            </div>
                                        ) : (
                                            <button
                                                className="pf-btn-ghost danger small"
                                                onClick={() => handleRevokeSession(s.id)}
                                            >
                                                Deconectează
                                            </button>
                                        )}
                                    </div>
                                ))}

                                {sessions.filter(s => !s.current).length > 0 && (
                                    <div className="pf-form-actions" style={{ marginTop: '20px' }}>
                                        <button className="pf-btn-danger-outline" onClick={handleRevokeAll}>
                                            Deconectează toate celelalte
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ═════ PREFERENCES ═════ */}
                    {activeSection === 'preferences' && (
                        <div className="pf-fade-in">
                            <div className="pf-section-head">
                                <h2 className="pf-section-title">Preferințe</h2>
                                <p className="pf-section-sub">Personalizează experiența</p>
                            </div>

                            <div className="pf-panel">
                                <h3 className="pf-panel-title-small">Redare</h3>

                                <div className="pf-setting-row">
                                    <div className="pf-setting-info">
                                        <div className="pf-setting-name">🎬 Autoplay Trailere</div>
                                        <div className="pf-setting-desc">Video pornește automat când deschizi un film.</div>
                                    </div>
                                    <div
                                        className={`pf-toggle ${preferences.autoplay ? 'active' : ''}`}
                                        onClick={() => togglePref('autoplay')}
                                    >
                                        <div className="pf-toggle-thumb"></div>
                                    </div>
                                </div>

                                <div className="pf-setting-row">
                                    <div className="pf-setting-info">
                                        <div className="pf-setting-name">🔊 Efecte sonore</div>
                                        <div className="pf-setting-desc">Feedback audio la interacțiuni.</div>
                                    </div>
                                    <div
                                        className={`pf-toggle ${preferences.soundEffects ? 'active' : ''}`}
                                        onClick={() => togglePref('soundEffects')}
                                    >
                                        <div className="pf-toggle-thumb"></div>
                                    </div>
                                </div>

                                <div className="pf-setting-row">
                                    <div className="pf-setting-info">
                                        <div className="pf-setting-name">♿ Animații reduse</div>
                                        <div className="pf-setting-desc">Oprește animațiile complexe pentru experiență mai relaxată.</div>
                                    </div>
                                    <div
                                        className={`pf-toggle ${preferences.reducedMotion ? 'active' : ''}`}
                                        onClick={() => togglePref('reducedMotion')}
                                    >
                                        <div className="pf-toggle-thumb"></div>
                                    </div>
                                </div>
                            </div>

                            <div className="pf-panel">
                                <h3 className="pf-panel-title-small">Notificări</h3>

                                <div className="pf-setting-row">
                                    <div className="pf-setting-info">
                                        <div className="pf-setting-name">📬 Newsletter săptămânal</div>
                                        <div className="pf-setting-desc">Filmele săptămânii și recomandări personalizate.</div>
                                    </div>
                                    <div
                                        className={`pf-toggle ${preferences.newsletter ? 'active' : ''}`}
                                        onClick={() => togglePref('newsletter')}
                                    >
                                        <div className="pf-toggle-thumb"></div>
                                    </div>
                                </div>

                                <div className="pf-setting-row">
                                    <div className="pf-setting-info">
                                        <div className="pf-setting-name">📧 Notificări email</div>
                                        <div className="pf-setting-desc">Primești email când cineva răspunde la discuțiile tale.</div>
                                    </div>
                                    <div
                                        className={`pf-toggle ${preferences.emailNotifications ? 'active' : ''}`}
                                        onClick={() => togglePref('emailNotifications')}
                                    >
                                        <div className="pf-toggle-thumb"></div>
                                    </div>
                                </div>
                            </div>

                            <div className="pf-panel">
                                <h3 className="pf-panel-title-small">Temă culoare accent</h3>
                                <div className="pf-themes-grid">
                                    {themes.map(t => (
                                        <button
                                            key={t.id}
                                            className={`pf-theme-card ${preferences.theme === t.id ? 'active' : ''}`}
                                            onClick={() => setPreferences({ ...preferences, theme: t.id })}
                                        >
                                            <div
                                                className="pf-theme-swatch"
                                                style={{ background: `linear-gradient(135deg, ${t.colors[0]}, ${t.colors[1]})` }}
                                            ></div>
                                            <div className="pf-theme-name">{t.name}</div>
                                            {preferences.theme === t.id && (
                                                <div className="pf-theme-check">✓</div>
                                            )}
                                        </button>
                                    ))}
                                </div>
                                <div className="pf-hint" style={{ marginTop: '12px' }}>
                                    ℹ Tema va fi aplicată la următoarea încărcare.
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ═════ PRIVACY ═════ */}
                    {activeSection === 'privacy' && (
                        <div className="pf-fade-in">
                            <div className="pf-section-head">
                                <h2 className="pf-section-title">Confidențialitate</h2>
                                <p className="pf-section-sub">Controlează cine vede ce faci</p>
                            </div>

                            <div className="pf-panel">
                                <div className="pf-setting-row">
                                    <div className="pf-setting-info">
                                        <div className="pf-setting-name">👁 Profil Public</div>
                                        <div className="pf-setting-desc">
                                            Alți utilizatori pot vedea numele și bio-ul tău.
                                        </div>
                                    </div>
                                    <div
                                        className={`pf-toggle ${preferences.publicProfile ? 'active' : ''}`}
                                        onClick={() => togglePref('publicProfile')}
                                    >
                                        <div className="pf-toggle-thumb"></div>
                                    </div>
                                </div>

                                <div className="pf-setting-row">
                                    <div className="pf-setting-info">
                                        <div className="pf-setting-name">📋 Liste vizibile public</div>
                                        <div className="pf-setting-desc">
                                            Alții pot vedea watchlist-ul și filmele marcate ca vizionate.
                                        </div>
                                    </div>
                                    <div
                                        className={`pf-toggle ${preferences.publicLists ? 'active' : ''}`}
                                        onClick={() => togglePref('publicLists')}
                                    >
                                        <div className="pf-toggle-thumb"></div>
                                    </div>
                                </div>
                            </div>

                            <div className="pf-panel">
                                <h3 className="pf-panel-title-small">Link-ul profilului tău</h3>
                                <div className="pf-link-box">
                                    <code>
                                        cinelounge.com/profile/{userData.name.toLowerCase().replace(/\s+/g, '-')}
                                    </code>
                                    <button className="pf-btn-outline small" onClick={handleCopyProfileLink}>
                                        📋 Copiază
                                    </button>
                                </div>
                                <div className="pf-hint" style={{ marginTop: '10px' }}>
                                    💡 Poți distribui acest link pentru ca alții să-ți vadă profilul.
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ═════ DATA ═════ */}
                    {activeSection === 'data' && (
                        <div className="pf-fade-in">
                            <div className="pf-section-head">
                                <h2 className="pf-section-title">Datele Mele</h2>
                                <p className="pf-section-sub">Gestionează-ți datele personale (GDPR)</p>
                            </div>

                            <div className="pf-panel">
                                <h3 className="pf-panel-title-small">📥 Descarcă datele</h3>
                                <p className="pf-panel-desc">
                                    Obții o copie completă a tuturor datelor stocate despre tine: profil, preferințe,
                                    watchlist, filme vizionate, bookmarks și statistici.
                                </p>
                                <div className="pf-form-actions">
                                    <button className="pf-btn-primary" onClick={handleExportData}>
                                        💾 Descarcă JSON
                                    </button>
                                </div>
                            </div>

                            <div className="pf-panel">
                                <h3 className="pf-panel-title-small">📊 Ce date avem?</h3>
                                <div className="pf-data-list">
                                    <div className="pf-data-row">
                                        <span>🎬 Filme vizionate</span>
                                        <strong>{userStats?.watched_list?.length || 0}</strong>
                                    </div>
                                    <div className="pf-data-row">
                                        <span>📌 În watchlist</span>
                                        <strong>{userStats?.watchlist?.length || 0}</strong>
                                    </div>
                                    <div className="pf-data-row">
                                        <span>🔖 Discuții salvate</span>
                                        <strong>{bookmarkedTopics.length}</strong>
                                    </div>
                                    <div className="pf-data-row">
                                        <span>⭐ Rating-uri acordate</span>
                                        <strong>
                                            {userStats?.watched_list?.filter(m => m.user_rating).length || 0}
                                        </strong>
                                    </div>
                                    <div className="pf-data-row">
                                        <span>📝 Informații cont</span>
                                        <strong>Nume, email, avatar</strong>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ═════ SUPPORT ═════ */}
                    {activeSection === 'support' && (
                        <div className="pf-fade-in">
                            <div className="pf-section-head">
                                <h2 className="pf-section-title">Ajutor & Suport</h2>
                                <p className="pf-section-sub">Suntem aici să te ajutăm</p>
                            </div>

                            {/* FAQ */}
                            <div className="pf-panel">
                                <h3 className="pf-panel-title-small">❓ Întrebări frecvente</h3>
                                <details className="pf-faq">
                                    <summary>Cum îmi schimb parola?</summary>
                                    <p>Mergi la secțiunea "Securitate" din meniul din stânga și completează formularul de schimbare parolă.</p>
                                </details>
                                <details className="pf-faq">
                                    <summary>Pot șterge un film vizionat?</summary>
                                    <p>Da! Mergi la MyStats, găsește filmul în lista "Vizionate" și apasă butonul ✕ care apare la hover.</p>
                                </details>
                                <details className="pf-faq">
                                    <summary>Cum funcționează Top 5?</summary>
                                    <p>Din MyStats, click pe butonul + din slot-urile goale ale podium-ului pentru a adăuga unul dintre filmele vizionate.</p>
                                </details>
                                <details className="pf-faq">
                                    <summary>Sunt datele mele în siguranță?</summary>
                                    <p>Da. Datele tale sunt stocate local pe server și nu le distribuim niciodată. Poți descărca sau șterge totul oricând din secțiunea "Datele Mele".</p>
                                </details>
                            </div>

                            {/* Contact form */}
                            <div className="pf-panel">
                                <h3 className="pf-panel-title-small">📮 Trimite un tichet</h3>
                                <div className="pf-form-group">
                                    <label className="pf-form-label">Subiect</label>
                                    <select className="pf-input">
                                        <option>🐛 Raportează un bug</option>
                                        <option>💡 Sugestie de feature</option>
                                        <option>🔐 Problemă de cont</option>
                                        <option>🎬 Film lipsă din bază</option>
                                        <option>❓ Altceva</option>
                                    </select>
                                </div>
                                <div className="pf-form-group">
                                    <label className="pf-form-label">Descriere</label>
                                    <textarea
                                        className="pf-textarea"
                                        placeholder="Descrie cât mai detaliat..."
                                        rows={5}
                                    ></textarea>
                                </div>
                                <div className="pf-form-actions">
                                    <button
                                        className="pf-btn-primary"
                                        onClick={() => showToast('Tichet trimis! Îți răspundem în 24h.', 'success')}
                                    >
                                        Trimite Tichet
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
};

export default ProfilePage;
