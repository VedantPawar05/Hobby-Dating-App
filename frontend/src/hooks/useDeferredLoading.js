'use client';

import { useState, useEffect } from 'react';

/**
 * Delays showing a skeleton/spinner briefly (default 150ms) so fast API responses
 * do not cause a jarring skeleton flash, while clearing immediately when loading finishes.
 */
export function useDeferredLoading(isLoading, delayMs = 150) {
  const [showLoading, setShowLoading] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setShowLoading(false);
      return undefined;
    }

    const timer = setTimeout(() => {
      setShowLoading(true);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [isLoading, delayMs]);

  return isLoading ? showLoading : false;
}

export default useDeferredLoading;
