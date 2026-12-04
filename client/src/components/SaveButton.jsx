import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
    Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Skeleton, Stack, TextField, Tooltip
} from "@mui/material";
import LoadingButton from "@mui/lab/LoadingButton";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import { useCreateCollectionMutation, useGetCollectionsQuery, useToggleSavedMutation } from "../features/api.js";
import { useRequireUser } from "./common.jsx";

function SaveDialog({ post, onClose }) {
    const { data: collections, isLoading } = useGetCollectionsQuery();
    const [toggleSaved, toggle] = useToggleSavedMutation();
    const [createCollection, create] = useCreateCollectionMutation();
    const [name, setName] = useState("");
    const error = toggle.error || create.error;

    const addNew = async e => {
        e.preventDefault();
        if (!name.trim()) return;
        try {
            const c = await createCollection(name.trim()).unwrap();
            await toggleSaved({ cid: c._id, postId: post._id }).unwrap();
            setName("");
        } catch {
            /* shown below */
        }
    };

    return (
        <Dialog open onClose={onClose} maxWidth="xs" fullWidth onClick={e => e.stopPropagation()}>
            <DialogTitle>Save to a collection</DialogTitle>
            <DialogContent dividers sx={{ px: 1.5 }}>
                {isLoading ? (
                    <Stack spacing={1} sx={{ px: 1.5 }}>{[0, 1].map(i => <Skeleton key={i} height={40} />)}</Stack>
                ) : collections?.length ? (
                    <List dense disablePadding>
                        {collections.map(c => {
                            const checked = c.postIds.includes(post._id);
                            return (
                                <ListItemButton key={c._id} onClick={() => toggleSaved({ cid: c._id, postId: post._id })} disabled={toggle.isLoading} sx={{ borderRadius: 2 }}>
                                    <ListItemIcon sx={{ minWidth: 40 }}>
                                        <Checkbox edge="start" checked={checked} tabIndex={-1} disableRipple inputProps={{ "aria-label": c.name }} />
                                    </ListItemIcon>
                                    <ListItemText primary={c.name} secondary={c.count === 1 ? "1 memory" : `${c.count} memories`} />
                                </ListItemButton>
                            );
                        })}
                    </List>
                ) : null}
                <Stack component="form" onSubmit={addNew} direction="row" spacing={1} sx={{ px: 1.5, pt: collections?.length ? 1.5 : 0 }}>
                    <TextField
                        size="small"
                        fullWidth
                        placeholder={collections?.length ? "New collection" : "Name your first collection, e.g. Kerala trip ideas"}
                        value={name}
                        onChange={e => setName(e.target.value)}
                        inputProps={{ maxLength: 40, "aria-label": "New collection name" }}
                    />
                    <LoadingButton type="submit" variant="contained" loading={create.isLoading} disabled={!name.trim()}>Create</LoadingButton>
                </Stack>
                {error && <Alert severity="error" sx={{ mx: 1.5, mt: 1.5 }}>{error.message}</Alert>}
            </DialogContent>
            <DialogActions sx={{ px: 3 }}>
                <Button component={RouterLink} to="/saved" onClick={onClose} color="inherit">View saved</Button>
                <Button onClick={onClose} variant="contained">Done</Button>
            </DialogActions>
        </Dialog>
    );
}

export default function SaveButton({ post, size = "medium" }) {
    const [open, setOpen] = useState(false);
    const requireUser = useRequireUser();
    return (
        <>
            <Tooltip title={post.savedByMe ? "Saved" : "Save"}>
                <IconButton
                    size={size}
                    onClick={e => {
                        e.stopPropagation();
                        requireUser(() => setOpen(true));
                    }}
                    aria-label={post.savedByMe ? "Saved. Change collections" : "Save to a collection"}
                    sx={{ color: post.savedByMe ? "primary.main" : "text.secondary" }}
                >
                    {post.savedByMe ? <BookmarkIcon fontSize="inherit" /> : <BookmarkBorderIcon fontSize="inherit" />}
                </IconButton>
            </Tooltip>
            {open && <SaveDialog post={post} onClose={() => setOpen(false)} />}
        </>
    );
}
