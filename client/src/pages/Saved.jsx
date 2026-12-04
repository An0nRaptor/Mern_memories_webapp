import { useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import {
    Alert, Box, Button, Card, CardActionArea, CardContent, Container, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, ListItemIcon, Menu, MenuItem, Skeleton, Stack, TextField, Typography
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import Masonry from "@mui/lab/Masonry";
import LoadingButton from "@mui/lab/LoadingButton";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import CollectionsBookmarkOutlinedIcon from "@mui/icons-material/CollectionsBookmarkOutlined";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import {
    useCreateCollectionMutation, useDeleteCollectionMutation, useGetCollectionQuery, useGetCollectionsQuery, useRenameCollectionMutation
} from "../features/api.js";
import PostCard from "../components/PostCard.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { EmptyState } from "../components/common.jsx";
import { timeAgo } from "../utils.js";

function NameDialog({ title, initial = "", submitLabel, onSubmit, onClose, loading, error }) {
    const [name, setName] = useState(initial);
    return (
        <Dialog open onClose={onClose} maxWidth="xs" fullWidth component="form" onSubmit={e => { e.preventDefault(); if (name.trim()) onSubmit(name.trim()); }}>
            <DialogTitle>{title}</DialogTitle>
            <DialogContent>
                <TextField autoFocus fullWidth label="Name" value={name} onChange={e => setName(e.target.value)} inputProps={{ maxLength: 40 }} sx={{ mt: 1 }} />
                {error && <Alert severity="error" sx={{ mt: 2 }}>{error.message}</Alert>}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={onClose} color="inherit">Cancel</Button>
                <LoadingButton type="submit" variant="contained" loading={loading} disabled={!name.trim()}>{submitLabel}</LoadingButton>
            </DialogActions>
        </Dialog>
    );
}

// All collections as cover cards.
export function SavedPage() {
    const { data: collections, isLoading, error } = useGetCollectionsQuery();
    const [creating, setCreating] = useState(false);
    const [createCollection, create] = useCreateCollectionMutation();

    return (
        <Container maxWidth="lg">
            <Stack direction="row" justifyContent="space-between" alignItems="flex-end" sx={{ mb: 3 }}>
                <Box>
                    <Typography variant="h4" component="h1">Saved</Typography>
                    <Typography color="text.secondary">Memories you’ve saved, grouped into collections.</Typography>
                </Box>
                <Button variant="contained" onClick={() => setCreating(true)}>New collection</Button>
            </Stack>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error.message}</Alert>}

            {isLoading ? (
                <Grid container spacing={2.5}>
                    {[0, 1, 2].map(i => <Grid key={i} size={{ xs: 12, sm: 6, md: 4 }}><Skeleton variant="rounded" height={230} /></Grid>)}
                </Grid>
            ) : collections?.length === 0 ? (
                <EmptyState icon={<BookmarkBorderIcon />} title="Nothing saved yet" action={<Button component={RouterLink} to="/" variant="outlined">Browse memories</Button>}>
                    Tap the bookmark on any memory to save it into a collection, like “Kerala trip ideas”.
                </EmptyState>
            ) : (
                <Grid container spacing={2.5}>
                    {collections?.map(c => (
                        <Grid key={c._id} size={{ xs: 12, sm: 6, md: 4 }}>
                            <Card sx={{ height: "100%" }}>
                                <CardActionArea component={RouterLink} to={`/saved/${c._id}`} sx={{ height: "100%" }}>
                                    {c.cover ? (
                                        <Box component="img" src={c.cover} alt="" loading="lazy" sx={{ width: "100%", height: 160, objectFit: "cover", display: "block" }} />
                                    ) : (
                                        <Stack alignItems="center" justifyContent="center" sx={{ height: 160, bgcolor: "action.hover", color: "text.secondary" }}>
                                            <CollectionsBookmarkOutlinedIcon fontSize="large" />
                                        </Stack>
                                    )}
                                    <CardContent>
                                        <Typography variant="h6" noWrap>{c.name}</Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            {c.count === 1 ? "1 memory" : `${c.count} memories`} · updated {timeAgo(c.updatedAt)}
                                        </Typography>
                                    </CardContent>
                                </CardActionArea>
                            </Card>
                        </Grid>
                    ))}
                </Grid>
            )}

            {creating && (
                <NameDialog
                    title="New collection"
                    submitLabel="Create"
                    loading={create.isLoading}
                    error={create.error}
                    onClose={() => setCreating(false)}
                    onSubmit={async name => {
                        try {
                            await createCollection(name).unwrap();
                            setCreating(false);
                        } catch {
                            /* shown in the dialog */
                        }
                    }}
                />
            )}
        </Container>
    );
}

// One collection's memories, with rename / delete.
export function CollectionPage() {
    const { cid } = useParams();
    const navigate = useNavigate();
    const { data, isLoading, error } = useGetCollectionQuery(cid);
    const [anchor, setAnchor] = useState(null);
    const [renaming, setRenaming] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [renameCollection, rename] = useRenameCollectionMutation();
    const [deleteCollection, remove] = useDeleteCollectionMutation();

    if (error) {
        return (
            <Container maxWidth="md">
                <EmptyState title="Collection not found" action={<Button component={RouterLink} to="/saved" variant="outlined">All collections</Button>}>{error.message}</EmptyState>
            </Container>
        );
    }

    return (
        <Container maxWidth="lg">
            <Button component={RouterLink} to="/saved" startIcon={<ArrowBackIcon />} color="inherit" sx={{ mb: 2 }}>All collections</Button>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 3 }}>
                <Box sx={{ flex: 1 }}>
                    <Typography variant="h4" component="h1">{data ? data.name : <Skeleton width={240} />}</Typography>
                    {data && <Typography color="text.secondary">{data.count === 1 ? "1 memory" : `${data.count} memories`}</Typography>}
                </Box>
                <IconButton aria-label="Collection options" onClick={e => setAnchor(e.currentTarget)}><MoreHorizIcon /></IconButton>
                <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
                    <MenuItem onClick={() => { setAnchor(null); setRenaming(true); }}><ListItemIcon><EditOutlinedIcon fontSize="small" /></ListItemIcon> Rename</MenuItem>
                    <MenuItem onClick={() => { setAnchor(null); setDeleting(true); }} sx={{ color: "error.main" }}><ListItemIcon><DeleteOutlineIcon fontSize="small" color="error" /></ListItemIcon> Delete collection</MenuItem>
                </Menu>
            </Stack>

            {isLoading ? null : data?.posts.length === 0 ? (
                <EmptyState icon={<BookmarkBorderIcon />} title="This collection is empty" action={<Button component={RouterLink} to="/" variant="outlined">Browse memories</Button>}>
                    Use the bookmark on a memory to add it here.
                </EmptyState>
            ) : (
                <Box sx={{ mr: -2.5 }}>
                    <Masonry columns={{ xs: 1, sm: 2, md: 3 }} spacing={2.5}>
                        {data?.posts.map(p => <PostCard key={p._id} post={p} />)}
                    </Masonry>
                </Box>
            )}

            {renaming && data && (
                <NameDialog
                    title="Rename collection"
                    initial={data.name}
                    submitLabel="Save"
                    loading={rename.isLoading}
                    error={rename.error}
                    onClose={() => setRenaming(false)}
                    onSubmit={async name => {
                        try {
                            await renameCollection({ cid, name }).unwrap();
                            setRenaming(false);
                        } catch {
                            /* shown in the dialog */
                        }
                    }}
                />
            )}
            <ConfirmDialog
                open={deleting}
                title="Delete this collection?"
                body="The memories themselves stay; only this list is removed."
                confirmLabel="Delete"
                loading={remove.isLoading}
                onClose={() => setDeleting(false)}
                onConfirm={async () => {
                    await deleteCollection(cid).unwrap().catch(() => {});
                    setDeleting(false);
                    navigate("/saved");
                }}
            />
        </Container>
    );
}
