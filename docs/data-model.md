# Data model

Mongoose models live in `forge-backend/src/models/`.

- **User:** name, unique email, password hash.
- **Project:** name, description, owner.
- **Membership:** project, user, role, pending/accepted status, inviter; unique per project/user.
- **Task:** title, description, status, priority, position, assignee, due date, project, creator, dependencies.
- **Comment:** project-local sequential code, task, author snapshot, body, edit time.
- **TaskVersion:** pre-change description snapshot plus editor snapshot.
- **Activity:** append-only project audit entry.
- **Notification:** recipient, project/task, type, summary, read time.
- **Counter:** atomic project comment-code sequence.

Name and summary snapshots keep historical records readable if live data changes.
