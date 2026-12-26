import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import './Auth.css';

function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [resetLink, setResetLink] = useState('');

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setResetLink('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/auth/forgot-password', {
        email: trimmedEmail,
      });
      setMessage(
        response.data?.message ||
          'If an account exists for that email, a reset link has been generated.'
      );
      if (response.data?.resetLink) {
        setResetLink(response.data.resetLink);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Could not process your request. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page" style={{ gridTemplateColumns: '1fr' }}>
      <main className="auth-form-panel" style={{ minHeight: '100vh' }}>
        <div className="auth-card" style={{ maxWidth: '460px' }}>
          <h2>Forgot Password?</h2>
          <p className="auth-subtitle">
            Enter your registered email and we&apos;ll generate a password reset
            link valid for 15 minutes.
          </p>

          {error && <div className="auth-error">{error}</div>}
          {message && (
            <div
              style={{
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                color: '#065f46',
                padding: '12px 14px',
                borderRadius: '10px',
                fontSize: '14px',
                marginBottom: '16px',
                lineHeight: 1.5,
              }}
            >
              {message}
              {resetLink && (
                <div style={{ marginTop: '10px' }}>
                  <a
                    href={resetLink}
                    style={{
                      color: '#4f46e5',
                      fontWeight: 700,
                      wordBreak: 'break-all',
                    }}
                  >
                    Open Reset Link →
                  </a>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="forgot-email">Email Address</label>
              <input
                id="forgot-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="auth-submit-btn"
              disabled={loading}
            >
              {loading ? 'Generating link...' : 'Send Reset Link'}
            </button>
          </form>

          <p className="auth-footer">
            Remember your password? <Link to="/login">Back to Sign In</Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default ForgotPassword;