import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './ForumPage.css'; // <--- FOLOSIM NOUL CSS
import './HomePage.css';  // Pentru navbar styles

// ... importuri ...

const ForumPage = () => {
    const navigate = useNavigate();
    
    // State-uri Listă
    const [topics, setTopics] = useState([]);
    const [categoryFilter, setCategoryFilter] = useState("Toate");
    
    // --- STATE-URI NOI ---
    const [sortBy, setSortBy] = useState("newest"); // newest, votes, trending
    const [searchQuery, setSearchQuery] = useState("");
    
    const categories = ["Toate", "General", "Recenzii", "Teorii", "Recomandări", "News"];

    // State-uri Modal (Rămân la fel...)
    const [showModal, setShowModal] = useState(false);
    const [newTitle, setNewTitle] = useState("");
    const [newContent, setNewContent] = useState("");
    const [newCategory, setNewCategory] = useState("General");
    const [movieQuery, setMovieQuery] = useState("");
    const [movieResults, setMovieResults] = useState([]);
    const [selectedMovie, setSelectedMovie] = useState(null);

    // 1. Fetch Topics (Acum include Sort și Search)
    useEffect(() => {
        loadTopics();
    }, [categoryFilter, sortBy]); // Reîncărcăm când schimbăm categoria sau sortarea

    // Funcție pentru Search la apăsarea Enter
    const handleSearch = (e) => {
        if (e.key === 'Enter') loadTopics();
    };

    const loadTopics = () => {
        // Construim URL-ul cu parametrii
        let url = `http://localhost:5000/api/forum/topics?sort=${sortBy}`;
        
        if (categoryFilter !== "Toate") url += `&category=${categoryFilter}`;
        if (searchQuery) url += `&search=${searchQuery}`;
        
        fetch(url)
            .then(res => res.json())
            .then(data => setTopics(data))
            .catch(err => console.error(err));
    };

    return (
        <div className="forum-container">
            {/* NAVBAR UPDATED */}
            <nav className="dashboard-nav" style={{position: 'sticky'}}>
                <div className="nav-left">
                     <button onClick={() => navigate('/home')} className="toggle-details-btn" style={{margin:0}}>← Home</button>
                </div>
                
                {/* Search Bar Dedicat Forumului */}
                <div className="nav-center" style={{flex: 1, margin: '0 20px', display:'flex', justifyContent:'center'}}>
                    <div className="forum-search-bar" style={{position: 'relative', width: '100%', maxWidth: '400px'}}>
                        <input 
                            type="text" 
                            placeholder="Caută în discuții..." 
                            style={{width: '100%', padding: '10px 40px 10px 15px', borderRadius: '20px', border: '1px solid #444', background: '#222', color: 'white'}}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={handleSearch}
                        />
                        <span style={{position:'absolute', right:'15px', top:'50%', transform:'translateY(-50%)', cursor:'pointer'}} onClick={loadTopics}>🔍</span>
                    </div>
                </div>

                <div className="nav-right">
                    <button className="btn-play" onClick={() => setShowModal(true)} style={{fontSize: '0.9rem', padding: '10px 20px'}}>
                        + Topic Nou
                    </button>
                </div>
            </nav>

            <div className="forum-content">
                
                {/* CONTROL BAR: Filtre + Sortare */}
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px'}}>
                    <div className="category-filter-container" style={{marginBottom: 0}}>
                        {categories.map(cat => (
                            <button 
                                key={cat}
                                className={`category-chip ${categoryFilter === cat ? 'active' : ''}`}
                                onClick={() => setCategoryFilter(cat)}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>

                    {/* SORT DROPDOWN */}
                    <select 
                        value={sortBy} 
                        onChange={(e) => setSortBy(e.target.value)}
                        style={{padding: '8px', borderRadius: '8px', background: '#333', color: 'white', border: 'none', cursor: 'pointer'}}
                    >
                        <option value="newest">🕒 Cele mai noi</option>
                        <option value="votes">❤️ Cele mai votate</option>
                        <option value="trending">🔥 Trending</option>
                    </select>
                </div>

                {/* Lista Topicuri (Rămâne la fel ca înainte) */}
                <div className="topics-list">
                   {/* ... codul existent de mapare topics ... */}
                   {/* Asigură-te că onClick duce la navigate(`/forum/topic/${topic._id}`) */}
                   {topics.length === 0 ? (
                        <p style={{textAlign: 'center', color: '#777', marginTop: '50px'}}>Nu am găsit discuții.</p>
                    ) : (
                        topics.map(topic => (
                            <div key={topic._id} className="topic-card" style={{ borderLeft: `4px solid ${getCategoryColor(topic.category)}` }} onClick={() => navigate(`/forum/topic/${topic._id}`)}>
                                {/* ... conținut card (identic cu ce ai deja) ... */}
                                <div className="topic-header">
                                    <span className="topic-cat-badge">{topic.category}</span>
                                    <span className="topic-date">{new Date(topic.created_at).toLocaleDateString()}</span>
                                </div>
                                <h3 className="topic-title">{topic.title}</h3>
                                {topic.movie_ref && (
                                    <div className="attached-movie-card">
                                        <img src={`https://image.tmdb.org/t/p/w200${topic.movie_ref.poster}`} className="attached-movie-poster" alt="" />
                                        <span style={{color: '#9c27b0', fontWeight: 'bold', fontSize: '0.9rem'}}>🎬 {topic.movie_ref.title}</span>
                                    </div>
                                )}
                                <div className="topic-stats">
                                    <span>👤 {topic.author}</span>
                                    <span>💬 {topic.comments_count || 0}</span>
                                    <span>❤️ {topic.likes_count || (topic.likes ? topic.likes.length : 0)}</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* ... Modalul rămâne la fel ... */}
             {showModal && (
                <div className="forum-modal-overlay" onClick={() => setShowModal(false)}>
                    {/* ... conținut modal existent ... */}
                     <div className="forum-modal" onClick={(e) => e.stopPropagation()}>
                        <button className="modal-close-btn" onClick={() => setShowModal(false)}>✕</button>
                        <h2 style={{marginTop: 0, marginBottom: '20px', color: '#9c27b0'}}>Începe o discuție</h2>

                        <div className="form-group">
                            <label className="form-label">Titlu</label>
                            <input type="text" className="form-input" placeholder="Despre ce vorbim?" value={newTitle} onChange={e => setNewTitle(e.target.value)} />
                        </div>

                        <div className="form-group">
                            <label className="form-label">Categorie</label>
                            <select className="form-select" value={newCategory} onChange={e => setNewCategory(e.target.value)}>
                                {categories.filter(c => c !== "Toate").map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>

                        {/* Movie Search */}
                        <div className="form-group movie-search-wrapper">
                            <label className="form-label">Tag a Movie (Opțional)</label>
                            {!selectedMovie ? (
                                <>
                                    <input type="text" className="form-input" placeholder="Caută un film..." value={movieQuery} onChange={e => setMovieQuery(e.target.value)} />
                                    {movieResults.length > 0 && (
                                        <div className="search-results-dropdown">
                                            {movieResults.map(movie => (
                                                <div key={movie._id} className="search-result-item" onClick={() => { setSelectedMovie(movie); setMovieQuery(""); setMovieResults([]); }}>
                                                    <img src={`https://image.tmdb.org/t/p/w200${movie.poster_path}`} className="result-poster" alt="" />
                                                    <span style={{fontSize: '0.9rem', color: '#ddd'}}>{movie.title}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="attached-movie-card" style={{width: '100%', justifyContent: 'space-between'}}>
                                    <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
                                        <img src={`https://image.tmdb.org/t/p/w200${selectedMovie.poster_path}`} className="attached-movie-poster" alt="" />
                                        <span style={{color: '#9c27b0', fontWeight: 'bold'}}>{selectedMovie.title}</span>
                                    </div>
                                    <button onClick={() => setSelectedMovie(null)} style={{background: 'transparent', border: 'none', color: '#777', cursor: 'pointer'}}>✕ Șterge</button>
                                </div>
                            )}
                        </div>

                        <div className="form-group">
                            <label className="form-label">Conținut</label>
                            <textarea className="form-textarea" placeholder="Scrie aici..." value={newContent} onChange={e => setNewContent(e.target.value)}></textarea>
                        </div>

                        <button className="btn-submit-topic" onClick={handleCreateTopic}>Publică Topic</button>
                    </div>
                </div>
            )}
        </div>
    );
};
// Helper (trebuie să fie în fișier)
const getCategoryColor = (cat) => {
    switch(cat) {
        case 'Recenzii': return '#46d369';
        case 'Teorii': return '#e50914';
        case 'News': return '#2196f3';
        case 'Recomandări': return '#ff9800';
        default: return '#9c27b0';
    }
}
export default ForumPage;