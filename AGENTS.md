# Convex Best Practices

**Version 0.1.0**
Convex
January 2026

> **Note:**
> This document is mainly for agents and LLMs to follow when maintaining,
> generating, or refactoring Convex codebases. Humans may also find it useful,
> but guidance here is optimized for automation and consistency by AI-assisted
> workflows.

---

## Abstract

Comprehensive best practices guide for building scalable Convex applications, designed for AI agents and LLMs. Contains 20+ rules across 6 categories covering database queries, security, code organization, actions, async patterns, and React integration. Each rule includes detailed explanations, real-world examples comparing incorrect vs. correct implementations, and specific impact metrics to guide automated refactoring and code generation.

---

## Table of Contents

1. [Database Performance](#1-database-performance) — **CRITICAL**
   - 1.1 [Avoid .filter on Database Queries](#11-avoid-filter-on-database-queries)
   - 1.2 [Only Use .collect with Small Result Sets](#12-only-use-collect-with-small-result-sets)
   - 1.3 [Check for Redundant Indexes](#13-check-for-redundant-indexes)
   - 1.4 [Always Include Table Name in ctx.db Functions](#14-always-include-table-name-in-ctxdb-functions)
   - 1.5 [Don't Use Date.now() in Queries](#15-dont-use-datenow-in-queries)
2. [Security & Validation](#2-security--validation) — **CRITICAL**
   - 2.1 [Use Argument Validators for All Public Functions](#21-use-argument-validators-for-all-public-functions)
   - 2.2 [Use Access Control for All Public Functions](#22-use-access-control-for-all-public-functions)
   - 2.3 [Only Schedule and ctx.run* Internal Functions](#23-only-schedule-and-ctxrun-internal-functions)
3. [Actions & Side Effects](#3-actions--side-effects) — **HIGH**
   - 3.1 [Use Actions Sparingly](#31-use-actions-sparingly)
   - 3.2 [Avoid Sequential ctx.runMutation/ctx.runQuery from Actions](#32-avoid-sequential-ctxrunmutationctxrunquery-from-actions)
   - 3.3 [Use ctx.runQuery/ctx.runMutation Sparingly in Queries and Mutations](#33-use-ctxrunqueryctxrunmutation-sparingly-in-queries-and-mutations)
   - 3.4 [Use runAction Only for Different Runtime](#34-use-runaction-only-for-different-runtime)
4. [Async Patterns](#4-async-patterns) — **HIGH**
   - 4.1 [Await All Promises](#41-await-all-promises)
   - 4.2 [Record Progress Incrementally in Workflows](#42-record-progress-incrementally-in-workflows)
5. [Code Organization](#5-code-organization) — **MEDIUM**
   - 5.1 [Use Helper Functions to Write Shared Code](#51-use-helper-functions-to-write-shared-code)
   - 5.2 [Structure Code with a convex/model Directory](#52-structure-code-with-a-convexmodel-directory)
   - 5.3 [Use TypeScript with Generated Types](#53-use-typescript-with-generated-types)
6. [React Integration](#6-react-integration) — **MEDIUM**
   - 6.1 [Check for undefined to Determine Loading State](#61-check-for-undefined-to-determine-loading-state)
   - 6.2 [Add Optimistic Updates for Snappy Interactions](#62-add-optimistic-updates-for-snappy-interactions)
   - 6.3 [Use Error Boundaries for Convex Function Errors](#63-use-error-boundaries-for-convex-function-errors)

---

## 1. Database Performance

**Impact: CRITICAL**

Database queries are the foundation of Convex applications. Proper use of indexes, avoiding `.filter`, and limiting `.collect` results are essential for maintaining performance at scale.

### 1.1 Avoid .filter on Database Queries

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

### 1.2 Only Use .collect with Small Result Sets

**Impact: CRITICAL (bandwidth and conflict detection)**

All results returned from `.collect` count towards database bandwidth (even ones filtered out by `.filter`). If any document in the result changes, the query will re-run or the mutation will hit a conflict.

If there's a chance the number of results is large (1000+ documents), use an index to filter further, pagination, denormalization, or a different approach.

**Incorrect (loads potentially unbounded results):**

```typescript
// Bad: Could load thousands of documents
const allMessages = await ctx.db.query("messages").collect();
```

**Correct (use index with limit):**

```typescript
// Good: Index limits scan to relevant documents
const recentMessages = await ctx.db
  .query("messages")
  .withIndex("by_channel_creationTime", (q) => q.eq("channel", channelId))
  .order("desc")
  .take(100);
```

**Correct (use pagination for large datasets):**

```typescript
// Good: Paginate for user-facing lists
const messages = await ctx.db
  .query("messages")
  .withIndex("by_channel_creationTime", (q) => q.eq("channel", channelId))
  .order("desc")
  .paginate(paginationOpts);
```

### 1.3 Check for Redundant Indexes

**Impact: MEDIUM (saves storage and write overhead)**

Indexes like `by_foo` and `by_foo_and_bar` are usually redundant (you only need `by_foo_and_bar`). Reducing the number of indexes saves on database storage and reduces the overhead of writing to the table.

**Incorrect (redundant indexes):**

```typescript
// Bad: by_channel is redundant if by_channel_and_author exists
defineTable({
  channel: v.id("channels"),
  author: v.id("users"),
  content: v.string(),
})
  .index("by_channel", ["channel"])
  .index("by_channel_and_author", ["channel", "author"]);
```

**Correct (single composite index):**

```typescript
// Good: by_channel_and_author can serve queries on just "channel"
defineTable({
  channel: v.id("channels"),
  author: v.id("users"),
  content: v.string(),
}).index("by_channel_and_author", ["channel", "author"]);
```

**Exception:** If you need queries sorted by `foo` then `_creationTime` (not `bar`), keep both indexes since `.index("by_foo", ["foo"])` includes `_creationTime` implicitly.

### 1.4 Always Include Table Name in ctx.db Functions

**Impact: MEDIUM (type safety and future-proofing)**

Since version 1.31.0 of the `convex` NPM package, the `ctx.db` functions accept a table name as the first argument. Passing the table name adds an additional safeguard and will be required for custom ID generation in the future.

**Incorrect (no table name):**

```typescript
await ctx.db.patch(args.movieId, { title: args.title });
const movie = await ctx.db.get(args.movieId);
```

**Correct (with table name):**

```typescript
await ctx.db.patch("movies", args.movieId, { title: args.title });
const movie = await ctx.db.get("movies", args.movieId);
```

### 1.5 Don't Use Date.now() in Queries

**Impact: HIGH (cache invalidation and stale results)**

When you subscribe to a query, Convex automatically re-runs it when accessed data changes. The query is NOT re-run when `Date.now()` changes. Using `Date.now()` in a query can return stale results and causes unnecessary cache invalidation.

**Incorrect (uses Date.now() directly):**

```typescript
export const getRecentPosts = query({
  handler: async (ctx) => {
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    return await ctx.db
      .query("posts")
      .withIndex("by_createdAt", (q) => q.gt("createdAt", oneHourAgo))
      .collect();
  },
});
```

**Correct (use scheduled function to update state):**

```typescript
// Use a field updated by a scheduled function
export const getRecentPosts = query({
  handler: async (ctx) => {
    return await ctx.db
      .query("posts")
      .withIndex("by_isRecent", (q) => q.eq("isRecent", true))
      .collect();
  },
});
```

---

## 2. Security & Validation

**Impact: CRITICAL**

Public functions can be called by anyone, including malicious attackers. Argument validation and access control are essential to protect your application.

### 2.1 Use Argument Validators for All Public Functions

**Impact: CRITICAL (prevents malicious input attacks)**

Public functions can be called by anyone, including potentially malicious attackers. Argument validators (and return value validators) help ensure you're getting the traffic you expect and provide TypeScript type inference.

**Incorrect (no validation):**

```typescript
export const createUser = mutation({
  handler: async (ctx, args: { name: string; email: string }) => {
    return await ctx.db.insert("users", args);
  },
});
```

**Correct (with argument validators):**

```typescript
export const createUser = mutation({
  args: {
    name: v.string(),
    email: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("users", args);
  },
});
```

### 2.2 Use Access Control for All Public Functions

**Impact: CRITICAL (prevents unauthorized data access)**

If portions of your app should only be accessible when the user is signed in, make sure all relevant Convex functions check that `ctx.auth.getUserIdentity()` is set.

**Incorrect (no access control):**

```typescript
export const getUserSettings = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.userId);
  },
});
```

**Correct (with authentication check):**

```typescript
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

### 2.3 Only Schedule and ctx.run* Internal Functions

**Impact: HIGH (reduces attack surface of public API)**

Functions only called within Convex should be marked as internal, allowing them to relax security checks since Convex ensures internal functions can only be called within Convex.

**Incorrect (scheduling public functions):**

```typescript
await ctx.scheduler.runAfter(0, api.orders.processOrder, { orderId });
```

**Correct (using internal functions):**

```typescript
await ctx.scheduler.runAfter(0, internal.orders.processOrder, { orderId });
```

---

## 3. Actions & Side Effects

**Impact: HIGH**

Actions are powerful but have tradeoffs. They can't be automatically retried, their results aren't cached, and multiple sequential calls can cause consistency issues.

### 3.1 Use Actions Sparingly

**Impact: HIGH (actions can't be retried or cached)**

Prefer queries and mutations over actions. Since actions can have side effects, they can't be automatically retried nor their results cached. Actions should be used in limited scenarios, such as calling third-party services.

**When to use actions:**

```typescript
// Good: Action for external API calls
export const summarizePost = action({
  args: { postId: v.id("posts") },
  handler: async (ctx, args) => {
    const post = await ctx.runQuery(internal.posts.get, { id: args.postId });

    // External API call requires action
    const summary = await fetch("https://api.openai.com/v1/chat/completions", {
      // ...
    });

    await ctx.runMutation(internal.posts.updateSummary, {
      id: args.postId,
      summary: summary.choices[0].message.content,
    });
  },
});
```

### 3.2 Avoid Sequential ctx.runMutation/ctx.runQuery from Actions

**Impact: HIGH (consistency issues between transactions)**

Each `ctx.runMutation` or `ctx.runQuery` runs in its own transaction. If called separately, they may not be consistent with each other. Call a single `ctx.runQuery` or `ctx.runMutation` that handles both operations to guarantee consistency.

**Incorrect (sequential calls, inconsistent):**

```typescript
const user = await ctx.runQuery(api.users.get, { id: args.userId });
const team = await ctx.runQuery(api.teams.get, { id: args.teamId });
await ctx.runMutation(api.teams.addMember, { teamId, userId });
```

**Correct (single transaction):**

```typescript
await ctx.runMutation(internal.teams.addMemberChecked, { userId, teamId });
```

### 3.3 Use ctx.runQuery/ctx.runMutation Sparingly in Queries and Mutations

**Impact: MEDIUM (extra overhead compared to plain functions)**

While these run in the same transaction, they have extra overhead compared to plain TypeScript functions. Use helper functions instead for most cases.

**Correct (use helper functions):**

```typescript
// convex/model/posts.ts
export async function getPost(ctx: QueryCtx, id: Id<"posts">) {
  return await ctx.db.get(id);
}

// convex/posts.ts
import * as Posts from "./model/posts";

export const get = query({
  args: { postId: v.id("posts") },
  handler: async (ctx, args) => {
    return await Posts.getPost(ctx, args.postId);
  },
});
```

### 3.4 Use runAction Only for Different Runtime

**Impact: MEDIUM (avoids unnecessary function call overhead)**

Calling `runAction` has more overhead than calling a plain TypeScript function. Use `runAction` only when calling code that requires a different runtime (e.g., calling Node.js code from Convex runtime).

---

## 4. Async Patterns

**Impact: HIGH**

Proper async handling prevents silent failures and ensures reliable function execution. Always await promises and structure workflows for observability.

### 4.1 Await All Promises

**Impact: HIGH (prevents silent failures and missed errors)**

If you don't await all your promises, you may run into unexpected behavior or miss handling errors.

**Incorrect (floating promises):**

```typescript
ctx.scheduler.runAfter(0, internal.posts.notifySubscribers, { postId });
ctx.db.patch(postId, { status: "published" });
```

**Correct (all promises awaited):**

```typescript
await ctx.scheduler.runAfter(0, internal.posts.notifySubscribers, { postId });
await ctx.db.patch(postId, { status: "published" });
```

### 4.2 Record Progress Incrementally in Workflows

**Impact: MEDIUM (enables debugging, resumption, and progress tracking)**

While actions could work with thousands of records, it's better to do smaller batches of work and record progress with mutations. This makes it easy to debug issues, resume partial jobs, and report progress in your UI.

---

## 5. Code Organization

**Impact: MEDIUM**

Well-organized code with helper functions and proper TypeScript usage makes your codebase maintainable and refactoring easier.

### 5.1 Use Helper Functions to Write Shared Code

**Impact: MEDIUM (improves code organization and testability)**

Most logic should be written as plain TypeScript functions, with `query`, `mutation`, and `action` wrapper functions being thin wrappers.

```typescript
// convex/model/users.ts
export async function getAuthenticatedUser(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthenticated");
  // ...
}

// convex/users.ts
export const get = query({
  handler: async (ctx) => {
    const user = await Users.getAuthenticatedUser(ctx);
    return user;
  },
});
```

### 5.2 Structure Code with a convex/model Directory

**Impact: MEDIUM (clear separation of concerns)**

Most of your code should live in `convex/model`, with your public API containing short functions that call into the model layer.

```
convex/
  users.ts           # Public API - thin wrappers
  posts.ts
  model/
    users.ts         # Business logic
    posts.ts
    permissions.ts
```

### 5.3 Use TypeScript with Generated Types

**Impact: MEDIUM (end-to-end type safety)**

Use generated types (`Doc`, `Id`, `QueryCtx`, `MutationCtx`) for type safety across your entire stack.

```typescript
import { QueryCtx, MutationCtx } from "../_generated/server";
import { Id, Doc } from "../_generated/dataModel";

export async function getPost(
  ctx: QueryCtx,
  postId: Id<"posts">
): Promise<Doc<"posts"> | null> {
  return await ctx.db.get(postId);
}
```

---

## 6. React Integration

**Impact: MEDIUM**

Proper integration with React ensures a smooth user experience with appropriate loading states, optimistic updates, and error handling.

### 6.1 Check for undefined to Determine Loading State

**Impact: MEDIUM (proper loading UI)**

The `useQuery` hook returns `undefined` when first mounted, before data loads. Use this as a signal for loading indicators.

```tsx
function PostList() {
  const posts = useQuery(api.posts.list);

  if (posts === undefined) {
    return <LoadingSkeleton />;
  }

  if (posts.length === 0) {
    return <EmptyState message="No posts yet" />;
  }

  return posts.map((post) => <PostCard key={post._id} post={post} />);
}
```

### 6.2 Add Optimistic Updates for Snappy Interactions

**Impact: MEDIUM (instant UI feedback)**

For interactions that should feel instant, add optimistic updates so the UI updates immediately while the mutation is in flight.

```tsx
const likePost = useMutation(api.posts.like).withOptimisticUpdate(
  (localStore, args) => {
    const currentPost = localStore.getQuery(api.posts.get, {
      postId: args.postId,
    });
    if (currentPost !== undefined) {
      localStore.setQuery(
        api.posts.get,
        { postId: args.postId },
        { ...currentPost, likes: currentPost.likes + 1 }
      );
    }
  }
);
```

### 6.3 Use Error Boundaries for Convex Function Errors

**Impact: MEDIUM (graceful error handling)**

Configure error boundaries to ensure users see appropriate UI when errors occur.

```tsx
export default function App() {
  return (
    <ErrorBoundary>
      <ConvexProvider client={convex}>
        <Router />
      </ConvexProvider>
    </ErrorBoundary>
  );
}
```

---

## References

1. [https://docs.convex.dev](https://docs.convex.dev)
2. [https://stack.convex.dev](https://stack.convex.dev)
3. [https://docs.convex.dev/understanding/best-practices/best-practices](https://docs.convex.dev/understanding/best-practices/best-practices)
4. [https://docs.convex.dev/understanding/zen](https://docs.convex.dev/understanding/zen)
5. [https://github.com/get-convex/convex-helpers](https://github.com/get-convex/convex-helpers)
