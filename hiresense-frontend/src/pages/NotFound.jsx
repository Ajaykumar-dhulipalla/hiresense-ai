import { Link } from 'react-router-dom';
import './Auth.css';

function NotFound() {
  const isLoggedIn = Boolean(localStorage.getItem('token'));

  return (
    <div className="auth-page" style={{ gridTemplateColumns: '1fr' }}>
      <main className="auth-form-panel" style={{ minHeight: '100vh' }}>
        <div className="auth-card" style={{ textAlign: 'center', maxWidth: '460px' }}>
          <div
            style={{
              fontSize: '64px',
              fontWeight: 800,
              lineHeight: 1,
              marginBottom: '12px',
              background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            404
          </div>
          <h2>Page not found</h2>
          <p className="auth-subtitle" style={{ marginBottom: '26px' }}>
            The link you followed doesn't exist or may have been moved.
          </p>
          <Link
            to={isLoggedIn ? '/dashboard' : '/login'}
            className="auth-submit-btn"
            style={{ display: 'inline-block', textDecoration: 'none' }}
          >
            {isLoggedIn ? 'Back to Dashboard' : 'Go to Sign In'}
          </Link>
        </div>
      </main>
    </div>
  );
}

export default NotFound;