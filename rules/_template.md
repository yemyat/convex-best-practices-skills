---
title: Rule Title Here
impact: MEDIUM
impactDescription: Optional description of impact (e.g., "prevents N+1 queries")
tags: tag1, tag2
---

## Rule Title Here

**Impact: MEDIUM (optional impact description)**

Brief explanation of the rule and why it matters. This should be clear and concise, explaining the performance or correctness implications.

**Incorrect (description of what's wrong):**

```typescript
// Bad code example here
const bad = await ctx.db.query("table").collect();
```

**Correct (description of what's right):**

```typescript
// Good code example here
const good = await ctx.db
  .query("table")
  .withIndex("by_field", (q) => q.eq("field", value))
  .collect();
```

Reference: [Link to documentation or resource](https://docs.convex.dev)
