# Sections

This file defines all sections, their ordering, impact levels, and descriptions.
The section ID (in parentheses) is the filename prefix used to group rules.

---

## 1. Database Performance (db)

**Impact:** CRITICAL
**Description:** Database queries are the foundation of Convex applications. Proper use of indexes, avoiding `.filter`, and limiting `.collect` results are essential for maintaining performance at scale.

## 2. Security & Validation (security)

**Impact:** CRITICAL
**Description:** Public functions can be called by anyone, including malicious attackers. Argument validation and access control are essential to protect your application.

## 3. Actions & Side Effects (action)

**Impact:** HIGH
**Description:** Actions are powerful but have tradeoffs. They can't be automatically retried, their results aren't cached, and multiple sequential calls can cause consistency issues.

## 4. Async Patterns (async)

**Impact:** HIGH
**Description:** Proper async handling prevents silent failures and ensures reliable function execution. Always await promises and structure workflows for observability.

## 5. Code Organization (org)

**Impact:** MEDIUM
**Description:** Well-organized code with helper functions and proper TypeScript usage makes your codebase maintainable and refactoring easier.

## 6. React Integration (react)

**Impact:** MEDIUM
**Description:** Proper integration with React ensures a smooth user experience with appropriate loading states, optimistic updates, and error handling.
