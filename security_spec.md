# Bookstore Firestore Security Specification

## 1. Data Invariants
1. **PII Isolation**: User profiles (`/users/{userId}`) contain email, phone, and address. Only the owning user (`request.auth.uid == userId`) or an administrator may read or update them.
2. **No Self-Assigned Admin**: Users cannot create their profile with `role: "admin"` or escalate their `role` field on update. Only existing verified administrators (or the bootstrapped admin email `shimhyonju@gmail.com` with `email_verified == true`) can write to `/admins/{uid}` or promote user roles.
3. **Cart & Wishlist Scoped Ownership**: `/users/{userId}/cartItems/{bookId}` and `/users/{userId}/favorites/{bookId}` require `request.auth.uid == userId` and verified email.
4. **Order Integrity & Terminal State Locking**: Orders can only be created with `status: "Pending"`, `userId == request.auth.uid`, and server timestamps (`request.time`). Non-admins cannot alter order status or modify terminal orders (`Delivered` / `Cancelled`).
5. **Catalog Protection**: Only verified administrators can create, edit, or delete books, genres, authors, and promotions. Verified customers during checkout may only decrement `stockQuantity` (strictly `0 <= new < old`) or increment review metrics (`reviewCount == old + 1`) via targeted action branches.
6. **Subcollection Parent Gate**: `/orders/{orderId}/items/{itemId}` and `/books/{bookId}/reviews/{reviewId}` verify parent existence (`exists(...)` / `existsAfter(...)`) and owner identity.

## 2. The "Dirty Dozen" Attack Payloads
1. Unauthenticated `get` on `/users/user_1` -> **PERMISSION_DENIED**
2. Cross-user `get` on `/users/other_uid` -> **PERMISSION_DENIED**
3. Self-escalation create on `/users/{uid}` with `{ role: "admin" }` -> **PERMISSION_DENIED**
4. Shadow update on `/users/{uid}` adding `{ isVerified: true }` -> **PERMISSION_DENIED**
5. Unverified email spoof trying to write `/books/book_1` (`email_verified: false`) -> **PERMISSION_DENIED**
6. Customer creating order on behalf of another user (`userId: "victim"`) -> **PERMISSION_DENIED**
7. Customer creating order directly with `status: "Delivered"` -> **PERMISSION_DENIED**
8. Customer updating their own order to `totalAmount: 1` or `status: "Confirmed"` -> **PERMISSION_DENIED**
9. Customer updating `/books/book_1` to set `price: 1` -> **PERMISSION_DENIED**
10. Customer trying to list all orders without `userId == request.auth.uid` filter -> **PERMISSION_DENIED**
11. Resource poisoning with oversized `id` (> 128 chars) or invalid characters (`../evil`) -> **PERMISSION_DENIED**
12. Fake client timestamp on order create (`createdAt: 2020-01-01`) -> **PERMISSION_DENIED**
