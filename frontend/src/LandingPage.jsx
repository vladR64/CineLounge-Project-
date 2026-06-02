import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import './LandingPage.css';
import './LandingEnhanced.css';

// ═══════════════════════════════════════════════════════════
// COMPONENTĂ: Counter animat la scroll
// ═══════════════════════════════════════════════════════════
const AnimatedCounter = ({ target, duration = 1500, suffix = '' }) => {
    const [count, setCount] = useState(0);
    const ref = useRef(null);
    const hasAnimated = useRef(false);

    useEffect(() => {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting && !hasAnimated.current) {
                    hasAnimated.current = true;
                    const startTime = performance.now();
                    const tick = (now) => {
                        const elapsed = now - startTime;
                        const progress = Math.min(elapsed / duration, 1);
                        const eased = 1 - Math.pow(1 - progress, 3);
                        setCount(Math.floor(eased * target));
                        if (progress < 1) requestAnimationFrame(tick);
                        else setCount(target);
                    };
                    requestAnimationFrame(tick);
                }
            });
        }, { threshold: 0.3 });

        if (ref.current) observer.observe(ref.current);
        return () => observer.disconnect();
    }, [target, duration]);

    return <span ref={ref}>{count}{suffix}</span>;
};

// ═══════════════════════════════════════════════════════════
// COMPONENTĂ: Movie Row pentru showcase
// ═══════════════════════════════════════════════════════════
const MovieRow = ({ title, fetchUrl, icon }) => {
    const [movies, setMovies] = useState([]);
    const sliderRef = useRef(null);

    useEffect(() => {
        fetch(fetchUrl)
            .then(res => res.json())
            .then(data => setMovies(data || []))
            .catch(err => console.error(err));
    }, [fetchUrl]);

    const scrollBy = (amount) => {
        if (sliderRef.current) sliderRef.current.scrollLeft += amount;
    };

    return (
        <div className="le-movie-row reveal">
            <div className="le-row-header">
                <span className="le-row-icon">{icon}</span>
                <h2 className="le-row-title">{title}</h2>
            </div>
            <div className="le-row-wrap">
                <button className="le-row-arrow left" onClick={() => scrollBy(-500)}>
                    <svg viewBox="0 0 24 24"><path fill="currentColor" d="M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z"/></svg>
                </button>
                <div className="le-row-slider" ref={sliderRef}>
                    {movies.map(movie => (
                        <div key={movie._id || movie.id} className="le-movie-card">
                            <img
                                src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                                alt={movie.title}
                                loading="lazy"
                                draggable="false"
                            />
                            {movie.vote_average > 0 && (
                                <div className="le-card-rating">⭐ {movie.vote_average.toFixed(1)}</div>
                            )}
                            <div className="le-card-overlay">
                                <div className="le-card-title">{movie.title || movie.name}</div>
                                <div className="le-card-year">
                                    {movie.release_date?.split('-')[0]}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
                <button className="le-row-arrow right" onClick={() => scrollBy(500)}>
                    <svg viewBox="0 0 24 24"><path fill="currentColor" d="M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z"/></svg>
                </button>
            </div>
        </div>
    );
};

// ═══════════════════════════════════════════════════════════
// PAGINA PRINCIPALĂ LANDING
// ═══════════════════════════════════════════════════════════
const LandingPage = () => {
    const navigate = useNavigate();
    const [heroMovies, setHeroMovies] = useState([]);
    const [heroIndex, setHeroIndex] = useState(0);
    const [scrolled, setScrolled] = useState(false);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
    const heroRef = useRef(null);

    // Redirect dacă e deja logat
    useEffect(() => {
        const user = localStorage.getItem('user');
        if (user) {
            navigate('/home');
        }
    }, [navigate]);

    // Fetch hero backdrops
    useEffect(() => {
        fetch('http://localhost:5000/api/popular')
            .then(res => res.json())
            .then(data => {
                const withBackdrop = (data || []).filter(m => m.backdrop_path);
                setHeroMovies(withBackdrop.slice(0, 6));
            })
            .catch(err => console.error(err));
    }, []);

    // Auto-rotate hero la 8s
    useEffect(() => {
        if (heroMovies.length === 0) return;
        const interval = setInterval(() => {
            setHeroIndex(prev => (prev + 1) % heroMovies.length);
        }, 8000);
        return () => clearInterval(interval);
    }, [heroMovies]);

    // Scroll navbar
    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 50);
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Mouse parallax pe hero
    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!heroRef.current) return;
            const rect = heroRef.current.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width - 0.5;
            const y = (e.clientY - rect.top) / rect.height - 0.5;
            setMousePos({ x, y });
        };
        const hero = heroRef.current;
        if (hero) hero.addEventListener('mousemove', handleMouseMove);
        return () => {
            if (hero) hero.removeEventListener('mousemove', handleMouseMove);
        };
    }, []);

    // Scroll reveal
    useEffect(() => {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('active');
                }
            });
        }, { threshold: 0.15 });

        const reveals = document.querySelectorAll('.reveal');
        reveals.forEach((el) => observer.observe(el));
        return () => reveals.forEach((el) => observer.unobserve(el));
    }, [heroMovies]);

    // Smooth scroll la anchor
    const scrollToSection = (id) => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    };

    const currentHero = heroMovies[heroIndex];

    const features = [
        {
            icon: '🎬',
            title: 'Librărie Vastă',
            desc: 'Mii de filme și seriale indexate, de la clasice la ultimele lansări. Totul într-un singur loc.',
            gradient: 'linear-gradient(135deg, #9c27b0, #6a0080)',
        },
        {
            icon: '🧠',
            title: 'Recomandări Personalizate',
            desc: 'Algoritm inteligent care învață ce îți place și îți sugerează filme pe care le vei iubi.',
            gradient: 'linear-gradient(135deg, #e91e63, #880e4f)',
        },
        {
            icon: '💬',
            title: 'Comunitate Activă',
            desc: 'Discută teorii, lasă recenzii, dezbate filme cu cinefili reali din România.',
            gradient: 'linear-gradient(135deg, #d4af37, #8b6914)',
        },
        {
            icon: '📊',
            title: 'Statistici Personale',
            desc: 'Dashboard propriu cu ore vizionate, genuri favorite, achievements și level system.',
            gradient: 'linear-gradient(135deg, #00bcd4, #006064)',
        },
        {
            icon: '📌',
            title: 'Watchlist Inteligent',
            desc: 'Organizează filmele în "Vreau să văd" și "Am văzut". Nu mai uita niciodată un titlu.',
            gradient: 'linear-gradient(135deg, #ff6ec7, #c2185b)',
        },
        {
            icon: '🏆',
            title: 'Top 5 Personal',
            desc: 'Construiește-ți Hall of Fame-ul propriu cu cele mai iubite filme. Distribuie-l prietenilor.',
            gradient: 'linear-gradient(135deg, #ba68c8, #4a148c)',
        },
    ];

    const testimonials = [
        {
            name: 'Andrei M.',
            avatar: 'A',
            color: '#9c27b0',
            role: 'Cinefil din 2015',
            text: 'Am folosit tot felul de aplicații de filme, dar CineLounge e prima care chiar înțelege ce îmi place. Recomandările sunt surprinzător de precise.',
            rating: 5,
        },
        {
            name: 'Maria D.',
            avatar: 'M',
            color: '#e91e63',
            role: 'Critic amator',
            text: 'Forum-ul e cea mai bună parte. Discuții serioase despre filme, fără spam. Exact ce căutam de mult.',
            rating: 5,
        },
        {
            name: 'Cristian P.',
            avatar: 'C',
            color: '#d4af37',
            role: 'Maratonist de seriale',
            text: 'Statisticile personale sunt geniale. Am descoperit că am văzut 500+ ore de film anul trecut. Achievements-urile mă motivează să explorez genuri noi.',
            rating: 5,
        },
    ];

    const faqs = [
        {
            q: 'Este gratuit să folosesc CineLounge?',
            a: 'Da, CineLounge este complet gratuit. Nu există reclame, nu există abonamente ascunse. Îți oferim o experiență premium fără costuri.',
        },
        {
            q: 'Este vreo modalitate de a viziona filmele direct pe platformă?',
            a: 'Nu, CineLounge e o platformă de descoperire și organizare. Îți oferim trailere, informații, recenzii și comunitate — dar filmele le vizionezi pe serviciile tale preferate.',
        },
        {
            q: 'Cum funcționează recomandările AI?',
            a: 'Algoritmul nostru analizează genurile pe care le preferi, rating-urile pe care le dai și filmele din watchlist, apoi îți sugerează titluri similare. Cu cât interacționezi mai mult, cu atât devin mai precise.',
        },
        {
            q: 'Datele mele sunt în siguranță?',
            a: 'Absolut. Datele sunt stocate local pe server, nu le distribuim nimănui, iar tu poți descărca sau șterge totul oricând (GDPR compliant).',
        },
        {
            q: 'Pot folosi aplicația pe telefon?',
            a: 'Da, CineLounge e complet responsive și funcționează perfect pe orice dispozitiv — mobil, tabletă, desktop.',
        },
    ];

    return (
        <div className="le-page">
            {/* Grain overlay */}
            <div className="le-grain"></div>

            {/* ═════════════════ NAVBAR ═════════════════ */}
            <nav className={`le-nav ${scrolled ? 'scrolled' : ''}`}>
                <div className="le-nav-inner">
                    <div className="le-logo" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                        CINELOUNGE
                    </div>

                    <div className="le-nav-links">
                        <span onClick={() => scrollToSection('features')}>Funcționalități</span>
                        <span onClick={() => scrollToSection('demo')}>Demo</span>
                        <span onClick={() => scrollToSection('testimonials')}>Recenzii</span>
                        <span onClick={() => scrollToSection('faq')}>FAQ</span>
                    </div>

                    <div className="le-nav-actions">
                        <button
                            className="le-nav-btn-ghost"
                            onClick={() => navigate('/login')}
                        >
                            Intră în cont
                        </button>
                        <button
                            className="le-nav-btn-primary"
                            onClick={() => navigate('/register')}
                        >
                            Creează Cont
                        </button>
                    </div>
                </div>
            </nav>

            {/* ═════════════════ HERO ═════════════════ */}
            <section className="le-hero" ref={heroRef}>
                {/* Backdrop carousel */}
                {heroMovies.map((movie, idx) => (
                    <div
                        key={movie._id}
                        className={`le-hero-slide ${idx === heroIndex ? 'active' : ''}`}
                        style={{
                            backgroundImage: `url(https://image.tmdb.org/t/p/original${movie.backdrop_path})`,
                            transform: `scale(1.1) translate(${mousePos.x * -10}px, ${mousePos.y * -10}px)`,
                        }}
                    ></div>
                ))}

                {/* Fallback dacă nu are filme */}
                {heroMovies.length === 0 && (
                    <div className="le-hero-slide active le-hero-fallback"></div>
                )}

                {/* Gradient overlay */}
                <div className="le-hero-overlay"></div>

                {/* Content */}
                <div className="le-hero-content">
                    <div className="le-hero-eyebrow">
                        <span className="le-eyebrow-dot"></span>
                        PLATFORMA PENTRU CINEFILI ROMÂNI
                    </div>

                    <h1 className="le-hero-title">
                        Descoperă <em>universul</em> cinematografic <br/>
                        <span className="le-hero-highlight">personalizat pentru tine</span>
                    </h1>

                    <p className="le-hero-sub">
                        Mii de filme, recomandări AI, comunitate activă și statistici personale.
                        Toate într-un singur loc. Gratuit.
                    </p>

                    <div className="le-hero-actions">
                        <button
                            className="le-btn-primary"
                            onClick={() => navigate('/register')}
                        >
                            <span>Începe gratuit</span>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M4,11V13H16L10.5,18.5L11.92,19.92L19.84,12L11.92,4.08L10.5,5.5L16,11H4Z" />
                            </svg>
                        </button>
                        <button
                            className="le-btn-ghost"
                            onClick={() => navigate('/login')}
                        >
                            Am deja cont →
                        </button>
                    </div>

                    {/* Trust indicators */}
                    <div className="le-hero-trust">
                        <div className="le-trust-item">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12,1L3,5V11C3,16.55 6.84,21.74 12,23C17.16,21.74 21,16.55 21,11V5L12,1M10,17L6,13L7.41,11.59L10,14.17L16.59,7.58L18,9L10,17Z"/>
                            </svg>
                            100% Gratuit
                        </div>
                        <div className="le-trust-dot"></div>
                        <div className="le-trust-item">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M10,17L5,12L6.41,10.59L10,14.17L17.59,6.58L19,8"/>
                            </svg>
                            Fără reclame
                        </div>
                        <div className="le-trust-dot"></div>
                        <div className="le-trust-item">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12,1L3,5V11C3,16.55 6.84,21.74 12,23C17.16,21.74 21,16.55 21,11V5L12,1"/>
                            </svg>
                            GDPR Compliant
                        </div>
                    </div>
                </div>

                {/* Carousel dots */}
                {heroMovies.length > 1 && (
                    <div className="le-hero-dots">
                        {heroMovies.map((_, idx) => (
                            <button
                                key={idx}
                                className={`le-hero-dot ${idx === heroIndex ? 'active' : ''}`}
                                onClick={() => setHeroIndex(idx)}
                            ></button>
                        ))}
                    </div>
                )}

                {/* Scroll indicator */}
                <div className="le-scroll-indicator" onClick={() => scrollToSection('stats')}>
                    <div className="le-scroll-text">Scroll</div>
                    <div className="le-scroll-line"></div>
                </div>
            </section>

            {/* ═════════════════ STATS ═════════════════ */}
            <section className="le-stats" id="stats">
                <div className="le-container">
                    <div className="le-stats-grid reveal">
                        <div className="le-stat">
                            <div className="le-stat-value">
                                <AnimatedCounter target={5000} suffix="+" />
                            </div>
                            <div className="le-stat-label">Filme & Seriale</div>
                        </div>
                        <div className="le-stat-divider"></div>
                        <div className="le-stat">
                            <div className="le-stat-value">
                                <AnimatedCounter target={20} suffix="+" />
                            </div>
                            <div className="le-stat-label">Genuri Diferite</div>
                        </div>
                        <div className="le-stat-divider"></div>
                        <div className="le-stat">
                            <div className="le-stat-value">
                                <AnimatedCounter target={8} />
                            </div>
                            <div className="le-stat-label">Achievement-uri</div>
                        </div>
                        <div className="le-stat-divider"></div>
                        <div className="le-stat">
                            <div className="le-stat-value le-stat-free">
                                0 €
                            </div>
                            <div className="le-stat-label">Pentru Totdeauna</div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ═════════════════ MOVIE SHOWCASE ═════════════════ */}
            <section className="le-showcase">
                <div className="le-section-header reveal">
                    <div className="le-section-eyebrow">TITLURI DISPONIBILE</div>
                    <h2 className="le-section-title">
                        Mii de titluri, <em>un singur loc</em>
                    </h2>
                    <p className="le-section-sub">
                        De la blockbustere la filme indie. Tot ce poți dori, indexat cu grijă.
                    </p>
                </div>

                <MovieRow title="În Curând" icon="🎬" fetchUrl="http://localhost:5000/api/upcoming" />
                <MovieRow title="Populare Acum" icon="🔥" fetchUrl="http://localhost:5000/api/popular" />
            </section>

            {/* ═════════════════ FEATURES ═════════════════ */}
            <section className="le-features" id="features">
                <div className="le-container">
                    <div className="le-section-header reveal">
                        <div className="le-section-eyebrow">FUNCȚIONALITĂȚI</div>
                        <h2 className="le-section-title">
                            Totul pentru <em>cinefili</em>
                        </h2>
                        <p className="le-section-sub">
                            Şase motive pentru care CineLounge e diferit de orice altceva.
                        </p>
                    </div>

                    <div className="le-features-grid">
                        {features.map((f, i) => (
                            <div
                                key={i}
                                className="le-feature-card reveal"
                                style={{ transitionDelay: `${i * 0.08}s` }}
                            >
                                <div
                                    className="le-feature-icon"
                                    style={{ background: f.gradient }}
                                >
                                    {f.icon}
                                </div>
                                <h3 className="le-feature-title">{f.title}</h3>
                                <p className="le-feature-desc">{f.desc}</p>
                                <div className="le-feature-arrow">→</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ═════════════════ DEMO SECTION ═════════════════ */}
            <section className="le-demo" id="demo">
                <div className="le-container">
                    <div className="le-section-header reveal">
                        <div className="le-section-eyebrow">CUM ARATĂ</div>
                        <h2 className="le-section-title">
                            Dashboard-ul <em>tău personal</em>
                        </h2>
                        <p className="le-section-sub">
                            O interfață premium concepută pentru cinefili exigenți.
                        </p>
                    </div>

                    <div className="le-demo-grid">
                        {/* Mock dashboard preview 1 — Stats */}
                        <div className="le-demo-card reveal le-demo-large">
                            <div className="le-demo-browser">
                                <div className="le-demo-dots">
                                    <span></span><span></span><span></span>
                                </div>
                                <div className="le-demo-url">cinelounge.ro/mystats</div>
                            </div>
                            <div className="le-demo-content le-demo-stats">
                                <div className="le-demo-hero">
                                    <div className="le-demo-avatar">A</div>
                                    <div>
                                        <div className="le-demo-eyebrow">BUN VENIT</div>
                                        <div className="le-demo-name">Andrei M.</div>
                                        <div className="le-demo-level">🎬 Cinefil • 142h vizionate</div>
                                    </div>
                                </div>
                                <div className="le-demo-mini-stats">
                                    <div className="le-demo-mini"><div className="le-demo-mini-num">87</div><div className="le-demo-mini-lbl">Filme</div></div>
                                    <div className="le-demo-mini"><div className="le-demo-mini-num">23</div><div className="le-demo-mini-lbl">Seriale</div></div>
                                    <div className="le-demo-mini"><div className="le-demo-mini-num">142h</div><div className="le-demo-mini-lbl">Ore</div></div>
                                </div>
                                <div className="le-demo-bars">
                                    <div className="le-demo-bar"><span>Drama</span><div className="le-demo-bar-fill" style={{width: '78%'}}></div></div>
                                    <div className="le-demo-bar"><span>Action</span><div className="le-demo-bar-fill" style={{width: '55%'}}></div></div>
                                    <div className="le-demo-bar"><span>Sci-Fi</span><div className="le-demo-bar-fill" style={{width: '40%'}}></div></div>
                                </div>
                            </div>
                            <div className="le-demo-label">
                                <span>📊</span> Statistici Personale
                            </div>
                        </div>

                        {/* Mock dashboard 2 — Forum */}
                        <div className="le-demo-card reveal">
                            <div className="le-demo-browser">
                                <div className="le-demo-dots">
                                    <span></span><span></span><span></span>
                                </div>
                                <div className="le-demo-url">cinelounge.ro/forum</div>
                            </div>
                            <div className="le-demo-content le-demo-forum">
                                <div className="le-demo-topic">
                                    <div className="le-demo-cat" style={{background: 'rgba(229, 9, 20, 0.15)', color: '#e50914'}}>TEORII</div>
                                    <div className="le-demo-topic-title">Este Deckard un replicant?</div>
                                    <div className="le-demo-topic-meta">💬 24 · ❤️ 45</div>
                                </div>
                                <div className="le-demo-topic">
                                    <div className="le-demo-cat" style={{background: 'rgba(70, 211, 105, 0.15)', color: '#46d369'}}>RECENZII</div>
                                    <div className="le-demo-topic-title">Dune: Part Two — capodoperă</div>
                                    <div className="le-demo-topic-meta">💬 67 · ❤️ 120</div>
                                </div>
                                <div className="le-demo-topic">
                                    <div className="le-demo-cat" style={{background: 'rgba(33, 150, 243, 0.15)', color: '#2196f3'}}>NEWS</div>
                                    <div className="le-demo-topic-title">Nolan anunță filmul următor</div>
                                    <div className="le-demo-topic-meta">💬 8 · ❤️ 34</div>
                                </div>
                            </div>
                            <div className="le-demo-label">
                                <span>💬</span> Comunitate Forum
                            </div>
                        </div>

                        {/* Mock dashboard 3 — Top 5 */}
                        <div className="le-demo-card reveal">
                            <div className="le-demo-browser">
                                <div className="le-demo-dots">
                                    <span></span><span></span><span></span>
                                </div>
                                <div className="le-demo-url">cinelounge.ro/hall-of-fame</div>
                            </div>
                            <div className="le-demo-content le-demo-podium">
                                <div className="le-demo-podium-title">🏆 HALL OF FAME</div>
                                <div className="le-demo-podium-stage">
                                    <div className="le-demo-slot le-demo-slot-2">
                                        <div className="le-demo-poster" style={{background: 'linear-gradient(135deg, #333, #111)'}}>#2</div>
                                    </div>
                                    <div className="le-demo-slot le-demo-slot-1">
                                        <div className="le-demo-poster gold" style={{background: 'linear-gradient(135deg, #d4af37, #8b6914)'}}>🥇</div>
                                    </div>
                                    <div className="le-demo-slot le-demo-slot-3">
                                        <div className="le-demo-poster" style={{background: 'linear-gradient(135deg, #333, #111)'}}>#3</div>
                                    </div>
                                </div>
                            </div>
                            <div className="le-demo-label">
                                <span>🏆</span> Top 5 Personal
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ═════════════════ TESTIMONIALS ═════════════════ */}
            <section className="le-testimonials" id="testimonials">
                <div className="le-container">
                    <div className="le-section-header reveal">
                        <div className="le-section-eyebrow">RECENZII UTILIZATORI</div>
                        <h2 className="le-section-title">
                            Ce spun <em>cinefilii</em>
                        </h2>
                        <p className="le-section-sub">
                            Experiențele reale ale comunității noastre.
                        </p>
                    </div>

                    <div className="le-testimonials-grid">
                        {testimonials.map((t, i) => (
                            <div
                                key={i}
                                className="le-testimonial reveal"
                                style={{ transitionDelay: `${i * 0.1}s` }}
                            >
                                <div className="le-testimonial-stars">
                                    {[...Array(t.rating)].map((_, s) => (
                                        <span key={s}>★</span>
                                    ))}
                                </div>
                                <p className="le-testimonial-text">"{t.text}"</p>
                                <div className="le-testimonial-author">
                                    <div
                                        className="le-testimonial-avatar"
                                        style={{ background: `linear-gradient(135deg, ${t.color}, ${t.color}aa)` }}
                                    >
                                        {t.avatar}
                                    </div>
                                    <div>
                                        <div className="le-testimonial-name">{t.name}</div>
                                        <div className="le-testimonial-role">{t.role}</div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ═════════════════ FAQ ═════════════════ */}
            <section className="le-faq" id="faq">
                <div className="le-container">
                    <div className="le-section-header reveal">
                        <div className="le-section-eyebrow">ÎNTREBĂRI FRECVENTE</div>
                        <h2 className="le-section-title">
                            Ai <em>întrebări?</em>
                        </h2>
                        <p className="le-section-sub">
                            Răspunsuri la cele mai comune nedumeriri.
                        </p>
                    </div>

                    <div className="le-faq-list">
                        {faqs.map((f, i) => (
                            <details
                                key={i}
                                className="le-faq-item reveal"
                                style={{ transitionDelay: `${i * 0.05}s` }}
                            >
                                <summary>
                                    <span>{f.q}</span>
                                    <span className="le-faq-icon">+</span>
                                </summary>
                                <p>{f.a}</p>
                            </details>
                        ))}
                    </div>
                </div>
            </section>

            {/* ═════════════════ FINAL CTA ═════════════════ */}
            <section className="le-cta">
                <div className="le-cta-bg"></div>
                <div className="le-cta-content reveal">
                    <h2 className="le-cta-title">
                        Gata să începi <br/>
                        <em>aventura cinematografică?</em>
                    </h2>
                    <p className="le-cta-sub">
                        Creează-ți contul în 30 de secunde. Fără card, fără angajament.
                    </p>
                    <div className="le-cta-actions">
                        <button
                            className="le-btn-primary le-btn-large"
                            onClick={() => navigate('/register')}
                        >
                            Creează Cont Gratuit
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M4,11V13H16L10.5,18.5L11.92,19.92L19.84,12L11.92,4.08L10.5,5.5L16,11H4Z" />
                            </svg>
                        </button>
                    </div>
                    <div className="le-cta-footer">
                        🔒 Datele tale sunt în siguranță · 💳 Niciodată nu-ți vom cere cardul
                    </div>
                </div>
            </section>

            {/* ═════════════════ FOOTER ═════════════════ */}
            <footer className="le-footer">
                <div className="le-footer-inner">
                    <div className="le-footer-brand">
                        <div className="le-footer-logo">CINELOUNGE</div>
                        <p className="le-footer-tagline">
                            Locul unde filmele prind viață. Pentru cinefilii reali.
                        </p>
                        <div className="le-footer-social">
                            <a href="#" title="Facebook">
                                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                    <path d="M12 2.04C6.5 2.04 2 6.53 2 12.06C2 17.06 5.66 21.21 10.44 21.96V14.96H7.9V12.06H10.44V9.85C10.44 7.34 11.93 5.96 14.15 5.96C15.21 5.96 16.12 6.04 16.12 6.04V8.51H15.02C13.78 8.51 13.39 9.28 13.39 10.07V12.06H16.18L15.73 14.96H13.39V21.96C18.18 21.21 22 17.06 22 12.06C22 6.53 17.5 2.04 12 2.04Z"/>
                                </svg>
                            </a>
                            <a href="#" title="Instagram">
                                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                    <path d="M7.8,2H16.2C19.4,2 22,4.6 22,7.8V16.2A5.8,5.8 0 0,1 16.2,22H7.8C4.6,22 2,19.4 2,16.2V7.8A5.8,5.8 0 0,1 7.8,2M7.6,4A3.6,3.6 0 0,0 4,7.6V16.4C4,18.39 5.61,20 7.6,20H16.4A3.6,3.6 0 0,0 20,16.4V7.6C20,5.61 18.39,4 16.4,4H7.6M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M18,5A1,1 0 0,1 19,6A1,1 0 0,1 18,7A1,1 0 0,1 17,6A1,1 0 0,1 18,5Z"/>
                                </svg>
                            </a>
                            <a href="#" title="Twitter">
                                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                </svg>
                            </a>
                        </div>
                    </div>

                    <div className="le-footer-cols">
                        <div className="le-footer-col">
                            <h5>Produs</h5>
                            <span onClick={() => scrollToSection('features')}>Funcționalități</span>
                            <span onClick={() => scrollToSection('demo')}>Demo</span>
                            <span onClick={() => scrollToSection('faq')}>FAQ</span>
                        </div>
                        <div className="le-footer-col">
                            <h5>Cont</h5>
                            <span onClick={() => navigate('/login')}>Autentificare</span>
                            <span onClick={() => navigate('/register')}>Înregistrare</span>
                        </div>
                        <div className="le-footer-col">
                            <h5>Legal</h5>
                            <span>Termeni de utilizare</span>
                            <span>Confidențialitate</span>
                            <span>Cookies</span>
                        </div>
                    </div>
                </div>

                <div className="le-footer-bottom">
                    <div>© {new Date().getFullYear()} CineLounge · Proiect de Licență</div>
                    <div className="le-footer-credit">
                        Powered by <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">TMDB API</a>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default LandingPage;
