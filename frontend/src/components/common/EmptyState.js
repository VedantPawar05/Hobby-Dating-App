import React from 'react';
import { Compass } from 'lucide-react';
import Button from './Button.js';

export function EmptyState({
  icon: Icon = Compass,
  title = 'No activities found',
  description = 'Try adjusting your search filters or check back later for newly published events.',
  actionLabel,
  onAction,
  action,
}) {
  return (
    <div className="bg-white border border-[#123524]/12 rounded-3xl py-10 px-6 flex flex-col items-center justify-center text-center max-w-lg mx-auto">
      <div className="w-12 h-12 rounded-2xl bg-[#C6E9D1] text-[#123524] flex items-center justify-center mb-4">
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="font-display text-lg font-bold text-[#123524] mb-1.5">{title}</h3>
      <p className="text-sm text-[#123524]/70 max-w-sm mb-5 leading-relaxed">{description}</p>
      {action ? (
        action
      ) : actionLabel && onAction ? (
        <Button variant="primary" size="md" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}

export default EmptyState;
