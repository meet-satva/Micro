import  { useState } from 'react';
import './App.css';
import Navigation from './components/Navigation';
import Dashboard from './pages/Dashboard';
import SubscriptionsList from './pages/SubscriptionsList';
import AddSubscription from './pages/AddSubscription';
import Login from './pages/Login';
import Register from './pages/Register';

function App() {
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user') || '{}'));

  const handleLogin = (token, userData) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setToken(token);
    setUser(userData);
    setCurrentPage('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser({});
    setCurrentPage('login');
  };

  if (!token) {
    return (
      <div className="auth-container">
        {currentPage === 'login' ? (
          <>
            <Login onLogin={handleLogin} />
            <button onClick={() => setCurrentPage('register')} className="link-btn">
              Don't have an account? Register
            </button>
          </>
        ) : (
          <>
            <Register onRegister={handleLogin} />
            <button onClick={() => setCurrentPage('login')} className="link-btn">
              Already have an account? Login
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="app">
      <Navigation user={user} onLogout={handleLogout} onNavigate={setCurrentPage} />
      <main className="main-content">
        {currentPage === 'dashboard' && <Dashboard />}
        {currentPage === 'subscriptions' && <SubscriptionsList />}
        {currentPage === 'add-subscription' && <AddSubscription onSuccess={() => setCurrentPage('subscriptions')} />}
      </main>
    </div>
  );
}

export default App;