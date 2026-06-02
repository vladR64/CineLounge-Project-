import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import LandingPage from './LandingPage';
import Login from './Login';       // <--- ACESTEA LIPSEAU
import Register from './Register';
import HomePage from './HomePage'; // <--- ACESTEA LIPSEAU
import SearchPage from './SearchPage';
import ForumPage from './ForumPage';
import TopicPage from './TopicPage';
import ProfilePage from './ProfilePage';
import MyStats from './MyStats';
import CategoriesPage from './CategoriesPage';
import NewsPage from './NewsPage';
import ForYouPage from './ForYouPage';
import CineSwipe from './CineSwipe';
import './App.css';

function App() {
  return (
    <Router>
      <Routes>
        {/* Ruta principală */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/forum" element={<ForumPage />} />
        {/* Rutele de autentificare */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/forum" element={<ForumPage />} />
        {/* RUTA NOUĂ: ID-ul este dinamic */}
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/forum/topic/:id" element={<TopicPage />} />
         <Route path="/mystats" element={<MyStats />} />
         <Route path="/categorii" element={<CategoriesPage />} />
         <Route path="/news" element={<NewsPage />} />
         <Route path="/pentru-tine" element={<ForYouPage />} />
         <Route path="/cineswipe" element={<CineSwipe />} />
      </Routes>
    </Router>
  );
}

export default App;