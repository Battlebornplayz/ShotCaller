import { defineConfig } from 'rolldown';

// Bundles the ARC Raiders guide tests into one file Node can run (npm run test:arc).
export default defineConfig({
  input: 'tests/arc/run.ts',
  platform: 'node',
  external: [/^node:/],
  output: { file: 'out/arc-test/run.cjs', format: 'cjs' },
});
