import { useState, useEffect } from 'react';
import { JournalPage } from '@/features/journal/JournalPage';
import { Login } from '@/features/auth/Login';
import { checkAuth } from '@/lib/api/auth';
import { ShareModeProvider } from '@/features/share-mode/ShareModeProvider';
import { ErrorBoundary } from '@/app/ErrorBoundary';

type AuthState = 'checking' | 'unauthed' | 'authed';

function App() {
  const [authState, setAuthState] = useState<AuthState>('checking');

  useEffect(() => {
    let cancelled = false;
    checkAuth()
      .then((ok) => { if (!cancelled) setAuthState(ok ? 'authed' : 'unauthed'); })
      .catch(() => { if (!cancelled) setAuthState('unauthed'); });
    return () => { cancelled = true; };
  }, []);

  if (authState === 'checking') {
    return <div className="h-screen w-screen flex items-center justify-center bg-bg text-fg-3">Loading...</div>;
  }
  if (authState === 'unauthed') {
    return <Login onAuthed={() => setAuthState('authed')} />;
  }
  return (
    <ShareModeProvider>
      <div className="h-screen bg-bg text-fg">
        <ErrorBoundary componentName="Journal">
          <JournalPage />
        </ErrorBoundary>
      </div>
    </ShareModeProvider>
  );
}

export default App;
