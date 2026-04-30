// TEST CASE TABLE
// ID      | Description                                        | Input                              | Expected Result                        | Type
// UT-023  | formatEventDate returns dd MMM yyyy, HH:mm string  | '2026-01-15T14:00:00' (local)      | '15 Jan 2026, 14:00'                  | Unit
// UT-024  | isEventPast returns true for past, false for future| past ISO / future ISO              | true / false                           | Unit
// UT-025  | getEventDuration returns human-readable string     | 2h30m / 1h / 30m / 1h1m inputs    | '2 hours 30 minutes' / '1 hour' etc.  | Unit
// UT-026  | hasScheduleConflict detects overlaps correctly     | overlapping / adjacent / no events | true / false                           | Unit

import { describe, it, expect } from 'vitest'
import {
  formatEventDate,
  isEventPast,
  getEventDuration,
  hasScheduleConflict,
} from '@/utils/dateHelpers'

describe('dateHelpers', () => {
  describe('formatEventDate', () => {
    it('UT-023: formats a local ISO date string to dd MMM yyyy, HH:mm', () => {
      // No timezone suffix → date-fns treats as local time, deterministic across TZs
      expect(formatEventDate('2026-01-15T14:00:00')).toBe('15 Jan 2026, 14:00')
    })

    it('UT-023b: formats a different month correctly', () => {
      expect(formatEventDate('2026-06-01T09:30:00')).toBe('01 Jun 2026, 09:30')
    })
  })

  describe('isEventPast', () => {
    it('UT-024: returns true for a date well in the past', () => {
      expect(isEventPast('2020-01-01T00:00:00')).toBe(true)
    })

    it('UT-024b: returns false for a date well in the future', () => {
      expect(isEventPast('2035-12-31T23:59:59')).toBe(false)
    })
  })

  describe('getEventDuration', () => {
    it('UT-025: returns plural hours and minutes for 2 hours 30 minutes', () => {
      expect(
        getEventDuration('2026-01-15T10:00:00', '2026-01-15T12:30:00'),
      ).toBe('2 hours 30 minutes')
    })

    it('UT-025b: returns singular "hour" with no minutes for exactly 1 hour', () => {
      expect(
        getEventDuration('2026-01-15T10:00:00', '2026-01-15T11:00:00'),
      ).toBe('1 hour')
    })

    it('UT-025c: returns minutes only when duration is under 60 minutes', () => {
      expect(
        getEventDuration('2026-01-15T10:00:00', '2026-01-15T10:30:00'),
      ).toBe('30 minutes')
    })

    it('UT-025d: uses singular "minute" when remainder is exactly 1', () => {
      expect(
        getEventDuration('2026-01-15T10:00:00', '2026-01-15T11:01:00'),
      ).toBe('1 hour 1 minute')
    })
  })

  describe('hasScheduleConflict', () => {
    const EXISTING = [
      { start_time: '2026-01-15T10:00:00', end_time: '2026-01-15T12:00:00' },
    ]

    it('UT-026: returns true when the new event partially overlaps an existing one', () => {
      expect(
        hasScheduleConflict(EXISTING, '2026-01-15T11:00:00', '2026-01-15T13:00:00'),
      ).toBe(true)
    })

    it('UT-026b: returns true when the new event is fully inside an existing one', () => {
      expect(
        hasScheduleConflict(EXISTING, '2026-01-15T10:30:00', '2026-01-15T11:30:00'),
      ).toBe(true)
    })

    it('UT-026c: returns false when events are adjacent (touching, not overlapping)', () => {
      // new starts exactly when existing ends — standard half-open interval, no conflict
      expect(
        hasScheduleConflict(EXISTING, '2026-01-15T12:00:00', '2026-01-15T14:00:00'),
      ).toBe(false)
    })

    it('UT-026d: returns false when the new event is entirely before existing', () => {
      expect(
        hasScheduleConflict(EXISTING, '2026-01-15T07:00:00', '2026-01-15T09:00:00'),
      ).toBe(false)
    })

    it('UT-026e: returns false when there are no existing events', () => {
      expect(
        hasScheduleConflict([], '2026-01-15T10:00:00', '2026-01-15T12:00:00'),
      ).toBe(false)
    })
  })
})
