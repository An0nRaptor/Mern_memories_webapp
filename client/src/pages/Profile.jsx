import { lazy, Suspense, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link as RouterLink, useParams, useSearchParams } from "react-router-dom";
import {
    Alert, Box, Button, Card, CardActionArea, CardContent, Container, Dialog, DialogActions, DialogContent, DialogTitle, Pagination, Skeleton, Stack, Tab, Tabs, TextField, Typography
} from "@mui/material";
import LoadingButton from "@mui/lab/LoadingButton";
import Masonry from "@mui/lab/Masonry";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import PhotoLibraryOutlinedIcon from "@mui/icons-material/PhotoLibraryOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import PersonAddAlt1Icon from "@mui/icons-material/PersonAddAlt1";
import CheckIcon from "@mui/icons-material/Check";
import FavoriteIcon from "@mui/icons-material/Favorite";
import { useGetPlacesQuery, useGetPostsQuery, useGetUserQuery, useToggleFollowMutation, useUpdateMeMutation } from "../features/api.js";
import { selectUser, userUpdated } from "../features/authSlice.js";
import { fullDate } from "../utils.js";
import PostCard from "../components/PostCard.jsx";
import { EmptyState, UserAvatar, useEditor, useRequireUser } from "../components/common.jsx";

const MemoryMap = lazy(() => import("../components/MemoryMap.jsx"));

const monthLabel = date => new Date(date).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

function FollowButton({ id, followed }) {
    const [toggleFollow] = useToggleFollowMutation();
    const requireUser = useRequireUser();
    return (
        <Button
            variant={followed ? "outlined" : "contained"}
            startIcon={followed ? <CheckIcon /> : <PersonAddAlt1Icon />}
            onClick={() => requireUser(() => toggleFollow(id))}
            aria-pressed={followed}
        >
            {followed ? "Following" : "Follow"}
        </Button>
    );
}

// Memories grouped by month on a vertical line, newest first.
function Timeline({ posts }) {
    const groups = [];
    for (const p of posts) {
        const label = monthLabel(p.createdAt);
        if (groups.at(-1)?.label !== label) groups.push({ label, posts: [] });
        groups.at(-1).posts.push(p);
    }
    return (
        <Box sx={{ position: "relative", pl: { xs: 3, sm: 4 }, "&::before": { content: '""', position: "absolute", left: { xs: 7, sm: 11 }, top: 8, bottom: 8, width: 2, bgcolor: "divider" } }}>
            {groups.map(g => (
                <Box key={g.label} sx={{ mb: 4 }}>
                    <Typography variant="overline" color="primary" sx={{ position: "relative", fontWeight: 800, letterSpacing: "0.1em", "&::before": { content: '""', position: "absolute", left: { xs: -22, sm: -27 }, top: "50%", width: 12, height: 12, mt: "-6px", borderRadius: "50%", bgcolor: "primary.main", boxShadow: theme => `0 0 0 4px ${theme.palette.background.default}` } }}>
                        {g.label}
                    </Typography>
                    <Stack spacing={1.5} sx={{ mt: 1 }}>
                        {g.posts.map(p => (
                            <Card key={p._id}>
                                <CardActionArea component={RouterLink} to={`/posts/${p._id}`} sx={{ display: "flex", alignItems: "stretch", justifyContent: "flex-start" }}>
                                    {p.photo && <Box component="img" src={p.photo} alt="" loading="lazy" sx={{ width: { xs: 96, sm: 140 }, minHeight: 96, objectFit: "cover", flexShrink: 0 }} />}
                                    <CardContent sx={{ py: 1.5, minWidth: 0 }}>
                                        <Typography variant="caption" color="text.secondary">{fullDate(p.createdAt)}</Typography>
                                        <Typography variant="subtitle1" fontWeight={700} sx={{ lineHeight: 1.3 }}>{p.title}</Typography>
                                        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 0.5 }}>
                                            {/* Plain text: the whole card is already a link. */}
                                            {p.place && (
                                                <Typography variant="caption" color="text.secondary" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                                                    <PlaceOutlinedIcon sx={{ fontSize: 15 }} /> {p.place.name}
                                                </Typography>
                                            )}
                                            <Typography variant="caption" color="text.secondary" sx={{ display: "inline-flex", alignItems: "center", gap: 0.4 }}>
                                                <FavoriteIcon sx={{ fontSize: 13 }} /> {p.likeCount}
                                            </Typography>
                                        </Stack>
                                    </CardContent>
                                </CardActionArea>
                            </Card>
                        ))}
                    </Stack>
                </Box>
            ))}
        </Box>
    );
}

function ProfileMap({ id }) {
    const { data: places, isLoading } = useGetPlacesQuery(id);
    if (isLoading) return <Skeleton variant="rounded" height={460} />;
    if (!places?.length) {
        return <EmptyState icon={<PlaceOutlinedIcon />} title="No places yet">Memories with a place show up here as pins.</EmptyState>;
    }
    return (
        <Suspense fallback={<Skeleton variant="rounded" height={460} />}>
            <MemoryMap places={places} height={460} />
        </Suspense>
    );
}

function EditProfile({ open, onClose, user }) {
    const dispatch = useDispatch();
    const [name, setName] = useState(user.name);
    const [bio, setBio] = useState(user.bio || "");
    const [updateMe, { isLoading, error }] = useUpdateMeMutation();
    return (
        <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth component="form" onSubmit={async e => {
            e.preventDefault();
            try {
                const { user: updated } = await updateMe({ name, bio }).unwrap();
                dispatch(userUpdated(updated));
                onClose();
            } catch {
                /* shown below */
            }
        }}>
            <DialogTitle>Edit profile</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{ pt: 1 }}>
                    <TextField label="Name" required value={name} onChange={e => setName(e.target.value)} inputProps={{ maxLength: 60 }} />
                    <TextField label="Bio" multiline minRows={2} value={bio} onChange={e => setBio(e.target.value)} inputProps={{ maxLength: 160 }} helperText={`${bio.length}/160`} />
                    {error && <Alert severity="error">{error.message}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={onClose} color="inherit">Cancel</Button>
                <LoadingButton type="submit" variant="contained" loading={isLoading}>Save</LoadingButton>
            </DialogActions>
        </Dialog>
    );
}

export default function Profile() {
    const { id } = useParams();
    const [params, setParams] = useSearchParams();
    const page = Number(params.get("page")) || 1;
    const tab = params.get("tab") || "memories";
    const me = useSelector(selectUser);
    const isMe = me && String(me.id) === id;
    const { openEditor } = useEditor();
    const [editing, setEditing] = useState(false);
    const { data: profile, error } = useGetUserQuery(id);
    const { data: posts, isLoading } = useGetPostsQuery({ author: id, page }, { skip: tab === "map" });

    if (error) {
        return <Container maxWidth="md"><EmptyState title="User not found">{error.message}</EmptyState></Container>;
    }

    const stats = profile && [
        ["Memories", profile.stats.posts],
        ["Places", profile.stats.places],
        ["Followers", profile.stats.followers],
        ["Following", profile.stats.following],
        ["Likes received", profile.stats.likes]
    ];
    const setTab = t => setParams(t === "memories" ? {} : { tab: t });

    return (
        <Container maxWidth="lg">
            <Card sx={{ mb: 4, overflow: "hidden" }}>
                <Box sx={theme => ({ height: 120, background: `linear-gradient(135deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})` })} />
                <CardContent sx={{ pt: 0, px: { xs: 2.5, md: 4 } }}>
                    <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "flex-end" }} spacing={2} sx={{ mt: -5 }}>
                        <UserAvatar name={profile?.user.name || "?"} size={96} sx={{ border: 4, borderColor: "background.paper", fontSize: 36 }} />
                        <Box sx={{ flex: 1, pb: 0.5 }}>
                            {profile ? (
                                <>
                                    <Typography variant="h4" component="h1">{profile.user.name}</Typography>
                                    <Typography color="text.secondary">Joined {fullDate(profile.user.createdAt)}</Typography>
                                </>
                            ) : (
                                <Skeleton width={220} height={48} />
                            )}
                        </Box>
                        {isMe ? (
                            <Stack direction="row" spacing={1}>
                                <Button variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => setEditing(true)}>Edit profile</Button>
                                <Button variant="contained" onClick={() => openEditor(null)}>Share</Button>
                            </Stack>
                        ) : (
                            profile && <FollowButton id={id} followed={profile.followedByMe} />
                        )}
                    </Stack>
                    {profile?.user.bio && <Typography sx={{ mt: 2, maxWidth: 600 }}>{profile.user.bio}</Typography>}
                    <Stack direction="row" flexWrap="wrap" columnGap={4} rowGap={1.5} sx={{ mt: 2.5 }}>
                        {(stats || Array.from({ length: 5 }, () => ["", ""])).map(([label, value], i) => (
                            <Box key={label || i}>
                                <Typography variant="h5">{profile ? value : <Skeleton width={30} />}</Typography>
                                <Typography variant="body2" color="text.secondary">{label || <Skeleton width={70} />}</Typography>
                            </Box>
                        ))}
                    </Stack>
                </CardContent>
            </Card>

            <Tabs value={tab} onChange={(_e, t) => setTab(t)} sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}>
                <Tab value="memories" label="Memories" />
                <Tab value="timeline" label="Timeline" />
                <Tab value="map" label="Map" />
            </Tabs>

            {tab === "map" ? (
                <ProfileMap id={id} />
            ) : isLoading ? null : posts?.posts.length === 0 ? (
                <EmptyState icon={<PhotoLibraryOutlinedIcon />} title={isMe ? "You haven’t shared anything yet" : "No memories yet"} action={isMe && <Button variant="contained" onClick={() => openEditor(null)}>Share your first memory</Button>} />
            ) : tab === "timeline" ? (
                <Timeline posts={posts?.posts || []} />
            ) : (
                <Box sx={{ mr: -2.5 }}>
                    <Masonry columns={{ xs: 1, sm: 2, md: 3 }} spacing={2.5}>
                        {posts?.posts.map(p => <PostCard key={p._id} post={p} />)}
                    </Masonry>
                </Box>
            )}
            {tab !== "map" && posts?.totalPages > 1 && (
                <Stack alignItems="center" sx={{ mt: 3 }}>
                    <Pagination
                        count={posts.totalPages}
                        page={page}
                        onChange={(_e, p) => setParams({ ...(tab !== "memories" && { tab }), ...(p > 1 && { page: String(p) }) })}
                        color="primary"
                        shape="rounded"
                    />
                </Stack>
            )}
            {isMe && editing && <EditProfile open onClose={() => setEditing(false)} user={me} />}
        </Container>
    );
}
