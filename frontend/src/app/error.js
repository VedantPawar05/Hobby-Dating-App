'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import Button from '../components/common/Button.js';
import { AlertTriangle, RotateCcw, Calendar } from 'lucide-react';

export default function GlobalErrorPage({ error, reset }) {
  useEffect(() => {
    console.error('[Client Error Boundary]', error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12 bg-[#F8F5EE]">
      <div className="max-w-md w-full bg-white rounded-[32px] border border-[#123524]/12 p-8 text-center space-y-6">
        <div className="w-14 h-14 mx-auto rounded-3xl bg-[#FEE2E2] text-[#991B1B] flex items-center justify-center">
          <AlertTriangle className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-2xl font-extrabold text-[#123524]">
            Something unexpected occurred
          </h1>
          <p className="text-sm text-[#123524]/70 leading-relaxed">
            An application error occurred while rendering this view. Your session and account data
            remain safe.
          </p>
          {error?.message && process.env.NODE_ENV === 'development' && (
            <div className="mt-3 p-3 bg-[#F8F5EE] rounded-2xl text-left text-xs font-mono-num text-[#991B1B] overflow-auto max-h-32">
              {error.message}
            </div>
          )}
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button type="button" variant="primary" size="md" onClick={() => reset()} className="w-full sm:w-auto">
            <RotateCcw className="w-4 h-4 mr-2" />
            Try Again
          </Button>
          <Link href="/events" className="w-full sm:w-auto">
            <Button type="button" variant="outline" size="md" className="w-full">
              <Calendar className="w-4 h-4 mr-2" />
              Discover Events
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
