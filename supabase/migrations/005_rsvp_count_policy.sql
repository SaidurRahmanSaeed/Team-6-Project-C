-- Allow any authenticated user to read confirmed/checked_in RSVPs so the
-- client-side capacity check (isFull) works correctly from a guest's session.
-- Without this, guests could only see their own RSVPs and the confirmed count
-- was always 0, making every event appear to have open slots.
CREATE POLICY "rsvps_select_confirmed_for_capacity"
  ON public.rsvps FOR SELECT
  TO authenticated
  USING (status IN ('confirmed', 'checked_in'));
