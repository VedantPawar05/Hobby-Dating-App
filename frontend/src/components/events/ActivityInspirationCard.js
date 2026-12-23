'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import Modal from '../common/Modal.js';
import { getCategoryFallbackImage } from '../../constants/media.js';

export const ACTIVITY_INSPIRATION_CARDS = [
  {
    id: 'inspire-park-run',
    category: 'Running',
    title: 'Sunday Morning Park Run',
    description:
      'Start your Sunday with an easy-paced group run in the park followed by casual coffee and conversation.',
    image: '/images/categories/running.webp',
  },
  {
    id: 'inspire-badminton-meetup',
    category: 'Badminton',
    title: 'Weekend Badminton Meetup',
    description:
      'Friendly doubles rallies for all skill levels where rotating partners makes meeting new people effortless.',
    image: '/images/categories/badminton.webp',
  },
  {
    id: 'inspire-sunrise-trail',
    category: 'Hiking',
    title: 'Sunrise Trail Walk',
    description:
      'Breathe in fresh morning air on a scenic local trail with fellow outdoor enthusiasts at a relaxed pace.',
    image: '/images/categories/hiking.webp',
  },
];

export function ActivityInspirationCard({ item }) {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [imgFailed, setImgFailed] = useState(false);
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);

  const destination = `/events?category=${encodeURIComponent(item.category)}`;
  const imageSrc = item.image || getCategoryFallbackImage(item.category);

  const handleCardClick = (e) => {
    if (!authLoading && !isAuthenticated) {
      e.preventDefault();
      setLoginPromptOpen(true);
    }
  };

  return (
    <>
      <article className="group bg-white rounded-3xl border border-[#123524]/12 overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg h-full">
        <Link
          href={destination}
          onClick={handleCardClick}
          className="flex-1 flex flex-col focus:outline-none"
        >
          <div className="relative h-48 w-full overflow-hidden bg-[#123524]">
            {!imgFailed ? (
              <img
                src={imageSrc}
                alt={item.title}
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-emerald-700 to-teal-900" />
            )}

            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent"
              aria-hidden="true"
            />

            <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-white/95 text-[#123524] text-xs font-semibold">
              {item.category}
            </span>

            <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FDE69A] text-[#123524] text-xs font-bold">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>Activity Inspiration</span>
            </span>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <h3 className="font-display text-lg font-bold text-[#123524] leading-snug group-hover:underline decoration-[#123524]/30 underline-offset-4">
                {item.title}
              </h3>
              <p className="text-sm text-[#123524]/75 leading-relaxed">{item.description}</p>
            </div>

            <div className="pt-3 border-t border-[#123524]/10 flex items-center justify-between text-xs font-semibold text-[#123524]">
              <span>Explore {item.category} meetups</span>
              <ArrowRight
                className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </div>
          </div>
        </Link>
      </article>

      <Modal
        isOpen={loginPromptOpen}
        onClose={() => setLoginPromptOpen(false)}
        title="Log in to explore meetups"
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#F8F5EE] border border-[#123524]/10 p-4 space-y-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#C6E9D1] text-[#123524] text-[11px] font-bold">
              {item.category}
            </span>
            <p className="font-display text-base font-bold text-[#123524]">{item.title}</p>
            <p className="text-xs text-[#123524]/75 leading-relaxed">{item.description}</p>
          </div>

          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#123524]/80 leading-relaxed">
            <Lock className="w-4 h-4 text-[#123524] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Log in or create a free VibeMeet account to browse live {item.category.toLowerCase()}{' '}
              meetups in your city and reserve a spot.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setLoginPromptOpen(false);
                router.push(`/login?redirect=${encodeURIComponent(destination)}`);
              }}
              className="flex-1 py-3 px-5 rounded-full bg-[#B5F261] text-[#123524] hover:bg-[#C6F67F] text-xs font-bold transition-colors cursor-pointer"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginPromptOpen(false);
                router.push('/register');
              }}
              className="flex-1 py-3 px-5 rounded-full bg-[#123524] text-[#F8F5EE] hover:bg-[#1C4D35] text-xs font-semibold transition-colors cursor-pointer"
            >
              Join Free
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export default ActivityInspirationCard;
