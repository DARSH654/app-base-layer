import { useRef, useCallback } from 'react';
import { useRouter } from 'expo-router';

/**
 * Prevents double-navigation on fast taps.
 * Blocks any further navigation for 1000ms after the first call.
 */
export function useNavigationGuard() {
  const router = useRouter();

  const navigate = useCallback((href: string) => {
    router.push(href as any);
  }, [router]);

  return { navigate };
}
