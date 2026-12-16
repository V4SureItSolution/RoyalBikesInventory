import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Lock, Mail, AlertCircle, Eye, EyeOff, ArrowRight } from 'lucide-react';

export const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await login(email, password);
      if (res.success) {
        navigate('/delivery-challan');
      } else {
        setError(res.message || 'Invalid email or password');
      }
    } catch (err) {
      setError(err.message || 'A network error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <img
          src="/avva-logo.png"
          alt="Avva Inventory"
          style={{ width: 150, height: 'auto', objectFit: 'contain', marginBottom: '1rem', display: 'block', margin: '0 auto 1rem' }}
        />
        <h2 className="auth-card-title">Sign In</h2>
        <p className="auth-card-desc">Enter your credentials to access the portal</p>
      </div>

      {error && (
        <div className="auth-alert-error">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} autoComplete="off">
        <div className="auth-form-group">
          <label className="auth-label">Email Address or Username</label>
          <div className="auth-input-wrapper">
            <Mail size={18} className="auth-input-icon" />
            <input
              type="text"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. admin@royalbikes.com or admin"
              className="auth-input"
              autoComplete="new-password"
            />
          </div>
        </div>

        <div className="auth-form-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
            <label className="auth-label" style={{ marginBottom: 0 }}>Password</label>
            <span style={{ fontSize: '0.78rem', color: '#6366f1', cursor: 'pointer', fontWeight: 500 }}>
              Forgot password?
            </span>
          </div>
          <div className="auth-input-wrapper">
            <Lock size={18} className="auth-input-icon" />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="auth-input"
              autoComplete="new-password"
            />
            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || !email.trim() || !password.trim()}
          className="auth-btn-primary"
        >
          {loading ? (
            <span>Signing in...</span>
          ) : (
            <>
              <span>Sign In</span>
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </form>

      <div className="auth-footer-link" style={{ textAlign: 'center', marginTop: '1.25rem', fontSize: '0.875rem' }}>
        Don't have an account? <Link to="/register" style={{ color: '#4f46e5', fontWeight: 600 }}>Create Account</Link>
      </div>
    </div>
  );
};

export default Login;

