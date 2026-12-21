'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import BackButton from '../../../components/common/BackButton.js';
import EmptyState from '../../../components/common/EmptyState.js';
import { ChevronDown, Search, X } from 'lucide-react';

const FAQS = [
  {
    id: 'faq-1',
    category: 'Getting Started',
    question: 'Do I have to come for dating, or can I join just for friendships?',
    answer:
      'You choose Friendship, Dating, or Both during registration and can update your preference anytime in Profile. Everyone shows up for the activity first.',
  },
  {
    id: 'faq-2',
    category: 'Events & Tickets',
    question: 'How does booking and payment confirmation work?',
    answer:
      'Free activities confirm immediately with a QR ticket in your Member Hub. Paid events hold your spot in Payment Pending status while payment verification is completed.',
  },
  {
    id: 'faq-3',
    category: 'QR Check-In & Mixer',
    question: 'How does the 24-Hour Post-Event Mixer work?',
    answer:
      'Once the organizer scans your QR ticket at the venue and the meetup ends, checked-in attendees unlock the 24-hour mixer. Privately tag people you enjoyed talking to — chat opens only on a mutual match.',
  },
  {
    id: 'faq-4',
    category: 'QR Check-In & Mixer',
    question: 'Does someone know if I tagged them without them tagging me back?',
    answer:
      'Never. One-way tags are strictly private and encrypted from recipients. Only mutual matches trigger notifications and reveal the connection.',
  },
  {
    id: 'faq-5',
    category: 'Safety & Privacy',
    question: 'How do blocking, reporting, and profile visibility work?',
    answer:
      'You can control profile visibility and discovery participation in Profile Privacy settings, block any user immediately, or report unsafe behavior on any event or chat screen.',
  },
  {
    id: 'faq-6',
    category: 'Events & Tickets',
    question: 'Can I host my own running club or hobby meetup?',
    answer:
      'Yes! Submit an Organizer Application from the Host page. Once verified by our admin team, you can publish approved public-venue events and run QR check-ins.',
  },
];

const FAQ_CATS = [
  'All',
  'Getting Started',
  'Events & Tickets',
  'QR Check-In & Mixer',
  'Safety & Privacy',
];

export default function FaqsPage() {
  const [activeCategory, setActiveCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState('faq-1');

  const filteredFaqs = FAQS.filter((item) => {
    const matchCat = activeCategory === 'All' || item.category === activeCategory;
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q || item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  return (
    <div className="max-w-4xl mx-auto py-2 sm:py-6 space-y-8 pb-12">
      <div className="space-y-3">
        <BackButton fallbackHref="/" label="Back to Home" />
        <div className="pt-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#123524]/60">Help Center</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#123524] mt-0.5">
            Frequently Asked Questions
          </h1>
          <p className="text-sm sm:text-base text-[#123524]/75 mt-1">
            Everything you need to know about joining events, QR check-in, and the 24-hour mixer.
          </p>
        </div>
      </div>

      {/* Search & Category Tabs */}
      <div className="space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#123524]/45 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions..."
            className="w-full pl-11 pr-10 py-3 rounded-2xl bg-white border border-[#123524]/15 text-sm text-[#123524] focus:outline-none focus:ring-2 focus:ring-[#123524]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#123524]/50 hover:text-[#123524] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {FAQ_CATS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeCategory === cat
                  ? 'bg-[#123524] text-[#F8F5EE]'
                  : 'bg-white border border-[#123524]/15 text-[#123524] hover:bg-[#123524]/5'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Accordion List */}
      {filteredFaqs.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching FAQs found"
          description="Try another keyword or clear your search to browse all VibeMeet help topics."
          actionLabel="Clear search & filters"
          onAction={() => {
            setSearch('');
            setActiveCategory('All');
          }}
        />
      ) : (
        <div className="space-y-3">
          {filteredFaqs.map((faq) => {
            const isOpen = openId === faq.id;
            const buttonId = `${faq.id}-trigger`;
            const panelId = `${faq.id}-panel`;

            return (
              <div
                key={faq.id}
                className={`bg-white rounded-2xl border overflow-hidden transition-colors duration-200 ${
                  isOpen ? 'border-[#123524]/25 shadow-xs' : 'border-[#123524]/12'
                }`}
              >
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenId(isOpen ? '' : faq.id)}
                  className="w-full px-5 py-4 sm:px-6 sm:py-5 text-left flex items-start sm:items-center justify-between gap-4 cursor-pointer hover:bg-[#F8F5EE]/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#123524]"
                >
                  <div className="flex-1 min-w-0">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[#123524]/55">
                      {faq.category}
                    </span>
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#123524] mt-1 leading-snug">
                      {faq.question}
                    </h2>
                  </div>
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 transition-colors duration-200 ${
                      isOpen ? 'bg-[#123524] text-[#F8F5EE]' : 'bg-[#F8F5EE] text-[#123524]'
                    }`}
                    aria-hidden="true"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  aria-hidden={!isOpen}
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="px-5 pb-4 pt-3 sm:px-6 sm:pb-5 sm:pt-3.5 text-sm text-[#123524]/80 leading-relaxed border-t border-[#123524]/10">
                      {faq.answer}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="bg-[#C5E0FD]/55 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-bold text-[#123524]">Still have a question?</h3>
          <p className="text-sm text-[#123524]/75">
            Reach out directly to our community support team.
          </p>
        </div>
        <Link
          href="/contact"
          className="px-6 py-3 rounded-full bg-[#123524] text-[#F8F5EE] text-xs font-semibold hover:bg-[#1C4D35] whitespace-nowrap self-start sm:self-auto"
        >
          Contact Support
        </Link>
      </div>
    </div>
  );
}
