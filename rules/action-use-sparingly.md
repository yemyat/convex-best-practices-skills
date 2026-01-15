---
title: Use Actions Sparingly
impact: HIGH
impactDescription: Actions can't be retried or cached
tags: actions, architecture, performance
---

## Use Actions Sparingly

**Impact: HIGH (actions can't be retried or cached)**

Prefer queries and mutations over actions. Since actions can have side effects, they can't be automatically retried nor their results cached. Actions should be used in limited scenarios, such as calling third-party services.

**Incorrect (using action where mutation suffices):**

```typescript
// Bad: Using action for database-only work
export const createPost = action({
  args: { title: v.string(), content: v.string() },
  handler: async (ctx, args) => {
    return await ctx.runMutation(internal.posts.insert, args);
  },
});
```

**Correct (use mutation directly):**

```typescript
// Good: Mutation for database work
export const createPost = mutation({
  args: { title: v.string(), content: v.string() },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    return await ctx.db.insert("posts", {
      ...args,
      authorId: user._id,
      createdAt: Date.now(),
    });
  },
});
```

**When to use actions:**

```typescript
// Good: Action for external API calls
export const summarizePost = action({
  args: { postId: v.id("posts") },
  handler: async (ctx, args) => {
    const post = await ctx.runQuery(internal.posts.get, { id: args.postId });
    if (!post) throw new Error("Post not found");

    // External API call requires action
    const summary = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: "gpt-4",
        messages: [{ role: "user", content: `Summarize: ${post.content}` }],
      }),
    }).then((r) => r.json());

    await ctx.runMutation(internal.posts.updateSummary, {
      id: args.postId,
      summary: summary.choices[0].message.content,
    });
  },
});
```

**Best practice: trigger actions via mutations:**

```typescript
// Good: Mutation creates record and schedules action
export const requestSummary = mutation({
  args: { postId: v.id("posts") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.postId, { summaryStatus: "pending" });
    await ctx.scheduler.runAfter(0, internal.posts.summarize, {
      postId: args.postId,
    });
  },
});
```

Reference: [https://docs.convex.dev/understanding/zen](https://docs.convex.dev/understanding/zen)
