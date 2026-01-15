---
title: Only Schedule and ctx.run* Internal Functions
impact: HIGH
impactDescription: Reduces attack surface of public API
tags: security, internal-functions, scheduling, crons
---

## Only Schedule and ctx.run* Internal Functions

**Impact: HIGH (reduces attack surface of public API)**

Public functions should be carefully audited for security. Functions only called within Convex should be marked as internal, allowing them to relax security checks since Convex ensures internal functions can only be called within Convex.

**Incorrect (scheduling public functions):**

```typescript
// Bad: Public function scheduled internally
export const processOrder = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    // Process order without auth check since it's scheduled
    await ctx.db.patch(args.orderId, { status: "processed" });
  },
});

export const createOrder = mutation({
  args: { items: v.array(v.id("products")) },
  handler: async (ctx, args) => {
    const orderId = await ctx.db.insert("orders", {
      items: args.items,
      status: "pending"
    });
    // Bad: Using api.* for scheduled function
    await ctx.scheduler.runAfter(0, api.orders.processOrder, { orderId });
  },
});
```

**Correct (using internal functions):**

```typescript
// Good: Internal function for scheduled work
export const processOrder = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    // Safe: Can only be called from within Convex
    await ctx.db.patch(args.orderId, { status: "processed" });
  },
});

export const createOrder = mutation({
  args: { items: v.array(v.id("products")) },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const orderId = await ctx.db.insert("orders", {
      items: args.items,
      userId: user._id,
      status: "pending"
    });
    // Good: Using internal.* for scheduled function
    await ctx.scheduler.runAfter(0, internal.orders.processOrder, { orderId });
  },
});
```

**For crons:**

```typescript
// convex/crons.ts
import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Good: Cron calls internal function
crons.interval(
  "cleanup old sessions",
  { hours: 1 },
  internal.sessions.cleanupExpired
);

export default crons;
```

**Sharing code between public and internal:**

```typescript
// convex/model/orders.ts
export async function processOrderInternal(
  ctx: MutationCtx,
  orderId: Id<"orders">
) {
  await ctx.db.patch(orderId, { status: "processed" });
}

// convex/orders.ts - Internal function
export const processOrder = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    await processOrderInternal(ctx, args.orderId);
  },
});

// convex/orders.ts - Public function with auth
export const processMyOrder = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order || order.userId !== user._id) {
      throw new Error("Order not found");
    }
    await processOrderInternal(ctx, args.orderId);
  },
});
```

Reference: [https://docs.convex.dev/functions/internal-functions](https://docs.convex.dev/functions/internal-functions)
