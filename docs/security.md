# Security and access control

Passwords are bcrypt hashes and `passwordHash` is excluded from normal output. JWTs are verified by `requireAuth`; socket handshakes require the same token.

`assertProjectAccess(projectId, userId, minRole)` is the shared authorization gate. It validates IDs, checks project existence, requires an accepted membership, compares role rank, and logs denials. The server enforces every UI restriction: viewers cannot write, members cannot manage dependencies or membership, and only owners delete projects.

## Limitations

Tokens are in localStorage, there is no login rate limit or email verification, and the activity log does not survive owner project deletion. Bearer tokens avoid current cross-origin cookie complexity; httpOnly cookies are the preferred future option on a shared domain.
