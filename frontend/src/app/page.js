import React from 'react';
import HomePageClient from '../components/home/HomePageClient.js';
import { resolveApiBaseUrl } from '../utils/apiConfig.js';
import { filterUpcomingPublicEvents } from '../utils/eventFilters.js';

export const dynamic = 'force-dynamic';

async function fetchInitialUpcomingEvents() {
  try {
    const apiBase = resolveApiBaseUrl();
    const res = await fetch(`${apiBase}/events?limit=6&timeframe=upcoming`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        events: [],
        error: 'Unable to load upcoming events right now.',
      };
    }
    const json = await res.json();
    if (!json?.success) {
      return {
        events: [],
        error: json?.message || 'Unable to load upcoming events right now.',
      };
    }
    return {
      events: filterUpcomingPublicEvents(json?.data?.events || []),
      error: '',
    };
  } catch {
    return {
      events: [],
      error: 'Unable to load upcoming events right now.',
    };
  }
}

export default async function HomePage() {
  const { events, error } = await fetchInitialUpcomingEvents();
  return <HomePageClient initialEvents={events} initialError={error} />;
}
