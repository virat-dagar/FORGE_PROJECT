# Known limitations

- JWTs in localStorage are exposed to injected JavaScript; there is no rate limiting or email verification.
- Presence is in memory and resets on restart; missed socket events require a reload.
- Projects and tasks are hard-deleted; there is no trash or undo. Version history covers descriptions only.
- Ordering uses buttons rather than drag and drop.
- Dashboard aggregation and filters run in the browser and are intended for small datasets.
- There are no attachments, milestones, time tracking, email delivery, structured logging, monitoring, or automated tests.
- Free hosting can sleep after inactivity.
