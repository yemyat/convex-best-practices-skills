---
title: Await All Promises
impact: HIGH
impactDescription: Prevents silent failures and missed errors
tags: async, promises, error-handling
---

## Await All Promises

**Impact: HIGH (prevents silent failures and missed errors)**

Convex functions use async/await. If you don't await all your promises (e.g., `await ctx.scheduler.runAfter`, `await ctx.db.patch`), you may run into unexpected behavior (e.g., failing to schedule a function) or miss handling errors.

**Incorrect (floating promises):**

```typescript
// Bad: Promise not awaited, might silently fail
export const createPost = mutation({
  args: { title: v.string(), content: v.string() },
  handler: async (ctx, args) => {
    const postId = await ctx.db.insert("posts", args);

    // Not awaited! Might fail silently
    ctx.scheduler.runAfter(0, internal.posts.notifySubscribers, { postId });

    // Not awaited! Changes might not be saved
    ctx.db.patch(postId, { status: "published" });

    return postId;
  },
});
```

**Correct (all promises awaited):**

```typescript
// Good: All promises awaited
export const createPost = mutation({
  args: { title: v.string(), content: v.string() },
  handler: async (ctx, args) => {
    const postId = await ctx.db.insert("posts", args);

    // Awaited - will throw if scheduling fails
    await ctx.scheduler.runAfter(0, internal.posts.notifySubscribers, {
      postId,
    });

    // Awaited - ensures patch is applied
    await ctx.db.patch(postId, { status: "published" });

    return postId;
  },
});
```

**With parallel operations:**

```typescript
// Good: Await multiple independent operations with Promise.all
export const createPostWithNotifications = mutation({
  args: { title: v.string(), content: v.string() },
  handler: async (ctx, args) => {
    const postId = await ctx.db.insert("posts", args);

    // Both operations awaited in parallel
    await Promise.all([
      ctx.scheduler.runAfter(0, internal.posts.notifySubscribers, { postId }),
      ctx.scheduler.runAfter(0, internal.analytics.trackPost, { postId }),
    ]);

    return postId;
  },
});
```

**ESLint enforcement:** Use the [no-floating-promises](https://typescript-eslint.io/rules/no-floating-promises/) rule from typescript-eslint to catch unawaited promises.

```json
// .eslintrc.json
{
  "rules": {
    "@typescript-eslint/no-floating-promises": "error"
  }
}
```

Reference: [https://typescript-eslint.io/rules/no-floating-promises/](https://typescript-eslint.io/rules/no-floating-promises/)
