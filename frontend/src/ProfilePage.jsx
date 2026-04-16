import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './ProfilePage.css';
import './HomePage.css'; // Navbar styles

const ProfilePage = () => {
    const navigate = useNavigate();
    const [activeSection, setActiveSection] = useState('general'); 

    // --- STATE-URI ---
    const [userData, setUserData] = useState({
        name: "Alexandru Admin",
        email: "alex@cinelounge.com",
        avatarColor: "#e50914" 
    });

    const [passwords, setPasswords] = useState({ current: "", new: "", confirm: "" });
    
    const [preferences, setPreferences] = useState({
        autoplay: true, newsletter: false, publicProfile: true
    });

    const [sessions, setSessions] = useState([
        { id: 1, device: "Windows PC", browser: "Chrome", location: "București, RO", current: true, icon: "💻" },
        { id: 2, device: "iPhone 13", browser: "App", location: "Cluj-Napoca, RO", current: false, icon: "📱" },
    ]);

    const avatarColors = ["#e50914", "#9c27b0", "#2196f3", "#4caf50", "#ff9800"];

    // Handlers
    const handleSaveGeneral = () => alert("Date actualizate!");
    const handleChangePassword = () => alert("Parolă schimbată!");
    const togglePref = (key) => setPreferences({ ...preferences, [key]: !preferences[key] });
    
    const handleLogout = () => {
        if (window.confirm("Sigur vrei să te deconectezi?")) navigate('/');
    };

    const handleRevokeSession = (id) => {
        if(window.confirm("Deconectezi acest dispozitiv?")) {
            setSessions(sessions.filter(s => s.id !== id));
        }
    };

    return (
        <div className="profile-container">
            {/* NAVBAR */}
            <nav className="dashboard-nav" style={{position: 'absolute', background: 'transparent', boxShadow: 'none'}}>
                <div className="nav-left">
                     <button onClick={() => navigate('/home')} className="toggle-details-btn" style={{margin:0}}>← Înapoi la Home</button>
                </div>
                <div className="nav-center">
                    <div className="nav-logo">CONTUL MEU</div>
                </div>
                <div className="nav-right">
                    {/* --- BUTON LOGOUT NOU & FRUMOS AICI --- */}
                    <button className="btn-logout-premium" onClick={handleLogout}>
                        <span>Deconectare</span>
                        {/* Iconiță SVG de Exit */}
                        <svg viewBox="0 0 24 24">
                            <path d="M16.56,5.44L15.11,6.89C16.84,7.94 18,9.83 18,12A6,6 0 0,1 12,18A6,6 0 0,1 6,12C6,9.83 7.16,7.94 8.88,6.88L7.44,5.44C5.36,6.88 4,9.28 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12C20,9.28 18.64,6.88 16.56,5.44M13,3H11V13H13" />
                        </svg>
                    </button>
                    {/* --------------------------------------- */}
                </div>
            </nav>

            <div className="settings-header">
                <h1>Setări Cont</h1>
                <p>Gestionează datele personale și securitatea contului</p>
            </div>

            <div className="settings-wrapper">
                
                {/* SIDEBAR (Fără Billing) */}
                <div className="settings-sidebar">
                    <button className={`sidebar-btn ${activeSection === 'general' ? 'active' : ''}`} onClick={() => setActiveSection('general')}>
                        👤 General
                    </button>
                    <button className={`sidebar-btn ${activeSection === 'security' ? 'active' : ''}`} onClick={() => setActiveSection('security')}>
                        🔒 Securitate
                    </button>
                    <button className={`sidebar-btn ${activeSection === 'sessions' ? 'active' : ''}`} onClick={() => setActiveSection('sessions')}>
                        📱 Dispozitive
                    </button>
                    <button className={`sidebar-btn ${activeSection === 'preferences' ? 'active' : ''}`} onClick={() => setActiveSection('preferences')}>
                        ⚙️ Preferințe
                    </button>
                    <button className={`sidebar-btn ${activeSection === 'support' ? 'active' : ''}`} onClick={() => setActiveSection('support')}>
                        ❓ Ajutor
                    </button>
                </div>

                {/* CONTENT AREA */}
                <div className="settings-content">
                    
                    {/* 1. GENERAL */}
                    {activeSection === 'general' && (
                        <div className="fade-in">
                            <h2 className="section-title">Informații Personale</h2>
                            <div className="form-group">
                                <label className="form-label">Alege Avatar</label>
                                <div className="avatar-grid">
                                    {avatarColors.map(color => (
                                        <div key={color} className={`avatar-option ${userData.avatarColor === color ? 'selected' : ''}`} style={{backgroundColor: color}} onClick={() => setUserData({...userData, avatarColor: color})}>
                                            {userData.name.charAt(0)}
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="form-group"><label className="form-label">Nume Complet</label><input type="text" className="form-input" value={userData.name} onChange={(e) => setUserData({...userData, name: e.target.value})} /></div>
                            <div className="form-group"><label className="form-label">Email</label><input type="email" className="form-input" value={userData.email} onChange={(e) => setUserData({...userData, email: e.target.value})} /></div>
                            <button className="btn-save" onClick={handleSaveGeneral}>Salvează Modificări</button>
                        </div>
                    )}

                    {/* 2. SECURITATE */}
                    {activeSection === 'security' && (
                        <div className="fade-in">
                            <h2 className="section-title">Schimbare Parolă</h2>
                            <div className="form-group"><label className="form-label">Parola Curentă</label><input type="password" class="form-input" value={passwords.current} onChange={(e) => setPasswords({...passwords, current: e.target.value})} /></div>
                            <div className="form-group"><label className="form-label">Parola Nouă</label><input type="password" class="form-input" value={passwords.new} onChange={(e) => setPasswords({...passwords, new: e.target.value})} /></div>
                            <div className="form-group"><label className="form-label">Confirmă Parola</label><input type="password" class="form-input" value={passwords.confirm} onChange={(e) => setPasswords({...passwords, confirm: e.target.value})} /></div>
                            <button className="btn-save" onClick={handleChangePassword}>Actualizează Parola</button>
                        </div>
                    )}

                    {/* 3. DISPOZITIVE */}
                    {activeSection === 'sessions' && (
                        <div className="fade-in">
                            <h2 className="section-title">Dispozitive Active</h2>
                            <p style={{color:'#888', marginBottom:'20px'}}>Ești logat pe aceste dispozitive.</p>
                            
                            {sessions.map(s => (
                                <div key={s.id} className="device-item">
                                    <div className="device-icon">{s.icon}</div>
                                    <div className="device-info">
                                        <h4>{s.device}</h4>
                                        <p>{s.browser} • {s.location}</p>
                                    </div>
                                    {s.current ? (
                                        <div className="device-status"><div className="status-dot"></div> Activ Acum</div>
                                    ) : (
                                        <button className="btn-revoke" onClick={() => handleRevokeSession(s.id)}>Deconectează</button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    {/* 4. PREFERINȚE */}
                    {activeSection === 'preferences' && (
                        <div className="fade-in">
                            <h2 className="section-title">Setări Aplicație</h2>
                            <div className="preference-row"><div><h4 style={{margin:0, color:'white'}}>Autoplay Trailere</h4><p style={{margin:0, fontSize:'0.8rem', color:'#888'}}>Video pornește automat.</p></div><div className={`toggle-switch ${preferences.autoplay ? 'active' : ''}`} onClick={() => togglePref('autoplay')}><div className="toggle-thumb"></div></div></div>
                            <div className="preference-row"><div><h4 style={{margin:0, color:'white'}}>Newsletter</h4><p style={{margin:0, fontSize:'0.8rem', color:'#888'}}>Noutăți pe email.</p></div><div className={`toggle-switch ${preferences.newsletter ? 'active' : ''}`} onClick={() => togglePref('newsletter')}><div className="toggle-thumb"></div></div></div>
                        </div>
                    )}

                    {/* 5. SUPORT */}
                    {activeSection === 'support' && (
                        <div className="fade-in">
                            <h2 className="section-title">Ai nevoie de ajutor?</h2>
                            <p style={{color:'#ccc', marginBottom:'20px'}}>Descrie problema întâmpinată.</p>
                            <div className="form-group">
                                <label className="form-label">Subiect</label>
                                <select className="form-input" style={{width:'100%'}}>
                                    <option>Raportează un Bug</option>
                                    <option>Contul Meu</option>
                                    <option>Sugestie Film</option>
                                    <option>Altele</option>
                                </select>
                            </div>
                            <textarea className="support-textarea" placeholder="Descrie detaliat..."></textarea>
                            <button className="btn-save" onClick={() => alert("Tichet trimis!")}>Trimite Tichet</button>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
};

export default ProfilePage;