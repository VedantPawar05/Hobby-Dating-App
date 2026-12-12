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
    <div className="bg-light-surface-container border border-light-outline-variant rounded-lg py-12 px-6 flex flex-col items-center justify-center text-center max-w-xl mx-auto">
      <div className="w-12 h-12 rounded-full bg-sage-secondary text-deep-emerald flex items-center justify-center mb-3">
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="font-title text-title-lg text-charcoal-text mb-1.5">{title}</h3>
      <p className="text-body-md text-light-on-surface-variant max-w-md mb-6">{description}</p>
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
