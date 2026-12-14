# Security implications and limitations

## Migration agent extension

Version 2 adds a local source analyzer, optional AI assessment, constrained native
signature patches, and an approved draft-PR publisher. The browser dashboard only
imports reports and reads a bundled example. The CLI contacts GitHub for remote
source and publication, and uses OpenAI or Anthropic through Claude Code only with explicit AI mode. Its data disclosure,
permission boundaries, supported contracts, and test limits are documented in the
[migration agent guide](migration-agent.md). Finding reports can contain source
excerpts and should be handled like source code. Confirmed API use does not prove
reachability or exploitable vulnerability; template regression checks do not
replace application or protocol validation.

## The risk is a migration problem

A sufficiently capable fault-tolerant quantum computer could use Shor-type algorithms against the mathematical problems underlying RSA, finite-field Diffie–Hellman, and elliptic-curve public-key cryptography. The RSA and ECC resource papers linked in the [methodology](methodology.md) quantify particular circuit constructions; they do not demonstrate those attacks on operational key sizes.

The portfolio lab shows the underlying relations using tiny classical examples. It establishes no claim about a practical break, current quantum hardware capability, or the date such attacks become feasible.

Two consequences matter for a security team:

- **Confidentiality over time:** an adversary can record traffic for potential future decryption if the key-establishment mechanism later becomes vulnerable. Whether historical traffic is exposed depends on the protocol and deployment; the lifetime of sensitive data is a central planning input.
- **Authenticity and trust:** vulnerable signature schemes affect software updates, certificates, document signatures, and other trust relationships. Replacing an encryption mechanism alone does not migrate these systems.

Symmetric encryption and hash functions have different quantum considerations. The public-key risk should not be generalized into a claim that all cryptography becomes useless.

## What NIST post-quantum algorithms provide

[FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) specifies ML-KEM for key encapsulation. [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) specifies ML-DSA for signatures. [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final) specifies SLH-DSA for stateless hash-based signatures. They address different roles and assumptions; their parameter names and security categories are not classical key lengths.

ML-KEM does not directly encrypt application messages or authenticate the peer. A real integration needs authenticated key distribution, appropriate key derivation, and authenticated symmetric encryption. Altering a ciphertext can lead to a different decapsulated secret through implicit rejection; the absence of a thrown error does not mean the ciphertext is authentic.

ML-DSA and SLH-DSA verify integrity and origin relative to a trusted public key. They do not provide confidentiality. A correct verification result does not establish that the public key belongs to the claimed person or organization.

This project uses a general-purpose JavaScript implementation to demonstrate the algorithms. It does not claim a FIPS-validated module, audited application, side-channel resistance, or production readiness. Standardization is not proof against every future discovery, and algorithm selection does not fix protocol or key-management failures.

## A financial-services migration example

Consider an organization handling payment records, long-lived customer data, signed settlement instructions, and software deployment keys. A defensible migration begins with evidence rather than an invented countdown:

1. **Inventory dependencies.** Identify protocols, certificate chains, signing systems, libraries, HSMs, data stores, mobile clients, and vendors. Record owners, purpose, algorithm, data lifetime, and replacement constraints.
2. **Prioritize exposure.** Evaluate how long data must remain confidential, where traffic could be recorded, and how long deployments take. Evaluate signing and trust anchors separately from confidentiality.
3. **Pilot supported protocols.** Use maintained implementations and standardized or appropriately reviewed protocol combinations. Where hybrid schemes are used, assess the combiner and authentication behavior rather than concatenating secrets ad hoc.
4. **Measure compatibility.** Test larger public keys, ciphertexts, signatures, certificate handling, packet fragmentation, memory use, latency, and constrained clients. The lab’s local operation timings are not a substitute for these measurements.
5. **Deploy with governance.** Stage changes, monitor failures, define rollback and incident handling, protect against silent downgrade, and coordinate suppliers, certificate lifecycle, backups, and key rotation.

The lab does not inspect an organization’s assets and cannot assign a readiness score, certify compliance, or select a production algorithm on its behalf.

## Why resource estimates need restraint

Logical qubits are protected computational units; physical qubits are hardware resources supporting those units and other architectural requirements. A paper’s logical circuit count cannot be converted into a practical machine specification using a universal constant.

Gate count, circuit depth, success probability, error rates, routing, parallelism, factories, and control latency interact. The estimator therefore identifies the historical formulas and labels both the physical multiplier and serial-time calculation as illustrative. Its classical strength values come from [NIST SP 800-57 Part 1 Rev. 5](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final), rather than a fabricated CPU runtime.

Resource estimates evolve. The [2025 Gidney paper](https://arxiv.org/abs/2505.15917) illustrates a different RSA construction from the older baseline in the interactive calculator. This project intentionally does not present a single model as the current minimum or a forecast of “Q-day.”

## BB84 is not a drop-in replacement for PQC

QKD distributes key material using a physical quantum channel and supporting classical communication. PQC changes mathematical algorithms that run on classical computers. They involve different infrastructure and deployment questions.

The idealized BB84 lab demonstrates disturbance and sample errors. It does not distinguish eavesdropping from channel noise, guarantee detection in a finite sample, authenticate participants, correct errors, amplify privacy, or produce a usable key. A result below the teaching threshold means only that the sample did not cross that threshold.

## Application boundaries and privacy

| Boundary        | Treatment in this project                                | Remaining limitation                                                                     |
| --------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Toy arithmetic  | Built-in RSA moduli and one fixed curve; bounded loops   | Classical teaching examples only                                                         |
| PQC entropy     | Library CSPRNG defaults; fresh disposable keys           | Depends on browser, runtime, and library correctness                                     |
| UI/worker       | Worker returns public metadata, not secrets              | Worker isolation improves responsiveness, not protection from malicious same-origin code |
| Secret lifetime | Accessible secret buffers overwritten; worker terminated | JavaScript cannot guarantee erasure of all copies                                        |
| Reports         | Local JSON download; no private keys or shared secrets   | Signature reports include the sample message                                             |
| Persistence     | No app accounts, analytics, storage, or runtime APIs     | The browser, extensions, host, or hosting provider can still observe activity            |
| Dependencies    | Pinned PQC version and committed dependency lockfile     | Supply-chain review and future maintenance remain necessary                              |

Use sample messages only. Do not import production keys or secrets; the application provides no such feature. The educational limitation is deliberate and part of the project’s security model.
