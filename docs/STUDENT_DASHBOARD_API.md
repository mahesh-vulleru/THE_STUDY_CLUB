# Team 2 – Student Dashboard API & Demo Guide

Base path: `/api/v1/student` (requires `Authorization: Bearer <accessToken>`).  
Shared profile endpoints reused from `/api/v1/users/me`.

## Endpoints

| Feature | Method | Path | Notes |
| --- | --- | --- | --- |
| Overview | `GET` | `/api/v1/student/overview` | Membership, next booking, recent payment, attendance summary, unread count |
| Profile | `GET` / `PATCH` | `/api/v1/users/me` | Reuses shared profile API; role/email protected |
| Membership | `GET` | `/api/v1/student/membership` | Current subscription + active plans |
| Subscriptions | `GET` | `/api/v1/student/subscriptions` | Renewal history with server payment status |
| Purchase / Renew | `POST` | `/api/v1/student/subscriptions` | Server computes price/dates; forces `PENDING` |
| Spaces | `GET` | `/api/v1/student/spaces` | Active study zones |
| Availability | `GET` | `/api/v1/student/seats/availability` | Query: `spaceId`, `startTime`, `endTime` (ISO) |
| Bookings | `GET` | `/api/v1/student/bookings` | Query: `scope=upcoming\|past\|cancelled` |
| Create Booking | `POST` | `/api/v1/student/bookings` | Requires active plan; rejects overlaps & unavailable seats |
| Reschedule | `PATCH` | `/api/v1/student/bookings/:id` | Upcoming `CONFIRMED` bookings only; owner only |
| Cancel | `DELETE` | `/api/v1/student/bookings/:id` | Sets status `CANCELLED`; owner only |
| Payments | `GET` | `/api/v1/student/payments` | Own transactions only; read-only |
| Receipt | `GET` | `/api/v1/student/receipts/:id` | JSON or `?format=text` download; owner only |
| Attendance | `GET` | `/api/v1/student/attendance` | Derived from `Booking` records pending Team 3 schema sync |
| Notifications | `GET` | `/api/v1/student/notifications` | Own notifications + unread count |
| Mark Read | `PATCH` | `/api/v1/student/notifications/:id/read` | Owner only |
| Mark All Read | `PATCH` | `/api/v1/student/notifications/read-all` | Owner only |

## Security Rules Verified in Tests
- `server/tests/student-overview.test.ts` – Auth & scoping, profile role escalation blocked
- `server/tests/student-membership.test.ts` – Server-computed price, forced `PENDING`, scoping
- `server/tests/student-booking.test.ts` – Active membership check, overlap & maintenance rejection, owner check
- `server/tests/student-payments.test.ts` – Cross-student receipt isolation, no client `PAID` endpoint
- `server/tests/student-attendance-notifications.test.ts` – Scoped attendance & notification read check

## Demo Flow
1. Student signs in → views `/dashboard/student` overview cards.
2. Opens **Profile**, updates name/phone/institution.
3. Opens **Membership**, reviews plans and starts a `PENDING` renewal.
4. Opens **Book a Seat**, picks zone/date/slot, books an available seat (gets `TSC-BK-` reference).
5. Opens **Payments**, views transaction & downloads receipt.
6. Opens **Attendance & Alerts**, reviews session history & marks notification read.

## Bonus Endpoints (Features #1–#10)

| Feature | Method | Path | Notes |
| --- | --- | --- | --- |
| Events | `GET` | `/api/v1/student/events` | Lists events with live `seatsLeft` & user RSVP status |
| Event RSVP | `POST` / `DELETE` | `/api/v1/student/events/:id/rsvp` | Capacity-checked; unique per student |
| Digital Pass | `GET` | `/api/v1/student/pass` | 15-min HMAC-SHA256 signed check-in token |
| Favorite Seats | `GET` | `/api/v1/student/favorites/seats` | Saved seats scoped to owner |
| Add/Remove Favorite | `POST` / `DELETE` | `/api/v1/student/favorites/seats/:seatId` | Owner only |
| Waitlist | `GET` / `POST` / `DELETE` | `/api/v1/student/waitlist` (`/:id`) | Auto-notifies on overlapping booking cancel |
| Study Insights | `GET` | `/api/v1/student/insights` | Current/longest streak, 7-day hours, peak slot |
| Reviews | `GET` / `POST` / `DELETE` | `/api/v1/student/reviews` (`/:id`) | Forces `isApproved: false`; owner-only delete |
| Support Tickets | `GET` / `POST` | `/api/v1/student/tickets` | Linked to `paymentRef`; server sets `OPEN` |
| Close Ticket | `PATCH` | `/api/v1/student/tickets/:id/close` | Owner only |
| Auto-Renew | `PATCH` | `/api/v1/student/subscriptions/:id/auto-renew` | Owner only |
| Preferences | `GET` / `PATCH` | `/api/v1/student/preferences` | Reminders, expiry alerts, announcements, digest |
| Referral Code | `GET` | `/api/v1/student/referral` | Returns student's `TSC-REF-` share code |
| GST CSV Export | `GET` | `/api/v1/student/payments/export` | Taxable + CGST 9% + SGST 9% CSV |

## Extended Endpoints (Batch 2)

| Feature | Method | Path | Notes |
| --- | --- | --- | --- |
| Study Goals | `GET` / `PATCH` | `/api/v1/student/goals` | Daily/weekly targets + combined session hours |
| Pomodoro Log | `POST` | `/api/v1/student/pomodoro` | Logs completed focus session |
| Lockers | `GET` / `POST` | `/api/v1/student/lockers` | Reserve `L-01`–`L-20` (active membership required) |
| Release Locker | `DELETE` | `/api/v1/student/lockers/:id` | Owner only |
| Buddy Invites | `GET` | `/api/v1/student/invites` | Incoming & sent booking invites |
| Send Invite | `POST` | `/api/v1/student/bookings/:id/invite` | Host only; notifies registered peer |
| Respond Invite | `PATCH` | `/api/v1/student/invites/:id/respond` | `ACCEPTED` / `DECLINED` by invitee |
| Lost & Found | `GET` / `POST` | `/api/v1/student/lost-found` | Public board; hides reporter contact info |
| Resolve L&F | `PATCH` | `/api/v1/student/lost-found/:id/resolve` | Reporter only |
| Book Requests | `GET` / `POST` | `/api/v1/student/library/requests` | Forces `REQUESTED` status |
| Cancel Request | `DELETE` | `/api/v1/student/library/requests/:id` | Pending & owner only |
| Achievements | `GET` | `/api/v1/student/achievements` | 6 milestone badges computed server-side |
| Account Activity | `GET` | `/api/v1/student/account/activity` | `lastLoginAt` & scoped `AuditLog` entries |
