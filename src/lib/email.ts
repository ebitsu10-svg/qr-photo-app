import { Resend } from "resend";

if (!process.env.RESEND_API_KEY) {
  throw new Error("Missing RESEND_API_KEY environment variable");
}

export const resend = new Resend(process.env.RESEND_API_KEY);

const FROM = process.env.EMAIL_FROM ?? "noreply@photosevents.com";
const APP_URL = process.env.AUTH_URL ?? "https://www.photosevents.com";

type Locale = "en" | "es";

/** Send an email, throwing if it fails: Resend returns failures instead. */
async function sendEmail(message: Parameters<typeof resend.emails.send>[0]) {
  const { error } = await resend.emails.send(message);
  if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * The layout every email shares, in the site's light colors (see globals.css).
 * Email apps need tables and inline styles, and often block images, so the
 * logo is text. `body` and `footer` are HTML: escape anything a user typed.
 */
function layout({ locale, heading, body, cta, url, footer }: {
  locale: Locale;
  heading: string;
  body: string;
  cta: string;
  url: string;
  footer: string;
}) {
  return `<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light">
</head>
<body style="margin:0;padding:0;background:#fafaf9">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#fafaf9" style="font-family:Geist,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
    <tr><td align="center" style="padding:40px 16px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
        <tr>
          <td style="padding:0 8px 20px;color:#0f766e;font-size:20px;font-weight:700;letter-spacing:-0.02em">PhotosEvents</td>
        </tr>
        <tr>
          <td bgcolor="#ffffff" style="padding:36px 32px;border:1px solid #e7e5e4;border-radius:12px">
            <h1 style="margin:0 0 12px;color:#1c1917;font-size:24px;font-weight:600;line-height:1.3;letter-spacing:-0.02em">${heading}</h1>
            <p style="margin:0 0 28px;color:#57534e;font-size:16px;line-height:1.6">${body}</p>
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td bgcolor="#0f766e" style="border-radius:8px;mso-padding-alt:14px 24px">
                  <a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 24px;color:#ffffff;font-size:16px;font-weight:600;line-height:1.25;text-decoration:none">${cta}</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 8px 0;color:#716a65;font-size:13px;line-height:1.6">${footer}</td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

const NOTIFICATION_COPY = {
  en: {
    subject: (newCount: number, plural: boolean, eventName: string) =>
      `📸 ${newCount} new photo${plural ? "s" : ""} uploaded to "${eventName}"`,
    heading: (newCount: number, plural: boolean) =>
      `${newCount} new photo${plural ? "s" : ""} uploaded!`,
    body: (newCount: number, plural: boolean, eventName: string, totalCount: number) =>
      `A guest just uploaded ${newCount} photo${plural ? "s" : ""} to your event <strong style="color:#1c1917">${eventName}</strong>. You now have <strong style="color:#1c1917">${totalCount}</strong> photo${totalCount !== 1 ? "s" : ""} in total.`,
    cta: "View gallery →",
    footer: (eventName: string) =>
      `You're receiving this because you created the event "${eventName}" on`,
  },
  es: {
    subject: (newCount: number, plural: boolean, eventName: string) =>
      `📸 ${newCount} foto${plural ? "s" : ""} nueva${plural ? "s" : ""} en "${eventName}"`,
    heading: (newCount: number, plural: boolean) =>
      `¡${newCount} foto${plural ? "s" : ""} nueva${plural ? "s" : ""} subida${plural ? "s" : ""}!`,
    body: (newCount: number, plural: boolean, eventName: string, totalCount: number) =>
      `Un invitado acaba de subir ${newCount} foto${plural ? "s" : ""} a tu evento <strong style="color:#1c1917">${eventName}</strong>. Ahora tienes <strong style="color:#1c1917">${totalCount}</strong> foto${totalCount !== 1 ? "s" : ""} en total.`,
    cta: "Ver galería →",
    footer: (eventName: string) =>
      `Recibes este correo porque creaste el evento "${eventName}" en`,
  },
} satisfies Record<Locale, {
  subject: (newCount: number, plural: boolean, eventName: string) => string;
  heading: (newCount: number, plural: boolean) => string;
  body: (newCount: number, plural: boolean, eventName: string, totalCount: number) => string;
  cta: string;
  footer: (eventName: string) => string;
}>;

const SIGNIN_COPY: Record<Locale, {
  subject: string;
  heading: string;
  body: string;
  cta: string;
  expiry: string;
  ignore: string;
}> = {
  en: {
    subject: "Sign in to PhotosEvents",
    heading: "Sign in",
    body: "Click the button below to sign in. This link will expire in 24 hours.",
    cta: "Sign in →",
    expiry: "This link expires in 24 hours.",
    ignore: "If you didn't request this email, you can safely ignore it.",
  },
  es: {
    subject: "Inicia sesión en PhotosEvents",
    heading: "Iniciar sesión",
    body: "Haz clic en el botón para iniciar sesión. Este enlace vencerá en 24 horas.",
    cta: "Iniciar sesión →",
    expiry: "Este enlace vence en 24 horas.",
    ignore: "Si no solicitaste este correo, puedes ignorarlo con seguridad.",
  },
};

/**
 * Send the next-auth magic-link sign-in email.
 * `url`'s embedded `callbackUrl` param (e.g. "/es/dashboard") determines the locale.
 */
export async function sendSignInEmail({
  to,
  url,
  locale = "en",
}: {
  to: string;
  url: string;
  locale?: Locale;
}) {
  const t = SIGNIN_COPY[locale];

  await sendEmail({
    from: FROM,
    to,
    subject: t.subject,
    html: layout({ locale, heading: t.heading, body: t.body, cta: t.cta, url, footer: `${t.expiry} ${t.ignore}` }),
  });
}

const RESET_COPY: Record<Locale, {
  subject: string;
  heading: string;
  body: string;
  cta: string;
  expiry: string;
  ignore: string;
}> = {
  en: {
    subject: "Reset your password",
    heading: "Reset your password",
    body: "Click the button below to set a new password. This link expires in 1 hour.",
    cta: "Reset password →",
    expiry: "This link expires in 1 hour.",
    ignore: "If you didn't request a password reset, you can safely ignore this email.",
  },
  es: {
    subject: "Restablece tu contraseña",
    heading: "Restablecer contraseña",
    body: "Haz clic en el botón para establecer una nueva contraseña. Este enlace vence en 1 hora.",
    cta: "Restablecer contraseña →",
    expiry: "Este enlace vence en 1 hora.",
    ignore: "Si no solicitaste restablecer tu contraseña, puedes ignorar este correo.",
  },
};

export async function sendPasswordResetEmail({
  to,
  resetUrl,
  locale = "en",
}: {
  to: string;
  resetUrl: string;
  locale?: Locale;
}) {
  const t = RESET_COPY[locale];

  await sendEmail({
    from: FROM,
    to,
    subject: t.subject,
    html: layout({ locale, heading: t.heading, body: t.body, cta: t.cta, url: resetUrl, footer: `${t.expiry} ${t.ignore}` }),
  });
}

/**
 * Notify the event organizer that new photos were uploaded.
 * Called once per upload batch — not per individual photo.
 */
export async function sendNewPhotoNotification({
  to,
  locale = "en",
  eventName,
  eventSlug,
  newCount,
  totalCount,
}: {
  to: string;
  locale?: Locale;
  eventName: string;
  eventSlug: string;
  newCount: number;
  totalCount: number;
}) {
  const galleryUrl = `${APP_URL}/dashboard/events/${eventSlug}`;
  const plural = newCount !== 1;
  const t = NOTIFICATION_COPY[locale];
  const safeName = escapeHtml(eventName);

  await sendEmail({
    from: FROM,
    to,
    subject: t.subject(newCount, plural, eventName),
    html: layout({
      locale,
      heading: t.heading(newCount, plural),
      body: t.body(newCount, plural, safeName, totalCount),
      cta: t.cta,
      url: galleryUrl,
      footer: `${t.footer(safeName)} <a href="${APP_URL}" style="color:#716a65">${APP_URL.replace("https://", "")}</a>.`,
    }),
  });
}
