-- EventFlow seed data
--
-- Prerequisites: run migrations 001-004 first, then create your host and guest
-- accounts through the app (Register page). The trigger auto-creates profiles.
--
-- How to use:
--   1. Replace HOST_EMAIL and GUEST_EMAIL below with the emails you registered with.
--   2. Open Supabase SQL Editor and run this whole file.
--


DO $$
DECLARE
  v_host_id   uuid;
  v_guest_id  uuid;
  v_event1_id uuid := gen_random_uuid();
  v_event2_id uuid := gen_random_uuid();
  v_event3_id uuid := gen_random_uuid();
BEGIN

  -- look up real profile IDs by email (set role to host/guest first if not already)
  SELECT id INTO v_host_id  FROM public.profiles WHERE email = 'rezamohsin3@gmail.com';
  SELECT id INTO v_guest_id FROM public.profiles WHERE email = 'shishir3321@gmail.com';

  IF v_host_id IS NULL THEN
    RAISE EXCEPTION 'Host profile not found — make sure HOST_EMAIL is registered and has role = ''host''';
  END IF;
  IF v_guest_id IS NULL THEN
    RAISE EXCEPTION 'Guest profile not found — make sure GUEST_EMAIL is registered';
  END IF;

  -- ensure correct roles
  UPDATE public.profiles SET role = 'host'  WHERE id = v_host_id;
  UPDATE public.profiles SET role = 'guest' WHERE id = v_guest_id;

  -- =========================================================================
  -- EVENTS
  -- =========================================================================

  INSERT INTO public.events
    (id, host_id, title, description, location, start_time, end_time, capacity, status, event_type, qr_token)
  VALUES
    -- upcoming published open event
    (
      v_event1_id, v_host_id,
      'Tech Mixer 2026',
      'A casual evening for software engineers to network and share ideas.',
      'London Bridge Event Space',
      NOW() + INTERVAL '20 days',
      NOW() + INTERVAL '20 days' + INTERVAL '3 hours',
      50, 'published', 'open',
      encode(gen_random_bytes(16), 'hex')
    ),
    -- upcoming published invite-only event
    (
      v_event2_id, v_host_id,
      'Design Sprint Workshop',
      'Full-day hands-on workshop: problem framing to prototype in one day.',
      'Southbank Studio, Room 3',
      NOW() + INTERVAL '40 days',
      NOW() + INTERVAL '40 days' + INTERVAL '8 hours',
      20, 'published', 'invite_only',
      encode(gen_random_bytes(16), 'hex')
    ),
    -- past event for attendance summary
    (
      v_event3_id, v_host_id,
      'EventFlow Demo Night',
      'Live demo of the EventFlow app to the course cohort.',
      'LSBU, Room T201',
      NOW() - INTERVAL '10 days',
      NOW() - INTERVAL '10 days' + INTERVAL '2 hours',
      30, 'published', 'open',
      encode(gen_random_bytes(16), 'hex')
    )
  ON CONFLICT (id) DO NOTHING;

  -- =========================================================================
  -- RSVPs
  -- =========================================================================

  -- guest has a confirmed RSVP to the upcoming open event
  INSERT INTO public.rsvps (event_id, guest_id, status, responded_at)
  VALUES (v_event1_id, v_guest_id, 'confirmed', NOW() - INTERVAL '5 days')
  ON CONFLICT (event_id, guest_id) DO NOTHING;

  -- guest checked in at the past event
  INSERT INTO public.rsvps (event_id, guest_id, status, responded_at, checked_in_at)
  VALUES (v_event3_id, v_guest_id, 'checked_in', NOW() - INTERVAL '11 days', NOW() - INTERVAL '10 days')
  ON CONFLICT (event_id, guest_id) DO NOTHING;

  -- =========================================================================
  -- INVITATION (for the invite-only event so the guest can also RSVP to it)
  -- =========================================================================

  INSERT INTO public.invitations (event_id, email, sent_at)
  VALUES (v_event2_id, (SELECT email FROM public.profiles WHERE id = v_guest_id), NOW() - INTERVAL '2 days')
  ON CONFLICT (event_id, email) DO NOTHING;

  RAISE NOTICE 'Seed complete. Event 1: %, Event 2: %, Event 3: %', v_event1_id, v_event2_id, v_event3_id;
END $$;
