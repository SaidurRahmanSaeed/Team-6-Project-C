-- EventFlow initial schema
-- Run this in Supabase SQL Editor before starting the app


-- ===========================================================================
-- EXTENSIONS
-- ===========================================================================

-- pgcrypto is already available in Supabase; gen_random_bytes comes from it
-- gen_random_uuid() is available via pg built-ins (no extension needed in PG 14+)


-- ===========================================================================
-- TABLES
-- ===========================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id          uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       text        UNIQUE NOT NULL,
  full_name   text,
  role        text        CHECK (role IN ('host', 'guest')) DEFAULT 'guest',
  avatar_url  text,
  created_at  timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.events (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id         uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title           text        NOT NULL,
  description     text,
  location        text,
  start_time      timestamptz NOT NULL,
  end_time        timestamptz NOT NULL,
  capacity        integer     NOT NULL CHECK (capacity > 0),
  status          text        CHECK (status IN ('draft', 'published', 'cancelled')) DEFAULT 'draft',
  cover_image_url text,
  qr_token        text        UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  created_at      timestamptz DEFAULT now(),
  CONSTRAINT end_after_start CHECK (end_time > start_time)
);

CREATE TABLE IF NOT EXISTS public.rsvps (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id      uuid        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  guest_id      uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status        text        CHECK (status IN ('pending', 'confirmed', 'declined', 'checked_in')) DEFAULT 'pending',
  responded_at  timestamptz,
  checked_in_at timestamptz,
  created_at    timestamptz DEFAULT now(),
  UNIQUE (event_id, guest_id)
);

CREATE TABLE IF NOT EXISTS public.invitations (
  id        uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id  uuid        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  email     text        NOT NULL,
  token     text        UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  sent_at   timestamptz,
  UNIQUE (event_id, email)
);


-- ===========================================================================
-- ROW LEVEL SECURITY — enable on all tables
-- ===========================================================================

ALTER TABLE public.profiles    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rsvps       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;


-- ===========================================================================
-- RLS POLICIES: profiles
-- ===========================================================================

-- users can read their own profile
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- hosts can read profiles of guests who RSVPed to their events
CREATE POLICY "profiles_select_for_host"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.rsvps r
      JOIN public.events e ON e.id = r.event_id
      WHERE r.guest_id = profiles.id
        AND e.host_id = auth.uid()
    )
  );

-- guests can read the profile of a host whose event they RSVPed to (needed for email notifications)
CREATE POLICY "profiles_select_rsvp_host"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.rsvps r
      JOIN public.events e ON e.id = r.event_id
      WHERE e.host_id = profiles.id
        AND r.guest_id = auth.uid()
    )
  );

-- users can update their own profile
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- allow the trigger (SECURITY DEFINER) to insert new profiles on sign-up
CREATE POLICY "profiles_insert_trigger"
  ON public.profiles FOR INSERT
  WITH CHECK (true);


-- ===========================================================================
-- RLS POLICIES: events
-- ===========================================================================

-- anyone (including anon) can read published events; host can read all their own
CREATE POLICY "events_select_published_or_own"
  ON public.events FOR SELECT
  USING (
    status = 'published'
    OR host_id = auth.uid()
  );

-- authenticated users can create events they own
CREATE POLICY "events_insert_own"
  ON public.events FOR INSERT
  TO authenticated
  WITH CHECK (host_id = auth.uid());

-- host can update their own events
CREATE POLICY "events_update_own"
  ON public.events FOR UPDATE
  TO authenticated
  USING (host_id = auth.uid())
  WITH CHECK (host_id = auth.uid());

-- host can delete their own events
CREATE POLICY "events_delete_own"
  ON public.events FOR DELETE
  TO authenticated
  USING (host_id = auth.uid());


-- ===========================================================================
-- RLS POLICIES: rsvps
-- ===========================================================================

-- guest sees their own RSVPs; host sees all RSVPs for their events (needed for guest list + realtime bell)
CREATE POLICY "rsvps_select_own_or_host"
  ON public.rsvps FOR SELECT
  TO authenticated
  USING (
    guest_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.events
      WHERE events.id = rsvps.event_id
        AND events.host_id = auth.uid()
    )
  );

-- guest inserts their own RSVP
CREATE POLICY "rsvps_insert_own"
  ON public.rsvps FOR INSERT
  TO authenticated
  WITH CHECK (guest_id = auth.uid());

-- guest updates their own RSVP; host can update for check-in
CREATE POLICY "rsvps_update_own_or_host"
  ON public.rsvps FOR UPDATE
  TO authenticated
  USING (
    guest_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.events
      WHERE events.id = rsvps.event_id
        AND events.host_id = auth.uid()
    )
  )
  WITH CHECK (
    guest_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.events
      WHERE events.id = rsvps.event_id
        AND events.host_id = auth.uid()
    )
  );


-- ===========================================================================
-- RLS POLICIES: invitations
-- ===========================================================================

-- invited person can see their invitation; event host can see all for their event
CREATE POLICY "invitations_select_own_or_host"
  ON public.invitations FOR SELECT
  TO authenticated
  USING (
    email = (auth.jwt() ->> 'email')
    OR EXISTS (
      SELECT 1 FROM public.events
      WHERE events.id = invitations.event_id
        AND events.host_id = auth.uid()
    )
  );

-- host can insert invitations for their own events
CREATE POLICY "invitations_insert_host"
  ON public.invitations FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE events.id = invitations.event_id
        AND events.host_id = auth.uid()
    )
  );

-- host can delete invitations for their own events
CREATE POLICY "invitations_delete_host"
  ON public.invitations FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE events.id = invitations.event_id
        AND events.host_id = auth.uid()
    )
  );


-- ===========================================================================
-- TRIGGER: auto-create profile on new auth user sign-up
-- ===========================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'role', 'guest')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
