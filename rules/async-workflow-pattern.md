---
title: Record Progress Incrementally in Workflows
impact: MEDIUM
impactDescription: Enables debugging, resumption, and progress tracking
tags: actions, workflows, progress, observability
---

## Record Progress Incrementally in Workflows

**Impact: MEDIUM (enables debugging, resumption, and progress tracking)**

While actions could work with thousands of records and call dozens of APIs, it's better to do smaller batches of work and record progress with mutations. This pattern makes it easy to debug issues, resume partial jobs, and report incremental progress in your app's UI.

**Incorrect (all work in one action):**

```typescript
// Bad: No progress tracking, can't resume, hard to debug
export const processAllUsers = action({
  args: {},
  handler: async (ctx, args) => {
    const users = await ctx.runQuery(internal.users.listAll);

    for (const user of users) {
      await sendWelcomeEmail(user.email);
      await updateCRM(user);
      await syncAnalytics(user);
    }

    return { processed: users.length };
  },
});
```

**Correct (workflow pattern with progress):**

```typescript
// Good: Record progress, enable resumption, show progress in UI

// Start the workflow
export const startUserProcessing = mutation({
  args: {},
  handler: async (ctx) => {
    const jobId = await ctx.db.insert("jobs", {
      type: "processUsers",
      status: "running",
      progress: 0,
      total: 0,
      startedAt: Date.now(),
    });

    await ctx.scheduler.runAfter(0, internal.jobs.processUsersBatch, {
      jobId,
      cursor: null,
    });

    return jobId;
  },
});

// Process in batches
export const processUsersBatch = internalAction({
  args: {
    jobId: v.id("jobs"),
    cursor: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args) => {
    const batch = await ctx.runQuery(internal.users.listBatch, {
      cursor: args.cursor,
      limit: 10,
    });

    for (const user of batch.users) {
      try {
        await sendWelcomeEmail(user.email);
        await updateCRM(user);
        await syncAnalytics(user);

        // Record success for each user
        await ctx.runMutation(internal.jobs.recordProgress, {
          jobId: args.jobId,
          userId: user._id,
          status: "success",
        });
      } catch (error) {
        // Record failure, continue with others
        await ctx.runMutation(internal.jobs.recordProgress, {
          jobId: args.jobId,
          userId: user._id,
          status: "error",
          error: String(error),
        });
      }
    }

    // Continue with next batch or complete
    if (batch.cursor) {
      await ctx.scheduler.runAfter(0, internal.jobs.processUsersBatch, {
        jobId: args.jobId,
        cursor: batch.cursor,
      });
    } else {
      await ctx.runMutation(internal.jobs.complete, { jobId: args.jobId });
    }
  },
});

// Record progress mutation
export const recordProgress = internalMutation({
  args: {
    jobId: v.id("jobs"),
    userId: v.id("users"),
    status: v.string(),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job) return;

    await ctx.db.patch(args.jobId, {
      progress: job.progress + 1,
    });

    // Log individual results for debugging
    await ctx.db.insert("jobResults", {
      jobId: args.jobId,
      userId: args.userId,
      status: args.status,
      error: args.error,
      processedAt: Date.now(),
    });
  },
});

// Query for UI progress display
export const getJobProgress = query({
  args: { jobId: v.id("jobs") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.jobId);
  },
});
```

Reference: [https://docs.convex.dev/understanding/zen](https://docs.convex.dev/understanding/zen)
