import { useState } from 'react';
import { login } from '@/lib/api/auth';
import { cachedJournalName } from '@/features/settings/journalName';
import { PASSWORD_GUIDE_URL } from '@/lib/links';

interface Props {
  onAuthed: () => void;
}

export function Login({ onAuthed }: Props) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await login(password);
      if (res.ok) {
        onAuthed();
      } else if (res.error.includes('AUTH_PASSWORD not configured')) {
        setError('No password is set up for this journal yet. Add AUTH_PASSWORD in your Vercel project settings, then redeploy.');
      } else {
        setError(res.error === 'Wrong password' ? 'Wrong password.' : res.error);
      }
    } catch (err) {
      setError((err instanceof Error ? err.message : null) ?? 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-bg text-fg p-4">
      <form onSubmit={handleSubmit} className="w-[320px] max-w-full">
        <h1 className="text-[15px] font-bold">{cachedJournalName()}</h1>
        <p className="text-fg-3 mt-0.5 mb-5">Enter your password to continue.</p>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          aria-label="Password"
          autoFocus
          required
          className="w-full h-9 px-2.5 bg-raise border border-rule-2 text-fg outline-none placeholder:text-fg-3 focus:border-accent"
        />
        {error && <p role="alert" className="mt-2 text-[12px] text-down">{error}</p>}
        <button
          type="submit"
          disabled={submitting}
          className="w-full h-9 mt-3 bg-accent text-black font-medium hover:bg-accent-hover disabled:opacity-50"
        >
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
        <p className="mt-4 text-[12px] text-fg-3">
          This is the password you chose as <span className="text-fg-2">AUTH_PASSWORD</span> when you set up this journal.{' '}
          <a href={PASSWORD_GUIDE_URL} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-fg">Forgot it?</a>
        </p>
      </form>
    </div>
  );
}
