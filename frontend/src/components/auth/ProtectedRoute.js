'use client';

import React, { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../../context/AuthContext.js';
import LoadingState from '../common/LoadingState.js';

const ONBOARDING_EXEMPT_PREFIXES = ['/onboarding', '/profile', '/verify-email', '/safety'];

export function ProtectedRoute({ children }) {
  const { user, isAuthenticated, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const needsOnboarding =
    !loading &&
    isAuthenticated &&
    user?.role !== 'admin' &&
    user?.onboardingCompleted === false &&
    !ONBOARDING_EXEMPT_PREFIXES.some((prefix) => pathname?.startsWith(prefix));

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      // Preserve destination in redirect query parameter
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
      return;
    }

    if (needsOnboarding) {
      const target =
        pathname && pathname !== '/' ? `/onboarding?redirect=${encodeURIComponent(pathname)}` : '/onboarding';
      router.replace(target);
    }
  }, [isAuthenticated, loading, needsOnboarding, router, pathname]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingState message="Verifying authentication..." />
      </div>
    );
  }

  if (!isAuthenticated || needsOnboarding) {
    return null;
  }

  return children;
}

export default ProtectedRoute;
