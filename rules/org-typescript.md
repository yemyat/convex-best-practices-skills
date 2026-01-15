---
title: Use TypeScript with Generated Types
impact: MEDIUM
impactDescription: End-to-end type safety and better IDE support
tags: typescript, types, code-quality
---

## Use TypeScript with Generated Types

**Impact: MEDIUM (end-to-end type safety and better IDE support)**

Convex provides end-to-end type support when functions are written in TypeScript. Using generated types (`Doc`, `Id`, `QueryCtx`, `MutationCtx`) provides type safety across your entire stack.

**Basic type usage:**

```typescript
// convex/schema.ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    name: v.string(),
    email: v.string(),
    tokenIdentifier: v.string(),
  }).index("by_tokenIdentifier", ["tokenIdentifier"]),

  posts: defineTable({
    title: v.string(),
    content: v.string(),
    authorId: v.id("users"),
    createdAt: v.number(),
  }).index("by_author", ["authorId"]),
});
```

**Using generated types in helper functions:**

```typescript
// convex/model/posts.ts
import { QueryCtx, MutationCtx } from "../_generated/server";
import { Id, Doc } from "../_generated/dataModel";

// Function accepts typed context and returns typed document
export async function getPost(
  ctx: QueryCtx,
  postId: Id<"posts">
): Promise<Doc<"posts"> | null> {
  return await ctx.db.get(postId);
}

// Type-safe document creation
export async function createPost(
  ctx: MutationCtx,
  authorId: Id<"users">,
  data: { title: string; content: string }
): Promise<Id<"posts">> {
  return await ctx.db.insert("posts", {
    ...data,
    authorId,
    createdAt: Date.now(),
  });
}
```

**Inferring types from validators:**

```typescript
// convex/validators.ts
import { v } from "convex/values";
import { Infer } from "convex/values";

export const postValidator = v.object({
  title: v.string(),
  content: v.string(),
  tags: v.array(v.string()),
});

// Infer TypeScript type from validator
export type PostInput = Infer<typeof postValidator>;

// Use in functions
export const createPost = mutation({
  args: { post: postValidator },
  handler: async (ctx, args) => {
    // args.post is typed as PostInput
    return await ctx.db.insert("posts", {
      ...args.post,
      authorId: await getAuthenticatedUserId(ctx),
      createdAt: Date.now(),
    });
  },
});
```

**Document types without system fields:**

```typescript
import { WithoutSystemFields } from "convex/server";
import { Doc } from "./_generated/dataModel";

// Type for creating a new document (without _id and _creationTime)
type NewPost = WithoutSystemFields<Doc<"posts">>;

export async function createPost(
  ctx: MutationCtx,
  data: NewPost
): Promise<Id<"posts">> {
  return await ctx.db.insert("posts", data);
}
```

**Client-side type usage:**

```typescript
// src/components/PostCard.tsx
import { Doc, Id } from "../convex/_generated/dataModel";
import { api } from "../convex/_generated/api";
import { useQuery, useMutation } from "convex/react";

interface PostCardProps {
  postId: Id<"posts">;
}

export function PostCard({ postId }: PostCardProps) {
  // Return type is automatically inferred
  const post = useQuery(api.posts.get, { postId });

  if (post === undefined) {
    return <LoadingSkeleton />;
  }

  if (post === null) {
    return <NotFound />;
  }

  // post is typed as Doc<"posts">
  return (
    <div>
      <h2>{post.title}</h2>
      <p>{post.content}</p>
    </div>
  );
}
```

**Function return type helpers:**

```typescript
// src/types.ts
import { FunctionReturnType } from "convex/server";
import { api } from "../convex/_generated/api";

// Type alias for function return type
type PostWithAuthor = FunctionReturnType<typeof api.posts.getWithAuthor>;

// Use in components
function PostDisplay({ data }: { data: PostWithAuthor }) {
  return (
    <div>
      <h2>{data.title}</h2>
      <span>By {data.author.name}</span>
    </div>
  );
}
```

Reference: [https://docs.convex.dev/understanding/best-practices/typescript](https://docs.convex.dev/understanding/best-practices/typescript)
