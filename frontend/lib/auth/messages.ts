/** Plain-words versions of the errors people can meet while signing in or signing up. */
const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match. Please try again.",
  email_not_confirmed: 'Please confirm your email first, using the link we sent you.',
  user_already_exists: "There's already an account with this email. Try signing in instead.",
  email_exists: "There's already an account with this email. Try signing in instead.",
  email_address_invalid: "That email address doesn't look right. Please check it.",
  same_password: 'Please choose a password you have not used here before.',
  signup_disabled: "New accounts can't be created right now. Please contact us.",
  email_address_not_authorized: "We couldn't send the email. Please contact us and we'll help.",
  over_email_send_rate_limit: "We couldn't send the email just now. Please try again later, or contact us.",
  over_request_rate_limit: 'Too many tries. Please wait a few minutes and try again.',
  otp_expired: 'This link has expired or was already used. Please ask for a new one.',
  session_not_found: 'This link has expired. Please ask for a new one.'
}

/** What to tell someone whose link from an email didn't work, given the error's code. */
export function linkNotice(code: string | null): string | undefined {
  if (!code) return undefined
  if (code === 'otp_expired') return 'This link has expired or was already used. Try signing in, and we can send you a new one.'
  return "We couldn't open that link just now. Please check your connection, then open it again from your email."
}

export function authMessage(error: unknown): string {
  const { code, message } = (error ?? {}) as { code?: string; message?: string }
  if (code && MESSAGES[code]) return MESSAGES[code]
  if (message === 'Failed to fetch') return "We couldn't reach MathMentor. Please check your connection and try again."
  return message || 'Something went wrong. Please try again.'
}
