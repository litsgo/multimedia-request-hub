import { RequestMascot } from './RequestMascot';

// Inline error under a login field, with a tiny head-shaking Reqi pointing it out.
export function LoginFieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="field-error-in flex items-center gap-2 text-sm font-medium text-destructive">
      <RequestMascot hideBubble mood="oops" svgClassName="w-6" message={message} className="shrink-0" />
      <span>{message}</span>
    </p>
  );
}
