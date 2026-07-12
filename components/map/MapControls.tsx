interface MapLegendProps {
  showRadius: boolean;
}

// Keyboard-accessible legend. Purely visual; the same information is conveyed in
// SpatialContext and the context rail for screen readers.
export function MapLegend({ showRadius }: MapLegendProps) {
  return (
    <div className="absolute top-3 left-3 z-20 bg-carbon/90 border border-steel-line rounded-sm p-3 backdrop-blur-sm w-44">
      <h3 className="font-display text-[12px] text-ash mb-2 uppercase tracking-widest border-b border-steel-line pb-1">
        Legend
      </h3>
      <ul className="space-y-1.5 font-mono text-[10px] text-bone">
        <li className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-signal-cyan shadow-[0_0_4px_#48C7D9]" aria-hidden />
          Epicenter
        </li>
        <li className="flex items-center gap-2">
          <span className="w-3 h-3 border border-bone rounded-sm bg-graphite" aria-hidden />
          Hospital
        </li>
        <li className="flex items-center gap-2">
          <span className="w-3 border-t-2 border-dashed border-steel-line" aria-hidden />
          Route
        </li>
        {showRadius && (
          <li className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full border border-signal-cyan/40 bg-signal-cyan/10" aria-hidden />
            Affected radius
          </li>
        )}
        <li className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-critical-vermilion" aria-hidden />
          Critical event
        </li>
      </ul>
    </div>
  );
}

interface MapControlButtonProps {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}

function MapControlButton({ label, onClick, children }: MapControlButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="w-8 h-8 bg-carbon/90 border border-steel-line rounded-sm flex items-center justify-center text-ash hover:text-bone hover:bg-surface-low backdrop-blur-sm transition-colors"
    >
      {children}
    </button>
  );
}

interface MapControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRecenter: () => void;
}

// Keyboard-accessible map controls with screen-reader labels.
export function MapControls({ onZoomIn, onZoomOut, onRecenter }: MapControlsProps) {
  return (
    <div className="absolute top-3 right-3 z-20 flex flex-col gap-1">
      <MapControlButton label="Zoom in" onClick={onZoomIn}>
        +
      </MapControlButton>
      <MapControlButton label="Zoom out" onClick={onZoomOut}>
        −
      </MapControlButton>
      <MapControlButton label="Recenter on epicenter" onClick={onRecenter}>
        ⌖
      </MapControlButton>
    </div>
  );
}
