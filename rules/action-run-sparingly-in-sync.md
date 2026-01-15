---
title: Use ctx.runQuery/ctx.runMutation Sparingly in Queries and Mutations
impact: MEDIUM
impactDescription: Extra overhead compared to plain functions
tags: queries, mutations, performance, helper-functions
---

## Use ctx.runQuery/ctx.runMutation Sparingly in Queries and Mutations

**Impact: MEDIUM (extra overhead compared to plain functions)**

While queries and mutations using `ctx.runQuery`/`ctx.runMutation` run in the same transaction and give consistent results, they have extra overhead compared to plain TypeScript functions. Use helper functions instead for most cases.

**Incorrect (unnecessary ctx.run* usage):**

```typescript
// Bad: Using ctx.runQuery for internal calls
export const getPostWithAuthor = query({
  args: { postId: v.id("posts") },
  handler: async (ctx, args) => {
    const post = await ctx.runQuery(internal.posts.get, { id: args.postId });
    if (!post) return null;

    const author = await ctx.runQuery(internal.users.get, { id: post.authorId });
    return { ...post, author };
  },
});
```

**Correct (use helper functions):**

```typescript
// convex/model/posts.ts
export async function getPost(ctx: QueryCtx, id: Id<"posts">) {
  return await ctx.db.get(id);
}

// convex/model/users.ts
export async function getUser(ctx: QueryCtx, id: Id<"users">) {
  return await ctx.db.get(id);
}

// convex/posts.ts
import * as Posts from "./model/posts";
import * as Users from "./model/users";

export const getPostWithAuthor = query({
  args: { postId: v.id("posts") },
  handler: async (ctx, args) => {
    const post = await Posts.getPost(ctx, args.postId);
    if (!post) return null;

    const author = await Users.getUser(ctx, post.authorId);
    return { ...post, author };
  },
});
```

**When ctx.runMutation IS needed:**

```typescript
// Good: Using ctx.runMutation for partial rollback
export const processItems = mutation({
  args: { items: v.array(v.id("items")) },
  handler: async (ctx, args) => {
    const results = [];

    for (const itemId of args.items) {
      try {
        // Each item processed in sub-transaction
        // If one fails, others still succeed
        const result = await ctx.runMutation(internal.items.processOne, {
          id: itemId,
        });
        results.push({ id: itemId, status: "success", result });
      } catch (error) {
        results.push({ id: itemId, status: "error", error: String(error) });
      }
    }

    return results;
  },
});
```

**When ctx.runQuery/ctx.runMutation IS needed:**

- Using Convex components (they require `ctx.run*`)
- Partial rollback scenarios (sub-transactions)
- Specific isolation requirements

Reference: [https://docs.convex.dev/understanding/best-practices/best-practices](https://docs.convex.dev/understanding/best-practices/best-practices)
