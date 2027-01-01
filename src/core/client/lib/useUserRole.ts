import { useEffect, useState } from 'react';
import { useUser } from '@clerk/clerk-react';

export function useUserRole(): string | null {
  const { isSignedIn } = useUser();
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    if (!isSignedIn) {
      setUserRole(null);
      return;
    }
    fetch('/api/profile/me')
      .then((res) => res.ok ? res.json() : null)
      .then((data: { success: boolean; data: { role: string } } | null) => {
        if (data?.success) {
          setUserRole(data.data.role);
        }
      })
      .catch((err) => { console.warn('[LAYOUT] Role fetch failed:', err); setUserRole(null); });
  }, [isSignedIn]);

  return userRole;
}
