import { mkdtemp, writeFile, rm, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPORT_SCHEMA, safePath, sha256 } from './scanner.mjs';
import { supportedRecipe, tokens, RSA_SIGNER, EC_SIGNER, PQ_SIGNER } from './recipes.mjs';
import { sourceAtReport, githubClient, parseRepository } from './sources.mjs';

export function assertReport(report) {
  if (
    report?.schema !== REPORT_SCHEMA ||
    !['github', 'local', 'example'].includes(report.source?.kind) ||
    !Array.isArray(report.findings) ||
    report.findings.length > 10000
  )
    throw new Error('Unsupported migration report.');
  for (const f of report.findings) {
    safePath(f.path);
    if (
      !/^[a-f\d]{16}$/.test(f.id) ||
      !/^[a-f\d]{64}$/.test(f.sourceHash) ||
      !Number.isInteger(f.line) ||
      f.line < 1 ||
      !['confirmed-use', 'needs-review', 'non-runtime'].includes(f.status)
    )
      throw new Error('Invalid finding evidence.');
  }
  return report;
}
function supportedRuntime(packageText) {
  let pkg;
  try {
    pkg = JSON.parse(packageText);
  } catch {
    throw new Error('A valid root package.json with a Node engine requirement is needed.');
  }
  const engine = pkg.engines?.node;
  const match = typeof engine === 'string' && /^>=(\d+)\.(\d+)(?:\.(\d+))?$/.exec(engine.trim());
  if (!match || !(+match[1] > 24 || (+match[1] === 24 && +match[2] >= 8)))
    throw new Error(
      'Automatic recipe requires an explicit root engines.node floor of >=24.8.0 or newer. Complex ranges and runtime upgrades need manual review.',
    );
  return engine;
}
function proposalCore(proposal) {
  return {
    source: proposal.source,
    path: proposal.path,
    findingId: proposal.findingId,
    beforeHash: sha256(proposal.before),
    afterHash: sha256(proposal.after),
    packageHash: sha256(proposal.packageText),
    recipe: proposal.recipe,
  };
}
export function assertProposal(proposal) {
  if (
    proposal?.schema !== 'qshift.patch-proposal.v1' ||
    proposal.recipe !== 'node-standalone-signature' ||
    !/^[a-f\d]{16}$/.test(proposal.findingId) ||
    !['github', 'local'].includes(proposal.source?.kind)
  )
    throw new Error('Unsupported patch proposal.');
  safePath(proposal.path);
  if (
    !/\.(?:m?js)$/.test(proposal.path) ||
    ![proposal.before, proposal.after, proposal.packageText].every(
      (s) => typeof s === 'string' && Buffer.byteLength(s) <= 200000,
    ) ||
    !supportedRecipe(proposal.before) ||
    proposal.after !== PQ_SIGNER
  )
    throw new Error('Proposal is outside the supported isolated-signature contract.');
  supportedRuntime(proposal.packageText);
  if (sha256(JSON.stringify(proposalCore(proposal))) !== proposal.id)
    throw new Error('Proposal fingerprint does not match its content.');
  return proposal;
}
export async function prepareProposal(report, findingId, options = {}) {
  assertReport(report);
  const finding = report.findings.find((f) => f.id === findingId);
  if (
    !finding ||
    finding.status !== 'confirmed-use' ||
    finding.recipe !== 'node-standalone-signature'
  )
    throw new Error(
      'This finding needs manual integration review; no automatic patch recipe applies.',
    );
  const before = await sourceAtReport(report, finding.path, options);
  if (sha256(before) !== finding.sourceHash || !supportedRecipe(before))
    throw new Error('Source changed or no longer matches the supported contract. Rescan.');
  const packageText = await sourceAtReport(report, 'package.json', options);
  const runtime = supportedRuntime(packageText);
  const proposal = {
    schema: 'qshift.patch-proposal.v1',
    source: report.source,
    path: finding.path,
    findingId,
    before,
    after: PQ_SIGNER,
    packageText,
    recipe: finding.recipe,
    runtime,
    scope:
      'Replace one ephemeral, isolated createSigner adapter with native ML-DSA-65. No stored keys, serialized formats, JWT, TLS, or external verifier compatibility are migrated.',
  };
  proposal.id = sha256(JSON.stringify(proposalCore(proposal)));
  return assertProposal(proposal);
}
export function unifiedDiff(proposal) {
  assertProposal(proposal);
  const before = proposal.before.replace(/\n$/, '').split('\n'),
    after = proposal.after.replace(/\n$/, '').split('\n');
  return [
    `--- a/${proposal.path}`,
    `+++ b/${proposal.path}`,
    `@@ -1,${before.length} +1,${after.length} @@`,
    ...before.map((s) => `-${s}`),
    ...after.map((s) => `+${s}`),
    '',
  ].join('\n');
}
export async function verifyProposal(proposal) {
  assertProposal(proposal);
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 24 || (major === 24 && minor < 8))
    throw new Error('Recipe checks require Node.js >=24.8.0 with native ML-DSA support.');
  const temporary = await mkdtemp(path.join(tmpdir(), 'qshift-verify-'));
  const checks = [];
  try {
    const baseline = tokens(proposal.before) === tokens(RSA_SIGNER) ? RSA_SIGNER : EC_SIGNER;
    // Only these built-in, token-matched templates are executed. Repository tests,
    // install scripts, extra statements, and model-generated code are never run.
    for (const [name, content] of [
      ['baseline', baseline],
      ['candidate', PQ_SIGNER],
    ]) {
      const filename = path.join(temporary, `${name}.mjs`);
      await writeFile(filename, content, { flag: 'wx' });
      const module = await import(pathToFileURL(filename).href);
      const signer = module.createSigner(),
        other = module.createSigner();
      for (const message of [
        Buffer.alloc(0),
        Buffer.from('Settlement: 1250 USD'),
        Buffer.from('پاکستان 🔐'),
      ]) {
        const signature = signer.sign(message);
        if (!signer.verify(message, signature))
          throw new Error(`${name}: original message did not verify.`);
        if (signer.verify(Buffer.concat([message, Buffer.from([1])]), signature))
          throw new Error(`${name}: altered message was accepted.`);
        if (other.verify(message, signature))
          throw new Error(`${name}: another key accepted the signature.`);
        const changed = Buffer.from(signature);
        changed[0] ^= 1;
        let rejected = false;
        try {
          rejected = !signer.verify(message, changed);
        } catch {
          rejected = true;
        }
        if (!rejected) throw new Error(`${name}: altered signature was accepted.`);
      }
      checks.push({
        name: `${name}: empty/ASCII/Unicode round trips; changed message/signature; wrong key`,
        status: 'passed',
      });
    }
    return {
      schema: 'qshift.patch-verification.v1',
      proposalId: proposal.id,
      verifiedAt: new Date().toISOString(),
      node: process.version,
      status: 'passed',
      checks,
      applicationTests: 'not-run',
      limitation:
        'Validates the recognized isolated signing contract only. Application reachability, stored keys, external verifiers, protocol compatibility, deployment, and side channels still require review.',
    };
  } finally {
    const resolved = await realpath(temporary);
    const tempRoot = await realpath(tmpdir());
    if (
      path.dirname(resolved) !== tempRoot ||
      !path.basename(resolved).startsWith('qshift-verify-')
    )
      throw new Error('Unexpected verification cleanup path; refusing removal.');
    await rm(resolved, { recursive: true, force: true });
  }
}
export async function publishDraftPR(
  proposal,
  approval,
  { api = githubClient(), verify = verifyProposal } = {},
) {
  assertProposal(proposal);
  if (approval !== proposal.id)
    throw new Error(
      'Review the exact diff, then pass --approve with its full proposal fingerprint. No GitHub writes made.',
    );
  if (proposal.source.kind !== 'github')
    throw new Error(
      'Draft PR creation requires a GitHub snapshot. Scan --repo, then prepare the patch again.',
    );
  const { owner, repo } = parseRepository(`${proposal.source.owner}/${proposal.source.repo}`),
    base = `/repos/${owner}/${repo}`;
  if (
    !/^[a-f\d]{40}$/.test(proposal.source.commit) ||
    typeof proposal.source.branch !== 'string' ||
    !proposal.source.branch.length
  )
    throw new Error('Invalid pinned source.');
  const metadata = await api('GET', base);
  if (!metadata.permissions?.push)
    throw new Error(
      'The GitHub token needs push access to this repository. Fork PRs are not supported in v1.',
    );
  if (metadata.default_branch !== proposal.source.branch)
    throw new Error('Default branch changed. Rescan before publishing.');
  const head = await api(
    'GET',
    `${base}/git/ref/heads/${encodeURIComponent(proposal.source.branch)}`,
  );
  if (head.object.sha !== proposal.source.commit)
    throw new Error('The base branch changed. Rescan before publishing.');
  const sourceReport = { source: proposal.source };
  const current = await sourceAtReport(sourceReport, proposal.path, { api });
  const packageText = await sourceAtReport(sourceReport, 'package.json', { api });
  if (
    sha256(current) !== sha256(proposal.before) ||
    sha256(packageText) !== sha256(proposal.packageText)
  )
    throw new Error('Pinned source does not match the proposal. No writes made.');
  const verification = await verify(proposal);
  if (verification.status !== 'passed' || verification.proposalId !== proposal.id)
    throw new Error('Verification failed. No writes made.');
  const branch = `qshift/signature-${proposal.id.slice(0, 16)}`;
  const body = `Migrate the isolated signature adapter in \`${proposal.path}\` to native ML-DSA-65. The existing ephemeral createSigner API is retained.\n\nProposal: \`${proposal.id}\`\nBase: \`${proposal.source.commit}\`\n\nValidation: original and migrated adapters passed empty, ASCII, and Unicode round trips; altered messages/signatures and wrong keys were rejected on ${verification.node}. These bounded checks were rerun before publication.\n\nApplication tests: **not run**. This draft does not establish application reachability, protocol compatibility, stored-key migration, or deployment readiness. Maintainers must review consumers, runtime requirements, and integration before merging.\n\nNo TLS/JWT/certificate formats or third-party dependencies are automatically changed.`;
  // A repeated command resumes an existing matching branch/PR, never force-pushes.
  let existing;
  try {
    existing = await api('GET', `${base}/git/ref/heads/${encodeURIComponent(branch)}`);
  } catch (error) {
    if (error.status !== 404) throw error;
  }
  if (existing) {
    const branchCommit = await api('GET', `${base}/git/commits/${existing.object.sha}`);
    if (
      branchCommit.parents?.length !== 1 ||
      branchCommit.parents[0].sha !== proposal.source.commit ||
      !branchCommit.message?.includes(`Q-Shift proposal ${proposal.id}`)
    )
      throw new Error('Existing branch has an unexpected history; it will not be reused.');
    const comparison = await api(
      'GET',
      `${base}/compare/${proposal.source.commit}...${existing.object.sha}`,
    );
    if (
      comparison.files?.length !== 1 ||
      comparison.files[0].filename !== proposal.path ||
      comparison.files[0].status !== 'modified'
    )
      throw new Error('Existing branch contains changes outside the approved proposal.');
    const content = await api(
      'GET',
      `${base}/contents/${proposal.path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`,
    );
    if (
      content.encoding !== 'base64' ||
      Buffer.from(content.content, 'base64').toString('utf8') !== proposal.after
    )
      throw new Error('Existing branch differs; it will not be overwritten.');
    const pulls = await api(
      'GET',
      `${base}/pulls?state=open&head=${encodeURIComponent(`${owner}:${branch}`)}`,
    );
    if (pulls.length) return { url: pulls[0].html_url, resumed: true, verification };
  } else {
    const commit = await api('GET', `${base}/git/commits/${proposal.source.commit}`);
    const baseTree = await api('GET', `${base}/git/trees/${commit.tree.sha}?recursive=1`);
    const original = baseTree.tree?.find((entry) => entry.path === proposal.path);
    if (!original || original.type !== 'blob' || !['100644', '100755'].includes(original.mode))
      throw new Error('Original source mode could not be established; no branch or PR created.');
    const blob = await api('POST', `${base}/git/blobs`, {
      content: proposal.after,
      encoding: 'utf-8',
    });
    const tree = await api('POST', `${base}/git/trees`, {
      base_tree: commit.tree.sha,
      tree: [{ path: proposal.path, mode: original.mode, type: 'blob', sha: blob.sha }],
    });
    const next = await api('POST', `${base}/git/commits`, {
      message: `Migrate isolated signature adapter to ML-DSA-65\n\nQ-Shift proposal ${proposal.id}`,
      tree: tree.sha,
      parents: [proposal.source.commit],
    });
    // Reject a base movement that occurred while validating/preparing the objects.
    const latest = await api(
      'GET',
      `${base}/git/ref/heads/${encodeURIComponent(proposal.source.branch)}`,
    );
    if (latest.object.sha !== proposal.source.commit)
      throw new Error('Base changed during preparation. No branch or PR was created; rescan.');
    await api('POST', `${base}/git/refs`, { ref: `refs/heads/${branch}`, sha: next.sha });
  }
  const pull = await api('POST', `${base}/pulls`, {
    title: 'Migrate isolated signing adapter to ML-DSA-65',
    body,
    head: branch,
    base: proposal.source.branch,
    draft: true,
  });
  return { url: pull.html_url, resumed: false, verification };
}
