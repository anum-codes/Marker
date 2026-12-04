# Marker Firestore Security Specification

## 1. Data Invariants
1. A learner profile at `/users/{userId}` can only be read or written when `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. Every subcollection document under `/users/{userId}/lessons/{lessonId}`, `/users/{userId}/concepts/{conceptSlug}`, and `/users/{userId}/srs_cards/{cardId}` must assert `ownerUid == request.auth.uid` and `ownerUid == userId`.
3. Path variables (`userId`, `lessonId`, `conceptSlug`, `cardId`) must match `^[a-zA-Z0-9_\-]+$` and stay `<= 128` characters.
4. All strings and arrays have explicit upper bounds; `hasAll` and `hasOnly` prevent shadow/unlisted fields.
5. `ownerUid` and `uid` are immutable on updates.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated read on `/users/alice/lessons/l1` -> DENIED.
2. Cross-user read on `/users/bob/lessons/l1` as `alice` -> DENIED.
3. Unverified email write to `/users/alice` -> DENIED.
4. Owner spoofing (`ownerUid: "bob"` inside `/users/alice/lessons/l1`) -> DENIED.
5. Shadow field injection (`{ ..., isAdmin: true }`) -> DENIED via `hasOnly`.
6. Oversized document ID (`"a".repeat(200)`) -> DENIED via `isValidId`.
7. Oversized `topic` (`"x".repeat(500)`) -> DENIED via `.size() <= 300`.
8. Unbounded `misconceptions` array (`50` items) -> DENIED via `.size() <= 20`.
9. Out-of-range mastery (`mastery: 1.8` or `-0.5`) -> DENIED via range check.
10. Mutating `ownerUid` during update -> DENIED via immutability guard.
11. Arbitrary collection write `/admin/config` -> DENIED by global catch-all deny rule.
12. Blanket list query without UID ownership (`getDocs(collection(db, "users"))`) -> DENIED.
