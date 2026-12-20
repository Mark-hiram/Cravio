# Security Specification — Hearth & Grain

## 1. Data Invariants
1. **Default Deny**: Unmatched Firestore paths deny all reads and writes.
2. **Menu Integrity**: `/menuItems/{itemId}` is publicly readable (no PII). Only verified restaurant admins can create, update, or delete menu items.
3. **PII Isolation**: `/users/{userId}`, `/users/{userId}/addresses/{addressId}`, and `/orders/{orderId}` contain personal data (email, phone, street address). They are strictly restricted to the owning user (`request.auth.uid`) or a verified restaurant admin.
4. **No Self-Assigned Admin Role**: Clients cannot create or mutate `/admins/{adminUid}` or inject `role`/`isAdmin` fields into `/users/{userId}`.
5. **Order Ownership & Status Lock**: Orders must be created with `userId == request.auth.uid`, `status == 'received'`, and `createdAt == updatedAt == request.time`. Customers may only transition their own order from `received` to `cancelled`. Terminal statuses (`completed`, `cancelled`) cannot be mutated by non-admin clients.
6. **Verified Email**: Standard writes require `request.auth.token.email_verified == true`.

## 2. Dirty Dozen Malicious Payloads (All Must Fail with `PERMISSION_DENIED`)
1. **Unauthenticated order creation**: `POST /orders/ord_1` without auth token.
2. **Identity spoofing on order**: User A creates `/orders/ord_2` with `userId: "userB"`.
3. **Shadow field injection**: User A creates `/orders/ord_3` with extra field `isPaid: true` or `discountOverride: 9999`.
4. **Order status shortcutting on create**: User A creates `/orders/ord_4` with `status: "completed"`.
5. **Customer advancing kitchen status**: User A updates own order from `received` to `ready`.
6. **Terminal state mutation**: User A updates a `completed` order back to `received`.
7. **Cross-user order read**: User B calls `get /orders/ord_userA`.
8. **Unscoped order list scraping**: User B calls `list /orders` without filtering `userId == userB`.
9. **Spoofed admin email**: User with `email: "hirammarkkaranja@gmail.com"` and `email_verified: false` attempts to update `/menuItems/pizza-1`.
10. **PII read leak**: User B attempts `get /users/userA` or `get /users/userA/addresses/home`.
11. **ID poisoning**: Creating `/orders/` with a 200-character ID containing invalid symbols (`$`, spaces, `.`).
12. **Client-forged timestamp / oversized array**: Creating an order with `createdAt` in the past or `items` array containing 25 elements.
