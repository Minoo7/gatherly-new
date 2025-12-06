# Project-Specific Rules for Claude

## Full-Stack Feature Implementation

**CRITICAL: Never implement UI features without their complete backend implementation.**

### Rule
When implementing any feature that requires both frontend and backend coordination:

1. **Backend First**: Always implement the API endpoint/handler BEFORE creating UI that depends on it
2. **Verify Route Exists**: Before adding frontend code that calls an API endpoint, verify:
   - The route file exists (e.g., `/api/content/route.ts` for `/api/content`)
   - For dynamic routes (e.g., `/api/content/[id]`), the correct folder structure exists: `/api/content/[id]/route.ts`
   - The correct HTTP method handler is exported (GET, POST, PATCH, DELETE, etc.)
3. **Test End-to-End**: Verify the complete request/response cycle works before considering the feature complete
4. **No Partial Features**: Do not show buttons, forms, or any interactive UI elements that call non-existent endpoints

### Why This Rule Exists
Previously, a delete button was implemented in the UI that called `DELETE /api/content/{id}`, but the endpoint didn't exist, resulting in 404 errors and a broken user experience.

### Implementation Order
1. ✅ Create/verify the API route handler exists
2. ✅ Implement all required HTTP methods (GET, POST, PATCH, DELETE)
3. ✅ Test the endpoint works
4. ✅ Then implement the frontend UI
5. ✅ Verify the full stack integration works

### General Principle
**If a user can interact with it in the UI, the complete backend functionality must be implemented and working.**

No broken features. No 404 errors. No incomplete implementations.
