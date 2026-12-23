# Contract: Device Storage (schema version 4)

Single `localStorage` key `secret-santa:v1`. The session is not here; it is an HttpOnly cookie.

```ts
interface StoredStateV4 {
  schemaVersion: 4;
  events: DeviceEvent[];         // access left from 004, until it has moved to an account
  legacy: StoredStateV2 | null;  // the 001 event, until imported or discarded
  signIn: { email: string; requestedAt: string } | null; // the code step, kept across a reload
}
```

- **Migration 3 → 4**: adds `signIn: null`. Everything else is kept.
- **After signing in**: each entry in `events` is offered to the server with `adopt`. It is removed when the
  role has moved or its token is worthless (`forbidden`, `not-found`), and kept otherwise. `not-allowed`
  keeps it too: this account cannot take the role, but another person who uses the device may.
- `signIn` is removed after signing in, after choosing another address, and is ignored after 10 minutes.
- Nothing new is ever added to `events`.
- Load results, recovery and the "not saving" warning stay as in 004.
