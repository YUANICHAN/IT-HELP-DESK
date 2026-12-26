# Employee directory and profiles

Administrators open employee profiles at `/admin/employees/:id`. The directory's
row menu and profile header share the edit, password reset, and permission dialogs.
Existing account-management authorization and password-reset rules apply.

The profile reads use authenticated administrator endpoints. Each target and
record is scoped to the acting administrator's organization:

- `GET /api/v1/admin/users/:id` returns profile information, active department
  options, grants, open ticket counts, and current asset-assignment counts.
- `GET /api/v1/admin/users/:id/tickets` returns requested tickets, plus assigned
  tickets for technicians and administrators. Self-assigned requests appear once.
- `GET /api/v1/admin/users/:id/assets` returns current custody, excluding returns.
- `GET /api/v1/admin/users/:id/activity` returns account and permission changes,
  the employee's actions, and actions on related tickets, newest first.

The three tab endpoints accept `page` and `limit` (default 20, maximum 100).
They return `pagination` with `page`, `pageSize`, `totalItems`, and `totalPages`.

Profile record links open read-only administrative views at `/admin/tickets/:id`
and `/admin/assets/:id`, backed by `GET /api/v1/admin/records/:kind/:recordId`.
These expose record metadata and retain the existing operational authorization
boundary. They do not expose private conversations, remote-support identifiers,
password hashes, or session secrets.

Employee data uses the existing private `admin` React Query key family. Account
and permission changes invalidate the directory, profiles, and active tab data.
