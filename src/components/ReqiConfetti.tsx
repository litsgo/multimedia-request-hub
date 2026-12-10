// Fixed confetti layout (left %, delay s, color, size) so renders are stable.
const CONFETTI = Array.from({ length: 24 }, (_, index) => ({
  left: (index * 41) % 100,
  delay: (index % 8) * 0.12,
  color: ['#006633', '#ffd800', '#ffffff', '#33a36b'][index % 4],
  size: 6 + (index % 3) * 3,
  round: index % 3 === 0,
}));

// Brand-colored confetti falling inside the nearest positioned container (decorative only).
export function ReqiConfetti() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {CONFETTI.map((piece, index) => (
        <span
          key={index}
          className="delivery-confetti absolute top-0 border border-primary/10"
          style={{
            left: `${piece.left}%`,
            width: piece.size,
            height: piece.round ? piece.size : piece.size * 1.6,
            borderRadius: piece.round ? '9999px' : '2px',
            backgroundColor: piece.color,
            animationDelay: `${piece.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
