# Blox Security Specification (Phase 0 TDD)

## 1. Data Invariants
- Every `/users/{userId}` document is owned strictly by `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
- No user can read, list, create, update, or delete another user's account document or `customGames` subcollection.
- `uid` on `/users/{userId}` and `ownerId` on `/users/{userId}/customGames/{gameId}` are immutable and must equal `request.auth.uid`.
- All timestamps (`createdAt`, `updatedAt`) must match server `request.time`.
- Every string and list is strictly bounded (`ownedItems.size() <= 120`, `savedFriends.size() <= 50`, `displayName.size() <= 18`, `username.size() <= 20`, custom clothing PNGs <= 16000 chars).
- Shadow/ghost fields are forbidden via `hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. Dirty Dozen Attack Payloads (All Must Yield `PERMISSION_DENIED`)
1. Unauthenticated read of `/users/alice`.
2. Unverified email (`email_verified: false`) create on `/users/alice`.
3. Cross-user read: `bob` attempting `get` on `/users/alice`.
4. Blanket list query on `/users` collection.
5. Identity spoof on create: `bob` creating `/users/bob` with `uid: "alice"`.
6. Shadow/ghost field on create: adding `isAdmin: true` to `/users/alice`.
7. Client-forged timestamp on create: `createdAt: "2099-01-01T00:00:00Z"` instead of `request.time`.
8. Oversized `nbucks` manipulation: `nbucks: 99999999`.
9. Unbounded `ownedItems` array (`size() == 500`).
10. ID poisoning on `customGames` create (`gameId: "a/../b$!"`).
11. Cross-user `customGames` write: `bob` creating `/users/alice/customGames/g1`.
12. Mutating immutable `ownerId` or `createdAt` during `customGames` update.
