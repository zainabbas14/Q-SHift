import type { Module } from '../navigation';
import { Check, ChevronRight, ExternalLink, KeyRound, ShieldCheck } from 'lucide-react';
import { Badge, Note, Intro } from '../components/ui';

export default function FieldGuide({ navigate }: { navigate: (module: Module) => void }) {
  return (
    <>
      <Intro
        eyebrow="THE SECURITY IMPLICATIONS"
        title="Prepare before you need to."
        badge="THE FIELD GUIDE"
      >
        Quantum readiness is an engineering migration, not a single algorithm swap.
        <br className="desktop-break" /> Here is how the experiments connect to real decisions.
      </Intro>
      <section className="panel guide-lead">
        <div className="guide-icon">
          <ShieldCheck size={38} />
        </div>
        <div>
          <Badge>THE CORE IDEA</Badge>
          <h2>Protect the lifetime of your data.</h2>
          <p>
            A sufficiently capable quantum computer could undermine factoring and discrete-log
            cryptography. Data recorded today can remain sensitive long after collection. Migration
            priorities should reflect data lifetime, deployment lead time, and uncertainty about
            future hardware.
          </p>
        </div>
      </section>
      <div className="guide-grid">
        <section className="panel guide-card">
          <KeyRound size={24} />
          <h3>What is exposed?</h3>
          <p>
            RSA, finite-field Diffie–Hellman, ECDH, and ECDSA rely on problems addressed by Shor’s
            algorithm. Encryption key establishment and signature trust are separate migration
            surfaces.
          </p>
          <p>
            Symmetric encryption and hashes have different quantum considerations. Shor’s algorithm
            does not simply break every cryptographic primitive.
          </p>
          <button className="text-button" onClick={() => navigate('attack')}>
            Explore the toy mathematics <ChevronRight size={16} />
          </button>
        </section>
        <section className="panel guide-card">
          <ShieldCheck size={24} />
          <h3>What replaces it?</h3>
          <p>
            ML-KEM establishes shared secrets. ML-DSA and SLH-DSA create signatures. They have
            different roles, assumptions, sizes, and performance tradeoffs.
          </p>
          <p>
            Standardized algorithms still require secure implementations, public-key authentication,
            suitable protocols, and careful integration. No algorithm is a guarantee against all
            future attacks.
          </p>
          <button className="text-button" onClick={() => navigate('migration')}>
            Try the real algorithms <ChevronRight size={16} />
          </button>
        </section>
      </div>
      <div className="section-heading">
        <h2>A practical migration path</h2>
        <Badge tone="neutral">EXAMPLE: A FINANCIAL SERVICES TEAM</Badge>
      </div>
      <section className="panel migration-path">
        {[
          [
            'Discover',
            'Inventory TLS endpoints, certificates, signing services, SDKs, HSMs, stored data, and supplier dependencies. Record algorithm, owner, purpose, and data lifetime.',
          ],
          [
            'Prioritize',
            'Start with long-lived confidential records and critical trust anchors. Consider harvest-now, decrypt-later exposure without inventing a “Q-day” deadline.',
          ],
          [
            'Pilot',
            'Evaluate supported post-quantum or hybrid protocols. Measure handshake size, latency, certificate behavior, memory, and interoperability on target systems.',
          ],
          [
            'Roll out',
            'Use approved implementations and staged deployment. Monitor failures, define rollback that avoids silent security downgrades, and update governance and key lifecycle controls.',
          ],
        ].map(([title, text]) => (
          <div key={title}>
            <span>
              <Check size={17} />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </div>
        ))}
      </section>
      <div className="section-heading">
        <h2>Read the primary sources</h2>
      </div>
      <div className="panel source-list">
        {[
          [
            'NIST FIPS 203',
            'ML-KEM · module-lattice key encapsulation',
            'https://csrc.nist.gov/pubs/fips/203/final',
          ],
          [
            'NIST FIPS 204',
            'ML-DSA · module-lattice signatures',
            'https://csrc.nist.gov/pubs/fips/204/final',
          ],
          [
            'NIST FIPS 205',
            'SLH-DSA · stateless hash-based signatures',
            'https://csrc.nist.gov/pubs/fips/205/final',
          ],
          [
            'NIST SP 800-57 Part 1 Rev. 5',
            'Table 2 · comparable classical security strengths',
            'https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final',
          ],
          [
            'Gidney & Ekerå · 2021',
            'Historical RSA logical resource formulas',
            'https://arxiv.org/abs/1905.09749',
          ],
          [
            'Roetteler et al. · 2017',
            'Historical ECC logical resource upper bounds',
            'https://arxiv.org/abs/1706.06752',
          ],
          [
            'Gidney · 2025',
            'An example of evolving RSA resource estimates',
            'https://arxiv.org/abs/2505.15917',
          ],
          [
            'noble-post-quantum',
            'Open-source implementation used in the migration lab',
            'https://github.com/paulmillr/noble-post-quantum',
          ],
          [
            'Bennett & Brassard · BB84',
            'Quantum cryptography: public key distribution and coin tossing',
            'https://arxiv.org/abs/2003.06557',
          ],
        ].map(([title, description, href]) => (
          <a key={title} href={href} target="_blank" rel="noreferrer">
            <div>
              <strong>{title}</strong>
              <span>{description}</span>
            </div>
            <ExternalLink size={17} />
          </a>
        ))}
      </div>
      <Note>
        <strong>Scope and privacy</strong>
        <p>
          Q-Shift is an educational portfolio project, not a readiness audit or cryptographic
          product. No uploads, analytics, accounts, or API calls are used by the lab. Keys are
          generated locally for each run and excluded from reports; JavaScript memory cannot
          guarantee secure erasure. Reports can include your sample message. Resource formulas are
          named historical baselines, not claims about the best current attack.
        </p>
      </Note>
    </>
  );
}
