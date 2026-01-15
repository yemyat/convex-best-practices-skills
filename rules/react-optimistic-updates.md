---
title: Add Optimistic Updates for Snappy Interactions
impact: MEDIUM
impactDescription: Instant UI feedback improves perceived performance
tags: react, optimistic-updates, useMutation, ui
---

## Add Optimistic Updates for Snappy Interactions

**Impact: MEDIUM (instant UI feedback improves perceived performance)**

By default, `useQuery` hooks update automatically after a mutation syncs from Convex. For interactions that should feel instant, add optimistic updates to your `useMutation` calls so the UI updates immediately while the mutation is in flight.

**Without optimistic updates (default):**

```tsx
// OK: UI updates after server confirms mutation
function LikeButton({ postId }: { postId: Id<"posts"> }) {
  const post = useQuery(api.posts.get, { postId });
  const likePost = useMutation(api.posts.like);

  if (post === undefined) return <ButtonSkeleton />;

  return (
    <button onClick={() => likePost({ postId })}>
      {/* Updates after server round-trip */}
      {post.likes} likes
    </button>
  );
}
```

**With optimistic updates:**

```tsx
// Good: UI updates instantly
function LikeButton({ postId }: { postId: Id<"posts"> }) {
  const post = useQuery(api.posts.get, { postId });
  const likePost = useMutation(api.posts.like).withOptimisticUpdate(
    (localStore, args) => {
      const currentPost = localStore.getQuery(api.posts.get, {
        postId: args.postId,
      });
      if (currentPost !== undefined) {
        localStore.setQuery(
          api.posts.get,
          { postId: args.postId },
          { ...currentPost, likes: currentPost.likes + 1 }
        );
      }
    }
  );

  if (post === undefined) return <ButtonSkeleton />;

  return (
    <button onClick={() => likePost({ postId })}>
      {post.likes} likes
    </button>
  );
}
```

**Toggle pattern (like/unlike):**

```tsx
function LikeButton({ postId, userId }: Props) {
  const post = useQuery(api.posts.get, { postId });
  const isLiked = useQuery(api.posts.isLikedByUser, { postId, userId });

  const toggleLike = useMutation(api.posts.toggleLike).withOptimisticUpdate(
    (localStore, args) => {
      const currentPost = localStore.getQuery(api.posts.get, {
        postId: args.postId,
      });
      const currentIsLiked = localStore.getQuery(api.posts.isLikedByUser, {
        postId: args.postId,
        userId: args.userId,
      });

      if (currentPost !== undefined && currentIsLiked !== undefined) {
        // Update like count
        localStore.setQuery(
          api.posts.get,
          { postId: args.postId },
          {
            ...currentPost,
            likes: currentPost.likes + (currentIsLiked ? -1 : 1),
          }
        );

        // Toggle liked state
        localStore.setQuery(
          api.posts.isLikedByUser,
          { postId: args.postId, userId: args.userId },
          !currentIsLiked
        );
      }
    }
  );

  if (post === undefined || isLiked === undefined) {
    return <ButtonSkeleton />;
  }

  return (
    <button onClick={() => toggleLike({ postId, userId })}>
      {isLiked ? "Unlike" : "Like"} ({post.likes})
    </button>
  );
}
```

**List operations (adding items):**

```tsx
function TodoList() {
  const todos = useQuery(api.todos.list);
  const addTodo = useMutation(api.todos.create).withOptimisticUpdate(
    (localStore, args) => {
      const currentTodos = localStore.getQuery(api.todos.list, {});
      if (currentTodos !== undefined) {
        // Add placeholder item while mutation is in flight
        localStore.setQuery(api.todos.list, {}, [
          ...currentTodos,
          {
            _id: crypto.randomUUID() as Id<"todos">, // Temp ID
            _creationTime: Date.now(),
            text: args.text,
            completed: false,
          },
        ]);
      }
    }
  );

  // ...
}
```

**When NOT to use optimistic updates:**
- Critical operations where accuracy matters (payments, deletions)
- Complex operations where predicting the result is difficult
- Operations that might fail frequently

Reference: [https://docs.convex.dev/client/react/optimistic-updates](https://docs.convex.dev/client/react/optimistic-updates)
