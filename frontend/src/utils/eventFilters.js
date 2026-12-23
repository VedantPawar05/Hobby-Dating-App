/**
 * Filters a list of events to only publicly visible, upcoming (non-completed, non-past) events
 * using UTC timestamp comparisons.
 */
export function filterUpcomingPublicEvents(events, referenceDate = new Date()) {
  if (!Array.isArray(events)) return [];
  const nowMs = referenceDate instanceof Date ? referenceDate.getTime() : new Date(referenceDate).getTime();

  return events.filter((evt) => {
    if (!evt || typeof evt !== 'object') return false;
    if (evt.status !== 'published') return false;

    const startMs = evt.startDateTime ? new Date(evt.startDateTime).getTime() : NaN;
    if (Number.isNaN(startMs) || startMs <= nowMs) return false;

    if (evt.endDateTime) {
      const endMs = new Date(evt.endDateTime).getTime();
      if (Number.isNaN(endMs) || endMs <= nowMs || endMs <= startMs) return false;
    }

    return true;
  });
}
