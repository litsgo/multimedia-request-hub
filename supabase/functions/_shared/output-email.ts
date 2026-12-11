import { escapeHtml, renderSystemEmail } from './system-email.ts';

export const OUTPUT_BUCKET = 'request-outputs';
export const OUTPUT_LINK_TTL_SECONDS = 30 * 24 * 60 * 60;
export const MAX_COMPLETION_MESSAGE_LENGTH = 1000;

// The "your output is ready" email, used when a request is completed and when the admin
// resends it with a fresh download link.
export function buildOutputEmail({
  requesterName,
  taskId,
  outputName,
  downloadUrl,
  message,
  resend = false,
}: {
  requesterName: string;
  taskId: string;
  outputName: string;
  downloadUrl: string;
  message?: string | null;
  resend?: boolean;
}) {
  const note = message?.trim();
  const subject = `${resend ? 'Resent: ' : ''}Completed multimedia request ${taskId}`;
  const text = [
    `Hello ${requesterName},`,
    '',
    resend
      ? `Here is a fresh download link for your completed multimedia request ${taskId}.`
      : `Your multimedia request ${taskId} has been completed.`,
    `Output: ${outputName}`,
    ...(note ? ['', 'Message from the Multimedia team:', note, ''] : []),
    `Download it within 30 days: ${downloadUrl}`,
  ].join('\n');
  const html = renderSystemEmail({
    title: subject,
    greetingName: requesterName,
    bodyHtml: [
      resend
        ? `Here is a fresh download link for your completed multimedia request <strong>${escapeHtml(taskId)}</strong>.`
        : `Your multimedia request <strong>${escapeHtml(taskId)}</strong> has been completed.`,
      `Output: <strong>${escapeHtml(outputName)}</strong>`,
      ...(note
        ? [
          `<strong>Message from the Multimedia team:</strong><br><span style="display:block;margin-top:6px;padding:12px 14px;border-left:4px solid #ffd800;background:#f3f8f5;border-radius:6px;">${escapeHtml(note).replace(/\r?\n/g, '<br>')}</span>`,
        ]
        : []),
    ],
    button: { label: 'Download your output', url: downloadUrl },
    closingHtml: 'This private download link expires in 30 days. Save the file to keep a copy.',
  });
  return { subject, text, html };
}
