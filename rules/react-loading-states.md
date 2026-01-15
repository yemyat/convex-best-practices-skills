---
title: Check for undefined to Determine Loading State
impact: MEDIUM
impactDescription: Proper loading UI and user experience
tags: react, loading, useQuery, ui
---

## Check for undefined to Determine Loading State

**Impact: MEDIUM (proper loading UI and user experience)**

The `useQuery` React hook returns `undefined` when first mounted, before the query has loaded from Convex. Once loaded, it will never be `undefined` again (even as data reactively updates). Use this as a signal for when to render loading indicators.

**Incorrect (treating undefined as empty data):**

```tsx
// Bad: No loading state, renders empty immediately
function PostList() {
  const posts = useQuery(api.posts.list);

  return (
    <div>
      {posts?.map((post) => (
        <PostCard key={post._id} post={post} />
      ))}
    </div>
  );
}
```

**Correct (explicit loading state):**

```tsx
// Good: Shows loading indicator while data loads
function PostList() {
  const posts = useQuery(api.posts.list);

  // undefined means loading
  if (posts === undefined) {
    return <LoadingSkeleton />;
  }

  // Empty array means no data (but loaded)
  if (posts.length === 0) {
    return <EmptyState message="No posts yet" />;
  }

  return (
    <div>
      {posts.map((post) => (
        <PostCard key={post._id} post={post} />
      ))}
    </div>
  );
}
```

**With conditional queries:**

```tsx
// Good: Handle skip conditions properly
function UserProfile({ userId }: { userId: Id<"users"> | null }) {
  // Query is skipped when userId is null
  const user = useQuery(api.users.get, userId ? { userId } : "skip");

  // When skipped, user is undefined
  if (user === undefined) {
    if (userId === null) {
      return <div>Select a user</div>;
    }
    return <LoadingSkeleton />;
  }

  // null means user not found
  if (user === null) {
    return <NotFound />;
  }

  return <ProfileCard user={user} />;
}
```

**With multiple queries:**

```tsx
// Good: Handle multiple loading states
function Dashboard() {
  const user = useQuery(api.users.getCurrent);
  const posts = useQuery(api.posts.listMine);
  const stats = useQuery(api.analytics.getStats);

  // Show loading until all data is ready
  if (user === undefined || posts === undefined || stats === undefined) {
    return <DashboardSkeleton />;
  }

  return (
    <div>
      <Header user={user} />
      <PostList posts={posts} />
      <StatsPanel stats={stats} />
    </div>
  );
}
```

**Progressive loading pattern:**

```tsx
// Good: Show partial UI as data arrives
function Dashboard() {
  const user = useQuery(api.users.getCurrent);
  const posts = useQuery(api.posts.listMine);

  return (
    <div>
      {user === undefined ? (
        <HeaderSkeleton />
      ) : (
        <Header user={user} />
      )}

      {posts === undefined ? (
        <PostListSkeleton />
      ) : (
        <PostList posts={posts} />
      )}
    </div>
  );
}
```

Reference: [https://docs.convex.dev/api/modules/react#usequery](https://docs.convex.dev/api/modules/react#usequery)
