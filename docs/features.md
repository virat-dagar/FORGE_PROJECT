# Features

## Accounts and roles

Accounts use bcrypt-hashed passwords and seven-day JWTs. Roles are VIEWER, MEMBER, ADMIN, and OWNER. Pending invitations require acceptance before access is granted.

## Work management

Projects contain live task boards with title, description, status, priority, assignee, due date, dependencies, and column position. Tasks can be filtered, ordered with arrows, commented on, and deleted with unlink/cascade handling for dependents.

Dependencies reject cycles and block IN PROGRESS/DONE until prerequisites finish. Description edits have restorable history.

## Collaboration

Activity is append-only, project presence shows active viewers, and notifications cover assignments, status changes, comments, and invitations. The UI includes light/dark themes, dashboard summaries, sidebar routing, search, and filters.
