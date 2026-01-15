---
title: Use Error Boundaries for Convex Function Errors
impact: MEDIUM
impactDescription: Graceful error handling improves user experience
tags: react, error-handling, error-boundaries, ui
---

## Use Error Boundaries for Convex Function Errors

**Impact: MEDIUM (graceful error handling improves user experience)**

Convex functions will inevitably have bugs and hit exceptions. Configure error boundaries and exception handling services to ensure users see appropriate UI and you're notified of issues.

**Basic error boundary setup:**

```tsx
// src/components/ErrorBoundary.tsx
import { Component, ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Log to error tracking service
    console.error("Caught error:", error, errorInfo);
    // reportToErrorService(error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? (
        <div className="error-container">
          <h2>Something went wrong</h2>
          <p>{this.state.error?.message}</p>
          <button onClick={() => this.setState({ hasError: false })}>
            Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
```

**Wrap your app with error boundary:**

```tsx
// src/App.tsx
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { ErrorBoundary } from "./components/ErrorBoundary";

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL);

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

**Feature-level error boundaries:**

```tsx
// Good: Isolate errors to specific features
function Dashboard() {
  return (
    <div className="dashboard">
      <ErrorBoundary fallback={<HeaderError />}>
        <Header />
      </ErrorBoundary>

      <ErrorBoundary fallback={<PostListError />}>
        <PostList />
      </ErrorBoundary>

      <ErrorBoundary fallback={<SidebarError />}>
        <Sidebar />
      </ErrorBoundary>
    </div>
  );
}
```

**Handle mutation errors explicitly:**

```tsx
function CreatePostForm() {
  const [error, setError] = useState<string | null>(null);
  const createPost = useMutation(api.posts.create);

  const handleSubmit = async (data: FormData) => {
    setError(null);
    try {
      await createPost({
        title: data.get("title") as string,
        content: data.get("content") as string,
      });
    } catch (e) {
      // Handle specific error cases
      if (e instanceof ConvexError) {
        setError(e.data as string);
      } else {
        setError("Failed to create post. Please try again.");
        // Report unexpected errors
        reportToErrorService(e);
      }
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {error && <div className="error">{error}</div>}
      {/* form fields */}
    </form>
  );
}
```

**Custom error types in Convex:**

```typescript
// convex/posts.ts
import { ConvexError } from "convex/values";

export const create = mutation({
  args: { title: v.string(), content: v.string() },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);

    if (args.title.length < 3) {
      throw new ConvexError("Title must be at least 3 characters");
    }

    if (args.content.length > 10000) {
      throw new ConvexError("Content exceeds maximum length");
    }

    return await ctx.db.insert("posts", {
      ...args,
      authorId: user._id,
      createdAt: Date.now(),
    });
  },
});
```

Reference: [https://docs.convex.dev/functions/error-handling/error-handling](https://docs.convex.dev/functions/error-handling/error-handling)
