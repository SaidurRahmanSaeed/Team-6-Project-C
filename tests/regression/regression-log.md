# Regression Log

_Generated: 2026-04-29T22:16:48.299Z_

| Test ID | Description | Input | Expected | Actual | Pass/Fail | Duration |
| --- | --- | --- | --- | --- | --- | --- |
| E2E-003 | successful host login redirects to /dashboard | TEST_HOST_EMAIL + correct password | Redirected to /dashboard | Test passed as expected | PASS | 1.60s |
| E2E-005 | wrong password shows an inline error message | TEST_HOST_EMAIL + wrong password | login-error element visible, URL stays /login | Test passed as expected | PASS | 1.51s |
| E2E-006 | logout clears session and redirects to / | Logged-in host clicks Sign out | Session cleared, redirected to / | Test passed as expected | PASS | 1.85s |
| E2E-008 | host can create a new event and land on its detail page | Valid event form (title, times, capacity) | Redirected to /events/:id with event heading visible | Test passed as expected | PASS | 3.09s |
| E2E-019 | guest can submit a join request for an event | Guest clicks Accept on event detail page | Toast shows "You have accepted." | Test passed as expected | PASS | 3.55s |
| E2E-021 | full event shows Join Waitlist button instead of Request to Join | Event capacity=1 fully booked, guest views page | rsvp-accept button is disabled, tooltip shows "Event is full" | Test passed as expected | PASS | 2.98s |
| E2E-026 | logged-in guest with confirmed RSVP is auto-checked-in | Confirmed RSVP exists; guest navigates to /checkin/:token | "You are checked in!" panel visible | Test passed as expected | PASS | 4.43s |
| E2E-028 | invalid QR token shows the Invalid QR Code error page | /checkin/<gibberish-token> | "Invalid QR Code" heading visible | Test passed as expected | PASS | 0.94s |
