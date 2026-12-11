import { escapeHtml, renderSystemEmail } from './system-email.ts';

export const OUTPUT_BUCKET = 'request-outputs';
export const OUTPUT_LINK_TTL_SECONDS = 30 * 24 * 60 * 60;

// The "your output is ready" email, used when a request is completed and when the admin
// resends it with a fresh download link.
export function buildOutputEmail({
  requesterName,
  taskId,
  outputName,
  downloadUrl,
  resend = false,
}: {
  requesterName: string;
  taskId: string;
  outputName: string;
  downloadUrl: string;
  resend?: boolean;
}) {
  const subject = `${resend ? 'Resent: ' : ''}Completed multimedia request ${taskId}`;
  const text = [
    `Hello ${requesterName},`,
    '',
    resend
      ? `Here is a fresh download link for your completed multimedia request ${taskId}.`
      : `Your multimedia request ${taskId} has been completed.`,
    `Output: ${outputName}`,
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
    ],
    button: { label: 'Download your output', url: downloadUrl },
    closingHtml: 'This private download link expires in 30 days. Save the file to keep a copy.',
  });
  return { subject, text, html };
}
