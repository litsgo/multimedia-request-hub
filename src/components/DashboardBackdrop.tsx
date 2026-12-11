import { BuildingBackdrop } from './BuildingBackdrop';
import { MarketingBackdrop } from './MarketingBackdrop';

// Animated page background for the admin and requester dashboards: the faded building
// photo, slow drifting green/yellow glows, a faint dot grid, and the floating marketing
// icons. It stays fixed behind the content (the page root needs `relative isolate`) and is
// decorative only.
export function DashboardBackdrop() {
  return (
    <>
      <BuildingBackdrop />
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="dashboard-dots absolute inset-0" />
        <div className="dashboard-blob dashboard-blob-a -left-24 top-16 h-80 w-80 bg-primary/20 dark:bg-primary/30" />
        <div className="dashboard-blob dashboard-blob-b -right-20 top-1/3 h-96 w-96 bg-accent/30 dark:bg-accent/15" />
        <div className="dashboard-blob dashboard-blob-c bottom-[-6rem] left-1/3 h-80 w-80 bg-primary/15 dark:bg-primary/25" />
        {/* Own stacking layer so the icons sit above the glows */}
        <div className="absolute inset-0 z-0">
          <MarketingBackdrop />
        </div>
      </div>
    </>
  );
}
