---
title: Structure Code with a convex/model Directory
impact: MEDIUM
impactDescription: Clear separation of concerns and better organization
tags: code-organization, architecture, directory-structure
---

## Structure Code with a convex/model Directory

**Impact: MEDIUM (clear separation of concerns and better organization)**

Most of your code should live in a directory like `convex/model`, with your public API (`query`, `mutation`, `action`) containing short functions that mostly call into the model layer. This organization makes refactoring easier and keeps your API surface thin.

**Incorrect (flat structure with mixed concerns):**

```
convex/
  _generated/
  schema.ts
  users.ts         # Mixes public API, helpers, and business logic
  posts.ts         # Same problem
  teams.ts         # Same problem
  helpers.ts       # Catch-all, grows unmanageable
```

**Correct (layered structure):**

```
convex/
  _generated/
  schema.ts

  # Public API layer - thin wrappers
  users.ts         # export const getUser = query(...)
  posts.ts         # export const createPost = mutation(...)
  teams.ts         # export const addMember = mutation(...)

  # Business logic layer
  model/
    users.ts       # User-related helper functions
    posts.ts       # Post-related helper functions
    teams.ts       # Team-related helper functions
    permissions.ts # Shared authorization logic

  # Scheduled jobs and internal functions
  crons.ts
  internal/
    jobs.ts
    migrations.ts
```

**Example implementation:**

```typescript
// convex/model/posts.ts
import { QueryCtx, MutationCtx } from "../_generated/server";
import { Id, Doc } from "../_generated/dataModel";
import * as Users from "./users";
import * as Permissions from "./permissions";

export async function getPost(ctx: QueryCtx, postId: Id<"posts">) {
  return await ctx.db.get(postId);
}

export async function getPostsByAuthor(
  ctx: QueryCtx,
  authorId: Id<"users">
): Promise<Doc<"posts">[]> {
  return await ctx.db
    .query("posts")
    .withIndex("by_author", (q) => q.eq("authorId", authorId))
    .order("desc")
    .collect();
}

export async function createPost(
  ctx: MutationCtx,
  authorId: Id<"users">,
  data: { title: string; content: string }
): Promise<Id<"posts">> {
  return await ctx.db.insert("posts", {
    ...data,
    authorId,
    createdAt: Date.now(),
    status: "draft",
  });
}

export async function canEditPost(
  ctx: QueryCtx,
  userId: Id<"users">,
  postId: Id<"posts">
): Promise<boolean> {
  const post = await getPost(ctx, postId);
  if (!post) return false;

  // Author can always edit
  if (post.authorId === userId) return true;

  // Check team-level edit permissions
  return await Permissions.canEditTeamContent(ctx, userId, post.teamId);
}
```

```typescript
// convex/posts.ts - Public API
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import * as Posts from "./model/posts";
import * as Users from "./model/users";

export const get = query({
  args: { postId: v.id("posts") },
  handler: async (ctx, args) => {
    return await Posts.getPost(ctx, args.postId);
  },
});

export const listByAuthor = query({
  args: { authorId: v.id("users") },
  handler: async (ctx, args) => {
    return await Posts.getPostsByAuthor(ctx, args.authorId);
  },
});

export const create = mutation({
  args: { title: v.string(), content: v.string() },
  handler: async (ctx, args) => {
    const user = await Users.getAuthenticatedUser(ctx);
    return await Posts.createPost(ctx, user._id, args);
  },
});

export const update = mutation({
  args: { postId: v.id("posts"), title: v.string(), content: v.string() },
  handler: async (ctx, args) => {
    const user = await Users.getAuthenticatedUser(ctx);

    if (!(await Posts.canEditPost(ctx, user._id, args.postId))) {
      throw new Error("Not authorized to edit this post");
    }

    await ctx.db.patch(args.postId, {
      title: args.title,
      content: args.content,
    });
  },
});
```

Reference: [https://docs.convex.dev/understanding/best-practices/best-practices](https://docs.convex.dev/understanding/best-practices/best-practices)
