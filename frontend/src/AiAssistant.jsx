import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './AiAssistant.css';

// ═══════════════════════════════════════════════════════════
// Helper: render markdown light (bold, italic)
// ═══════════════════════════════════════════════════════════
const renderMarkdown = (text) => {
    if (!text) return '';
    let html = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    html = html.replace(/\n/g, '<br/>');
    return html;
};

// ═══════════════════════════════════════════════════════════
// COMPONENTA PRINCIPALĂ
// Poate fi folosită ca FAB (floating) sau embedded
// ═══════════════════════════════════════════════════════════
const AiAssistant = ({ mode = 'fab' }) => {
    const navigate = useNavigate();
    const [isOpen, setIsOpen] = useState(mode === 'page');
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [showSuggestions, setShowSuggestions] = useState(true);

    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    const user = JSON.parse(localStorage.getItem('user')) || {};

    const suggestions = [
        { icon: '🎬', text: 'Recomandă-mi un film pentru diseară' },
        { icon: '😱', text: 'Vreau ceva tensionat, dar fără horror' },
        { icon: '😂', text: 'Am nevoie de o comedie bună' },
        { icon: '🤔', text: 'Ce să văd dacă mi-a plăcut Inception?' },
        { icon: '🍿', text: 'Surprinde-mă cu ceva neobișnuit' },
    ];

    // ═══════════════════════════════════════════════════════════
    // Welcome message la deschidere
    // ═══════════════════════════════════════════════════════════
    useEffect(() => {
        if (isOpen && messages.length === 0) {
            setMessages([{
                role: 'assistant',
                content: `Salut${user.name ? ', ' + user.name : ''}! 👋 Sunt **Cili**, asistentul tău cinematografic. Spune-mi ce ai chef să vezi și îți găsesc filmul perfect! 🎬`,
                movies: [],
            }]);
        }
    }, [isOpen]);

    // Auto-scroll la mesaje noi
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isTyping]);

    // Block body scroll când e deschis ca FAB
    useEffect(() => {
        if (mode === 'fab' && isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'auto';
        }
        return () => { document.body.style.overflow = 'auto'; };
    }, [isOpen, mode]);

    // ═══════════════════════════════════════════════════════════
    // Trimite mesaj
    // ═══════════════════════════════════════════════════════════
    const sendMessage = async (text) => {
        const msgText = (text || input).trim();
        if (!msgText || isTyping) return;

        setShowSuggestions(false);
        const userMsg = { role: 'user', content: msgText };
        const newMessages = [...messages, userMsg];
        setMessages(newMessages);
        setInput('');
        setIsTyping(true);

        try {
            const res = await fetch('http://localhost:5000/api/ai/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: user.email,
                    message: msgText,
                    history: newMessages.slice(-8).map(m => ({
                        role: m.role,
                        content: m.content,
                    })),
                }),
            });
            const data = await res.json();

            setIsTyping(false);
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: data.reply,
                movies: data.movies || [],
            }]);
        } catch (err) {
            console.error(err);
            setIsTyping(false);
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: 'Ups, am o problemă de conexiune. Mai încearcă! 🔌',
                movies: [],
            }]);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const handleMovieClick = (movie) => {
        window.dispatchEvent(new CustomEvent('openMovieModal', { detail: movie }));
    };

    const clearChat = () => {
        if (window.confirm('Ștergi conversația?')) {
            setMessages([]);
            setShowSuggestions(true);
            if (user.email) {
                fetch(`http://localhost:5000/api/ai/history/${user.email}`, { method: 'DELETE' });
            }
        }
    };

    // ═══════════════════════════════════════════════════════════
    // Render chat content (shared între FAB și page)
    // ═══════════════════════════════════════════════════════════
    const renderChatContent = () => (
        <>
            {/* Header */}
            <div className="ai-chat-header">
                <div className="ai-header-left">
                    <div className="ai-avatar-badge">
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                            <path d="M12,2A2,2 0 0,1 14,4C14,4.74 13.6,5.39 13,5.73V7H14A7,7 0 0,1 21,14H22A1,1 0 0,1 23,15V18A1,1 0 0,1 22,19H21V20A2,2 0 0,1 19,22H5A2,2 0 0,1 3,20V19H2A1,1 0 0,1 1,18V15A1,1 0 0,1 2,14H3A7,7 0 0,1 10,7H11V5.73C10.4,5.39 10,4.74 10,4A2,2 0 0,1 12,2M7.5,13A2.5,2.5 0 0,0 5,15.5A2.5,2.5 0 0,0 7.5,18A2.5,2.5 0 0,0 10,15.5A2.5,2.5 0 0,0 7.5,13M16.5,13A2.5,2.5 0 0,0 14,15.5A2.5,2.5 0 0,0 16.5,18A2.5,2.5 0 0,0 19,15.5A2.5,2.5 0 0,0 16.5,13Z" />
                        </svg>
                        <span className="ai-status-dot"></span>
                    </div>
                    <div>
                        <div className="ai-header-name">Cili</div>
                        <div className="ai-header-status">Asistent CineLounge · Online</div>
                    </div>
                </div>
                <div className="ai-header-actions">
                    {messages.length > 1 && (
                        <button className="ai-header-btn" onClick={clearChat} title="Șterge conversația">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                <path d="M9,3V4H4V6H5V19A2,2 0 0,0 7,21H17A2,2 0 0,0 19,19V6H20V4H15V3H9M7,6H17V19H7V6Z" />
                            </svg>
                        </button>
                    )}
                    {mode === 'fab' && (
                        <button className="ai-header-btn" onClick={() => setIsOpen(false)} title="Închide">
                            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                <path d="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z" />
                            </svg>
                        </button>
                    )}
                </div>
            </div>

            {/* Messages */}
            <div className="ai-chat-body">
                {messages.map((msg, idx) => (
                    <div key={idx} className={`ai-message ${msg.role}`}>
                        {msg.role === 'assistant' && (
                            <div className="ai-msg-avatar">
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                    <path d="M12,2A2,2 0 0,1 14,4C14,4.74 13.6,5.39 13,5.73V7H14A7,7 0 0,1 21,14H22A1,1 0 0,1 23,15V18A1,1 0 0,1 22,19H21V20A2,2 0 0,1 19,22H5A2,2 0 0,1 3,20V19H2A1,1 0 0,1 1,18V15A1,1 0 0,1 2,14H3A7,7 0 0,1 10,7H11V5.73C10.4,5.39 10,4.74 10,4A2,2 0 0,1 12,2M7.5,13A2.5,2.5 0 0,0 5,15.5A2.5,2.5 0 0,0 7.5,18A2.5,2.5 0 0,0 10,15.5A2.5,2.5 0 0,0 7.5,13M16.5,13A2.5,2.5 0 0,0 14,15.5A2.5,2.5 0 0,0 16.5,18A2.5,2.5 0 0,0 19,15.5A2.5,2.5 0 0,0 16.5,13Z" />
                                </svg>
                            </div>
                        )}
                        <div className="ai-msg-wrap">
                            <div
                                className="ai-msg-bubble"
                                dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }}
                            ></div>

                            {/* Movie cards */}
                            {msg.movies && msg.movies.length > 0 && (
                                <div className="ai-movie-cards">
                                    {msg.movies.map((movie, mIdx) => (
                                        <div
                                            key={mIdx}
                                            className="ai-movie-card"
                                            onClick={() => handleMovieClick(movie)}
                                        >
                                            <img
                                                src={`https://image.tmdb.org/t/p/w200${movie.poster_path}`}
                                                alt={movie.title}
                                                loading="lazy"
                                            />
                                            <div className="ai-movie-info">
                                                <div className="ai-movie-title">{movie.title}</div>
                                                <div className="ai-movie-meta">
                                                    <span>⭐ {movie.vote_average?.toFixed(1)}</span>
                                                    <span>{movie.release_date?.split('-')[0]}</span>
                                                </div>
                                            </div>
                                            <div className="ai-movie-play">
                                                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                                    <path d="M8,5.14V19.14L19,12.14L8,5.14Z" />
                                                </svg>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                ))}

                {/* Typing indicator */}
                {isTyping && (
                    <div className="ai-message assistant">
                        <div className="ai-msg-avatar">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                <path d="M12,2A2,2 0 0,1 14,4C14,4.74 13.6,5.39 13,5.73V7H14A7,7 0 0,1 21,14H22A1,1 0 0,1 23,15V18A1,1 0 0,1 22,19H21V20A2,2 0 0,1 19,22H5A2,2 0 0,1 3,20V19H2A1,1 0 0,1 1,18V15A1,1 0 0,1 2,14H3A7,7 0 0,1 10,7H11V5.73C10.4,5.39 10,4.74 10,4A2,2 0 0,1 12,2Z" />
                            </svg>
                        </div>
                        <div className="ai-typing">
                            <span></span><span></span><span></span>
                        </div>
                    </div>
                )}

                {/* Suggestions */}
                {showSuggestions && messages.length <= 1 && !isTyping && (
                    <div className="ai-suggestions">
                        <div className="ai-suggestions-label">💡 Încearcă:</div>
                        {suggestions.map((s, idx) => (
                            <button
                                key={idx}
                                className="ai-suggestion-chip"
                                onClick={() => sendMessage(s.text)}
                            >
                                <span>{s.icon}</span>
                                {s.text}
                            </button>
                        ))}
                    </div>
                )}

                <div ref={messagesEndRef}></div>
            </div>

            {/* Input */}
            <div className="ai-chat-input">
                <textarea
                    ref={inputRef}
                    className="ai-input-field"
                    placeholder="Scrie un mesaj..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    rows={1}
                ></textarea>
                <button
                    className="ai-send-btn"
                    onClick={() => sendMessage()}
                    disabled={!input.trim() || isTyping}
                >
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                        <path d="M2,21L23,12L2,3V10L17,12L2,14V21Z" />
                    </svg>
                </button>
            </div>
        </>
    );

    // ═══════════════════════════════════════════════════════════
    // RENDER: Mode PAGE (full screen)
    // ═══════════════════════════════════════════════════════════
    if (mode === 'page') {
        return (
            <div className="ai-page-container">
                {renderChatContent()}
            </div>
        );
    }

    // ═══════════════════════════════════════════════════════════
    // RENDER: Mode FAB (floating button + window)
    // ═══════════════════════════════════════════════════════════
    return (
        <>
            {/* FAB Button */}
            <button
                className={`ai-fab-button ${isOpen ? 'hidden' : ''}`}
                onClick={() => setIsOpen(true)}
                title="Asistent AI"
            >
                <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
                    <path d="M12,2A2,2 0 0,1 14,4C14,4.74 13.6,5.39 13,5.73V7H14A7,7 0 0,1 21,14H22A1,1 0 0,1 23,15V18A1,1 0 0,1 22,19H21V20A2,2 0 0,1 19,22H5A2,2 0 0,1 3,20V19H2A1,1 0 0,1 1,18V15A1,1 0 0,1 2,14H3A7,7 0 0,1 10,7H11V5.73C10.4,5.39 10,4.74 10,4A2,2 0 0,1 12,2M7.5,13A2.5,2.5 0 0,0 5,15.5A2.5,2.5 0 0,0 7.5,18A2.5,2.5 0 0,0 10,15.5A2.5,2.5 0 0,0 7.5,13M16.5,13A2.5,2.5 0 0,0 14,15.5A2.5,2.5 0 0,0 16.5,18A2.5,2.5 0 0,0 19,15.5A2.5,2.5 0 0,0 16.5,13Z" />
                </svg>
                <span className="ai-fab-label">Cili AI</span>
                <span className="ai-fab-pulse"></span>
            </button>

            {/* Chat Window */}
            {isOpen && (
                <>
                    <div className="ai-overlay" onClick={() => setIsOpen(false)}></div>
                    <div className="ai-chat-window">
                        {renderChatContent()}
                    </div>
                </>
            )}
        </>
    );
};

export default AiAssistant;
