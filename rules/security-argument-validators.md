---
title: Use Argument Validators for All Public Functions
impact: CRITICAL
impactDescription: Prevents malicious input attacks
tags: security, validation, arguments, public-functions
---

## Use Argument Validators for All Public Functions

**Impact: CRITICAL (prevents malicious input attacks)**

Public functions can be called by anyone, including potentially malicious attackers. Argument validators (and return value validators) help ensure you're getting the traffic you expect and provide TypeScript type inference.

**Incorrect (no validation):**

```typescript
// Bad: No argument validation, accepts any input
export const createUser = mutation({
  handler: async (ctx, args: { name: string; email: string }) => {
    return await ctx.db.insert("users", args);
  },
});
```

**Correct (with argument validators):**

```typescript
// Good: Validates arguments at runtime
export const createUser = mutation({
  args: {
    name: v.string(),
    email: v.string(),
  },
  handler: async (ctx, args) => {
    // args is now typed as { name: string; email: string }
    return await ctx.db.insert("users", args);
  },
});
```

**With optional and complex types:**

```typescript
export const updateUser = mutation({
  args: {
    userId: v.id("users"),
    name: v.optional(v.string()),
    settings: v.optional(
      v.object({
        theme: v.union(v.literal("light"), v.literal("dark")),
        notifications: v.boolean(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const { userId, ...updates } = args;
    await ctx.db.patch(userId, updates);
  },
});
```

**With return value validators:**

```typescript
export const getUser = query({
  args: { userId: v.id("users") },
  returns: v.union(
    v.object({
      _id: v.id("users"),
      name: v.string(),
      email: v.string(),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    return await ctx.db.get(args.userId);
  },
});
```

**ESLint enforcement:** Use `@convex-dev/require-argument-validators` ESLint rule to automatically check all functions have validators.

Reference: [https://docs.convex.dev/functions/validation](https://docs.convex.dev/functions/validation)
