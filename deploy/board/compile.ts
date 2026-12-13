import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

// The tests run the compiled handlers and server, as the board image does.
// Then the tests themselves are type-checked against the compiled declarations.
export default function compile() {
  const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
  for (const config of ['tsconfig.json', 'tsconfig.test.json']) {
    execFileSync(process.execPath, [tsc, '-p', join(import.meta.dirname, config)], { stdio: 'inherit' });
  }
}
