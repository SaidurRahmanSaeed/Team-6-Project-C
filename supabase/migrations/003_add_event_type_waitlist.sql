-- Migration 003: open/invite-only events + waitlist RSVP status
-- Run in Supabase SQL Editor after 001 + 002

-- add event_type to events table
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS event_type TEXT NOT NULL DEFAULT 'open'
    CHECK (event_type IN ('open', 'invite_only'));

-- update rsvps status constraint to include waitlisted
-- have to drop the old constraint by its name and recreate it
ALTER TABLE rsvps DROP CONSTRAINT IF EXISTS rsvps_status_check;
ALTER TABLE rsvps
  ADD CONSTRAINT rsvps_status_check
    CHECK (status IN ('pending', 'confirmed', 'declined', 'waitlisted', 'checked_in'));

-- guests should be able to see their own invitations (needed for invite-only check)
-- the invitations table already exists from migration 001; this just clarifies the policy
-- if the policy doesn't exist yet, create it; if it does, replace it
DROP POLICY IF EXISTS "invitations_guest_read" ON invitations;
CREATE POLICY "invitations_guest_read" ON invitations
  FOR SELECT
  USING (
    email = (SELECT email FROM profiles WHERE id = auth.uid())
    OR event_id IN (SELECT id FROM events WHERE host_id = auth.uid())
  );
