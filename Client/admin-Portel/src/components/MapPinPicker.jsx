import { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";

const TILE_SIZE = 256;

const project = (lat, lng, zoom) => {
  const scale = TILE_SIZE * 2 ** zoom;
  const x = ((lng + 180) / 360) * scale;
  const clamped = Math.max(-85, Math.min(85, lat));
  const sin = Math.sin((clamped * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;
  return { x, y, scale };
};

const unproject = (x, y, zoom) => {
  const scale = TILE_SIZE * 2 ** zoom;
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(n));
  return {
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
  };
};

export default function MapPinPicker({ latitude, longitude, centerHint, onChange }) {
  const frameRef = useRef(null);
  const dragRef = useRef(null);
  const [view, setView] = useState({
    lat: Number(latitude) || 22.5,
    lng: Number(longitude) || 79,
    zoom: 5,
  });
  const [size, setSize] = useState({ width: 640, height: 280 });

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return undefined;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      setSize({ width: rect.width || 640, height: rect.height || 280 });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!centerHint?.latitude || !centerHint?.longitude) return;
    setView((current) => ({
      ...current,
      lat: centerHint.latitude,
      lng: centerHint.longitude,
      zoom: Math.max(current.zoom, 7),
    }));
  }, [centerHint?.latitude, centerHint?.longitude, centerHint?.key]);

  const tiles = useMemo(() => {
    const center = project(view.lat, view.lng, view.zoom);
    const left = center.x - size.width / 2;
    const top = center.y - size.height / 2;
    const maxIndex = 2 ** view.zoom;
    const startX = Math.floor(left / TILE_SIZE);
    const endX = Math.floor((left + size.width) / TILE_SIZE);
    const startY = Math.floor(top / TILE_SIZE);
    const endY = Math.floor((top + size.height) / TILE_SIZE);
    const cells = [];
    for (let x = startX; x <= endX; x += 1) {
      for (let y = startY; y <= endY; y += 1) {
        if (y < 0 || y >= maxIndex) continue;
        const wrappedX = ((x % maxIndex) + maxIndex) % maxIndex;
        cells.push({
          key: `${view.zoom}-${x}-${y}`,
          url: `https://tile.openstreetmap.org/${view.zoom}/${wrappedX}/${y}.png`,
          left: x * TILE_SIZE - left,
          top: y * TILE_SIZE - top,
        });
      }
    }
    return cells;
  }, [view, size]);

  const pin = useMemo(() => {
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const center = project(view.lat, view.lng, view.zoom);
    const point = project(lat, lng, view.zoom);
    return {
      left: size.width / 2 + (point.x - center.x),
      top: size.height / 2 + (point.y - center.y),
    };
  }, [latitude, longitude, view, size]);

  const pointFromEvent = (event) => {
    const rect = frameRef.current.getBoundingClientRect();
    const center = project(view.lat, view.lng, view.zoom);
    return unproject(
      center.x + (event.clientX - rect.left - rect.width / 2),
      center.y + (event.clientY - rect.top - rect.height / 2),
      view.zoom
    );
  };

  const handlePointerDown = (event) => {
    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      lat: view.lat,
      lng: view.lng,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event) => {
    if (!dragRef.current) return;
    const dx = event.clientX - dragRef.current.x;
    const dy = event.clientY - dragRef.current.y;
    if (Math.abs(dx) + Math.abs(dy) < 4) return;
    dragRef.current.moved = true;
    const origin = project(dragRef.current.lat, dragRef.current.lng, view.zoom);
    const next = unproject(origin.x - dx, origin.y - dy, view.zoom);
    setView((current) => ({ ...current, lat: next.latitude, lng: next.longitude }));
  };

  const handlePointerUp = (event) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag?.moved) onChange(pointFromEvent(event));
  };

  return (
    <div className="space-y-2">
      <div
        ref={frameRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="relative h-72 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 cursor-crosshair touch-none"
      >
        {tiles.map((tile) => (
          <img
            key={tile.key}
            src={tile.url}
            alt=""
            draggable={false}
            className="absolute w-64 h-64 max-w-none select-none pointer-events-none"
            style={{ left: tile.left, top: tile.top }}
          />
        ))}
        {pin && (
          <span
            className="absolute w-4 h-4 -ml-2 -mt-4 rounded-full bg-orange-600 border-2 border-white shadow pointer-events-none"
            style={{ left: pin.left, top: pin.top }}
          />
        )}
        <div className="absolute top-2 right-2 flex flex-col gap-1">
          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => setView((current) => ({ ...current, zoom: Math.min(16, current.zoom + 1) }))}
            className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => setView((current) => ({ ...current, zoom: Math.max(4, current.zoom - 1) }))}
            className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>
      </div>
      <p className="text-[10px] text-slate-400">
        Click the map to drop a pin, or drag to move. Tiles © OpenStreetMap contributors.
      </p>
    </div>
  );
}
