# Contract gaps

One file per module: `docs/contract-gaps/<module-id>.md`, owned by that module (ARCHITECTURE, rules of the road 2 and section 3.1).

Format: one line per gap.

```
- <file>:<line> — <what is missing or wrong in the contract> — <local workaround>
```

Mark the spot in the code with `// CONTRACT-GAP: <what>`. `app-integration` resolves the gaps at the end and records them in `RESOLVED.md`.
