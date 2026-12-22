import { env } from '../config/env.js';

/**
 * Mail transport PLACEHOLDER: no email provider is configured, so nothing is delivered.
 *  - development: the message is printed to the console so flows can be tried locally.
 *  - production: only a warning is logged (never the body: it contains secrets).
 * To go live, replace the body with your provider (nodemailer/SMTP, Resend, SES ...).
 */
export async function sendMail({ to, subject, text }) {
  if (env.NODE_ENV === 'production') {
    console.warn(`[mailer] no transport configured; email to ${to} was NOT sent (subject: ${subject})`);
  } else if (env.NODE_ENV !== 'test') {
    console.log(`\n[mailer:dev] to=${to}\nsubject=${subject}\n${text}\n`);
  }
  return { delivered: false };
}
