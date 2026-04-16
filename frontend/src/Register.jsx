import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './LandingPage.css';

// 1. IMPORTĂM IMAGINEA DE REGISTER
import registerBg from './assets/Login.jpg'; 

const Register = () => {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({ name: '', email: '', password: '' });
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
            const response = await fetch('http://localhost:5000/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            const data = await response.json();
            
            if (response.ok) {
                setTimeout(() => {
                    alert("Cont creat! Te rugăm să te loghezi.");
                    navigate('/login');
                }, 500);
            } else {
                setMessage(data.message);
                setIsLoading(false);
            }
        } catch (error) {
            setMessage("Eroare de conexiune.");
            setIsLoading(false);
        }
    };

    return (
        // 2. APLICĂM IMAGINEA PE BACKGROUND
        <div className="landing-container auth-container" style={{ backgroundImage: `url(${registerBg})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
            
            {/* 3. LOGO-UL ÎN STANGA SUS */}
            <div className="logo auth-logo" onClick={() => navigate('/')}>CINELOUNGE</div>

            <div className="hero-overlay"></div>
            
            <div className="auth-box">
                <h2 className="auth-title">Creează Cont</h2>
                {message && <p style={{ color: '#ff4444', marginBottom: '15px' }}>{message}</p>}

                <form onSubmit={handleSubmit}>
                    <input className="auth-input" type="text" name="name" placeholder="Numele tău complet" required onChange={handleChange} />
                    <input className="auth-input" type="email" name="email" placeholder="Email" required onChange={handleChange} />
                    <input className="auth-input" type="password" name="password" placeholder="Parola" required onChange={handleChange} />
                    <button type="submit" className="signin-btn" style={{ width: '100%', marginTop: '10px' }} disabled={isLoading}>
                        {isLoading ? 'Se procesează...' : 'Înregistrează-te'}
                    </button>
                </form>

                <div className="auth-footer">
                    <p>Ai deja cont? <span onClick={() => navigate('/login')} className="auth-link">Loghează-te</span></p>
                    <p className="back-link" onClick={() => navigate('/')}>&larr; Înapoi la site</p>
                </div>
            </div>
        </div>
    );
};

export default Register;