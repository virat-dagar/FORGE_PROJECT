# Decisions log

- **Bearer JWTs over cookies:** supports separate frontend/backend origins; trade-off is documented XSS exposure.
- **One authorization check:** `assertProjectAccess` prevents role rules drifting across routes and socket joins.
- **Pending invitations:** access requires invitee consent.
- **Server-enforced dependencies:** UI restrictions can be bypassed; cycle and blocker validation cannot.
- **In-memory presence:** transient, cheap, and tab-counted for this single-instance demo.
- **Server events instead of optimistic updates:** all windows reflect persisted state.
- **Hard deletes:** simple and small database, with the deliberate loss of deleted audit history.
- **Client-side dashboard/filtering:** appropriate for current data volume; server aggregation is the growth path.
- **CSS variables for themes:** one token set controls light and dark presentation.
