"use client";
import "leaflet/dist/leaflet.css";
import { Circle, CircleMarker, MapContainer, TileLayer, Tooltip } from "react-leaflet";
import { useT } from "@/i18n";

export type RadarPoint = { id: string; name: string; kind: "team" | "bounty" | "purge"; lat: number; lng: number; exact: boolean };
const COLOR = { team: "#c8f53b", bounty: "#ffb224", purge: "#ff5a47" };

export default function RadarMap({ center, points, me }: { center: { lat: number; lng: number }; points: RadarPoint[]; me?: { lat: number; lng: number } }) {
  const R = useT().radar;
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={13} className="h-full w-full" zoomControl={false} attributionControl>
      <TileLayer
        className="radar-tiles"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      {points.map((p) =>
        p.exact ? (
          <CircleMarker key={p.id} center={[p.lat, p.lng]} radius={7} pathOptions={{ color: COLOR[p.kind], fillOpacity: 0.9 }}>
            <Tooltip>{R.tipExact(p.name)}</Tooltip>
          </CircleMarker>
        ) : (
          // fuzzy: a ~450 m zone, never a pin
          <Circle key={p.id} center={[p.lat, p.lng]} radius={260} pathOptions={{ color: COLOR[p.kind], weight: 1.5, fillOpacity: 0.18 }}>
            <Tooltip>{R.tipFuzzy(p.name)}</Tooltip>
          </Circle>
        ),
      )}
      {me && (
        <CircleMarker center={[me.lat, me.lng]} radius={6} pathOptions={{ color: "#eef2f4", fillColor: "#eef2f4", fillOpacity: 1 }}>
          <Tooltip>{R.tipMe}</Tooltip>
        </CircleMarker>
      )}
    </MapContainer>
  );
}
