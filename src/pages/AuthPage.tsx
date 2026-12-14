import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useStore } from '../hooks/useStore';

type AuthMode = 'login' | 'register' | 'reset';

export function AuthPage() {
  useDocumentTitle('Вход и регистрация');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/account';

  const { firebaseUser, signInWithGoogle, signInWithEmail, registerWithEmail, sendPasswordReset } =
    useAuth();
  const { showToast } = useStore();

  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (firebaseUser) {
      navigate(redirectPath, { replace: true });
    }
  }, [firebaseUser, navigate, redirectPath]);

  const handleGoogleLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
      showToast('Вы успешно вошли в аккаунт');
      navigate(redirectPath, { replace: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ошибка входа через Google.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await signInWithEmail(email.trim(), password);
        showToast('Добро пожаловать!');
        navigate(redirectPath, { replace: true });
      } else if (mode === 'register') {
        await registerWithEmail(email.trim(), password, displayName);
        showToast('Аккаунт создан!');
        navigate(redirectPath, { replace: true });
      } else {
        await sendPasswordReset(email.trim());
        setInfo('Письмо для восстановления пароля отправлено на указанный email.');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setError(
          'Вход по Email/паролю не включён в настройках Firebase Console. Воспользуйтесь быстрым входом через Google ниже.'
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        setError('Неверный email или пароль.');
      } else if (code === 'auth/email-already-in-use') {
        setError('Пользователь с таким email уже зарегистрирован.');
      } else if (code === 'auth/weak-password') {
        setError('Пароль должен содержать не менее 6 символов.');
      } else {
        setError(err instanceof Error ? err.message : 'Не удалось выполнить авторизацию.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="border border-[#E2D9CB] bg-white p-7 sm:p-9 space-y-6">
        <div className="text-center">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
            Клуб читателей
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#231B15]">
            {mode === 'login'
              ? 'Вход в аккаунт'
              : mode === 'register'
                ? 'Регистрация'
                : 'Восстановление пароля'}
          </h1>
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleGoogleLogin()}
          className="w-full flex items-center justify-center gap-3 border border-[#231B15] bg-[#231B15] px-4 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] disabled:opacity-50 transition-colors"
        >
          <span>Войти через Google</span>
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[#E6DFD3]" />
          <span className="mx-3 text-xs text-[#8E7F72]">или по email</span>
          <div className="flex-grow border-t border-[#E6DFD3]" />
        </div>

        {error && (
          <div className="border border-[#E0C2BE] bg-[#FBF0EE] p-3.5 text-xs text-[#7F342D] leading-relaxed">
            {error}
          </div>
        )}
        {info && (
          <div className="border border-[#B8CEBF] bg-[#EAF2EC] p-3.5 text-xs text-[#2D4A38] leading-relaxed">
            {info}
          </div>
        )}

        <form onSubmit={handleEmailSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-[#5A4B3E] mb-1">
                Имя
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Анна Петрова"
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#5A4B3E] mb-1">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="reader@example.com"
              className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#5A4B3E] mb-1">
                Пароль
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Минимум 6 символов"
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full border border-[#CBBBA6] bg-[#F5F0E7] py-2.5 text-sm font-medium text-[#231B15] hover:bg-[#EAE1D2] disabled:opacity-50 transition-colors"
          >
            {mode === 'login'
              ? 'Войти'
              : mode === 'register'
                ? 'Создать аккаунт'
                : 'Отправить ссылку для сброса'}
          </button>
        </form>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5B4D]">
          {mode !== 'login' ? (
            <button type="button" onClick={() => setMode('login')} className="hover:underline">
              Уже есть аккаунт? Войти
            </button>
          ) : (
            <button type="button" onClick={() => setMode('register')} className="hover:underline">
              Регистрация
            </button>
          )}

          {mode !== 'reset' && (
            <button type="button" onClick={() => setMode('reset')} className="hover:underline">
              Забыли пароль?
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
