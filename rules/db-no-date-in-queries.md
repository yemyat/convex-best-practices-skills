---
title: Don't Use Date.now() in Queries
impact: HIGH
impactDescription: Causes cache invalidation and stale results
tags: database, queries, caching, realtime
---

## Don't Use Date.now() in Queries

**Impact: HIGH (cache invalidation and stale results)**

When you subscribe to a query, Convex automatically re-runs it when accessed data changes. The query is NOT re-run when `Date.now()` changes. Using `Date.now()` in a query can return stale results and causes unnecessary cache invalidation.

**Incorrect (uses Date.now() directly):**

```typescript
// Bad: Query depends on current time, may return stale results
export const getRecentPosts = query({
  handler: async (ctx) => {
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    return await ctx.db
      .query("posts")
      .withIndex("by_createdAt", (q) => q.gt("createdAt", oneHourAgo))
      .collect();
  },
});
```

**Correct (use scheduled function to update state):**

```typescript
// Good: Use a field updated by a scheduled function
// In schema.ts:
// posts: defineTable({ ..., isRecent: v.boolean() })

// Scheduled function runs every hour to update isRecent
export const updateRecentPosts = internalMutation({
  handler: async (ctx) => {
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const posts = await ctx.db.query("posts").collect();
    for (const post of posts) {
      const isRecent = post.createdAt > oneHourAgo;
      if (post.isRecent !== isRecent) {
        await ctx.db.patch(post._id, { isRecent });
      }
    }
  },
});

// Query uses the precomputed field
export const getRecentPosts = query({
  handler: async (ctx) => {
    return await ctx.db
      .query("posts")
      .withIndex("by_isRecent", (q) => q.eq("isRecent", true))
      .collect();
  },
});
```

**Alternative (pass time as argument with coarse granularity):**

```typescript
// Good: Client passes time, rounded to improve caching
export const getRecentPosts = query({
  args: { since: v.number() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("posts")
      .withIndex("by_createdAt", (q) => q.gt("createdAt", args.since))
      .collect();
  },
});

// Client rounds to nearest minute for better cache hit rate
const sinceTime = Math.floor(Date.now() / 60000) * 60000 - 3600000;
const posts = useQuery(api.posts.getRecentPosts, { since: sinceTime });
```

Reference: [https://docs.convex.dev/realtime](https://docs.convex.dev/realtime)
