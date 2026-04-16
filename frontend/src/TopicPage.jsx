import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import './ForumPage.css';
import './HomePage.css'; // Pentru navbar styles

const TopicPage = () => {
    const { id } = useParams(); // Luăm ID-ul din URL
    const navigate = useNavigate();
    
    const [topic, setTopic] = useState(null);
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    
    // --- SIMULARE USER ---
    // În viitor, aici vei lua datele reale din LocalStorage sau Context (după Login)
    const currentUser = "User Logat"; 
    const currentUserEmail = "test@test.com"; 

    // 1. Încarcă Datele (Topic + Comentarii)
    const loadTopicData = () => {
        fetch(`http://localhost:5000/api/forum/topic/${id}`)
            .then(res => res.json())
            .then(data => {
                if (data.error) {
                    alert("Acest topic nu mai există!");
                    navigate('/forum');
                } else {
                    setTopic(data.topic);
                    setComments(data.comments);
                    setIsLoading(false);
                }
            })
            .catch(err => console.error(err));
    };

    useEffect(() => {
        loadTopicData();
    }, [id]);

    // 2. Adaugă Comentariu
    const handleAddComment = async () => {
        if (!newComment.trim()) return;

        const payload = {
            topic_id: id,
            text: newComment,
            author: currentUser
        };

        try {
            await fetch('http://localhost:5000/api/forum/comment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            setNewComment(""); // Golește textul
            loadTopicData();   // Reîncarcă lista ca să vezi comentariul nou
        } catch (error) { console.error(error); }
    };

    // 3. Like Logic
    const handleLike = async () => {
        try {
            const res = await fetch('http://localhost:5000/api/forum/vote', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ topic_id: id, user_email: currentUserEmail })
            });
            const data = await res.json();
            if (data.message === "Success") loadTopicData(); // Actualizăm numărul de like-uri
        } catch (error) { console.error(error); }
    };

    // 4. Ștergere Topic (Doar dacă ești autorul)
    const handleDeleteTopic = async () => {
        if (window.confirm("⚠️ Ești sigur că vrei să ștergi acest topic? Această acțiune este ireversibilă.")) {
            try {
                const res = await fetch(`http://localhost:5000/api/forum/topic/${id}`, {
                    method: 'DELETE'
                });
                if (res.ok) {
                    navigate('/forum'); // Ne întoarcem la lista de forum
                }
            } catch (error) { console.error(error); }
        }
    };

    // 5. Ștergere Comentariu
    const handleDeleteComment = async (commentId) => {
        if (window.confirm("Ștergi acest comentariu?")) {
            try {
                await fetch(`http://localhost:5000/api/forum/comment/${commentId}`, { method: 'DELETE' });
                loadTopicData(); // Reîncărcăm pagina
            } catch (error) { console.error(error); }
        }
    };

    if (isLoading) return <div style={{color:'white', textAlign:'center', marginTop:'100px', fontSize:'1.2rem'}}>Se încarcă discuția... ⏳</div>;

    const isLiked = topic.likes && topic.likes.includes(currentUserEmail);
    // Verificăm dacă userul curent este autorul topicului (pentru a afișa butonul de ștergere)
    // Notă: "Anonim" este default-ul din backend dacă nu trimitem autor, deci verificăm generic aici.
    // Când vei avea login real, vei compara ID-uri sau username-uri unice.
    const isTopicAuthor = topic.author === currentUser || topic.author === "Anonim"; 

    return (
        <div className="forum-container">
            {/* Navbar */}
            <nav className="dashboard-nav" style={{position: 'sticky'}}>
                <div className="nav-left">
                     <button onClick={() => navigate('/forum')} className="toggle-details-btn" style={{margin:0}}>← Înapoi la Forum</button>
                </div>
                <div className="nav-center">
                    <div className="nav-logo">CINE-FORUM</div>
                </div>
                <div className="nav-right"></div>
            </nav>

            <div className="topic-detail-container">
                
                {/* POSTAREA PRINCIPALĂ */}
                <div className="topic-main-post">
                    <div className="topic-header" style={{alignItems: 'center'}}>
                        <div>
                            <span className="topic-cat-badge">{topic.category}</span>
                            <span className="topic-date" style={{marginLeft: '10px'}}>{new Date(topic.created_at).toLocaleString()}</span>
                        </div>

                        {/* Buton Ștergere Topic (Vizibil doar pentru autor) */}
                        {isTopicAuthor && (
                            <button 
                                onClick={handleDeleteTopic}
                                style={{
                                    background: 'rgba(229, 9, 20, 0.1)', 
                                    border: '1px solid #e50914', 
                                    color: '#e50914', 
                                    padding: '6px 12px', 
                                    borderRadius: '6px', 
                                    cursor: 'pointer', 
                                    fontSize: '0.85rem',
                                    fontWeight: 'bold',
                                    transition: 'all 0.2s'
                                }}
                                onMouseEnter={(e) => e.target.style.background = '#e50914' }
                                onMouseEnter={(e) => e.target.style.color = 'white' }
                                onMouseLeave={(e) => { e.target.style.background = 'rgba(229, 9, 20, 0.1)'; e.target.style.color = '#e50914'; }}
                            >
                                🗑️ Șterge Topic
                            </button>
                        )}
                    </div>

                    <h1 style={{fontSize: '2rem', color: 'white', marginBottom: '20px', lineHeight: '1.2'}}>{topic.title}</h1>
                    
                    <div className="topic-content-text">
                        {topic.content}
                    </div>

                    {/* Film Atașat (Dacă există) */}
                    {topic.movie_ref && (
                        <div className="movie-embed-large">
                            <img src={`https://image.tmdb.org/t/p/w200${topic.movie_ref.poster}`} className="movie-embed-poster" alt="" />
                            <div className="movie-embed-info">
                                <h4 style={{color:'#e0e0e0'}}>Discuție despre: <span style={{color: '#9c27b0'}}>{topic.movie_ref.title}</span></h4>
                                {/* Aici am putea face un navigate către pagina filmului în viitor */}
                                <button className="movie-embed-btn">Vezi Detalii Film ↗</button>
                            </div>
                        </div>
                    )}

                    <div className="topic-stats" style={{marginTop: '30px', justifyContent: 'space-between', alignItems: 'center'}}>
                        <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
                            <div className="comment-avatar" style={{width: '35px', height: '35px', fontSize: '1rem'}}>
                                {topic.author.charAt(0).toUpperCase()}
                            </div>
                            <span style={{color: '#9c27b0', fontWeight: 'bold'}}>{topic.author}</span>
                        </div>

                        <button className={`btn-like ${isLiked ? 'active' : ''}`} onClick={handleLike}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill={isLiked ? "#e50914" : "currentColor"}>
                                <path d="M12,21.35L10.55,20.03C5.4,15.36 2,12.27 2,8.5C2,5.41 4.42,3 7.5,3C9.24,3 10.91,3.81 12,5.08C13.09,3.81 14.76,3 16.5,3C19.58,3 22,5.41 22,8.5C22,12.27 18.6,15.36 13.45,20.03L12,21.35Z" />
                            </svg>
                            {topic.likes ? topic.likes.length : 0} Aprecieri
                        </button>
                    </div>
                </div>

                {/* SECȚIUNEA COMENTARII */}
                <div className="comments-section">
                    <h3 className="comments-title">Comentarii ({comments.length})</h3>

                    {comments.length === 0 && (
                        <div style={{textAlign: 'center', padding: '30px', color:'#777', background: 'rgba(255,255,255,0.02)', borderRadius: '10px'}}>
                            Fii primul care își spune părerea! 💬
                        </div>
                    )}

                    {comments.map(comm => (
                        <div key={comm._id} className="comment-card">
                            <div className="comment-avatar">
                                {comm.author.charAt(0).toUpperCase()}
                            </div>
                            <div className="comment-body">
                                <div className="comment-header">
                                    <span className="comment-author">{comm.author}</span>
                                    <div style={{display:'flex', gap:'10px', alignItems:'center'}}>
                                        <span className="comment-date">{new Date(comm.created_at).toLocaleString()}</span>
                                        
                                        {/* Buton Ștergere Comentariu */}
                                        {(comm.author === currentUser || comm.author === "Anonim") && (
                                            <span 
                                                onClick={() => handleDeleteComment(comm._id)}
                                                style={{cursor: 'pointer', fontSize: '0.9rem', opacity: 0.6, transition: 'opacity 0.2s'}}
                                                onMouseEnter={(e) => e.target.style.opacity = 1}
                                                onMouseLeave={(e) => e.target.style.opacity = 0.6}
                                                title="Șterge comentariul"
                                            >🗑️</span>
                                        )}
                                    </div>
                                </div>
                                <p className="comment-text">{comm.text}</p>
                            </div>
                        </div>
                    ))}

                    {/* Formular Adăugare */}
                    <div className="add-comment-box">
                        <textarea 
                            className="comment-textarea" 
                            placeholder="Scrie o replică... (Fii respectuos!)" 
                            value={newComment}
                            onChange={(e) => setNewComment(e.target.value)}
                        ></textarea>
                        <div style={{textAlign: 'right'}}>
                            <button className="btn-submit-topic" style={{width: 'auto', padding: '10px 30px', fontSize: '1rem'}} onClick={handleAddComment}>
                                Trimite Răspuns ➤
                            </button>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
};

export default TopicPage;