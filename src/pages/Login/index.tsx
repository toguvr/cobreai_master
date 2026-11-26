import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { NoMasterAccessError, useAuth } from '../../hooks/auth';
import { getErrorMessage } from '../../utils/errors';
import Button from '../../components/Button';
import TextField from '../../components/TextField';

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signIn({ email: email.trim(), password });
      navigate('/empresas', { replace: true });
    } catch (err) {
      setError(
        err instanceof NoMasterAccessError
          ? err.message
          : getErrorMessage(err, 'Não foi possível entrar.'),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-gradient-to-br from-brand-50 via-white to-slate-100 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2">
          <img src="/cobreai-logo-sm.png" alt="" className="size-11" />
          <span className="text-3xl font-semibold tracking-tight text-brand-700">
            cobreai
          </span>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-semibold">Cobreai Master</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Entre com seu usuário do Cobreai.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <TextField
              label="E-mail"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
            <TextField
              label="Senha"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
            />

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {error}
              </div>
            )}

            <Button
              type="submit"
              loading={loading}
              disabled={!email || !password}
              className="w-full"
            >
              Entrar
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
