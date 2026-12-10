import { Layers } from 'lucide-react';
import { ModeToggle } from './mode-toggle';

export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full bg-brand-gradient text-white shadow-md">
      <div className="container flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent shadow-sm">
            <Layers className="h-5 w-5 text-accent-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-bold font-display text-white">
              Request Manager
            </h1>
            <p className="text-xs text-white/75">
              Multimedia Task Management
            </p>
          </div>
        </div>
        <ModeToggle />
      </div>
      <div className="h-1 w-full brand-stripe" aria-hidden="true" />
    </header>
  );
}
