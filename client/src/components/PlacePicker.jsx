import { lazy, Suspense, useState } from "react";
import {
    Alert, Box, Button, IconButton, InputAdornment, List, ListItemButton, ListItemIcon, ListItemText, Skeleton, Stack, TextField, Typography
} from "@mui/material";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";

const MemoryMap = lazy(() => import("./MemoryMap.jsx"));

// OpenStreetMap's free geocoder. Its usage policy allows searching on demand
// (not as-you-type autocomplete), so it only runs when the user asks.
async function searchPlaces(q) {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    Object.entries({ format: "jsonv2", limit: "5", q, "accept-language": "en" }).forEach(([k, v]) => url.searchParams.set(k, v));
    const res = await fetch(url);
    if (!res.ok) throw new Error("Place search isn't available right now. Click the map instead.");
    return (await res.json()).map(r => ({
        id: r.place_id,
        label: r.display_name,
        // "Munnar, Idukki, Kerala, India" -> "Munnar, Kerala"
        name: shortName(r.display_name),
        lat: Number(r.lat),
        lng: Number(r.lon)
    }));
}

function shortName(display) {
    const parts = display.split(",").map(s => s.trim()).filter(Boolean);
    if (parts.length <= 2) return parts.join(", ");
    const region = parts.length >= 3 ? parts[parts.length - 2].replace(/^\d+$/, "") || parts[parts.length - 3] : "";
    return [parts[0], region].filter(Boolean).join(", ").slice(0, 80);
}

/** value: { name, lat, lng } or null. */
export default function PlacePicker({ value, onChange }) {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [mapOpen, setMapOpen] = useState(false);

    const search = async () => {
        if (!query.trim()) return;
        setBusy(true);
        setError("");
        try {
            const found = await searchPlaces(query.trim());
            setResults(found);
            if (!found.length) setError("No places found. Try another name, or click the map.");
        } catch (err) {
            setError(err.message);
            setResults(null);
        }
        setBusy(false);
    };

    if (value) {
        return (
            <Stack spacing={1.5}>
                <Stack direction="row" alignItems="center" spacing={1}>
                    <PlaceOutlinedIcon color="primary" />
                    <TextField
                        size="small"
                        label="Place"
                        value={value.name}
                        onChange={e => onChange({ ...value, name: e.target.value })}
                        inputProps={{ maxLength: 80 }}
                        sx={{ flex: 1 }}
                    />
                    <IconButton aria-label="Remove place" onClick={() => onChange(null)}><CloseIcon /></IconButton>
                </Stack>
                <Suspense fallback={<Skeleton variant="rounded" height={200} />}>
                    <MemoryMap height={200} picked={value} onPick={p => onChange({ ...value, ...p })} />
                </Suspense>
                <Typography variant="caption" color="text.secondary">Click the map to move the pin.</Typography>
            </Stack>
        );
    }

    return (
        <Stack spacing={1.5}>
            <TextField
                size="small"
                label="Where was this? (optional)"
                placeholder="e.g. Munnar, Kerala"
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        search();
                    }
                }}
                InputProps={{
                    startAdornment: <InputAdornment position="start"><PlaceOutlinedIcon fontSize="small" /></InputAdornment>,
                    endAdornment: (
                        <InputAdornment position="end">
                            <Button size="small" onClick={search} disabled={busy || !query.trim()} startIcon={<SearchIcon />}>
                                {busy ? "Searching…" : "Find"}
                            </Button>
                        </InputAdornment>
                    )
                }}
            />
            {error && <Alert severity="info" sx={{ py: 0 }}>{error}</Alert>}
            {results?.length > 0 && (
                <List dense sx={{ border: 1, borderColor: "divider", borderRadius: 3, py: 0.5 }}>
                    {results.map(r => (
                        <ListItemButton key={r.id} onClick={() => { onChange({ name: r.name, lat: r.lat, lng: r.lng }); setResults(null); setQuery(""); }}>
                            <ListItemIcon sx={{ minWidth: 32 }}><PlaceOutlinedIcon fontSize="small" /></ListItemIcon>
                            <ListItemText primary={r.name} secondary={r.label} secondaryTypographyProps={{ noWrap: true }} />
                        </ListItemButton>
                    ))}
                </List>
            )}
            {mapOpen ? (
                <Box>
                    <Suspense fallback={<Skeleton variant="rounded" height={200} />}>
                        <MemoryMap height={200} picked={null} onPick={p => onChange({ name: query.trim() || "Pinned place", ...p })} />
                    </Suspense>
                    <Typography variant="caption" color="text.secondary">Click where it was.</Typography>
                </Box>
            ) : (
                <Button size="small" onClick={() => setMapOpen(true)} sx={{ alignSelf: "flex-start" }}>Or pick it on a map</Button>
            )}
        </Stack>
    );
}
