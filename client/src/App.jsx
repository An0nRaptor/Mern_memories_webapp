import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Navigate, Route, Routes, useLocation, Link as RouterLink } from "react-router-dom";
import { Button, Container, Skeleton } from "@mui/material";
import { selectUser } from "./features/authSlice.js";
import { SavedPage, CollectionPage } from "./pages/Saved.jsx";

// The map pulls in Leaflet, so it loads only when someone opens it.
const MapPage = lazy(() => import("./pages/MapPage.jsx"));

function RequireLogin({ children }) {
    const user = useSelector(selectUser);
    const location = useLocation();
    return user ? children : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}
import Layout from "./components/Layout.jsx";
import PostEditor from "./components/PostEditor.jsx";
import { EditorContext, EmptyState } from "./components/common.jsx";
import Feed from "./pages/Feed.jsx";
import PostPage from "./pages/PostPage.jsx";
import Profile from "./pages/Profile.jsx";
import AuthPage from "./pages/AuthPage.jsx";

function ScrollToTop() {
    const { pathname } = useLocation();
    // Braces matter: newer browsers return a Promise from scrollTo, which
    // React would otherwise treat as a cleanup function and crash on.
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);
    return null;
}

export default function App() {
    // One shared create/edit dialog, opened from anywhere via useEditor().
    const [editor, setEditor] = useState({ open: false, post: null });
    const editorApi = useMemo(() => ({ openEditor: post => setEditor({ open: true, post }) }), []);

    return (
        <EditorContext.Provider value={editorApi}>
            <ScrollToTop />
            <Routes>
                <Route element={<Layout />}>
                    <Route index element={<Feed />} />
                    <Route path="posts/:id" element={<PostPage />} />
                    <Route path="u/:id" element={<Profile />} />
                    <Route
                        path="map"
                        element={
                            <Suspense fallback={<Container maxWidth="lg"><Skeleton variant="rounded" height="70vh" sx={{ borderRadius: 4 }} /></Container>}>
                                <MapPage />
                            </Suspense>
                        }
                    />
                    <Route path="saved" element={<RequireLogin><SavedPage /></RequireLogin>} />
                    <Route path="saved/:cid" element={<RequireLogin><CollectionPage /></RequireLogin>} />
                    <Route path="login" element={<AuthPage mode="login" />} />
                    <Route path="register" element={<AuthPage mode="register" />} />
                    <Route
                        path="*"
                        element={
                            <Container maxWidth="sm">
                                <EmptyState title="Page not found" action={<Button component={RouterLink} to="/" variant="contained">Go to the feed</Button>}>
                                    The page you’re looking for doesn’t exist.
                                </EmptyState>
                            </Container>
                        }
                    />
                </Route>
            </Routes>
            <PostEditor open={editor.open} post={editor.post} onClose={() => setEditor(e => ({ ...e, open: false }))} />
        </EditorContext.Provider>
    );
}
