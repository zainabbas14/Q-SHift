# Q-Shift migration agent v1

Q-Shift now includes a local JavaScript/TypeScript migration agent and a web report
viewer alongside the original learning labs. The workflow is:

```text
Pinned source → AST evidence → optional AI assessment → migration plan
                         → supported patch → real contract checks → approved draft PR
```

The agent finds **uses and migration candidates**, not automatically validated
present-day vulnerabilities. It never claims that every RSA/ECDSA occurrence is
reachable, exploitable, or safe to replace. It gives evidence a maintainer can
review and makes a real, bounded patch where its assumptions can be checked.

## Start locally

Use Node.js **24.8.0 or newer**. Native ML-DSA verification depends on the Node
runtime's crypto support. From a clone of Q-Shift:

```sh
npm ci
npm run agent -- scan --root examples/migration-target --out .qshift/report.json
```

Open the web app's **Migration agent** view and import `.qshift/report.json`, or
select **Explore analyzed example** to view an actual report generated from the
bundled fixtures. Importing a file does not upload its contents to a server.
The example is labeled as fixture evidence, rather than a real repository audit.

Scan a GitHub repository's default branch instead:

```sh
npm run agent -- scan --repo https://github.com/OWNER/REPO --out .qshift/report.json
```

This resolves the default branch to a commit SHA and reads supported source blobs
at that immutable snapshot. It does not clone, install, execute, or modify the
target. A public scan can run without authentication, subject to GitHub's rate
limits. Set `GITHUB_TOKEN` locally for private repositories or additional API
quota. Scanning needs repository contents read access. Credentials never belong
in a repository URL or the static dashboard.

## What is analyzed

The scanner uses the TypeScript compiler API to parse JS, JSX, TS, and TSX and
resolve local import bindings. Implemented rules cover:

- Node `crypto`/`node:crypto` asymmetric key generation, including aliased named
  imports, namespaces, and ordinary CommonJS destructuring.
- ECDH and finite-field Diffie–Hellman construction APIs.
- Web Crypto asymmetric key generation/import with directly specified algorithms
  or locally resolved constant strings.
- Selected bound `jsonwebtoken` calls with explicit RSA/ECDSA algorithm options.
- Selected crypto package declarations as dependency inventory, not proven use.

Comments, ordinary strings, shadowed import names, and lookalike functions from
other packages are not treated as bound crypto calls. Dynamic algorithms remain
review items. A mutable algorithm object is not assumed to retain its initial
property values. Nested manifest dependencies are inventories; transitive packages
are not expanded.

Findings carry paths, lines, snippets, source hashes, role, rule ID, static status,
and remediation direction:

| Status         | Meaning                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Bound API use  | A supported crypto API call was identified with a static algorithm. Execution and consumers may still need review.       |
| Needs context  | A dynamic value, dependency, or incomplete interpretation needs more evidence.                                           |
| Test / example | The path matches a test/example/fixture convention. This is a path heuristic, not proof that the code is never deployed. |

The scanner does not implement whole-program reachability or interprocedural
data-flow. It can miss wrappers, re-exports, computed property access, dependency
internals, non-JS languages, binaries, certificates, and dynamically constructed
algorithms. It is not a complete cryptographic inventory or compliance assessment.

## Coverage and limits

Remote scans default to 40 supported files and accept `--limit` from 1 to 200.
Local scans default to 500 and accept limits up to 5,000. Source files are capped
at 200 KB. Remote API responses and local directory traversal are bounded.

Ignored paths include Git metadata, dependencies, build outputs, `.qshift`,
environment files, and common key-file extensions. Symlinks are not followed.
Skipped files, parsing failures, GitHub tree truncation, and file caps are reported.
An empty result means no matching rule evidence within that scope, not readiness.

## Optional AI assessment

Static analysis works without AI credentials. Choose Claude Code with a Claude subscription, or use the OpenAI API.

### Claude Pro through Claude Code

Install or update the [official Claude Code CLI](https://code.claude.com/docs/en/setup).
Run `claude auth login` and select your Claude subscription, then check
`claude auth status` for `"authMethod": "claude.ai"`. From your Q-Shift checkout, try the public example:

```sh
npm run agent -- scan --root examples/migration-target --ai --ai-provider claude --out .qshift/report.json
```

Use `--repo OWNER/REPO` in place of `--root examples/migration-target` to scan a
GitHub repository. Claude Code chooses its default model unless you pass
`--model` with an available model or alias.

Q-Shift uses your saved Claude Code sign-in and requires Claude Code 2.1.248
or newer for restricted mode. The integration checks for subscription authentication,
invokes Claude Code with its tools disabled, and reads the structured result. Your
Claude plan’s limits and usage-credit settings apply. See
[Anthropic's guidance on subscription usage](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan).

### OpenAI API

OpenAI is the default for `--ai` and can also be selected with `--ai-provider openai`.
Set these environment variables in your terminal:

```powershell
$env:OPENAI_API_KEY = "YOUR_API_KEY"
$env:OPENAI_MODEL = "YOUR_MODEL_SUPPORTING_RESPONSES_STRUCTURED_OUTPUTS"
npm run agent -- scan --repo OWNER/REPO --ai --out .qshift/report.json
```

`--model` can override `OPENAI_MODEL`. AI requests require `--ai`.
The integration uses the OpenAI Responses API with a strict output schema,
`store: false`, no tools, an output-token cap, and a maximum of 50 findings.

**Data disclosure:** AI mode sends finding paths, roles, reasons, and nearby source
excerpts to the selected provider. Common credential literals and private-key blocks are redacted
on a best-effort basis. This is not a guarantee that source contains no sensitive
information. Use AI mode only for source you are authorized to send to the
configured provider; applicable provider data handling and billing still apply.

Repository text is treated as untrusted data. AI output is accepted only for
existing finding IDs with valid, complete assessments. It cannot execute tools,
invent a patch path, override the static finding, authorize a PR, or manufacture a
passing validation result. The dashboard shows AI assessment separately from AST
evidence. A model's conclusion is advisory, not proof that a finding is real.

## Plans and patches

Generate a plan for every finding, including cases requiring manual integration:

```sh
npm run agent -- plan --report .qshift/report.json --out .qshift/plan.json
```

An automatic patch is currently available only for complete, recognized
`createSigner()` modules matching the bundled RSA-2048 or P-256 signing adapter
contracts. These adapters generate ephemeral keys, expose only `sign(message)`
and `verify(message, signature)`, and have no stored keys or external formats.
The root `package.json` must declare a simple Node floor of `>=24.8.0` or newer.
Complex engine ranges and runtime upgrades are left for manual review.

Pick a recipe candidate's finding ID from the report or dashboard:

```sh
npm run agent -- patch --report .qshift/report.json --finding FINDING_ID --out .qshift/proposal.json
```

For local reports, also pass `--root` explicitly. Preparing a patch refetches or
rereads the source, checks its hash and exact token structure, and writes a JSON
proposal plus `.qshift/proposal.json.patch`. It does not change the checkout.
The patch changes the isolated adapter to native ML-DSA-65 and its required
digest handling. Review the full diff and its SHA-256 proposal fingerprint.

This is **not** a generic RSA-to-ML-KEM or ECDSA-to-ML-DSA replacement engine. TLS,
JWT, X.509, stored keys, serialization, KDFs, encrypted data, and external verifiers
need protocol and ecosystem review. Unsupported findings receive plans, not
pretend fixes. AI does not generate arbitrary executable patches in v1.

## Verify the supported contract

```sh
npm run agent -- verify --proposal .qshift/proposal.json --out .qshift/verification.json
```

The verifier rejects modified proposals and unsupported source, then exercises
both original and migrated adapters using actual Node crypto operations:

- Empty, ASCII, and Unicode messages verify.
- Changed messages and changed signatures are rejected.
- A different key pair cannot verify the signature.

Only built-in templates whose tokens match the recognized source are executed,
in a temporary directory that is checked before cleanup. No target dependency
installation, lifecycle scripts, repository test commands, or arbitrary AI code
is executed. No target source files are modified.

The resulting evidence says **application tests: not run**. These bounded checks
do not prove runtime reachability, format compatibility, deployment readiness,
side-channel resistance, or compatibility with existing keys. Maintainer review
and target CI remain necessary.

## Open an approved draft PR

Remote publication requires a GitHub scan and a locally configured
`GITHUB_TOKEN` with contents and pull-request write permission for that repository.
The token must have push access. Fork-based publication is not implemented in v1.

After reviewing the diff, use the exact fingerprint printed by `patch`:

```sh
npm run agent -- pr --proposal .qshift/proposal.json --approve EXACT_PROPOSAL_SHA256
```

Before writing, the publisher checks the repository, default branch, pinned base,
source content, and runtime manifest, and reruns the real contract checks. It then
creates a new branch and a **draft** PR containing validation evidence and limits.
It does not update the default branch or merge the PR.

Publication is resumable: an existing branch is reused only if its parent,
proposal marker, changed-file set, and candidate content match the approved
proposal. A matching existing open PR is returned. Branches are never force-pushed
or overwritten. If the base changes, rescan and review a new proposal. Unreferenced
Git objects can remain if the base moves during object preparation; no PR is
created in that case.

## Testing and current release evidence

Tests cover binding resolution, shadows, dynamic algorithms, role separation,
dependency-only evidence, fixtures, report validation, coverage caps, path safety,
AI response schemas, prompt/data separation, proposal integrity, native crypto
checks, stale bases, approval gating, and draft-only GitHub API behavior.

The included example was scanned and its patch verified locally using real crypto.
A live Claude Pro run returned assessments for all five example findings. Automated
tests mock the AI providers and GitHub PR writes to check successful responses and
failure paths.

Next extensions could add a hosted GitHub App, additional languages, consumer
tracing, richer protocol-aware recipes, and isolated target-CI integration. Each
needs its own evidence and validation scope rather than broader auto-fix claims.
