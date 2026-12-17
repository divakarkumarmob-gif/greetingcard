import React, { useEffect, useState } from 'react';
import { Lock, LogIn, Sparkles, UserPlus, X } from 'lucide-react';
import {
  AuthUser,
  listSavedUsernames,
  loginUser,
  registerUser,
} from '../utils/auth';
import {
  firebaseRegisterWithEmail,
  firebaseSignInWithEmail,
  isFirebaseConfigured,
} from '../utils/firebase';

interface AuthModalProps {
  open: boolean;
  canDismiss: boolean;
  reason?: string;
  onSuccess: (user: AuthUser) => void;
  onContinueGuest: () => void;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  canDismiss,
  reason,
  onSuccess,
  onContinueGuest,
  onClose,
}) => {
  const firebaseEnabled = isFirebaseConfigured();
  const [mode, setMode] = useState<'login' | 'signup'>(() =>
    firebaseEnabled || listSavedUsernames().length > 0 ? 'login' : 'signup',
  );
  const [identifier, setIdentifier] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(firebaseEnabled || listSavedUsernames().length > 0 ? 'login' : 'signup');
    setPassword('');
    setError('');
  }, [open, firebaseEnabled]);

  if (!open) return null;

  const savedUsernames = firebaseEnabled ? [] : listSavedUsernames();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      let user: AuthUser;
      if (firebaseEnabled) {
        user =
          mode === 'login'
            ? await firebaseSignInWithEmail(identifier, password)
            : await firebaseRegisterWithEmail(identifier, displayName, password);
      } else {
        user =
          mode === 'login'
            ? await loginUser(identifier, password)
            : await registerUser(identifier, displayName, password);
      }
      setPassword('');
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={canDismiss ? onClose : undefined}>
      <div className="modal-card auth-modal" onClick={(e) => e.stopPropagation()}>
        {canDismiss && (
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close login">
            <X size={18} />
          </button>
        )}

        <div className="modal-badge">
          <Lock size={14} />
          <span>{firebaseEnabled ? 'FIREBASE CLOUD ACCOUNT' : 'PERSONAL WORKSPACE'}</span>
        </div>

        <h2 className="modal-title">
          {mode === 'login' ? 'Sign In to Your Cards' : 'Create Your Account'}
        </h2>
        <p className="modal-desc">
          {firebaseEnabled
            ? 'Har user ka data Firebase Cloud me alag save hota hai aur chhota share link + QR generate hota hai.'
            : 'Har user ka data alag save hota hai — apna username & password set karke apni cards separately manage karein.'}
        </p>

        {reason && (
          <div className="auth-reason-banner" role="alert">
            <Lock size={14} />
            <span>{reason}</span>
          </div>
        )}

        <div className="auth-mode-tabs" role="tablist">
          <button
            type="button"
            className={`auth-mode-tab ${mode === 'login' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            <LogIn size={14} />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            className={`auth-mode-tab ${mode === 'signup' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('signup');
              setError('');
            }}
          >
            <UserPlus size={14} />
            <span>Create Account</span>
          </button>
        </div>

        {savedUsernames.length > 0 && (
          <div className="saved-users-row">
            <span className="saved-users-label">Saved accounts:</span>
            <div className="saved-users-chips">
              {savedUsernames.map((u) => (
                <button
                  key={u}
                  type="button"
                  className={`chip-btn ${identifier.trim().toLowerCase() === u ? 'is-selected' : ''}`}
                  onClick={() => setIdentifier(u)}
                >
                  @{u}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div>
            <label className="field-label" htmlFor="auth-username">
              {firebaseEnabled ? 'Email Address' : 'Username'}
            </label>
            <input
              id="auth-username"
              type={firebaseEnabled ? 'email' : 'text'}
              className="field-input"
              placeholder={firebaseEnabled ? 'e.g. you@gmail.com' : 'e.g. rahul_99'}
              autoComplete={firebaseEnabled ? 'email' : 'username'}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </div>

          {mode === 'signup' && (
            <div>
              <label className="field-label" htmlFor="auth-displayname">
                Your Name (optional)
              </label>
              <input
                id="auth-displayname"
                className="field-input"
                placeholder="e.g. Rahul"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="field-label" htmlFor="auth-password">
              Password (min {firebaseEnabled ? 6 : 4} chars)
            </label>
            <input
              id="auth-password"
              type="password"
              className="field-input"
              placeholder="••••••"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <p className="auth-error-msg">{error}</p>}

          <button type="submit" className="auth-submit-btn" disabled={submitting}>
            <Sparkles size={15} />
            <span>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In & Load My Cards'
                  : 'Create Account & Start'}
            </span>
          </button>
        </form>

        <button type="button" className="auth-guest-btn" onClick={onContinueGuest}>
          Continue as Guest (temporary session)
        </button>
      </div>
    </div>
  );
};
