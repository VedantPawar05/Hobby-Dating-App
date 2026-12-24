import React from 'react';
import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading activities...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-12 h-12 rounded-2xl bg-[#C6E9D1] text-[#123524] flex items-center justify-center mb-3">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
      <p className="text-sm font-semibold text-[#123524]/75">{message}</p>
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div
      aria-busy="true"
      className="bg-white border border-[#123524]/12 rounded-3xl overflow-hidden animate-pulse flex flex-col justify-between h-full"
    >
      <div>
        <div className="relative h-48 bg-[#123524]/10">
          <div className="absolute top-3 left-3 h-6 w-20 rounded-full bg-white/70" />
          <div className="absolute top-3 right-3 h-6 w-14 rounded-full bg-white/70" />
        </div>
        <div className="p-5 space-y-3.5">
          <div className="space-y-2">
            <div className="h-5 bg-[#123524]/15 rounded-full w-4/5" />
            <div className="h-3.5 bg-[#123524]/10 rounded-full w-1/2" />
            <div className="h-3.5 bg-[#123524]/10 rounded-full w-2/3" />
          </div>
          <div className="space-y-2 pt-1">
            <div className="flex justify-between">
              <div className="h-3.5 bg-[#123524]/10 rounded-full w-1/3" />
              <div className="h-3.5 bg-[#123524]/10 rounded-full w-16" />
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#F8F5EE]" />
          </div>
          <div className="pt-2.5 border-t border-[#123524]/10 flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-[#123524]/15 shrink-0" />
            <div className="h-3.5 bg-[#123524]/10 rounded-full w-1/2" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function MatchCardSkeleton() {
  return (
    <div
      aria-busy="true"
      className="bg-white border border-[#123524]/12 rounded-3xl p-6 animate-pulse flex flex-col justify-between gap-4"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-12 h-12 rounded-full bg-[#123524]/15 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-4 bg-[#123524]/15 rounded-full w-1/2" />
              <div className="h-3 bg-[#123524]/10 rounded-full w-2/3" />
            </div>
          </div>
          <div className="h-6 w-24 rounded-full bg-[#123524]/10 shrink-0" />
        </div>
        <div className="h-3.5 bg-[#123524]/10 rounded-full w-3/4" />
        <div className="flex gap-1.5">
          <div className="h-6 w-16 rounded-full bg-[#F8F5EE]" />
          <div className="h-6 w-20 rounded-full bg-[#F8F5EE]" />
          <div className="h-6 w-14 rounded-full bg-[#F8F5EE]" />
        </div>
      </div>
      <div className="pt-4 border-t border-[#123524]/10 flex items-center justify-between">
        <div className="h-6 w-24 rounded-full bg-[#123524]/10" />
        <div className="h-8 w-24 rounded-full bg-[#123524]/15" />
      </div>
    </div>
  );
}

export default LoadingState;
