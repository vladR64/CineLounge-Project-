import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import './ForumPage.css';
import './HomePage.css';
import './ForumEnhanced.css';

// ═══════════════════════════════════════════════════════════
// Helper: Timestamp relativ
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

// ═══════════════════════════════════════════════════════════
// Helper: Simple markdown rendering (bold, italic, mentions)
// ═══════════════════════════════════════════════════════════
const renderContent = (text) => {
    if (!text) return '';
    // Escape HTML first
    let html = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    // **bold**
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    // *italic*
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    // @mentions
    html = html.replace(/@(\w+)/g, '<span class="fe-mention">@$1</span>');
    // Newlines
    html = html.replace(/\n/g, '<br/>');

    return html;
};

const reactions = [
    { key: 'like',  emoji: '❤️',  label: 'Îmi place' },
    { key: 'love',  emoji: '😍',  label: 'Adorabil' },
    { key: 'laugh', emoji: '😂',  label: 'Amuzant' },
    { key: 'wow',   emoji: '😮',  label: 'Uau' },
    { key: 'sad',   emoji: '😢',  label: 'Trist' },
    { key: 'fire',  emoji: '🔥',  label: 'Foc' },
];

// ═══════════════════════════════════════════════════════════
// COMPONENT: Comment (cu replies)
// ═══════════════════════════════════════════════════════════
const CommentItem = ({ comment, onReply, onDelete, onEdit, currentUser, depth = 0, allComments }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editText, setEditText] = useState(comment.text);
    const [showReplyForm, setShowReplyForm] = useState(false);
    const [replyText, setReplyText] = useState('');

    const isAuthor = comment.author === currentUser;
    const childReplies = allComments.filter(c => c.reply_to === comment._id);

    const handleSaveEdit = () => {
        if (!editText.trim()) return;
        onEdit(comment._id, editText);
        setIsEditing(false);
    };

    const handleSubmitReply = () => {
        if (!replyText.trim()) return;
        onReply(comment._id, replyText);
        setReplyText('');
        setShowReplyForm(false);
    };

    return (
        <div className={`fe-comment ${depth > 0 ? 'nested' : ''}`} style={{ marginLeft: `${Math.min(depth, 3) * 30}px` }}>
            <div className="fe-comment-avatar">
                {comment.author.charAt(0).toUpperCase()}
            </div>
            <div className="fe-comment-body">
                <div className="fe-comment-head">
                    <div>
                        <span className="fe-comment-author">{comment.author}</span>
                        {isAuthor && <span className="fe-you-badge">Tu</span>}
                        <span className="fe-comment-time">{timeAgo(comment.created_at)}</span>
                        {comment.edited && <span className="fe-edited-tag">(editat)</span>}
                    </div>
                </div>

                {isEditing ? (
                    <div className="fe-edit-wrap">
                        <textarea
                            className="fe-edit-textarea"
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            autoFocus
                        />
                        <div className="fe-edit-actions">
                            <button className="fe-btn-ghost" onClick={() => { setIsEditing(false); setEditText(comment.text); }}>
                                Anulează
                            </button>
                            <button className="fe-btn-primary fe-btn-sm" onClick={handleSaveEdit}>
                                Salvează
                            </button>
                        </div>
                    </div>
                ) : (
                    <p className="fe-comment-text" dangerouslySetInnerHTML={{ __html: renderContent(comment.text) }}></p>
                )}

                {!isEditing && (
                    <div className="fe-comment-actions">
                        {depth < 3 && (
                            <button
                                className="fe-comment-action"
                                onClick={() => setShowReplyForm(!showReplyForm)}
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M10,9V5L3,12L10,19V14.9C15,14.9 18.5,16.5 21,20C20,15 17,10 10,9Z" />
                                </svg>
                                Răspunde
                            </button>
                        )}
                        {isAuthor && (
                            <>
                                <button className="fe-comment-action" onClick={() => setIsEditing(true)}>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z" />
                                    </svg>
                                    Editează
                                </button>
                                <button
                                    className="fe-comment-action danger"
                                    onClick={() => {
                                        if (window.confirm('Ștergi acest comentariu?')) onDelete(comment._id);
                                    }}
                                >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M9,3V4H4V6H5V19A2,2 0 0,0 7,21H17A2,2 0 0,0 19,19V6H20V4H15V3H9M7,6H17V19H7V6Z" />
                                    </svg>
                                    Șterge
                                </button>
                            </>
                        )}
                    </div>
                )}

                {showReplyForm && (
                    <div className="fe-reply-form">
                        <textarea
                            className="fe-reply-textarea"
                            placeholder={`Răspunde lui @${comment.author}...`}
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            autoFocus
                        />
                        <div className="fe-edit-actions">
                            <button className="fe-btn-ghost" onClick={() => { setShowReplyForm(false); setReplyText(''); }}>
                                Anulează
                            </button>
                            <button className="fe-btn-primary fe-btn-sm" onClick={handleSubmitReply}>
                                Trimite Răspuns
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Replies nested */}
            {childReplies.length > 0 && (
                <div className="fe-replies-list">
                    {childReplies.map(reply => (
                        <CommentItem
                            key={reply._id}
                            comment={reply}
                            onReply={onReply}
                            onDelete={onDelete}
                            onEdit={onEdit}
                            currentUser={currentUser}
                            depth={depth + 1}
                            allComments={allComments}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

// ═══════════════════════════════════════════════════════════
// PAGINA PRINCIPALĂ TOPIC
// ═══════════════════════════════════════════════════════════
const TopicPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [topic, setTopic] = useState(null);
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [sortComments, setSortComments] = useState('newest'); // 'newest' | 'oldest'
    const [isEditingTopic, setIsEditingTopic] = useState(false);
    const [editTitle, setEditTitle] = useState('');
    const [editContent, setEditContent] = useState('');
    const [showShareMenu, setShowShareMenu] = useState(false);
    const [copiedLink, setCopiedLink] = useState(false);
    const [isBookmarked, setIsBookmarked] = useState(false);
    const [showScrollTop, setShowScrollTop] = useState(false);
    const [reactionOpen, setReactionOpen] = useState(false);

    const user = JSON.parse(localStorage.getItem('user')) || { name: 'Anonim', email: '' };
    const currentUser = user.name;
    const currentUserEmail = user.email;

    // ═══════════════════════════════════════════════════════════
    // Fetch topic + comments
    // ═══════════════════════════════════════════════════════════
    const loadTopicData = () => {
        fetch(`http://localhost:5000/api/forum/topic/${id}`)
            .then(res => res.json())
            .then(data => {
                if (data.error) {
                    alert('Acest topic nu mai există!');
                    navigate('/forum');
                } else {
                    setTopic(data.topic);
                    setComments(data.comments || []);
                    setIsLoading(false);
                    setEditTitle(data.topic.title);
                    setEditContent(data.topic.content);
                }
            })
            .catch(err => console.error(err));
    };

    useEffect(() => {
        loadTopicData();
        // Check bookmark din localStorage
        const bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');
        setIsBookmarked(bookmarks.includes(id));
    }, [id]);

    // Scroll-to-top button visibility
    useEffect(() => {
        const handleScroll = () => setShowScrollTop(window.scrollY > 400);
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // ═══════════════════════════════════════════════════════════
    // Organize comments (root + nested by reply_to)
    // ═══════════════════════════════════════════════════════════
    const rootComments = useMemo(() => {
        const roots = comments.filter(c => !c.reply_to);
        if (sortComments === 'oldest') {
            return roots.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        }
        return roots.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }, [comments, sortComments]);

    const totalCommentsCount = comments.length;

    // ═══════════════════════════════════════════════════════════
    // Handlere
    // ═══════════════════════════════════════════════════════════
    const handleAddComment = async (text, replyTo = null) => {
        if (!text.trim()) return;
        const payload = {
            topic_id: id,
            text,
            author: currentUser,
            reply_to: replyTo,
        };
        try {
            await fetch('http://localhost:5000/api/forum/comment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!replyTo) setNewComment('');
            loadTopicData();
        } catch (err) { console.error(err); }
    };

    const handleReply = (parentId, text) => handleAddComment(text, parentId);

    const handleLike = async () => {
        if (!currentUserEmail) {
            alert('Trebuie să fii logat!');
            return;
        }
        try {
            const res = await fetch('http://localhost:5000/api/forum/vote', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ topic_id: id, user_email: currentUserEmail }),
            });
            const data = await res.json();
            if (data.message === 'Success') loadTopicData();
        } catch (err) { console.error(err); }
    };

    const handleDeleteTopic = async () => {
        if (!window.confirm('⚠️ Ești sigur că vrei să ștergi acest topic?')) return;
        try {
            const res = await fetch(`http://localhost:5000/api/forum/topic/${id}`, { method: 'DELETE' });
            if (res.ok) navigate('/forum');
        } catch (err) { console.error(err); }
    };

    const handleDeleteComment = async (commentId) => {
        try {
            await fetch(`http://localhost:5000/api/forum/comment/${commentId}`, { method: 'DELETE' });
            loadTopicData();
        } catch (err) { console.error(err); }
    };

    const handleEditComment = async (commentId, newText) => {
        // Fallback: dacă backend nu are endpoint de edit, simulăm local
        try {
            const res = await fetch(`http://localhost:5000/api/forum/comment/${commentId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: newText }),
            });
            if (res.ok) {
                loadTopicData();
            } else {
                // Fallback local optimistic
                setComments(prev => prev.map(c =>
                    c._id === commentId ? { ...c, text: newText, edited: true } : c
                ));
            }
        } catch (err) {
            console.error(err);
            setComments(prev => prev.map(c =>
                c._id === commentId ? { ...c, text: newText, edited: true } : c
            ));
        }
    };

    const handleEditTopic = async () => {
        if (!editTitle.trim() || !editContent.trim()) return;
        try {
            const res = await fetch(`http://localhost:5000/api/forum/topic/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title: editTitle, content: editContent }),
            });
            if (res.ok) {
                setIsEditingTopic(false);
                loadTopicData();
            } else {
                // Fallback local optimistic
                setTopic(prev => ({ ...prev, title: editTitle, content: editContent, edited: true }));
                setIsEditingTopic(false);
            }
        } catch (err) {
            console.error(err);
            setTopic(prev => ({ ...prev, title: editTitle, content: editContent, edited: true }));
            setIsEditingTopic(false);
        }
    };

    const handleBookmark = () => {
        const bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');
        let updated;
        if (isBookmarked) {
            updated = bookmarks.filter(b => b !== id);
        } else {
            updated = [...bookmarks, id];
        }
        localStorage.setItem('bookmarks', JSON.stringify(updated));
        setIsBookmarked(!isBookmarked);
    };

    const handleShare = (platform) => {
        const url = window.location.href;
        const text = `Am găsit o discuție interesantă pe CineLounge: "${topic.title}"`;

        if (platform === 'twitter') {
            window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank');
        } else if (platform === 'facebook') {
            window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank');
        } else if (platform === 'copy') {
            navigator.clipboard.writeText(url);
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 2000);
        }
        setShowShareMenu(false);
    };

    if (isLoading) {
        return (
            <div className="fe-page">
                <div className="fe-loading" style={{ marginTop: '150px' }}>
                    <div className="fe-spinner"></div>
                    <p>Se încarcă discuția...</p>
                </div>
            </div>
        );
    }

    const isLiked = topic.likes && topic.likes.includes(currentUserEmail);
    const isTopicAuthor = topic.author === currentUser;
    const categoryColor = {
        'Recenzii': '#46d369', 'Teorii': '#e50914', 'News': '#2196f3',
        'Recomandări': '#ff9800', 'General': '#9c27b0'
    }[topic.category] || '#9c27b0';

    return (
        <div className="fe-page">
            <div className="fe-grain"></div>

            {/* NAVBAR */}
            <nav className="dashboard-nav scrolled">
                <div className="nav-left">
                    <button onClick={() => navigate('/forum')} className="fe-back-btn">
                        ← Înapoi la Forum
                    </button>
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

            {/* HERO DINAMIC (cu backdrop dacă are movie) */}
            {topic.movie_ref && (
                <div className="fe-topic-hero">
                    <div
                        className="fe-topic-hero-bg"
                        style={{ backgroundImage: `url(https://image.tmdb.org/t/p/original${topic.movie_ref.poster})` }}
                    ></div>
                    <div className="fe-topic-hero-fade"></div>
                </div>
            )}

            <div className="fe-topic-container">

                {/* POSTAREA PRINCIPALĂ */}
                <article className="fe-topic-main">
                    <div className="fe-topic-meta-row">
                        <div
                            className="fe-cat-chip"
                            style={{
                                background: `${categoryColor}22`,
                                borderColor: `${categoryColor}66`,
                                color: categoryColor,
                            }}
                        >
                            <span>{topic.category}</span>
                        </div>
                        <span className="fe-time-ago">
                            {timeAgo(topic.created_at)}
                            {topic.edited && <span className="fe-edited-tag"> (editat)</span>}
                        </span>

                        <div className="fe-topic-actions-bar">
                            {/* Share menu */}
                            <div className="fe-share-wrap">
                                <button
                                    className={`fe-icon-btn ${showShareMenu ? 'active' : ''}`}
                                    onClick={() => setShowShareMenu(!showShareMenu)}
                                    title="Distribuie"
                                >
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M18,16.08C17.24,16.08 16.56,16.38 16.04,16.85L8.91,12.7C8.96,12.47 9,12.24 9,12C9,11.76 8.96,11.53 8.91,11.3L15.96,7.19C16.5,7.69 17.21,8 18,8A3,3 0 0,0 21,5A3,3 0 0,0 18,2A3,3 0 0,0 15,5C15,5.24 15.04,5.47 15.09,5.7L8.04,9.81C7.5,9.31 6.79,9 6,9A3,3 0 0,0 3,12A3,3 0 0,0 6,15C6.79,15 7.5,14.69 8.04,14.19L15.16,18.34C15.11,18.55 15.08,18.77 15.08,19C15.08,20.61 16.39,21.91 18,21.91C19.61,21.91 20.92,20.61 20.92,19A2.92,2.92 0 0,0 18,16.08Z" />
                                    </svg>
                                </button>
                                {showShareMenu && (
                                    <div className="fe-share-menu">
                                        <button onClick={() => handleShare('twitter')}>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                            </svg>
                                            Twitter
                                        </button>
                                        <button onClick={() => handleShare('facebook')}>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                                            </svg>
                                            Facebook
                                        </button>
                                        <button onClick={() => handleShare('copy')}>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                                {copiedLink ? (
                                                    <path d="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z"/>
                                                ) : (
                                                    <path d="M16,1H4C2.9,1 2,1.9 2,3V17H4V3H16V1M19,5H8C6.9,5 6,5.9 6,7V21C6,22.1 6.9,23 8,23H19C20.1,23 21,22.1 21,21V7C21,5.9 20.1,5 19,5M19,21H8V7H19V21Z"/>
                                                )}
                                            </svg>
                                            {copiedLink ? 'Copiat!' : 'Copiază link'}
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Bookmark */}
                            <button
                                className={`fe-icon-btn ${isBookmarked ? 'active bookmarked' : ''}`}
                                onClick={handleBookmark}
                                title={isBookmarked ? 'Scoate din salvate' : 'Salvează pentru mai târziu'}
                            >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                    {isBookmarked ? (
                                        <path d="M17,3H7A2,2 0 0,0 5,5V21L12,18L19,21V5C19,3.89 18.1,3 17,3Z" />
                                    ) : (
                                        <path d="M17,18L12,15.82L7,18V5H17M17,3H7A2,2 0 0,0 5,5V21L12,18L19,21V5C19,3.89 18.1,3 17,3Z" />
                                    )}
                                </svg>
                            </button>

                            {/* Edit & Delete (pentru autor) */}
                            {isTopicAuthor && !isEditingTopic && (
                                <>
                                    <button
                                        className="fe-icon-btn"
                                        onClick={() => setIsEditingTopic(true)}
                                        title="Editează"
                                    >
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                            <path d="M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z" />
                                        </svg>
                                    </button>
                                    <button
                                        className="fe-icon-btn danger"
                                        onClick={handleDeleteTopic}
                                        title="Șterge"
                                    >
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                            <path d="M9,3V4H4V6H5V19A2,2 0 0,0 7,21H17A2,2 0 0,0 19,19V6H20V4H15V3H9M7,6H17V19H7V6Z" />
                                        </svg>
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Titlu + Conținut (sau editor) */}
                    {isEditingTopic ? (
                        <div className="fe-edit-topic-wrap">
                            <input
                                type="text"
                                className="fe-form-input fe-edit-title"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                            />
                            <textarea
                                className="fe-form-textarea"
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                            ></textarea>
                            <div className="fe-edit-actions">
                                <button
                                    className="fe-btn-ghost"
                                    onClick={() => {
                                        setIsEditingTopic(false);
                                        setEditTitle(topic.title);
                                        setEditContent(topic.content);
                                    }}
                                >
                                    Anulează
                                </button>
                                <button className="fe-btn-primary fe-btn-sm" onClick={handleEditTopic}>
                                    Salvează
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <h1 className="fe-topic-title">{topic.title}</h1>
                            <div
                                className="fe-topic-content"
                                dangerouslySetInnerHTML={{ __html: renderContent(topic.content) }}
                            ></div>
                        </>
                    )}

                    {/* Movie atașat */}
                    {topic.movie_ref && (
                        <div className="fe-movie-embed">
                            <img
                                src={`https://image.tmdb.org/t/p/w200${topic.movie_ref.poster}`}
                                alt=""
                                className="fe-movie-embed-poster"
                            />
                            <div className="fe-movie-embed-info">
                                <div className="fe-movie-embed-label">🎬 DISCUȚIE DESPRE FILM</div>
                                <h4 className="fe-movie-embed-title">{topic.movie_ref.title}</h4>
                                <button
                                    className="fe-movie-embed-btn"
                                    onClick={() => navigate('/home')}
                                >
                                    Vezi detalii film →
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Footer: author + like */}
                    <div className="fe-topic-footer">
                        <div className="fe-author-card">
                            <div className="fe-author-avatar-large" style={{ background: categoryColor }}>
                                {topic.author.charAt(0).toUpperCase()}
                            </div>
                            <div>
                                <div className="fe-author-label">Postat de</div>
                                <div className="fe-author-name-big">{topic.author}</div>
                            </div>
                        </div>

                        <button
                            className={`fe-like-btn ${isLiked ? 'liked' : ''}`}
                            onClick={handleLike}
                        >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill={isLiked ? "#e50914" : "none"} stroke="currentColor" strokeWidth="2">
                                <path d="M12,21.35L10.55,20.03C5.4,15.36 2,12.27 2,8.5C2,5.41 4.42,3 7.5,3C9.24,3 10.91,3.81 12,5.08C13.09,3.81 14.76,3 16.5,3C19.58,3 22,5.41 22,8.5C22,12.27 18.6,15.36 13.45,20.03L12,21.35Z" />
                            </svg>
                            <span>{topic.likes?.length || 0}</span>
                            <span className="fe-like-label">{isLiked ? 'Apreciat' : 'Apreciază'}</span>
                        </button>
                    </div>
                </article>

                {/* COMENTARII */}
                <section className="fe-comments-section">
                    <div className="fe-comments-header">
                        <h3 className="fe-comments-title">
                            💬 Comentarii
                            <span className="fe-comments-count">{totalCommentsCount}</span>
                        </h3>
                        {comments.length > 1 && (
                            <select
                                className="fe-sort-mini"
                                value={sortComments}
                                onChange={(e) => setSortComments(e.target.value)}
                            >
                                <option value="newest">🕒 Cele mai noi</option>
                                <option value="oldest">📅 Cele mai vechi</option>
                            </select>
                        )}
                    </div>

                    {/* Formular adăugare */}
                    <div className="fe-add-comment">
                        <div className="fe-comment-avatar">
                            {currentUser.charAt(0).toUpperCase()}
                        </div>
                        <div className="fe-add-comment-body">
                            <textarea
                                className="fe-add-textarea"
                                placeholder="Spune-ți părerea... (folosește **bold** sau *italic* pentru formatare)"
                                value={newComment}
                                onChange={(e) => setNewComment(e.target.value)}
                            ></textarea>
                            <div className="fe-add-footer">
                                <div className="fe-add-hint">
                                    💡 {newComment.length} caractere
                                </div>
                                <button
                                    className="fe-btn-primary"
                                    onClick={() => handleAddComment(newComment)}
                                    disabled={!newComment.trim()}
                                >
                                    Trimite răspuns ➤
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Lista */}
                    {rootComments.length === 0 ? (
                        <div className="fe-comments-empty">
                            <div className="fe-empty-icon-small">💭</div>
                            <p>Fii primul care începe conversația!</p>
                        </div>
                    ) : (
                        <div className="fe-comments-list">
                            {rootComments.map(c => (
                                <CommentItem
                                    key={c._id}
                                    comment={c}
                                    onReply={handleReply}
                                    onDelete={handleDeleteComment}
                                    onEdit={handleEditComment}
                                    currentUser={currentUser}
                                    allComments={comments}
                                />
                            ))}
                        </div>
                    )}
                </section>
            </div>

            {/* SCROLL TO TOP FAB */}
            {showScrollTop && (
                <button
                    className="fe-scroll-top"
                    onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                    title="Sus"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M7.41,15.41L12,10.83L16.59,15.41L18,14L12,8L6,14L7.41,15.41Z" />
                    </svg>
                </button>
            )}
        </div>
    );
};

export default TopicPage;
