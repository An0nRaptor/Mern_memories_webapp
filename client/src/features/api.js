import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { signedOut } from "./authSlice.js";

const rawBaseQuery = fetchBaseQuery({
    baseUrl: "/api",
    prepareHeaders: (headers, { getState }) => {
        const token = getState().auth.token;
        if (token) headers.set("Authorization", `Bearer ${token}`);
        return headers;
    }
});

// Normalise errors to { status, message } and drop an expired session.
async function baseQuery(args, api, extra) {
    const result = await rawBaseQuery(args, api, extra);
    if (result.error) {
        const { status, data } = result.error;
        if (status === 401 && api.getState().auth.token) api.dispatch(signedOut());
        const message =
            data?.error ||
            (status === "FETCH_ERROR" ? "Can't reach the server. Check your connection." : "Something went wrong. Please try again.");
        return { error: { status, message } };
    }
    return result;
}

// Apply the same change to every cached copy of a post (its detail page and
// any feed page it appears on). Returns the patches so callers can undo them.
function patchPost(dispatch, getState, id, change) {
    const patches = [];
    for (const { endpointName, originalArgs } of api.util.selectInvalidatedBy(getState(), [{ type: "Post", id }])) {
        if (endpointName === "getPost") {
            patches.push(dispatch(api.util.updateQueryData("getPost", originalArgs, p => change(p, true))));
        } else if (endpointName === "getPosts") {
            patches.push(
                dispatch(
                    api.util.updateQueryData("getPosts", originalArgs, draft => {
                        const p = draft.posts.find(x => x._id === id);
                        if (p) change(p, false);
                    })
                )
            );
        }
    }
    return patches;
}

export const api = createApi({
    reducerPath: "api",
    baseQuery,
    tagTypes: ["Post", "PostList", "Tags", "User", "Places", "Collections"],
    endpoints: build => ({
        // ---- auth ----
        login: build.mutation({ query: body => ({ url: "/auth/login", method: "POST", body }) }),
        register: build.mutation({ query: body => ({ url: "/auth/register", method: "POST", body }) }),
        updateMe: build.mutation({
            query: body => ({ url: "/auth/me", method: "PATCH", body }),
            invalidatesTags: ["User"]
        }),

        // ---- posts ----
        getPosts: build.query({
            query: params => ({ url: "/posts", params }),
            providesTags: result => ["PostList", ...(result?.posts.map(p => ({ type: "Post", id: p._id })) ?? [])]
        }),
        getPost: build.query({
            query: id => `/posts/${id}`,
            providesTags: (_r, _e, id) => [{ type: "Post", id }]
        }),
        getRelated: build.query({ query: id => `/posts/${id}/related` }),
        createPost: build.mutation({
            query: body => ({ url: "/posts", method: "POST", body }),
            invalidatesTags: ["PostList", "Tags", "User", "Places"]
        }),
        updatePost: build.mutation({
            query: ({ id, ...body }) => ({ url: `/posts/${id}`, method: "PATCH", body }),
            invalidatesTags: (_r, _e, { id }) => [{ type: "Post", id }, "Tags", "Places", "User"]
        }),
        deletePost: build.mutation({
            query: id => ({ url: `/posts/${id}`, method: "DELETE" }),
            invalidatesTags: ["PostList", "Tags", "User", "Places", "Collections"]
        }),

        // Optimistic: the heart flips instantly everywhere, and rolls back
        // if the server rejects it.
        toggleLike: build.mutation({
            query: id => ({ url: `/posts/${id}/like`, method: "POST" }),
            async onQueryStarted(id, { dispatch, getState, queryFulfilled }) {
                const patches = patchPost(dispatch, getState, id, p => {
                    p.likedByMe = !p.likedByMe;
                    p.likeCount += p.likedByMe ? 1 : -1;
                });
                try {
                    await queryFulfilled;
                } catch {
                    patches.forEach(p => p.undo());
                }
            },
            invalidatesTags: ["User"]
        }),

        addComment: build.mutation({
            query: ({ id, text }) => ({ url: `/posts/${id}/comments`, method: "POST", body: { text } }),
            async onQueryStarted({ id }, { dispatch, getState, queryFulfilled }) {
                try {
                    const { data } = await queryFulfilled;
                    patchPost(dispatch, getState, id, (p, isDetail) => {
                        if (isDetail) p.comments.push(data);
                        p.commentCount += 1;
                    });
                } catch {
                    /* the form shows the error */
                }
            },
            invalidatesTags: ["User"]
        }),
        deleteComment: build.mutation({
            query: ({ id, commentId }) => ({ url: `/posts/${id}/comments/${commentId}`, method: "DELETE" }),
            async onQueryStarted({ id, commentId }, { dispatch, getState, queryFulfilled }) {
                const patches = patchPost(dispatch, getState, id, (p, isDetail) => {
                    if (isDetail) p.comments = p.comments.filter(c => c._id !== commentId);
                    p.commentCount -= 1;
                });
                queryFulfilled.catch(() => patches.forEach(p => p.undo()));
            },
            invalidatesTags: ["User"]
        }),

        uploadPhoto: build.mutation({
            query: file => {
                const body = new FormData();
                body.append("photo", file);
                return { url: "/upload", method: "POST", body };
            }
        }),

        // ---- discovery ----
        getTags: build.query({ query: () => "/tags", providesTags: ["Tags"] }),
        getUser: build.query({ query: id => `/users/${id}`, providesTags: ["User"] }),
        getPlaces: build.query({
            query: author => ({ url: "/places", params: author ? { author } : undefined }),
            providesTags: ["Places"]
        }),
        getThrowback: build.query({ query: () => "/throwback", providesTags: ["PostList"] }),

        // ---- follows ----
        toggleFollow: build.mutation({
            query: id => ({ url: `/users/${id}/follow`, method: "POST" }),
            // Optimistic, like the heart: the button and follower count flip at once.
            async onQueryStarted(id, { dispatch, queryFulfilled }) {
                const patch = dispatch(
                    api.util.updateQueryData("getUser", id, draft => {
                        draft.followedByMe = !draft.followedByMe;
                        draft.stats.followers += draft.followedByMe ? 1 : -1;
                    })
                );
                try {
                    await queryFulfilled;
                } catch {
                    patch.undo();
                }
            },
            // The "Following" feed changes; profiles refetch to settle the counts.
            invalidatesTags: ["PostList"]
        }),

        // ---- collections (saved posts) ----
        getCollections: build.query({ query: () => "/me/collections", providesTags: ["Collections"] }),
        getCollection: build.query({ query: cid => `/me/collections/${cid}`, providesTags: ["Collections"] }),
        createCollection: build.mutation({
            query: name => ({ url: "/me/collections", method: "POST", body: { name } }),
            invalidatesTags: ["Collections"]
        }),
        renameCollection: build.mutation({
            query: ({ cid, name }) => ({ url: `/me/collections/${cid}`, method: "PATCH", body: { name } }),
            invalidatesTags: ["Collections"]
        }),
        deleteCollection: build.mutation({
            query: cid => ({ url: `/me/collections/${cid}`, method: "DELETE" }),
            invalidatesTags: ["Collections", "PostList"]
        }),
        // Add/remove one post. The bookmark on every cached copy of the post
        // follows whether it is still in any collection.
        toggleSaved: build.mutation({
            query: ({ cid, postId }) => ({ url: `/me/collections/${cid}/posts/${postId}`, method: "POST" }),
            async onQueryStarted({ cid, postId }, { dispatch, getState, queryFulfilled }) {
                try {
                    const { data } = await queryFulfilled;
                    const lists = api.endpoints.getCollections.select()(getState()).data || [];
                    const elsewhere = lists.some(c => c._id !== cid && c.postIds.includes(postId));
                    patchPost(dispatch, getState, postId, p => {
                        p.savedByMe = data.saved || elsewhere;
                    });
                } catch {
                    /* the dialog shows the error */
                }
            },
            invalidatesTags: ["Collections"]
        })
    })
});

export const {
    useLoginMutation,
    useRegisterMutation,
    useUpdateMeMutation,
    useGetPostsQuery,
    useGetPostQuery,
    useGetRelatedQuery,
    useCreatePostMutation,
    useUpdatePostMutation,
    useDeletePostMutation,
    useToggleLikeMutation,
    useAddCommentMutation,
    useDeleteCommentMutation,
    useUploadPhotoMutation,
    useGetTagsQuery,
    useGetUserQuery,
    useGetPlacesQuery,
    useGetThrowbackQuery,
    useToggleFollowMutation,
    useGetCollectionsQuery,
    useGetCollectionQuery,
    useCreateCollectionMutation,
    useRenameCollectionMutation,
    useDeleteCollectionMutation,
    useToggleSavedMutation
} = api;
