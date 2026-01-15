---
title: Use Access Control for All Public Functions
impact: CRITICAL
impactDescription: Prevents unauthorized data access
tags: security, authentication, authorization, access-control
---

## Use Access Control for All Public Functions

**Impact: CRITICAL (prevents unauthorized data access)**

Public functions can be called by anyone. If portions of your app should only be accessible when the user is signed in, make sure all relevant Convex functions check that `ctx.auth.getUserIdentity()` is set.

Access control checks should use `ctx.auth.getUserIdentity()` or an unguessable function argument (UUID, Convex ID that's never exposed). Never use a guessable argument like email for access control.

**Incorrect (no access control):**

```typescript
// Bad: Anyone can read any user's private data
export const getUserSettings = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.userId);
  },
});
```

**Correct (with authentication check):**

```typescript
// Good: Verify user is authenticated and authorized
export const getUserSettings = query({
  args: {},
  handler: async (ctx) => {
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

    return user?.settings;
  },
});
```

**With custom authenticated function wrapper:**

```typescript
// convex/lib/auth.ts
import { query, mutation, QueryCtx, MutationCtx } from "./_generated/server";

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

// Usage in functions
export const getMySettings = query({
  handler: async (ctx) => {
    const user = await getAuthenticatedUser(ctx);
    return user.settings;
  },
});
```

**With granular permissions:**

```typescript
// Good: Granular functions allow granular access control
export const setTeamOwner = mutation({
  args: { teamId: v.id("teams"), newOwnerId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const team = await ctx.db.get(args.teamId);

    if (!team || team.ownerId !== user._id) {
      throw new Error("Only team owner can transfer ownership");
    }

    await ctx.db.patch(args.teamId, { ownerId: args.newOwnerId });
  },
});
```

Reference: [https://stack.convex.dev/custom-functions](https://stack.convex.dev/custom-functions)
