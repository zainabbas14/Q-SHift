import { writeFile } from 'node:fs/promises';
import { localSnapshot } from './sources.mjs';
import { analyzeFiles } from './scanner.mjs';

const snapshot = await localSnapshot('examples/migration-target');
const report = analyzeFiles(
  snapshot.files,
  { kind: 'example', label: 'Bundled migration fixture · not a real repository audit' },
  snapshot.coverage,
);
await writeFile('public/migration-example.json', JSON.stringify(report, null, 2) + '\n');
console.log(
  `Generated example report with ${report.findings.length} findings from actual fixture analysis.`,
);
