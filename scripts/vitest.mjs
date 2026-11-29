// Runs Vitest with the Windows drive letter in the working directory uppercased.
//
// Why: Vitest 5.1 on Windows crashes every test file with
// "Cannot read properties of undefined (reading 'config')" when the working directory starts
// with a lowercase drive letter (c:\...), which is how VS Code opens this workspace. The same
// file gets loaded once as c:\... and once as C:\..., so Node treats them as two separate modules.
// The test file then talks to a copy of Vitest's internals that was never set up.
// Uppercasing the drive letter before Vitest starts avoids the duplicate.
//
// Usage (through package.json): `npm test` -> `node scripts/vitest.mjs run`.
// Arguments pass straight through to Vitest, e.g. `npm test -- rsvpReducer`.
// Recheck when upgrading Vitest. If running `npx vitest run` from a lowercase c:\ terminal works,
// delete this file and point the scripts back at `vitest`.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Both paths need it: Vitest's own files and the test files must resolve under the same spelling.
const upperDrive = (path) => path.replace(/^[a-z]:/, (drive) => drive.toUpperCase());

const cwd = upperDrive(process.cwd());
const vitestCli = upperDrive(
  fileURLToPath(new URL("../node_modules/vitest/vitest.mjs", import.meta.url)),
);

const result = spawnSync(process.execPath, [vitestCli, ...process.argv.slice(2)], {
  cwd,
  stdio: "inherit",
});
process.exit(result.status ?? 1);
