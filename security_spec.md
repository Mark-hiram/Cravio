# Security Specification — Cravio (Nyeri County Marketplace)

## 1. Data Invariants
1. **Default Deny**: Unmatched Firestore paths deny all reads and writes.
2. **Restaurant Directory & Logins Integrity**: `/hotels/{hotelId}` is publicly readable (zero PII). Only the verified system admin can create, update all fields, deactivate, or delete restaurants. Hotels cannot self-register and can only receive manager logins through `/hotelStaff/{staffEmail}` documents created by the system admin. Active assigned hotel managers may update only their own hotel's operating details (`description`, `hours`, `deliveryMinutes`, `pickupMinutes`) and M-Pesa Paybill/Till fields (`mpesaType`, `mpesaNumber`, `mpesaAccount`, `mpesaName`).
3. **Menu Integrity**: `/menuItems/{itemId}` is publicly readable (no PII). Only verified system admins or the active assigned hotel manager for that `hotelId` can create, update, or delete menu items.
4. **PII Isolation**: `/users/{userId}`, `/users/{userId}/addresses/{addressId}`, `/users/{userId}/favorites/{dishId}`, and `/orders/{orderId}` contain personal data (email, phone, street address). They are strictly restricted to the owning user (`request.auth.uid`), the assigned hotel manager (for orders matching their `hotelId`), or a verified system admin.
5. **Single System Admin & No Self-Assigned Privileges**: Only one verified system admin (`hirammarkkaranja@gmail.com`) is permitted. Clients cannot read or write `/admins/{adminUid}`, create/mutate `/hotelStaff/{staffEmail}`, or inject `role`/`isAdmin` fields into `/users/{userId}`.
6. **Review Competitor Isolation**: Customers, guests, and system admins can view reviews across all restaurants; active hotel staff accounts can read only reviews belonging to their own `hotelId`.
7. **Order Ownership & Status Lock**: Orders must be created with `userId == request.auth.uid`, `status == 'received'`, and `createdAt == updatedAt == request.time`. Customers may only transition their own order from `received` to `cancelled`. Terminal statuses (`completed`, `cancelled`) cannot be mutated.
8. **Promotions Integrity & Verified Redemption**: `/promotions/{promoId}` is publicly readable; only verified system admins can create, update, or delete offers. Discount percentages are capped at 80%. When an order applies a `promoCode`, `firestore.rules` verifies the promotion exists, is active, meets `minOrderCents`, matches `hotelId` if scoped, and caps `discountCents` to the true computed discount.
9. **Manual Payment Verification**: Orders always start with `paymentStatus == 'pending'` (if provided). Customers may only attach their alphanumeric M-Pesa confirmation code (`paymentRef`) to their own non-cancelled order. Only the assigned hotel manager or the single verified system admin may toggle `paymentStatus` between `pending` and `paid`.
10. **Verified Email**: Standard writes require `request.auth.token.email_verified == true`.
11. **Support Ticket Isolation**: `/supportTickets/{ticketId}` is readable only by the owning customer or the single verified system admin. Customers may only create `open` tickets without an `adminReply`; only the system admin may update ticket `status` or post `adminReply`. Hard deletes are disabled.

## 2. Malicious Payloads (All Must Fail with `PERMISSION_DENIED`)
1. **Unauthenticated order creation**: `POST /orders/ord_1` without auth token.
2. **Identity spoofing on order**: User A creates `/orders/ord_2` with `userId: "userB"`.
3. **Shadow field injection**: User A creates `/orders/ord_3` with extra field `isPaid: true` or `discountOverride: 9999`.
4. **Order status shortcutting on create**: User A creates `/orders/ord_4` with `status: "completed"`.
5. **Customer advancing kitchen status**: User A updates own order from `received` to `ready`.
6. **Terminal state mutation**: User A updates a `completed` order back to `received`.
7. **Cross-user order read**: User B calls `get /orders/ord_userA`.
8. **Unscoped order list scraping**: User B calls `list /orders` without filtering `userId == userB`.
9. **Spoofed admin email**: User with `email: "hirammarkkaranja@gmail.com"` and `email_verified: false` attempts to update `/menuItems/item-1`.
10. **PII read leak**: User B attempts `get /users/userA` or `get /users/userA/addresses/home`.
11. **ID poisoning**: Creating `/orders/` with a 200-character ID containing invalid symbols (`$`, spaces, `.`).
12. **Client-forged timestamp / oversized array**: Creating an order with `createdAt` in the past or `items` array containing 25 elements.
13. **Cross-hotel tampering**: Hotel Manager A attempts to edit Hotel B's M-Pesa Paybill/Till number or `deliveryFeeCents`.
14. **Self-assigned promotion**: Customer or hotel manager attempts to create `/promotions/free-food`.
