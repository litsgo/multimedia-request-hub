// Credit line at the bottom of the login page. Plain text, no background; `relative z-10`
// keeps it above the fixed page backdrops.
export function Footer() {
  return (
    <footer className="relative z-10 w-full px-4 py-6 text-center text-xs text-foreground/80 sm:text-sm">
      <p>
        Developed by <span className="font-semibold text-foreground">Lolito Bandiala</span> - Marketing Specialist for
        Multimedia
      </p>
    </footer>
  );
}
