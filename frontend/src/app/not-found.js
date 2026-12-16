import React from 'react';
import Link from 'next/link';
import Button from '../components/common/Button.js';
import { Compass, Calendar, ArrowLeft } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12 bg-[#F8F5EE]">
      <div className="max-w-md w-full bg-white rounded-[32px] border border-[#123524]/12 p-8 text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-3xl bg-[#C6E9D1] text-[#123524] flex items-center justify-center">
          <Compass className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#123524] bg-[#B5F261] px-3 py-1 rounded-full">
            404 Error
          </span>
          <h1 className="font-display text-3xl font-extrabold text-[#123524] mt-2">
            Page Not Found
          </h1>
          <p className="text-sm text-[#123524]/70 leading-relaxed max-w-sm mx-auto">
            The meetup, mixer room, or link you are looking for does not exist or has moved.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link href="/events" className="w-full sm:w-auto">
            <Button type="button" variant="lime" size="md" className="w-full">
              <Calendar className="w-4 h-4 mr-2" />
              Explore Events
            </Button>
          </Link>

          <Link href="/" className="w-full sm:w-auto">
            <Button type="button" variant="outline" size="md" className="w-full">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Return Home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
