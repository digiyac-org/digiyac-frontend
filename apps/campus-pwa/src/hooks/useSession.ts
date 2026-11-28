import { useEffect, useState } from 'react';
import { getStoredSession, subscribeSession, type AuthTokenResponse } from '@digiyac/shared';

export function useSession(): AuthTokenResponse | null {
  const [session, setSession] = useState<AuthTokenResponse | null>(() => getStoredSession());

  useEffect(() => {
    return subscribeSession(() => {
      setSession(getStoredSession());
    });
  }, []);

  return session;
}
