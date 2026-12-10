import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts';

export class SystemEmailNotConfiguredError extends Error {}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

interface SystemEmailLayout {
  title: string;
  greetingName?: string | null;
  // Trusted HTML fragments; escape any user data before passing it in.
  bodyHtml: string[];
  button?: { label: string; url: string };
  closingHtml?: string;
}

// Same look as supabase/templates/confirmation.html.
export function renderSystemEmail({ title, greetingName, bodyHtml, button, closingHtml }: SystemEmailLayout): string {
  const greeting = greetingName ? `Hello ${escapeHtml(greetingName)},` : 'Hello,';
  const paragraphs = bodyHtml
    .map((html) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${html}</p>`)
    .join('\n');
  const buttonHtml = button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;">
        <tr>
          <td style="border-radius:8px;background-color:#006633;">
            <a href="${escapeHtml(button.url)}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:8px;border-bottom:3px solid #ffd800;">${escapeHtml(button.label)}</a>
          </td>
        </tr>
      </table>`
    : '';
  const closing = closingHtml
    ? `<p style="margin:0;font-size:13px;line-height:1.6;color:#4a5f53;">${closingHtml}</p>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f8f5;font-family:Arial,Helvetica,sans-serif;color:#10261a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f3f8f5;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #d6e6dc;">
          <tr>
            <td style="background-color:#006633;padding:24px 32px;">
              <p style="margin:0;font-size:20px;font-weight:bold;color:#ffffff;">Multimedia Request Hub</p>
              <p style="margin:4px 0 0;font-size:13px;color:#cfe5d8;">Multimedia Task Management</p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#ffd800;height:4px;line-height:4px;font-size:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 16px;font-size:18px;font-weight:bold;color:#006633;">${greeting}</p>
              ${paragraphs}
              ${buttonHtml}
              ${closing}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f3f8f5;padding:16px 32px;border-top:1px solid #d6e6dc;">
              <p style="margin:0;font-size:12px;color:#4a5f53;">This is an automated message from the Multimedia Request Hub. Please do not reply.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// Sends through the system Gmail account over SMTP (port 465; Supabase Edge Functions block 25 and 587).
// Secrets: SMTP_USERNAME and SMTP_PASSWORD (a Google App Password). SMTP_HOST, SMTP_PORT and
// EMAIL_FROM_NAME are optional.
export async function sendSystemEmail(message: { to: string; subject: string; text: string; html: string }) {
  const username = Deno.env.get('SMTP_USERNAME');
  const password = Deno.env.get('SMTP_PASSWORD')?.replace(/\s/g, '');
  if (!username || !password) {
    throw new SystemEmailNotConfiguredError('System email is not configured (SMTP_USERNAME / SMTP_PASSWORD).');
  }

  const client = new SMTPClient({
    connection: {
      hostname: Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com',
      port: Number(Deno.env.get('SMTP_PORT') ?? '465'),
      tls: true,
      auth: { username, password },
    },
  });

  try {
    await client.send({
      from: `${Deno.env.get('EMAIL_FROM_NAME') ?? 'Multimedia Request Hub'} <${username}>`,
      to: message.to,
      subject: message.subject,
      content: message.text,
      html: message.html,
    });
  } finally {
    // A failure while closing must not turn an already-sent email into an error.
    try {
      await client.close();
    } catch (error) {
      console.error('SMTP connection did not close cleanly:', error);
    }
  }
}
