import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, Box, Chip, Container, Skeleton, Stack, Typography } from "@mui/material";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import { useGetPlacesQuery } from "../features/api.js";
import MemoryMap from "../components/MemoryMap.jsx";
import { EmptyState } from "../components/common.jsx";

// Every memory with a place, as photo pins. ?focus=<postId> zooms to one.
export default function MapPage() {
    const [params, setParams] = useSearchParams();
    const focus = params.get("focus");
    const { data: places, isLoading, error } = useGetPlacesQuery();

    useEffect(() => {
        document.title = "Map · Memories";
        return () => { document.title = "Memories · Share the moments that matter"; };
    }, []);

    // One chip per distinct place name, newest memory first.
    const byName = new Map();
    for (const p of places || []) if (!byName.has(p.place.name)) byName.set(p.place.name, p);

    return (
        <Container maxWidth="lg">
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "flex-end" }} spacing={1} sx={{ mb: 2.5 }}>
                <Box>
                    <Typography variant="h4" component="h1">Memory map</Typography>
                    <Typography color="text.secondary">
                        {places ? `${places.length} ${places.length === 1 ? "memory" : "memories"} in ${byName.size} ${byName.size === 1 ? "place" : "places"}` : "Loading places…"}
                    </Typography>
                </Box>
            </Stack>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error.message}</Alert>}

            {isLoading ? (
                <Skeleton variant="rounded" height="65vh" sx={{ borderRadius: 4 }} />
            ) : places?.length === 0 ? (
                <EmptyState icon={<PlaceOutlinedIcon />} title="No places yet">
                    Add a place when you share a memory and it will appear here.
                </EmptyState>
            ) : (
                <>
                    <MemoryMap places={places} height="65vh" focusId={focus} />
                    <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 2.5 }}>
                        {[...byName.values()].map(p => (
                            <Chip
                                key={p.place.name}
                                icon={<PlaceOutlinedIcon />}
                                label={p.place.name}
                                clickable
                                color={focus === p._id ? "primary" : "default"}
                                variant={focus === p._id ? "filled" : "outlined"}
                                onClick={() => setParams(focus === p._id ? {} : { focus: p._id })}
                            />
                        ))}
                    </Stack>
                </>
            )}
        </Container>
    );
}
