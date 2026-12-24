# Authentication & Authorization

- Passwords hashed with `bcryptjs` (12 salt rounds).
- Short-lived JWT Access Token + HTTP-only Cookie Refresh Token.
- Public registration is strictly locked to `STUDENT` role.
- Role-based middleware: `authenticate` and `authorize(...roles)`.
