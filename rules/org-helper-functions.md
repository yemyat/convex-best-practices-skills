---
title: Use Helper Functions to Write Shared Code
impact: MEDIUM
impactDescription: Improves code organization and testability
tags: code-organization, helper-functions, architecture
---

## Use Helper Functions to Write Shared Code

**Impact: MEDIUM (improves code organization and testability)**

Most logic should be written as plain TypeScript functions, with `query`, `mutation`, and `action` wrapper functions being thin wrappers around one or more helper functions. This makes code reusable, testable, and refactoring easier.

**Incorrect (all logic in function handlers):**

```typescript
// Bad: Logic duplicated, hard to test, hard to refactor
export const getUser = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthenticated");

    const currentUser = await ctx.db
      .query("users")
      .withIndex("by_tokenIdentifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();
    if (!currentUser) throw new Error("User not found");

    const user = await ctx.db.get(args.userId);
    if (!user) throw new Error("Target user not found");

    // Check if current user can view target user
    if (user._id !== currentUser._id) {
      const sharedTeam = await ctx.db
        .query("teamMembers")
        .withIndex("by_userId", (q) => q.eq("userId", currentUser._id))
        .collect();
      // ... more complex logic
    }

    return user;
  },
});

export const updateUser = mutation({
  args: { userId: v.id("users"), name: v.string() },
  handler: async (ctx, args) => {
    // Same auth logic duplicated
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthenticated");
    // ... same pattern repeated
  },
});
```

**Correct (helper functions in model directory):**

```typescript
// convex/model/users.ts
import { QueryCtx, MutationCtx } from "../_generated/server";
import { Id } from "../_generated/dataModel";

export async function getAuthenticatedUser(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Unauthenticated");
  }

  const user = await ctx.db
    .query("users")
    .withIndex("by_tokenIdentifier", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier)
    )
    .unique();

  if (!user) {
    throw new Error("User not found");
  }

  return user;
}

export async function getUser(ctx: QueryCtx, userId: Id<"users">) {
  return await ctx.db.get(userId);
}

export async function canViewUser(
  ctx: QueryCtx,
  viewer: Id<"users">,
  target: Id<"users">
): Promise<boolean> {
  if (viewer === target) return true;

  // Check shared team membership
  const viewerTeams = await ctx.db
    .query("teamMembers")
    .withIndex("by_userId", (q) => q.eq("userId", viewer))
    .collect();

  const targetTeams = await ctx.db
    .query("teamMembers")
    .withIndex("by_userId", (q) => q.eq("userId", target))
    .collect();

  const viewerTeamIds = new Set(viewerTeams.map((t) => t.teamId));
  return targetTeams.some((t) => viewerTeamIds.has(t.teamId));
}
```

```typescript
// convex/users.ts - Thin wrapper functions
import * as Users from "./model/users";

export const getUser = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const currentUser = await Users.getAuthenticatedUser(ctx);
    const targetUser = await Users.getUser(ctx, args.userId);

    if (!targetUser) {
      throw new Error("User not found");
    }

    if (!(await Users.canViewUser(ctx, currentUser._id, args.userId))) {
      throw new Error("Not authorized to view this user");
    }

    return targetUser;
  },
});

export const updateUser = mutation({
  args: { userId: v.id("users"), name: v.string() },
  handler: async (ctx, args) => {
    const currentUser = await Users.getAuthenticatedUser(ctx);
    // Authorization now simple to implement
    if (currentUser._id !== args.userId) {
      throw new Error("Can only update your own profile");
    }
    await ctx.db.patch(args.userId, { name: args.name });
  },
});
```

Reference: [https://docs.convex.dev/understanding/best-practices/typescript](https://docs.convex.dev/understanding/best-practices/typescript)
