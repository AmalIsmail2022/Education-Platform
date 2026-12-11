import "server-only";
import nodemailer from "nodemailer";

// Gmail with an "app password" (Google account → Security → App passwords).
// Without GMAIL_USER / GMAIL_APP_PASSWORD the email is printed in the terminal,
// so features like "forgot password" still work while developing.
const { GMAIL_USER, GMAIL_APP_PASSWORD } = process.env;

const transporter =
  GMAIL_USER && GMAIL_APP_PASSWORD
    ? nodemailer.createTransport({
        service: "gmail",
        auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
      })
    : null;

export async function sendMail({ to, subject, text, html }) {
  if (!transporter) {
    console.log(`\n--- email (Gmail not configured) ---\nto: ${to}\nsubject: ${subject}\n\n${text}\n---\n`);
    return { logged: true };
  }
  return transporter.sendMail({
    from: `"Al-Manhaj" <${GMAIL_USER}>`,
    to,
    subject,
    text,
    html,
  });
}

// absolute links for emails: APP_URL when set, otherwise the address the request came to
export function appUrl(request) {
  return process.env.APP_URL || request.nextUrl.origin;
}
