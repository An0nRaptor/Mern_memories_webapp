import { useEffect, useMemo } from "react";
import { Link as RouterLink } from "react-router-dom";
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Box, Link, Typography, useTheme } from "@mui/material";

// OpenStreetMap's free tiles (attribution required). Dark mode dims them with
// a CSS filter instead of loading a second tile set.
const TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const INDIA = [22.5, 79];

const escapeAttr = s => String(s).replace(/[&"<>]/g, c => ({ "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" })[c]);

// A round photo pin; falls back to the brand colour when there's no photo.
// `count` > 1 adds a badge (several memories at the same spot).
function photoIcon(photo, color, count = 1) {
    const inner = photo
        ? `<img src="${escapeAttr(photo)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block" />`
        : "";
    const badge =
        count > 1
            ? `<span style="position:absolute;top:-6px;right:-6px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:${color};color:#fff;border:2px solid #fff;font:700 11px/16px system-ui,sans-serif;text-align:center;box-sizing:border-box">${count}</span>`
            : "";
    return L.divIcon({
        className: "memory-pin",
        html: `<div style="position:relative;width:44px;height:44px"><div style="width:44px;height:44px;border-radius:50%;border:3px solid #fff;background:${color};box-shadow:0 4px 14px rgba(0,0,0,.35);overflow:hidden;box-sizing:border-box">${inner}</div>${badge}</div>`,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
        popupAnchor: [0, -20]
    });
}

// Memories within about 1 km share one pin, so none hides another.
function groupByPlace(places) {
    const groups = new Map();
    for (const p of places) {
        const key = `${p.place.lat.toFixed(2)},${p.place.lng.toFixed(2)}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(p);
    }
    return [...groups.values()];
}

function MemoryPopupItem({ p, withPhoto }) {
    return (
        <Box sx={{ width: 200 }}>
            {withPhoto && p.photo && <Box component="img" src={p.photo} alt="" sx={{ width: "100%", height: 110, objectFit: "cover", borderRadius: 2, display: "block", mb: 1 }} />}
            <Link component={RouterLink} to={`/posts/${p._id}`} fontWeight={700} underline="hover" sx={{ display: "block", lineHeight: 1.3 }}>
                {p.title}
            </Link>
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}>
                📍 {p.place.name}
                {p.author?.name && ` · ${p.author.name}`}
            </Typography>
        </Box>
    );
}

function dotIcon(color) {
    return L.divIcon({
        className: "memory-pin",
        html: `<div style="width:20px;height:20px;border-radius:50%;border:3px solid #fff;background:${color};box-shadow:0 2px 8px rgba(0,0,0,.4)"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10]
    });
}

// Zoom to show every pin (or the focused one).
function FitBounds({ points, focus }) {
    const map = useMap();
    useEffect(() => {
        if (focus) {
            map.setView([focus.lat, focus.lng], 9);
        } else if (points.length === 1) {
            map.setView(points[0], 8);
        } else if (points.length > 1) {
            map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 9 });
        }
    }, [map, points, focus]);
    return null;
}

function ClickToPick({ onPick }) {
    useMapEvents({ click: e => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
    return null;
}

/**
 * places: [{ _id, title, photo, place: { name, lat, lng }, author }]
 * picker mode: pass `picked` ({lat,lng} or null) and `onPick`.
 */
export default function MemoryMap({ places = [], height = 480, focusId, picked, onPick, rounded = true }) {
    const theme = useTheme();
    const dark = theme.palette.mode === "dark";
    const color = theme.palette.primary.main;
    const points = useMemo(
        () => (onPick ? (picked ? [[picked.lat, picked.lng]] : []) : places.map(p => [p.place.lat, p.place.lng])),
        [places, picked, onPick]
    );
    const focus = focusId ? places.find(p => p._id === focusId)?.place : null;

    return (
        <Box
            sx={{
                height,
                borderRadius: rounded ? 4 : 0,
                overflow: "hidden",
                border: rounded ? 1 : 0,
                borderColor: "divider",
                "& .leaflet-container": { height: "100%", width: "100%", fontFamily: "inherit", bgcolor: dark ? "#1b1a2b" : "#e8e6f3" },
                "& .leaflet-tile-pane": dark ? { filter: "invert(1) hue-rotate(180deg) brightness(.85) contrast(.9)" } : {},
                "& .memory-pin": { background: "none", border: 0 },
                "& .leaflet-popup-content-wrapper, & .leaflet-popup-tip": { bgcolor: "background.paper", color: "text.primary" },
                "& .leaflet-popup-content": { m: 1.25 },
                cursor: onPick ? "crosshair" : undefined
            }}
        >
            <MapContainer center={INDIA} zoom={4} scrollWheelZoom={!onPick} worldCopyJump>
                <TileLayer url={TILES} attribution={ATTRIBUTION} />
                <FitBounds points={points} focus={focus} />
                {onPick && <ClickToPick onPick={onPick} />}
                {onPick
                    ? picked && <Marker position={[picked.lat, picked.lng]} icon={dotIcon(color)} />
                    : groupByPlace(places).map(group => {
                          const [first] = group;
                          return (
                              <Marker
                                  key={first._id}
                                  position={[first.place.lat, first.place.lng]}
                                  icon={photoIcon(first.photo, color, group.length)}
                                  title={group.length > 1 ? `${group.length} memories at ${first.place.name}` : first.title}
                              >
                                  <Popup>
                                      {group.length === 1 ? (
                                          <MemoryPopupItem p={first} withPhoto />
                                      ) : (
                                          <Box sx={{ maxHeight: 280, overflowY: "auto" }}>
                                              <Typography variant="subtitle2" sx={{ mb: 1 }}>{group.length} memories here</Typography>
                                              {group.map((p, i) => (
                                                  <Box key={p._id} sx={{ mt: i ? 1.5 : 0 }}>
                                                      <MemoryPopupItem p={p} withPhoto={i === 0} />
                                                  </Box>
                                              ))}
                                          </Box>
                                      )}
                                  </Popup>
                              </Marker>
                          );
                      })}
            </MapContainer>
        </Box>
    );
}
