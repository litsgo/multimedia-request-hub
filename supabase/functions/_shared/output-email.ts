import { escapeHtml, renderSystemEmail } from './system-email.ts';

export const OUTPUT_BUCKET = 'request-outputs';
export const OUTPUT_LINK_TTL_SECONDS = 30 * 24 * 60 * 60;
export const MAX_COMPLETION_MESSAGE_LENGTH = 1000;
export const MAX_OUTPUT_FILES = 10;

// Photo/Documentation requests (stored as video_editing) are completed without an
// output file; the requester is only told the task is done.
export const NO_OUTPUT_TASK_TYPES = ['video_editing'];

export interface OutputFile {
  path: string;
  name: string;
}

// Reads a request's output files, falling back to the single-file columns used before
// completion_outputs existed.
export function getRequestOutputs(record: {
  completion_outputs?: unknown;
  completion_output_path?: string | null;
  completion_output_name?: string | null;
}): OutputFile[] {
  if (Array.isArray(record.completion_outputs)) {
    const outputs = record.completion_outputs.filter(
      (item): item is OutputFile => typeof item?.path === 'string' && typeof item?.name === 'string',
    );
    if (outputs.length > 0) return outputs;
  }
  return record.completion_output_path
    ? [{ path: record.completion_output_path, name: record.completion_output_name ?? 'output' }]
    : [];
}

// The "your output is ready" email, used when a request is completed and when the admin
// resends it with fresh download links.
export function buildOutputEmail({
  requesterName,
  taskId,
  files,
  message,
  resend = false,
}: {
  requesterName: string;
  taskId: string;
  files: { name: string; downloadUrl: string }[];
  message?: string | null;
  resend?: boolean;
}) {
  const note = message?.trim();
  const noteHtml = note
    ? `<strong>Message from the Multimedia team:</strong><br><span style="display:block;margin-top:6px;padding:12px 14px;border-left:4px solid #ffd800;background:#f3f8f5;border-radius:6px;">${escapeHtml(note).replace(/\r?\n/g, '<br>')}</span>`
    : null;

  if (files.length === 0) {
    const subject = `Completed multimedia request ${taskId}`;
    const text = [
      `Hello ${requesterName},`,
      '',
      `Your multimedia request ${taskId} has been marked as complete.`,
      ...(note ? ['', 'Message from the Multimedia team:', note] : []),
    ].join('\n');
    const html = renderSystemEmail({
      title: subject,
      greetingName: requesterName,
      bodyHtml: [
        `Your multimedia request <strong>${escapeHtml(taskId)}</strong> has been marked as complete.`,
        ...(noteHtml ? [noteHtml] : []),
      ],
      closingHtml: 'Thank you for using the Multimedia Request Hub.',
    });
    return { subject, text, html };
  }

  const single = files.length === 1 ? files[0] : null;
  const subject = `${resend ? 'Resent: ' : ''}Completed multimedia request ${taskId}`;
  const linkWord = single ? 'link' : 'links';
  const text = [
    `Hello ${requesterName},`,
    '',
    resend
      ? `Here ${single ? 'is a fresh download link' : 'are fresh download links'} for your completed multimedia request ${taskId}.`
      : `Your multimedia request ${taskId} has been completed.`,
    ...(note ? ['', 'Message from the Multimedia team:', note] : []),
    '',
    `Download ${single ? 'it' : 'them'} within 30 days:`,
    ...files.map((file) => `- ${file.name}: ${file.downloadUrl}`),
  ].join('\n');

  const fileListHtml = single
    ? `Output: <strong>${escapeHtml(single.name)}</strong>`
    : `Outputs (${files.length} files):` +
      files
        .map(
          (file) =>
            `<br><a href="${escapeHtml(file.downloadUrl)}" style="display:inline-block;margin-top:8px;padding:8px 14px;border-radius:6px;background:#006633;color:#ffffff;font-weight:bold;text-decoration:none;border-bottom:3px solid #ffd800;">Download ${escapeHtml(file.name)}</a>`,
        )
        .join('');

  const html = renderSystemEmail({
    title: subject,
    greetingName: requesterName,
    bodyHtml: [
      resend
        ? `Here ${single ? 'is a fresh download link' : 'are fresh download links'} for your completed multimedia request <strong>${escapeHtml(taskId)}</strong>.`
        : `Your multimedia request <strong>${escapeHtml(taskId)}</strong> has been completed.`,
      ...(noteHtml ? [noteHtml] : []),
      fileListHtml,
    ],
    button: single ? { label: 'Download your output', url: single.downloadUrl } : undefined,
    closingHtml: `These private download ${linkWord} expire in 30 days. Save the ${single ? 'file' : 'files'} to keep a copy.`,
  });
  return { subject, text, html };
}
