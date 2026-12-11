import buildingPhoto from '@/assets/bugemco-building.jpg';

// The BUGEMCO building photo behind every page, faded to 5% so the animated glows and
// icons layered above it stay visible. Fixed to the viewport; the page root needs
// `relative isolate` so it sits above the page background but below the content.
export function BuildingBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-20 overflow-hidden" aria-hidden="true">
      <img
        src={buildingPhoto}
        alt=""
        className="h-full w-full object-cover object-center opacity-5"
        decoding="async"
      />
    </div>
  );
}
