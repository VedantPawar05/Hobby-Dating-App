'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export function Modal({ isOpen, onClose, title, children, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Subtle high-contrast scrim (no blur per VibeMeet design system) */}
      <div
        className="fixed inset-0 bg-charcoal-text/40 transition-opacity duration-surface-enter"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div
        role="dialog"
        aria-modal="true"
        className={`relative w-full ${maxWidth} bg-light-surface-container rounded-xl shadow-[0_16px_36px_-8px_rgba(23,35,31,0.14)] border border-light-outline-variant z-10 overflow-hidden`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-light-outline-variant">
          <h3 className="font-title text-title-md text-charcoal-text">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded text-light-on-surface-variant hover:text-charcoal-text hover:bg-sage-secondary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export default Modal;
