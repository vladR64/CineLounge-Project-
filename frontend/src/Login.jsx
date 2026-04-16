import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './LandingPage.css';

// 1. IMPORTĂM IMAGINEA DE LOGIN
// Asigură-te că ai fișierul 'login-bg.jpg' în folderul assets!
import loginBg from './assets/Login.jpg'; 

const Login = () => {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({ email: '', password: '' });
    const [message, setMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setMessage('');

        try {
            const response = await fetch('http://localhost:5000/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            const data = await response.json();
            
            if (response.ok) {
                // 1. Salvăm utilizatorul în memoria browserului ca să știm cine e logat
                localStorage.setItem('user', JSON.stringify(data.user));
            
                setTimeout(() => {
                    // 2. MODIFICARE AICI: Îl trimitem pe /home, nu pe /
                    navigate('/home'); 
                }, 500);
            } else {
                setMessage(data.message);
                setIsLoading(false);
            }
        } catch (error) {
            setMessage("Serverul nu răspunde.");
            setIsLoading(false);
        }
    };

    return (
        // 2. APLICĂM IMAGINEA PE BACKGROUND
        <div className="landing-container auth-container" style={{ backgroundImage: `url(${loginBg})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
            
            {/* 3. LOGO-UL ÎN STANGA SUS */}
            <div className="logo auth-logo" onClick={() => navigate('/')}>CINELOUNGE</div>

            <div className="hero-overlay"></div>
            
            <div className="auth-box">
                <h2 className="auth-title">Bine ai venit</h2>
                {message && <p style={{ color: '#ff4444', marginBottom: '15px', fontWeight: 'bold' }}>{message}</p>}

                <form onSubmit={handleSubmit}>
                    <input className="auth-input" type="email" name="email" placeholder="Adresa de Email" required onChange={handleChange} />
                    <input className="auth-input" type="password" name="password" placeholder="Parola" required onChange={handleChange} />
                    <button type="submit" className="signin-btn" style={{ width: '100%', marginTop: '10px' }} disabled={isLoading}>
                        {isLoading ? 'Se verifică...' : 'Intră în cont'}
                    </button>
                </form>

                <div className="auth-footer">
                    <p>Nu ai cont? <span onClick={() => navigate('/register')} className="auth-link">Înregistrează-te</span></p>
                    <p className="back-link" onClick={() => navigate('/')}>&larr; Înapoi la site</p>
                </div>
            </div>
        </div>
    );
};

export default Login;