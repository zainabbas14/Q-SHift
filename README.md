# Q-Shift — Post-Quantum Migration Agent & Lab

**Inspect crypto usage, review migration candidates, verify a supported patch, and open an approved draft PR — with an interactive lab to explain the mathematics.**

Q-Shift combines a **local JavaScript/TypeScript migration agent** with a **web report dashboard**. It reads local or GitHub source, identifies bound crypto APIs using AST analysis, optionally asks an AI model to assess the evidence, proposes a role-aware migration plan, and can validate and publish a narrowly supported signature change as a draft PR. The original RSA/ECC, PQC, resource, and BB84 learning labs remain available.

[![Quality checks](https://github.com/zainabbas14/Q-SHift/actions/workflows/ci.yml/badge.svg)](https://github.com/zainabbas14/Q-SHift/actions/workflows/ci.yml)
[![GitHub Pages deployment](https://github.com/zainabbas14/Q-SHift/actions/workflows/pages.yml/badge.svg)](https://github.com/zainabbas14/Q-SHift/actions/workflows/pages.yml)

**[Try the live demo](https://zainabbas14.github.io/Q-SHift/)** · [Security implications](docs/security-implications.md) · [How the calculations work](docs/methodology.md)

Built with **React, TypeScript, Vite, [noble-post-quantum](https://github.com/paulmillr/noble-post-quantum), and Vitest**.

> Migration findings identify supported API uses, not proven reachability or exploitable vulnerabilities. AI assessments are advisory. Automatic patches are limited to recognized isolated signature adapters; application tests and protocol compatibility need maintainer review. See the [agent guide](docs/migration-agent.md).
>
> The learning labs are educational. The RSA/ECC examples use small, built-in values and ordinary classical computation. They do not break real keys or execute on a quantum computer. The post-quantum lab uses real library implementations, while resource estimates are explicitly labeled historical models and illustrative scenarios.

## Start the migration agent

Use **Node.js 24.8.0 or newer**, then:

```sh
git clone https://github.com/zainabbas14/Q-SHift.git
cd Q-SHift
npm ci
npm run agent -- scan --root examples/migration-target --out .qshift/report.json
```

Open **Migration agent** in the [web dashboard](https://zainabbas14.github.io/Q-SHift/) and import the report. Or select **Explore analyzed example** to inspect the fixture without installing anything.

To inspect a GitHub repository instead:

```sh
npm run agent -- scan --repo https://github.com/OWNER/REPO --out .qshift/report.json
npm run agent -- plan --report .qshift/report.json --out .qshift/plan.json
```

Scanning reads source at a pinned commit; it does not install or execute the target. The dashboard is static and does not run scans or store credentials. **AI mode is optional** and requires `--ai`, a local `OPENAI_API_KEY`, and a configured model; it sends finding excerpts to the provider. Draft PRs require a local `GITHUB_TOKEN`, an exact proposal approval hash, write access, and fresh verification.

Read the **[complete agent guide](docs/migration-agent.md)** for AI setup, supported detections, the patch/verify/PR commands, permission requirements, and limits. No general-purpose cryptographic replacement or whole-program reachability analysis is claimed.

## What you can explore

| Lab                    | What you do                                                                                                       | What you learn                                                                                       |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Migration agent**    | Inspect AST evidence, optional AI assessments, role-aware plans, and a constrained patch/verify/draft-PR workflow | Why context, source provenance, and validation matter                                                |
| **Attack lab — RSA**   | Choose a toy modulus and base, plot the repeating residues, and extract factors                                   | The period-finding idea behind Shor-like factoring, including cases where a base fails               |
| **Attack lab — ECC**   | Follow point additions on a tiny elliptic curve                                                                   | How a public point relates to a private scalar, and why group size matters                           |
| **PQC migration**      | Generate fresh keys, sign and verify messages, or establish a shared secret; then test tampering                  | The different roles of post-quantum signatures and key encapsulation                                 |
| **Resource estimator** | Compare RSA/ECC profiles and adjust overhead and assumed gate rate                                                | Why logical qubits, physical qubits, gate counts, and elapsed time are different quantities          |
| **BB84 channel**       | Add an eavesdropper or noise and inspect a random sample of bits                                                  | How measurement can cause detectable errors, and why an observation is not proof of a secure channel |
| **Field guide**        | Read a practical migration example for financial services                                                         | How cryptographic inventory, data lifetime, interoperability, and deployment planning fit together   |

You can download experiment results as JSON. Reports include inputs, results, and limitations. PQC reports exclude private keys and shared secrets; signature reports include the sample message you entered.

## Why this project matters

A sufficiently capable fault-tolerant quantum computer could threaten public-key systems based on factoring and discrete logarithms. Migration takes time, and some confidential data must stay protected for years. Learning the underlying mathematics is useful, but choosing suitable replacements and integrating them correctly is just as important.

Q-Shift connects those ideas in one place. It demonstrates the algorithms and their limits without claiming a date for practical quantum attacks. Read the [security implications](docs/security-implications.md) for the full discussion.

## Try it in five minutes

1. **Factor a tiny RSA example.** In Attack lab, select `N = 15`, `a = 2`, and run the experiment. The residues `1, 2, 4, 8, 1` reveal period 4; the GCD step finds factors 3 and 5.
2. **See a failure case.** Try `N = 21`, `a = 4`. The period is odd, so this base needs another try. Failure is an expected part of this method.
3. **Walk the toy elliptic curve.** Switch to ECC and choose `k = 7`. The public point is `(0, 6)`, and a short exhaustive search recovers the scalar.
4. **Use real post-quantum signatures.** Open PQC migration, choose ML-DSA-65, and run it. The original message verifies; a changed message fails verification. Try ML-KEM-768 to establish a shared secret instead.
5. **Change the assumptions.** In Resource estimator, increase physical overhead. The illustrative physical-qubit count changes, but the logical circuit does not.
6. **Listen in on BB84.** Use 4,096 photons, 100% interception, and no noise. Sample errors should be near the ideal 25% expectation. Remove Eve and rerun; then add noise to see why errors do not uniquely identify an eavesdropper.

## Run on your computer

You need **Node.js 24.8.0 or newer**, npm, and a modern browser. No API keys, backend, Python environment, or quantum hardware are required.

```sh
git clone https://github.com/zainabbas14/Q-SHift.git
cd Q-SHift
npm ci
npm run dev
```

Open the local URL printed by Vite, usually `http://127.0.0.1:5173`.

The static dashboard imports reports locally and fetches only its bundled example report; it uses no analytics, accounts, remote fonts, AI endpoints, or repository scanning APIs. The separate local CLI contacts GitHub for remote scans and writes, and OpenAI only with explicit AI mode. Cryptographic randomness requires a secure browser context, such as HTTPS or localhost. Use sample messages rather than sensitive data.

## Useful commands

| Command                | Purpose                                                   |
| ---------------------- | --------------------------------------------------------- |
| `npm run dev`          | Start the local development server                        |
| `npm test`             | Run the automated tests                                   |
| `npm run build`        | Check TypeScript and create the production app in `dist/` |
| `npm run preview`      | Preview the production build after building it            |
| `npm run format:check` | Check source formatting                                   |
| `npm run format`       | Format the source files                                   |

Tests also cover AST binding/shadow resolution, report imports, coverage bounds, AI response validation, constrained native-crypto patch checks, and mocked approval/stale-base/draft-PR gates. Learning-lab tests cover known RSA/ECC results, failure and boundary cases, resource calculations, reproducible BB84 sampling, fresh PQC keys, successful verification, and rejection of altered messages/ciphertexts. They support the integration; they do not replace upstream cryptographic validation or an implementation audit.

## Real algorithms, different purposes

| Algorithm in the app  | Standard                                                   | Purpose                          | What it does not provide on its own                                              |
| --------------------- | ---------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------- |
| **ML-KEM-768**        | [NIST FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) | Establish shared key material    | Peer authentication or application-message encryption                            |
| **ML-DSA-65**         | [NIST FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) | Lattice-based digital signatures | Message confidentiality or proof that a public key belongs to a claimed identity |
| **SLH-DSA-SHA2-128f** | [NIST FIPS 205](https://csrc.nist.gov/pubs/fips/205/final) | Hash-based digital signatures    | Message confidentiality or a complete secure protocol                            |

PQC operations use `@noble/post-quantum` 0.8.0 in a Web Worker so computation does not block the interface. Every run generates disposable keys. The worker returns public metadata and verification results, not secrets. This application does not claim FIPS module validation or production readiness.

## Understand the limits

- **Toy RSA/ECC:** classical teaching examples only. There is no quantum-state simulator, arbitrary key upload, or real-key attack. RSA moduli are limited to eight built-in values from 15 to 221; ECC uses one fixed curve over the field of size 17.
- **Resource estimates:** the calculator uses named historical RSA/ECC circuit formulas. Physical overhead and serial gate rate are user-selected illustrations, not hardware specifications, current minimum attack costs, or forecasts. Classical security strength is shown separately and is not converted into a guessed number of years.
- **BB84:** an idealized, seeded Monte Carlo simulation. It omits device imperfections, loss, authenticated classical communication, reconciliation, privacy amplification, and finite-key analysis. Its 11% cutoff is a teaching heuristic. Remaining bits are not a usable secure key.
- **Browser security:** local execution does not protect against a compromised browser, extension, or computer. JavaScript cannot guarantee erasure of all secret copies.

See [Methodology](docs/methodology.md) for the equations and test scope, and [Security implications](docs/security-implications.md) for migration considerations and the application boundaries.

## Project structure

```text
agent/                    Local scanner, optional AI triage, patch verification, and draft-PR publisher
examples/migration-target/ Runnable analysis fixtures (not an installable service)
src/
  App.tsx                 Responsive application shell
  navigation.ts           Module definitions and hash navigation
  labs/                   Interactive views for the five modules
  components/             Shared controls, cards, and residue chart
  pqc.worker.ts           Background cryptographic operations
  lib/
    toy.ts                Bounded RSA and fixed-curve arithmetic
    pqc.ts                Post-quantum library integration
    pqc-config.ts         Algorithm roles and expected sizes
    resources.ts          Historical resource formulas
    bb84.ts               Reproducible channel simulation
    export.ts             Local JSON report download
    *.test.ts             Mathematical and integration checks
docs/
  methodology.md
  security-implications.md
.github/workflows/
  ci.yml                  Tests, formatting, and production build
  pages.yml               GitHub Pages build and deployment
```

## Deployment and future updates

The demo is hosted on **GitHub Pages**. The Pages workflow tests and builds the app, then deploys the contents of `dist/`. It runs automatically when code is pushed to `main`, and can also be started manually from the repository's Actions tab.

To update your copy and publish changes:

```sh
npm test
npm run build
git add .
git commit -m "Describe your change"
git push origin main
```

GitHub Actions repeats the checks. A deployment completes only if the build succeeds. Check the **Actions** tab if an update fails.

For your own fork, enable **Settings → Pages → Source: GitHub Actions**, allow Actions to run, and update the demo and clone URLs in this README to match your account. Navigation uses URL fragments and the build uses relative asset paths, so repository subpaths work without server rewrites.

## Short glossary

- **PQC:** post-quantum cryptography; algorithms designed to resist known quantum attacks while running on classical computers.
- **KEM:** key encapsulation mechanism; a way for two parties to establish shared key material.
- **Digital signature:** a way to check a message's integrity and origin relative to a trusted public key.
- **Logical qubit:** an error-protected computational unit; supporting it can require many physical hardware qubits.
- **QBER:** quantum bit error rate; the fraction of compared sample bits that disagree in the BB84 lab.

## Sources and credits

Agent integration references: [Node crypto](https://nodejs.org/api/crypto.html), [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create), and [GitHub pull requests API](https://docs.github.com/en/rest/pulls/pulls).

- NIST: [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final), [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final), and [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final).
- NIST: [SP 800-57 Part 1 Rev. 5, Table 2](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final), for comparable classical security strengths.
- Gidney and Ekerå: [RSA resource model, published 2021](https://arxiv.org/abs/1905.09749). Gidney's [2025 follow-up](https://arxiv.org/abs/2505.15917) illustrates how constructions and estimates evolve.
- Roetteler et al.: [ECC quantum resource upper bounds, 2017](https://arxiv.org/abs/1706.06752).
- Bennett and Brassard: [original BB84 paper](https://arxiv.org/abs/2003.06557), originally published in 1984.
- [noble-post-quantum](https://github.com/paulmillr/noble-post-quantum) supplies the real PQC implementations; [Lucide](https://lucide.dev/) supplies the interface icons.

## License

[MIT](LICENSE). Dependencies retain their respective licenses.
