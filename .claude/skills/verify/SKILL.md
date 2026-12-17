---
name: verify
description: Run Brief's checks (lint, typecheck, unit tests, optionally production build) after changing code, and report real output. Use before claiming any change in this repo works.
---

Node is installed user-locally, so every command needs the PATH prefix:

```bash
export PATH=~/.local/node/bin:$PATH
npm run lint
npm run typecheck
npm test
npm run build
```

- Run lint, typecheck and tests after every change; run the build before handing work back.
- `npm test` uses an in-process PGlite database; no server needs to be running.
- Report failures with their output. Fix the cause; never skip, silence or loosen a check to make it pass.
- If a failure is in a file another agent owns, report it instead of editing that file.
- Stop servers you started by PID, never with `pkill -f` on a pattern that appears in the same command.
