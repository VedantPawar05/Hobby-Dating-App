'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  formatDobIso,
  parseDobIso,
  validateDateOfBirthParts,
} from '../../utils/authValidation.js';

/**
 * Segmented DD / MM / YYYY Date of Birth input with synchronous ref state
 * so fast typing (23112005), space/slash separators (23 11 2005), and segment
 * edits never overwrite values or jump cursors.
 */
export default function DateOfBirthInput({
  id = 'reg-dob',
  value = '',
  onChange,
  onValidationChange,
  error = '',
  disabled = false,
}) {
  const initialParts = parseDobIso(value);
  const [parts, setParts] = useState(initialParts);
  const partsRef = useRef(initialParts);
  const [touched, setTouched] = useState(false);

  const containerRef = useRef(null);
  const dayRef = useRef(null);
  const monthRef = useRef(null);
  const yearRef = useRef(null);

  const commitParts = (nextParts) => {
    partsRef.current = nextParts;
    setParts(nextParts);
  };

  // Sync only when an external value change occurs (e.g. form reset)
  useEffect(() => {
    if (!value) return;
    const parsed = parseDobIso(value);
    const cur = partsRef.current;
    if (cur.day === parsed.day && cur.month === parsed.month && cur.year === parsed.year) {
      return;
    }
    commitParts(parsed);
  }, [value]);

  const emitParts = (nextParts, { fromBlur = false } = {}) => {
    const { day, month, year } = nextParts;
    const isComplete = day.length >= 1 && month.length >= 1 && year.length === 4;
    const isEmpty = !day && !month && !year;

    if (isComplete) {
      const check = validateDateOfBirthParts(nextParts);
      if (check.error) {
        onChange('');
        if (onValidationChange) {
          onValidationChange({
            error: check.error,
            isUnderage: check.isUnderage,
            isPartial: false,
          });
        }
      } else {
        onChange(formatDobIso(nextParts));
        if (onValidationChange) {
          onValidationChange({ error: '', isUnderage: false, isPartial: false });
        }
      }
      return;
    }

    onChange('');
    if (fromBlur && !isEmpty) {
      const check = validateDateOfBirthParts(nextParts);
      if (onValidationChange) {
        onValidationChange({
          error: check.error,
          isUnderage: check.isUnderage,
          isPartial: Boolean(check.isPartial),
        });
      }
    } else if (onValidationChange) {
      // Do not show premature errors while the user is still typing partial DOB segments
      onValidationChange({ error: '', isUnderage: false, isPartial: !isEmpty });
    }
  };

  const focusSegment = (targetRef) => {
    const el = targetRef?.current;
    if (!el) return;
    el.focus();
    const len = el.value.length;
    if (typeof el.setSelectionRange === 'function') {
      el.setSelectionRange(len, len);
    }
  };

  const handleSegmentChange = (segment, rawValue) => {
    const digits = rawValue.replace(/\D/g, '');
    const current = partsRef.current;
    let nextParts = { ...current };

    if (segment === 'day') {
      nextParts.day = digits.slice(0, 2);
      if (digits.length > 2) {
        const rest = digits.slice(2);
        nextParts.month = rest.slice(0, 2);
        if (rest.length > 2) {
          nextParts.year = rest.slice(2, 6);
        }
      }
    } else if (segment === 'month') {
      nextParts.month = digits.slice(0, 2);
      if (digits.length > 2) {
        nextParts.year = digits.slice(2, 6);
      }
    } else {
      nextParts.year = digits.slice(0, 4);
    }

    commitParts(nextParts);
    emitParts(nextParts);

    if (segment === 'day' && nextParts.day.length === 2) {
      if (digits.length > 4) {
        focusSegment(yearRef);
      } else {
        focusSegment(monthRef);
      }
    } else if (segment === 'month' && nextParts.month.length === 2) {
      focusSegment(yearRef);
    }
  };

  const handleSegmentKeyDown = (segment, e) => {
    const input = e.currentTarget;
    const current = partsRef.current;

    if ((e.key === '/' || e.key === '-' || e.key === '.' || e.key === ' ') && segment !== 'year') {
      e.preventDefault();
      const segVal = current[segment];
      if (!segVal) return;

      let nextParts = current;
      if (segVal.length === 1) {
        nextParts = { ...current, [segment]: segVal.padStart(2, '0') };
        commitParts(nextParts);
        emitParts(nextParts);
      }
      if (segment === 'day') {
        focusSegment(monthRef);
      } else if (segment === 'month') {
        focusSegment(yearRef);
      }
      return;
    }

    if (e.key === 'Backspace' && current[segment] === '') {
      if (segment === 'month') {
        e.preventDefault();
        focusSegment(dayRef);
      } else if (segment === 'year') {
        e.preventDefault();
        focusSegment(monthRef);
      }
      return;
    }

    if (e.key === 'ArrowLeft' && input.selectionStart === 0 && input.selectionEnd === 0) {
      if (segment === 'month') {
        e.preventDefault();
        focusSegment(dayRef);
      } else if (segment === 'year') {
        e.preventDefault();
        focusSegment(monthRef);
      }
    }

    if (
      e.key === 'ArrowRight' &&
      input.selectionStart === input.value.length &&
      input.selectionEnd === input.value.length
    ) {
      if (segment === 'day') {
        e.preventDefault();
        focusSegment(monthRef);
      } else if (segment === 'month') {
        e.preventDefault();
        focusSegment(yearRef);
      }
    }
  };

  const handleSegmentBlur = (segment, e) => {
    const current = partsRef.current;
    let nextParts = current;
    if ((segment === 'day' || segment === 'month') && current[segment].length === 1) {
      nextParts = { ...current, [segment]: current[segment].padStart(2, '0') };
      commitParts(nextParts);
    }

    const nextFocused = e.relatedTarget;
    const leavingGroup =
      !nextFocused || !containerRef.current || !containerRef.current.contains(nextFocused);

    if (leavingGroup) {
      setTouched(true);
      emitParts(nextParts, { fromBlur: true });
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData?.getData('text')?.trim() || '';
    if (!pasted) return;

    const dmyMatch = /^(\d{1,2})[/.\s-]+(\d{1,2})[/.\s-]+(\d{4})$/.exec(pasted);
    const ymdMatch = /^(\d{4})[/.\s-]+(\d{1,2})[/.\s-]+(\d{1,2})$/.exec(pasted);
    const compactMatch = /^(\d{2})(\d{2})(\d{4})$/.exec(pasted);

    let nextParts = null;
    if (dmyMatch) {
      nextParts = {
        day: dmyMatch[1].padStart(2, '0'),
        month: dmyMatch[2].padStart(2, '0'),
        year: dmyMatch[3],
      };
    } else if (ymdMatch) {
      nextParts = {
        day: ymdMatch[3].padStart(2, '0'),
        month: ymdMatch[2].padStart(2, '0'),
        year: ymdMatch[1],
      };
    } else if (compactMatch) {
      nextParts = {
        day: compactMatch[1],
        month: compactMatch[2],
        year: compactMatch[3],
      };
    }

    if (nextParts) {
      e.preventDefault();
      commitParts(nextParts);
      setTouched(true);
      emitParts(nextParts, { fromBlur: true });
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-day`} className="text-xs font-semibold text-[#123524]">
        Date of Birth * (18+ · DD/MM/YYYY)
      </label>
      <div
        ref={containerRef}
        onPaste={handlePaste}
        className={`flex items-center gap-1.5 w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border text-sm text-[#123524] focus-within:ring-2 ${
          error
            ? 'border-[#BA1A1A] focus-within:ring-[#BA1A1A]/30'
            : 'border-[#123524]/15 focus-within:ring-[#123524]'
        }`}
        aria-invalid={Boolean(error)}
      >
        <input
          ref={dayRef}
          id={`${id}-day`}
          name="dobDay"
          type="text"
          inputMode="numeric"
          autoComplete="section-signup bday-day"
          disabled={disabled}
          placeholder="DD"
          aria-label="Day of birth (DD)"
          value={parts.day}
          onChange={(e) => handleSegmentChange('day', e.target.value)}
          onKeyDown={(e) => handleSegmentKeyDown('day', e)}
          onBlur={(e) => handleSegmentBlur('day', e)}
          className="w-8 text-center bg-transparent text-sm font-mono-num text-[#123524] placeholder:text-[#123524]/40 focus:outline-none"
        />
        <span className="text-[#123524]/40 select-none" aria-hidden="true">
          /
        </span>
        <input
          ref={monthRef}
          id={`${id}-month`}
          name="dobMonth"
          type="text"
          inputMode="numeric"
          autoComplete="section-signup bday-month"
          disabled={disabled}
          placeholder="MM"
          aria-label="Month of birth (MM)"
          value={parts.month}
          onChange={(e) => handleSegmentChange('month', e.target.value)}
          onKeyDown={(e) => handleSegmentKeyDown('month', e)}
          onBlur={(e) => handleSegmentBlur('month', e)}
          className="w-9 text-center bg-transparent text-sm font-mono-num text-[#123524] placeholder:text-[#123524]/40 focus:outline-none"
        />
        <span className="text-[#123524]/40 select-none" aria-hidden="true">
          /
        </span>
        <input
          ref={yearRef}
          id={`${id}-year`}
          name="dobYear"
          type="text"
          inputMode="numeric"
          autoComplete="section-signup bday-year"
          maxLength={4}
          disabled={disabled}
          placeholder="YYYY"
          aria-label="Year of birth (YYYY)"
          value={parts.year}
          onChange={(e) => handleSegmentChange('year', e.target.value)}
          onKeyDown={(e) => handleSegmentKeyDown('year', e)}
          onBlur={(e) => handleSegmentBlur('year', e)}
          className="w-14 text-center bg-transparent text-sm font-mono-num text-[#123524] placeholder:text-[#123524]/40 focus:outline-none"
        />
      </div>
      {error && (
        <span role="alert" className="text-xs font-medium text-[#BA1A1A]">
          {error}
        </span>
      )}
      {!error && touched && !value && (
        <span className="text-[11px] text-[#123524]/60">Format: DD/MM/YYYY (e.g., 14/08/1998)</span>
      )}
    </div>
  );
}
