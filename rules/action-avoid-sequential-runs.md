---
title: Avoid Sequential ctx.runMutation/ctx.runQuery from Actions
impact: HIGH
impactDescription: Causes consistency issues between transactions
tags: actions, consistency, transactions
---

## Avoid Sequential ctx.runMutation/ctx.runQuery from Actions

**Impact: HIGH (consistency issues between transactions)**

Each `ctx.runMutation` or `ctx.runQuery` runs in its own transaction. If called separately, they may not be consistent with each other. Call a single `ctx.runQuery` or `ctx.runMutation` that handles both operations to guarantee consistency.

**Incorrect (sequential calls, inconsistent):**

```typescript
// Bad: User and team loaded in separate transactions
export const addUserToTeam = action({
  args: { userId: v.id("users"), teamId: v.id("teams") },
  handler: async (ctx, args) => {
    // These run in separate transactions
    const user = await ctx.runQuery(api.users.get, { id: args.userId });
    const team = await ctx.runQuery(api.teams.get, { id: args.teamId });

    if (!user || !team) {
      throw new Error("User or team not found");
    }

    // Team might have been deleted between the reads and this write!
    await ctx.runMutation(api.teams.addMember, {
      teamId: args.teamId,
      userId: args.userId,
    });
  },
});
```

**Correct (single transaction):**

```typescript
// Good: All operations in one transaction via helper
export const addUserToTeam = action({
  args: { userId: v.id("users"), teamId: v.id("teams") },
  handler: async (ctx, args) => {
    // Single mutation handles validation and write atomically
    await ctx.runMutation(internal.teams.addMemberChecked, args);
  },
});

// Internal mutation does all the work
export const addMemberChecked = internalMutation({
  args: { userId: v.id("users"), teamId: v.id("teams") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    const team = await ctx.db.get(args.teamId);

    if (!user || !team) {
      throw new Error("User or team not found");
    }

    await ctx.db.insert("teamMembers", {
      teamId: args.teamId,
      userId: args.userId,
      joinedAt: Date.now(),
    });
  },
});
```

**Loop pattern (incorrect):**

```typescript
// Bad: Each iteration is a separate transaction
export const notifyAllMembers = action({
  args: { teamId: v.id("teams"), message: v.string() },
  handler: async (ctx, args) => {
    const members = await ctx.runQuery(internal.teams.getMembers, {
      teamId: args.teamId,
    });

    for (const member of members) {
      // Each runs in separate transaction
      await ctx.runMutation(internal.notifications.create, {
        userId: member.userId,
        message: args.message,
      });
    }
  },
});
```

**Loop pattern (correct):**

```typescript
// Good: Single mutation handles all inserts
export const notifyAllMembers = action({
  args: { teamId: v.id("teams"), message: v.string() },
  handler: async (ctx, args) => {
    await ctx.runMutation(internal.teams.notifyMembersBatch, args);
  },
});

export const notifyMembersBatch = internalMutation({
  args: { teamId: v.id("teams"), message: v.string() },
  handler: async (ctx, args) => {
    const members = await ctx.db
      .query("teamMembers")
      .withIndex("by_team", (q) => q.eq("teamId", args.teamId))
      .collect();

    for (const member of members) {
      await ctx.db.insert("notifications", {
        userId: member.userId,
        message: args.message,
        createdAt: Date.now(),
      });
    }
  },
});
```

**Exception:** Multiple calls are necessary when the action does a side effect between them (e.g., reading data, calling an external service, then writing the result back).

Reference: [https://docs.convex.dev/understanding/best-practices/best-practices](https://docs.convex.dev/understanding/best-practices/best-practices)
