---
title: Always Include Table Name in ctx.db Functions
impact: MEDIUM
impactDescription: Adds type safety and enables future features
tags: database, typescript, safety
---

## Always Include Table Name in ctx.db Functions

**Impact: MEDIUM (type safety and future-proofing)**

Since version 1.31.0 of the `convex` NPM package, the `ctx.db` functions accept a table name as the first argument. Passing the table name adds an additional safeguard and will be required for custom ID generation in the future.

**Incorrect (no table name):**

```typescript
// Bad: No table name verification
export const updateMovie = mutation({
  args: { movieId: v.id("movies"), title: v.string() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.movieId, { title: args.title });
    const movie = await ctx.db.get(args.movieId);
    return movie;
  },
});
```

**Correct (with table name):**

```typescript
// Good: Table name provides type safety
export const updateMovie = mutation({
  args: { movieId: v.id("movies"), title: v.string() },
  handler: async (ctx, args) => {
    await ctx.db.patch("movies", args.movieId, { title: args.title });
    const movie = await ctx.db.get("movies", args.movieId);
    return movie;
  },
});
```

**Automatic migration:** You can use the ESLint rule `@convex-dev/explicit-table-ids` with autofix, or the `@convex-dev/codemod` standalone tool to migrate existing code.

Reference: [https://news.convex.dev/db-table-name/](https://news.convex.dev/db-table-name/)
