import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { exchangeResetCode, resetPassword, sendResetEmail } from '../lib/auth';

export function ResetPasswordForm() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [token, setToken] = useState('');
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function handleSendEmail(event: React.FormEvent) {
    event.preventDefault();
    setIsLoading(true);
    setError('');
    setMessage('');

    const result = await sendResetEmail(email.trim());

    if (!result.success) {
      setError(result.error);
      setIsLoading(false);
      return;
    }

    setMessage('Revisa tu correo para encontrar el código de recuperación.');
    setStep('code');
    setIsLoading(false);
  }

  async function handleVerifyCode(event: React.FormEvent) {
    event.preventDefault();
    setIsLoading(true);
    setError('');

    const result = await exchangeResetCode(email.trim(), code.trim());

    if (!result.success) {
      setError(result.error);
      setIsLoading(false);
      return;
    }

    setToken(result.token);
    setStep('password');
    setIsLoading(false);
  }

  async function handleResetPassword(event: React.FormEvent) {
    event.preventDefault();
    setIsLoading(true);
    setError('');

    const result = await resetPassword(newPassword, token);

    if (!result.success) {
      setError(result.error);
      setIsLoading(false);
      return;
    }

    navigate('/auth/sign-in');
  }

  return (
    <div className="auth-stack">
      {step === 'email' ? (
        <>
          <div className="auth-header">
            <h1>Recuperar contraseña</h1>
            <p>Ingresa tu correo y enviaremos un código.</p>
          </div>

          <form className="auth-stack" onSubmit={handleSendEmail}>
            <div className="auth-field">
              <label htmlFor="email">Correo electrónico</label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="correo@ejemplo.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            {error ? <p className="auth-error">{error}</p> : null}
            {message ? <p className="auth-message">{message}</p> : null}

            <button className="auth-submit" type="submit" disabled={isLoading}>
              {isLoading ? 'Enviando...' : 'Enviar código'}
            </button>
          </form>
        </>
      ) : null}

      {step === 'code' ? (
        <>
          <div className="auth-header">
            <h1>Ingresa el código</h1>
            <p>
              Enviamos un código a <span className="auth-strong">{email}</span>
            </p>
          </div>

          <form className="auth-stack" onSubmit={handleVerifyCode}>
            <div className="auth-field">
              <label htmlFor="code">Código de recuperación</label>
              <input
                id="code"
                type="text"
                required
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                placeholder="000000"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>

            {error ? <p className="auth-error">{error}</p> : null}
            {message ? <p className="auth-message">{message}</p> : null}

            <button className="auth-submit" type="submit" disabled={isLoading || code.length < 6}>
              {isLoading ? 'Verificando...' : 'Verificar código'}
            </button>
          </form>
        </>
      ) : null}

      {step === 'password' ? (
        <>
          <div className="auth-header">
            <h1>Nueva contraseña</h1>
            <p>Elige una contraseña nueva para tu cuenta.</p>
          </div>

          <form className="auth-stack" onSubmit={handleResetPassword}>
            <div className="auth-field">
              <label htmlFor="new-password">Nueva contraseña</label>
              <input
                id="new-password"
                type="password"
                required
                autoComplete="new-password"
                placeholder="Ingresa la nueva contraseña"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </div>

            {error ? <p className="auth-error">{error}</p> : null}

            <button className="auth-submit" type="submit" disabled={isLoading}>
              {isLoading ? 'Guardando...' : 'Cambiar contraseña'}
            </button>
          </form>
        </>
      ) : null}
    </div>
  );
}
