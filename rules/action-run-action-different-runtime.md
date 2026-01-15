---
title: Use runAction Only for Different Runtime
impact: MEDIUM
impactDescription: Avoids unnecessary function call overhead
tags: actions, runtime, node, convex-runtime
---

## Use runAction Only for Different Runtime

**Impact: MEDIUM (avoids unnecessary function call overhead)**

Calling `runAction` has more overhead than calling a plain TypeScript function. It counts as an extra function call with its own memory and CPU usage, while the parent action waits for the result. Use `runAction` only when calling code that requires a different runtime (e.g., calling Node.js code from Convex runtime).

**Incorrect (runAction for same runtime):**

```typescript
// Bad: Both run in same runtime, unnecessary overhead
export const processData = action({
  args: { data: v.string() },
  handler: async (ctx, args) => {
    // Calls another action in same runtime
    const result = await ctx.runAction(internal.helpers.transform, {
      input: args.data,
    });
    return result;
  },
});

export const transform = internalAction({
  args: { input: v.string() },
  handler: async (ctx, args) => {
    return args.input.toUpperCase();
  },
});
```

**Correct (use plain TypeScript function):**

```typescript
// convex/model/helpers.ts
export function transform(input: string): string {
  return input.toUpperCase();
}

// convex/actions.ts
import { transform } from "./model/helpers";

export const processData = action({
  args: { data: v.string() },
  handler: async (ctx, args) => {
    // Direct function call, no overhead
    const result = transform(args.data);
    return result;
  },
});
```

**When runAction IS needed (different runtimes):**

```typescript
// convex/actions.ts (Convex runtime)
"use node"; // This file uses Node.js runtime

import puppeteer from "puppeteer"; // Node.js only library

export const scrapeWithPuppeteer = internalAction({
  args: { url: v.string() },
  handler: async (ctx, args) => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    await page.goto(args.url);
    const content = await page.content();
    await browser.close();
    return content;
  },
});

// convex/scraper.ts (Convex runtime)
export const scrape = action({
  args: { url: v.string() },
  handler: async (ctx, args) => {
    // Good: runAction needed to call Node.js runtime
    const html = await ctx.runAction(internal.actions.scrapeWithPuppeteer, {
      url: args.url,
    });

    // Process in Convex runtime
    const processed = parseHtml(html);

    await ctx.runMutation(internal.pages.save, {
      url: args.url,
      content: processed,
    });
  },
});
```

**Directory structure for clarity:**

```
convex/
  node/           # Node.js runtime actions
    puppeteer.ts
    sharp.ts
  actions.ts      # Convex runtime actions
  queries.ts
  mutations.ts
```

Reference: [https://docs.convex.dev/functions/runtimes](https://docs.convex.dev/functions/runtimes)
