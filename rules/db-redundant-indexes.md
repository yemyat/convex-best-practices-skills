---
title: Check for Redundant Indexes
impact: MEDIUM
impactDescription: Saves storage and write overhead
tags: database, indexes, schema, optimization
---

## Check for Redundant Indexes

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

// Query by channel only still works:
await ctx.db
  .query("messages")
  .withIndex("by_channel_and_author", (q) => q.eq("channel", channelId))
  .collect();
```

**Exception:** `.index("by_foo", ["foo"])` is really an index on `foo` and `_creationTime`, while `.index("by_foo_and_bar", ["foo", "bar"])` is on `foo`, `bar`, and `_creationTime`. If you need queries sorted by `foo` then `_creationTime` (not `bar`), keep both indexes.

```typescript
// Need both if you want messages sorted by _creationTime within channel
defineTable({
  channel: v.id("channels"),
  author: v.id("users"),
  content: v.string(),
})
  .index("by_channel", ["channel"]) // For: most recent messages in channel
  .index("by_channel_and_author", ["channel", "author"]); // For: messages by author in channel
```

Reference: [https://docs.convex.dev/database/reading-data/indexes/indexes](https://docs.convex.dev/database/reading-data/indexes/indexes)
