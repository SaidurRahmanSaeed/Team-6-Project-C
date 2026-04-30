import emailjs from '@emailjs/browser'

const SERVICE_ID   = import.meta.env.VITE_EMAILJS_SERVICE_ID
const PUBLIC_KEY   = import.meta.env.VITE_EMAILJS_PUBLIC_KEY
const HOST_TPL_ID  = import.meta.env.VITE_EMAILJS_TEMPLATE_HOST_ID
const GUEST_TPL_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_GUEST_ID

// v4 of @emailjs/browser requires init() — the old raw-string 4th arg is gone
if (PUBLIC_KEY) emailjs.init({ publicKey: PUBLIC_KEY })

async function sendToHost(params) {
  if (!HOST_TPL_ID) return
  try {
    await emailjs.send(SERVICE_ID, HOST_TPL_ID, params)
    console.log('[emailjs] host email sent OK')
  } catch (err) {
    console.error('[emailjs] host email failed:', err)
  }
}

async function sendToGuest(params) {
  if (!GUEST_TPL_ID) return
  try {
    await emailjs.send(SERVICE_ID, GUEST_TPL_ID, params)
    console.log('[emailjs] guest email sent OK')
  } catch (err) {
    console.error('[emailjs] guest email failed:', err)
  }
}

// guest submitted a join request — notify host
export async function sendHostRequestNotification({
  hostName, hostEmail, guestName, guestEmail, eventName, eventDate, eventVenue,
}) {
  await sendToHost({
    to_email:      hostEmail,
    host_name:     hostName,
    host_email:    hostEmail,
    guest_name:    guestName,
    guest_email:   guestEmail,
    event_name:    eventName,
    event_date:    eventDate,
    event_venue:   eventVenue,
    subject:       `New join request for ${eventName}`,
    message:       `${guestName} (${guestEmail}) has requested to join your event. Log in to your dashboard to approve or reject their request.`,
  })
}

// host approved a guest — notify guest
export async function sendGuestApprovalEmail({
  guestName, guestEmail, eventName, eventDate, eventTime, eventVenue, qrCodeUrl,
}) {
  await sendToGuest({
    to_email:      guestEmail,
    guest_name:    guestName,
    guest_email:   guestEmail,
    event_name:    eventName,
    event_date:    eventDate,
    event_time:    eventTime ?? '',
    event_venue:   eventVenue,
    qr_code_url:   qrCodeUrl ?? '',
    subject:       `You're confirmed for ${eventName}!`,
    message:       `Great news! Your request to join has been approved by the host. Your personal QR entry ticket is below — show it at the venue to check in.`,
  })
}

// host rejected a guest — notify guest
export async function sendGuestRejectionEmail({
  guestName, guestEmail, eventName, eventDate, eventVenue,
}) {
  await sendToGuest({
    to_email:      guestEmail,
    guest_name:    guestName,
    guest_email:   guestEmail,
    event_name:    eventName,
    event_date:    eventDate,
    event_time:    '',
    event_venue:   eventVenue,
    qr_code_url:   '',
    subject:       `Update on your request for ${eventName}`,
    message:       `Unfortunately your request to join was not approved this time. We hope to see you at a future event.`,
  })
}

// host cancelled event — notify each confirmed guest
export async function sendEventCancellationEmail({
  guestName, guestEmail, eventName, eventDate, eventVenue,
}) {
  await sendToGuest({
    to_email:      guestEmail,
    guest_name:    guestName,
    guest_email:   guestEmail,
    event_name:    eventName,
    event_date:    eventDate,
    event_time:    '',
    event_venue:   eventVenue,
    qr_code_url:   '',
    subject:       `${eventName} has been cancelled`,
    message:       `We're sorry — the host has cancelled this event. Your spot has been removed. We hope to see you at a future event.`,
  })
}

// guest joined waitlist — confirm to guest they are queued
export async function sendWaitlistConfirmationEmail({
  guestName, guestEmail, eventName, eventDate, eventVenue,
}) {
  await sendToGuest({
    to_email:      guestEmail,
    guest_name:    guestName,
    guest_email:   guestEmail,
    event_name:    eventName,
    event_date:    eventDate,
    event_time:    '',
    event_venue:   eventVenue,
    qr_code_url:   '',
    subject:       `You're on the waitlist for ${eventName}`,
    message:       `The event is currently full, but you've been added to the waitlist. We'll notify you automatically if a spot opens up.`,
  })
}

// waitlisted guest got auto-promoted — notify guest
export async function sendWaitlistPromotionEmail({
  guestName, guestEmail, eventName, eventDate, eventTime, eventVenue, qrCodeUrl,
}) {
  await sendToGuest({
    to_email:      guestEmail,
    guest_name:    guestName,
    guest_email:   guestEmail,
    event_name:    eventName,
    event_date:    eventDate,
    event_time:    eventTime ?? '',
    event_venue:   eventVenue,
    qr_code_url:   qrCodeUrl ?? '',
    subject:       `Good news — you're confirmed for ${eventName}!`,
    message:       `A spot opened up and you've been automatically moved off the waitlist. You are now confirmed. Your QR entry ticket is below.`,
  })
}

// guest cancelled their confirmed spot — notify host
export async function sendHostCancellationNotification({
  hostName, hostEmail, guestName, guestEmail, eventName, eventDate, eventVenue,
}) {
  await sendToHost({
    to_email:      hostEmail,
    host_name:     hostName,
    host_email:    hostEmail,
    guest_name:    guestName,
    guest_email:   guestEmail,
    event_name:    eventName,
    event_date:    eventDate,
    event_venue:   eventVenue,
    subject:       `Guest cancellation for ${eventName}`,
    message:       `${guestName} (${guestEmail}) has cancelled their confirmed spot. If you have a waitlist, the next person will be promoted automatically.`,
  })
}

// host sent a personal invitation — notify invited guest
export async function sendInvitationEmail({ guestEmail, eventName, eventDate, rsvpLink }) {
  await sendToGuest({
    to_email:      guestEmail,
    guest_name:    guestEmail,
    guest_email:   guestEmail,
    event_name:    eventName,
    event_date:    eventDate,
    event_time:    '',
    event_venue:   '',
    qr_code_url:   rsvpLink,
    subject:       `You're invited to ${eventName}`,
    message:       `You've been personally invited to this event. Click the link below to view the event and request your spot.`,
  })
}
