# API reference

Base URL: `/api`. Protected endpoints require `Authorization: Bearer <token>`. Errors use `{ "message": "..." }`.

## Public/auth

- `GET /health`
- `POST /auth/register` `{ name, email, password }`
- `POST /auth/login` `{ email, password }`
- `GET /auth/me`

## Projects and membership

- `POST`, `GET /projects`; `GET`, `DELETE /projects/:id`
- `GET /projects/:id/members`; `POST /projects/:id/members`; `DELETE /projects/:id/members/:userId`
- `GET /projects/invites`; `POST /projects/invites/:id`
- `GET /projects/:id/activity`

## Tasks and comments

- `POST`, `GET /projects/:projectId/tasks`
- `PATCH`, `DELETE /tasks/:taskId`
- `POST /tasks/:taskId/move`
- `GET /tasks/:taskId/dependents`
- `GET /tasks/:taskId/versions`; `POST /tasks/:taskId/versions/:versionId/restore`
- `GET`, `POST /tasks/:taskId/comments`; `PATCH /comments/:commentId`

## Notifications

- `GET /notifications`
- `PATCH /notifications/:id/read`
- `POST /notifications/read-all`

## Socket.IO

Connect with `auth: { token }`. Clients emit `project:join` and `project:leave`. Project rooms receive `TASK_CREATED`, `TASK_UPDATED`, `TASK_DELETED`, `COMMENT_CREATED`, `COMMENT_UPDATED`, `ACTIVITY_CREATED`, and `PRESENCE_UPDATED`. User rooms receive `NOTIFICATION_CREATED`.
