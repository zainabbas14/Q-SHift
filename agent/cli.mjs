#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { analyzeFiles } from './scanner.mjs';
import { localSnapshot, githubSnapshot } from './sources.mjs';
import { selectTriage, triageWithAI } from './triage.mjs';
import {
  assertReport,
  prepareProposal,
  unifiedDiff,
  verifyProposal,
  publishDraftPR,
} from './proposals.mjs';

const help = `Q-Shift migration agent (JS/TS v1)

node agent/cli.mjs scan --root . --out .qshift/report.json
node agent/cli.mjs scan --repo https://github.com/OWNER/REPO --out .qshift/report.json
node agent/cli.mjs scan --repo OWNER/REPO --ai --model MODEL --out .qshift/report.json
node agent/cli.mjs scan --repo OWNER/REPO --ai --ai-provider claude --out .qshift/report.json
node agent/cli.mjs plan --report .qshift/report.json --out .qshift/plan.json
node agent/cli.mjs patch --report .qshift/report.json --finding FINDING_ID --out .qshift/proposal.json [--root CHECKOUT]
node agent/cli.mjs verify --proposal .qshift/proposal.json --out .qshift/verification.json
node agent/cli.mjs pr --proposal .qshift/proposal.json --approve EXACT_PROPOSAL_SHA256

Scan/plan/patch/verify make no GitHub writes. --ai sends finding excerpts to the chosen
provider. OpenAI is the default and requires OPENAI_API_KEY plus a compatible model.
Claude uses Claude Code with a local Claude subscription sign-in. Redaction is best-effort.
pr requires GITHUB_TOKEN with repository contents + pull request write permissions,
push access, a pinned unchanged base, an exact approval hash, and fresh verification.
Native recipe verification requires Node >=24.8.0. No repository tests or scripts run.
`;

async function readJSON(filename) {
  if (!filename) throw new Error('Required JSON file argument is missing.');
  const data = await readFile(filename);
  if (data.length > 4_000_000) throw new Error('JSON input exceeds 4 MB.');
  return JSON.parse(data.toString('utf8'));
}
async function output(filename, value) {
  if (!filename) throw new Error('--out is required.');
  await mkdir(path.dirname(path.resolve(filename)), { recursive: true });
  await writeFile(filename, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  console.log(`Saved ${filename}`);
}
async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    strict: true,
    options: {
      root: { type: 'string' },
      repo: { type: 'string' },
      out: { type: 'string' },
      report: { type: 'string' },
      finding: { type: 'string' },
      proposal: { type: 'string' },
      approve: { type: 'string' },
      ai: { type: 'boolean' },
      'ai-provider': { type: 'string' },
      model: { type: 'string' },
      limit: { type: 'string' },
      help: { type: 'boolean' },
    },
  });
  const command = positionals[0];
  if (values.help || !command) return console.log(help);
  if (positionals.length !== 1) throw new Error('Unexpected positional arguments. See --help.');
  if (command === 'scan') {
    if (Boolean(values.root) === Boolean(values.repo))
      throw new Error('Choose exactly one of --root or --repo.');
    if (!values.out) throw new Error('--out is required before scanning.');
    if (values['ai-provider'] !== undefined && !values.ai)
      throw new Error('--ai-provider requires --ai.');
    const ai = values.ai ? selectTriage(values['ai-provider'], values.model) : null;
    const options = values.limit ? { limit: Number(values.limit) } : {};
    const snapshot = values.repo
      ? await githubSnapshot(values.repo, options)
      : await localSnapshot(values.root, options);
    let report = analyzeFiles(snapshot.files, snapshot.source, snapshot.coverage);
    if (ai) {
      console.log(
        `AI triage requested. Finding excerpts go to ${ai.provider === 'claude' ? 'Anthropic via Claude Code' : 'OpenAI'} after best-effort redaction.`,
      );
      try {
        report = await triageWithAI(report, ai);
      } catch (error) {
        await output(values.out, {
          ...report,
          ai: { status: 'failed', provider: ai.provider, model: ai.model },
        });
        throw error;
      }
    }
    await output(values.out, report);
    console.log(
      `${report.counts['confirmed-use']} bound API uses; ${report.counts['needs-review']} unresolved/inventory; ${report.counts['non-runtime']} non-runtime. Coverage ${report.coverage.truncated ? 'PARTIAL' : 'within stated scope'}.`,
    );
  } else if (command === 'plan') {
    const report = assertReport(await readJSON(values.report));
    await output(values.out, {
      schema: 'qshift.migration-plan.v1',
      source: report.source,
      actions: report.findings.map((f) => ({
        id: f.id,
        path: f.path,
        algorithm: f.algorithm,
        role: f.role,
        status: f.status,
        recommendation: f.remediation,
        recipeCandidate: f.recipe,
        aiAssessment: f.ai ?? null,
      })),
      limitation: 'A plan is not a validated patch or an application security assessment.',
    });
  } else if (command === 'patch') {
    if (!values.out || !values.finding) throw new Error('--finding and --out are required.');
    const proposal = await prepareProposal(await readJSON(values.report), values.finding, {
      root: values.root,
    });
    await output(values.out, proposal);
    await writeFile(`${values.out}.patch`, unifiedDiff(proposal), { mode: 0o600 });
    console.log(`Review ${values.out}.patch\nProposal fingerprint: ${proposal.id}`);
  } else if (command === 'verify') {
    const verification = await verifyProposal(await readJSON(values.proposal));
    await output(values.out, verification);
    console.log('Bounded recipe checks passed. Application tests were not run.');
  } else if (command === 'pr') {
    if (!process.env.GITHUB_TOKEN)
      throw new Error('pr requires GITHUB_TOKEN. Tokens are never stored by Q-Shift.');
    const result = await publishDraftPR(await readJSON(values.proposal), values.approve);
    console.log(`Draft pull request: ${result.url}`);
  } else throw new Error(`Unknown command: ${command}`);
}
main().catch((error) => {
  console.error(`Q-Shift: ${error.message}`);
  process.exitCode = 1;
});
