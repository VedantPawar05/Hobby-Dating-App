'use client';

import React, { useState, useEffect } from 'react';

export function AvatarPhoto({
  src,
  name = 'Member',
  initials = 'VM',
  sizeClass = 'w-10 h-10 text-xs',
  shapeClass = 'rounded-full',
  fallbackBgClass = 'bg-[#123524] text-[#B5F261]',
  className = '',
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const computedInitials =
    initials ||
    (name || 'VM')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('');

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setImgError(true)}
        className={`${sizeClass} ${shapeClass} object-cover object-center shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClass} ${shapeClass} ${fallbackBgClass} font-display font-bold flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {computedInitials}
    </div>
  );
}

export default AvatarPhoto;
