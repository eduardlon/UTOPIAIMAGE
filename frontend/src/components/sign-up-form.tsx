import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { resendVerification, signUp, verifyEmail } from '../lib/auth';
import { useAuth } from '../lib/auth-context';
import { OAuthProviderButtons } from './oauth-provider-buttons';

type SignUpFormProps = {
  providers: string[];
  onSuccess?: () => void;
  successRedirectTo?: string;
};

export function SignUpForm({ providers, onSuccess, successRedirectTo = '/dashboard' }: SignUpFormProps) {
  const navigate = useNavigate();
  const { refreshViewer } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'register' | 'verify'>('register');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function handleSignUp(event: React.FormEvent) {
    event.preventDefault();
    setIsLoading(true);
    setError('');
    setMessage('');

    const result = await signUp(email.trim(), password, name.trim());

    if (!result.success) {
      setError(result.error);
      setIsLoading(false);
      return;
    }

    if (result.requireVerification) {
      setStep('verify');
      setMessage('Revisa tu correo para encontrar el código de verificación.');
      setIsLoading(false);
      return;
    }

    await refreshViewer();
    onSuccess?.();
    navigate(successRedirectTo);
  }

  async function handleVerify(event: React.FormEvent) {
    event.preventDefault();
    setIsLoading(true);
    setError('');

    const result = await verifyEmail(email.trim(), otp.trim());

    if (result.success) {
      await refreshViewer();
      onSuccess?.();
      navigate(successRedirectTo);
      return;
    }

    setError(result.error);
    setIsLoading(false);
  }

  async function handleResend() {
    setError('');
    setMessage('');
    const result = await resendVerification(email.trim());

    if (result.success) {
      setMessage('Código reenviado.');
      return;
    }

    setError(result.error);
  }

  if (step === 'verify') {
    return (
      <div className="auth-stack">
        <div className="auth-header">
          <h1>Verifica tu correo</h1>
          <p>
            Enviamos un código de 6 dígitos a <span className="auth-strong">{email}</span>
          </p>
        </div>

        <form className="auth-stack" onSubmit={handleVerify}>
          <div className="auth-field">
            <label htmlFor="otp">Código de verificación</label>
            <input
              id="otp"
              type="text"
              required
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              placeholder="000000"
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>

          {error ? <p className="auth-error">{error}</p> : null}
          {message ? <p className="auth-message">{message}</p> : null}

          <button className="auth-submit" type="submit" disabled={isLoading || otp.length < 6}>
            {isLoading ? 'Verificando...' : 'Verificar'}
          </button>
        </form>

        <p className="auth-helper">
          ¿No recibiste el código?{' '}
          <button type="button" className="auth-inline-button" onClick={() => void handleResend()}>
            Reenviar
          </button>
        </p>
      </div>
    );
  }

  return (
    <div className="auth-stack">
      <form className="auth-stack" onSubmit={handleSignUp}>
        <div className="auth-field">
          <label htmlFor="name">Nombre</label>
          <input
            id="name"
            type="text"
            required
            autoComplete="name"
            placeholder="Tu nombre"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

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

        <div className="auth-field">
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            type="password"
            required
            autoComplete="new-password"
            placeholder="Crea una contraseña"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        {error ? <p className="auth-error">{error}</p> : null}
        {message ? <p className="auth-message">{message}</p> : null}

        <button className="auth-submit" type="submit" disabled={isLoading}>
          {isLoading ? 'Creando...' : 'Crear cuenta'}
        </button>
      </form>

      <OAuthProviderButtons providers={providers} />
    </div>
  );
}
