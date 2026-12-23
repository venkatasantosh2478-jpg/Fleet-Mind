import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Depot, PlannedRoute } from '../lib/types';

// Natural Tones palette for route polylines (no neon green)
const ROUTE_COLORS = ['#4F6F52', '#A4562F', '#7A5C45', '#2C5F63'];

export default function RouteMiniMap({
  depots,
  routes,
  height = 280,
}: {
  depots: Depot[];
  routes: PlannedRoute[];
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const center: [number, number] = depots[0] ? [depots[0].lat, depots[0].lng] : [17.72, 83.28];
    const map = L.map(containerRef.current, { zoomControl: true, scrollWheelZoom: false }).setView(center, 11);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds: [number, number][] = [];

    // Draw depots
    depots.forEach(d => {
      bounds.push([d.lat, d.lng]);
      const icon = L.divIcon({
        className: '',
        html: `<div style="width:26px;height:26px;border-radius:8px;background:#2F3E2F;color:#F7F4EC;border:2px solid #F7F4EC;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;box-shadow:0 2px 6px rgba(0,0,0,0.3)">D</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      L.marker([d.lat, d.lng], { icon })
        .bindPopup(`<strong>${d.name}</strong><br/>Stock: ${d.stockUnits} units`)
        .addTo(group);
    });

    // Draw planned routes with numbered stop markers
    routes.forEach((route, rIdx) => {
      const depot = depots.find(d => d.id === route.depotId);
      if (!depot) return;
      const color = ROUTE_COLORS[rIdx % ROUTE_COLORS.length];
      const latlngs: [number, number][] = [[depot.lat, depot.lng]];

      route.stops.forEach((s, sIdx) => {
        latlngs.push([s.lat, s.lng]);
        bounds.push([s.lat, s.lng]);
        const icon = L.divIcon({
          className: '',
          html: `<div style="width:24px;height:24px;border-radius:9999px;background:${color};color:#fff;border:2px solid #F7F4EC;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;box-shadow:0 2px 6px rgba(0,0,0,0.28)">${sIdx + 1}</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });
        L.marker([s.lat, s.lng], { icon })
          .bindPopup(
            `<strong>#${sIdx + 1} ${s.shopName}</strong><br/>Van: ${route.vanCode} (Trip ${route.tripNumber})<br/>Deliver: ${s.deliverUnits} · Return: ${s.returnUnits}<br/>Load after: ${s.loadAfter}/${route.capacityUnits}`
          )
          .addTo(group);
      });

      latlngs.push([depot.lat, depot.lng]);
      L.polyline(latlngs, {
        color,
        weight: 3.5,
        opacity: 0.85,
        dashArray: route.tripNumber === 2 ? '7 6' : undefined,
      }).addTo(group);
    });

    if (bounds.length >= 2) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [26, 26] });
    }
  }, [depots, routes]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-[var(--nt-border)]" style={{ height }}>
      <div ref={containerRef} className="w-full h-full z-0" />
      <span className="absolute bottom-2 left-2 z-[400] rounded-full bg-[var(--nt-card-strong)] border border-[var(--nt-border)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--nt-forest)]">
        Straight-leg estimate · OpenStreetMap
      </span>
    </div>
  );
}
