-- Fix: simplify profiles RLS policies
-- The original host/guest peer policies used nested subqueries accessing rsvps + events,
-- both of which have their own RLS. That nested RLS evaluation chain can silently return
-- empty results in Supabase, causing the guest list to show — for all names and emails.
-- Replace with a single permissive read policy for authenticated users.

DROP POLICY IF EXISTS "profiles_select_own"        ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_for_host"   ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_rsvp_host"  ON public.profiles;

-- any authenticated user can read any profile row (name, email, role)
CREATE POLICY "profiles_select_authenticated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);
