-- Migration 004: rename RSVP status 'pending' -> 'requested'
-- Run in Supabase SQL Editor after 003

-- update existing rows first so the constraint drop doesn't error
UPDATE rsvps SET status = 'requested' WHERE status = 'pending';

-- replace the constraint with the new allowed set
ALTER TABLE rsvps DROP CONSTRAINT IF EXISTS rsvps_status_check;
ALTER TABLE rsvps
  ADD CONSTRAINT rsvps_status_check
    CHECK (status IN ('requested', 'confirmed', 'declined', 'waitlisted', 'checked_in'));
