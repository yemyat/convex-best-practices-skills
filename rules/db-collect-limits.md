---
title: Only Use .collect with Small Result Sets
impact: CRITICAL
impactDescription: Affects bandwidth and conflict detection
tags: database, performance, pagination, bandwidth
---

## Only Use .collect with Small Result Sets

**Impact: CRITICAL (bandwidth and conflict detection)**

All results returned from `.collect` count towards database bandwidth (even ones filtered out by `.filter`). If any document in the result changes, the query will re-run or the mutation will hit a conflict.

If there's a chance the number of results is large (1000+ documents), use an index to filter further, pagination, denormalization, or a different approach.

**Incorrect (loads potentially unbounded results):**

```typescript
// Bad: Could load thousands of documents
const allMessages = await ctx.db.query("messages").collect();

// Bad: Still loads all documents before filtering
const recentMessages = await ctx.db
  .query("messages")
  .filter((q) => q.gt(q.field("timestamp"), Date.now() - 86400000))
  .collect();
```

**Correct (use index with limit):**

```typescript
// Good: Index limits scan to relevant documents
const recentMessages = await ctx.db
  .query("messages")
  .withIndex("by_channel_creationTime", (q) =>
    q.eq("channel", channelId)
  )
  .order("desc")
  .take(100);
```

**Correct (use pagination for large datasets):**

```typescript
// Good: Paginate for user-facing lists
const messages = await ctx.db
  .query("messages")
  .withIndex("by_channel_creationTime", (q) =>
    q.eq("channel", channelId)
  )
  .order("desc")
  .paginate(paginationOpts);
```

**Correct (denormalize counts):**

```typescript
// Good: Store count separately instead of counting all documents
// Update this in a mutation when messages are added/removed
const channel = await ctx.db.get(channelId);
const messageCount = channel?.messageCount ?? 0;
```

Reference: [https://docs.convex.dev/database/pagination](https://docs.convex.dev/database/pagination)
