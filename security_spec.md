# Security Specification for StudyRoom Firestore Database

## 1. Data Invariants
1. **User Identity Invariant**: A user's profile can only be created, deleted, or mutated by the user themselves (`request.auth.uid == userId`). PII fields like `email` can only be viewed by the document's owner.
2. **Room Creation and Membership Invariant**: Clean, valid string characters must be used for Room UIDs. Any student joining must create a valid `RoomMember` subcollection record mapping back to their UID.
3. **Session Logging Invariant**: Users can only submit study sessions where the `userId` in the payload matches `request.auth.uid`. Completed sessions are immutable once created.
4. **Study Goals Invariant**: A student can only create and track goals belonging to themselves (`userId == request.auth.uid`).
5. **Notes Isolation**: Notes reside as a subcollection under a `StudyRoom` (`/rooms/{roomId}/notes/{noteId}`). They can only be read, created, or mutated by registered members of that specific room.
6. **Immutable System Audits**: Achievements and System notifications delivered to a user are read-only for the general system, except when marked as read (`read = true` for notification items can be mutated by the user). New achievements are only added directly if conditions are met, and fields like `unlockedAt` are system-timed or immutable after creation.

---

## 2. The "Dirty Dozen" Payloads (Red Team Exploit Models)

Here are 12 specific payloads representing hostile attempts to bypass auth:

### Exploit 1: Shadow Update with Ghost Field (isVerified)
*Target:* `/users/victim_user_123`
*Payload:* `{ "userId": "victim_user_123", "fullName": "Victim", "username": "victim", "email": "victim@example.com", "isAdmin": true, "createdAt": "2026-06-09T15:09:00Z" }`
*Expected:* `PERMISSION_DENIED` because the user cannot set arbitrary fields or elevate their own privileges.

### Exploit 2: Identity Spoofing (Owner Forgery)
*Target:* `/goals/forged_goal_abc`
*Payload:* `{ "goalId": "forged_goal_abc", "userId": "victim_user_123", "title": "Study 50 Hours", "targetHours": 50, "currentHours": 50, "type": "weekly", "createdAt": "2026-06-09T15:09:00Z" }`
*Expected:* `PERMISSION_DENIED` because `request.auth.uid` does not match `userId` in the payload (attacker is studying on behalf of a victim).

### Exploit 3: Room Hijacking (Creator Forgery)
*Target:* `/rooms/secure_room_xyz`
*Payload:* `{ "roomId": "secure_room_xyz", "roomName": "Victim Study Group", "subject": "Calculus", "visibility": "public", "maxParticipants": 10, "creatorId": "victim_user_123", "participantCount": 1, "createdAt": "2026-06-09T15:09:00Z" }`
*Expected:* `PERMISSION_DENIED` because creatorId must match the authenticated user's uid.

### Exploit 4: Note Extraction (Orphaned / Unauthorized Reading)
*Target:* `/rooms/private_room_999/notes/secret_blueprint`
*Payload / Action:* Unauthenticated user or non-member trying to GET`/rooms/private_room_999/notes/secret_blueprint`
*Expected:* `PERMISSION_DENIED` because the user is not a verified member of `/rooms/private_room_999/members/{userId}`.

### Exploit 5: Session Injection (Fraudulent Hours)
*Target:* `/sessions/fake_session_111`
*Payload:* `{ "sessionId": "fake_session_111", "userId": "attacker_user_456", "duration": 8640000, "subject": "Math", "createdAt": "2026-06-09T15:09:00Z" }`
*Expected:* `PERMISSION_DENIED` because focus duration exceeds reasonable hourly bounds or utilizes client-forged timestamps instead of `request.time`.

### Exploit 6: State Shortcutting (Premature Goal Completion)
*Target:* `/goals/attacker_goal_789`
*Payload (Update):* `{ "currentHours": 1000 }` (where target was 10)
*Expected:* `PERMISSION_DENIED` if validation fails to verify standard progression constraints or allows unauthorized updates to goal targets without proper session checks.

### Exploit 7: Resource Poisoning (Denial of Wallet ID Injection)
*Target:* `/rooms/` + *1.5KB long messy string of junk characters*
*Payload:* `{ "roomId": "..." , "roomName": "Spam Room" }`
*Expected:* `PERMISSION_DENIED` due to exact string length limit (`isValidId()` enforcing ID limits <= 128 characters).

### Exploit 8: Unverified Email Hijacking (Email Spoofing)
*Target:* Any write operation
*Auth Token:* `{ "email": "admin@studyroom.com", "email_verified": false }`
*Expected:* `PERMISSION_DENIED` because `request.auth.token.email_verified` must be `true` for standard authenticated mutations.

### Exploit 9: PII Blanket Scan (Harvesting all Student Emails)
*Target:* Collection query GET `/users`
*Query:* Blanket query without filters.
*Expected:* `PERMISSION_DENIED` because security rules prohibit listing users without restricting results or limit read access to public user details, requiring PII like emails to be restricted to the owner document.

### Exploit 10: Notification Forgery (Phishing Alert Insertion)
*Target:* `/users/victim_user_123/notifications/attacker_alert_5`
*Payload:* `{ "notificationId": "attacker_alert_5", "userId": "victim_user_123", "title": "IMPORTANT: Log in again", "message": "Click here to verify password", "type": "system", "read": false, "createdAt": "2026-06-09T15:09:00Z" }`
*Expected:* `PERMISSION_DENIED` because users can only create notifications for themselves, or notification tables are read-only-for-owner at creation, letting only authorized servers write notification triggers.

### Exploit 11: Note Alteration (Vandals wiping room contents)
*Target:* `/rooms/target_room_999/notes/shared_notes_555`
*Payload:* `{ "content": "" }` by non-member of the room.
*Expected:* `PERMISSION_DENIED` because write operations inside a room's notes are limited to verified members of that room.

### Exploit 12: Achievement Injection (Faking Badge Awards)
*Target:* `/users/attacker_user_456/achievements/badge_50_hours`
*Payload:* `{ "achievementId": "badge_50_hours", "title": "50 Hours Studied", "description": "Studied for 50 hours of pure work", "unlockedAt": "2026-06-09T15:09:00Z" }`
*Expected:* `PERMISSION_DENIED` because achievements are locked, or can only be added when the user has actual corresponding session data. Note: Achievements are generated client-side based on actual sessions, or if stored in the database, writing requires strict validations reflecting actual progress.

---

## 3. Test Runner Design
Any test script or security checks must assert that executing these "Dirty Dozen" payloads results in an explicit:
```ts
expect(permissionDenied(db.doc('...').set(payload))).toBe(true);
```
