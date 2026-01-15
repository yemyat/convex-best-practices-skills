---
title: Avoid .filter on Database Queries
impact: CRITICAL
impactDescription: Scans all documents instead of using index
tags: database, performance, indexes, queries
---

## Avoid .filter on Database Queries

**Impact: CRITICAL (can scan entire table)**

Filtering in code instead of using `.filter` syntax has the same performance. Conditions in `.withIndex` or `.withSearchIndex` are more efficient than `.filter` or filtering in code, so almost all uses of `.filter` should be replaced with index conditions or TypeScript code.

**Incorrect (scans all documents):**

```typescript
// Bad: .filter scans all documents in table
const activeUsers = await ctx.db
  .query("users")
  .filter((q) => q.eq(q.field("status"), "active"))
  .collect();
```

**Correct (uses index for efficient lookup):**

```typescript
// Good: Define index in schema.ts
// .index("by_status", ["status"])

const activeUsers = await ctx.db
  .query("users")
  .withIndex("by_status", (q) => q.eq("status", "active"))
  .collect();
```

**Alternative (filter in code for readability):**

```typescript
// Also good: Filter in TypeScript for complex conditions
const users = await ctx.db
  .query("users")
  .withIndex("by_status", (q) => q.eq("status", "active"))
  .collect();

const filteredUsers = users.filter(
  (u) => u.role === "admin" || u.permissions.includes("write")
);
```

**Exception:** Using `.filter` on a paginated query (`.paginate`) has advantages over filtering in code since the paginated query returns the requested number of documents including the filter condition.

Reference: [https://docs.convex.dev/database/reading-data/indexes/indexes-and-query-perf](https://docs.convex.dev/database/reading-data/indexes/indexes-and-query-perf)
