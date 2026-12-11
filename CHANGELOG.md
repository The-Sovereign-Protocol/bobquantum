# Changelog

## 0.2.0-alpha.5

Documentation-only, and the release that turns trusted publishing back on.

### Fixed
- The token publish path no longer relies on `export NODE_AUTH_TOKEN`, which npm
  only reads through an `.npmrc` interpolation that the OIDC prep step removes.
  With no credential to send, a valid token looked revoked. The workflow now
  writes it with `npm config set //registry.npmjs.org/:_authToken`.
- `Check registry auth` prints npm's own error, so "never read" and "rejected"
  are no longer the same message.

### Added
- The publish workflow prints the OIDC claims npm receives (`aud`, `repository`,
  `repository_owner`, `job_workflow_ref`, `environment`, `ref`), since npm reports
  every trusted-publisher mismatch as `package not found`, and probes the token
  exchange so the record can be checked without publishing anything.
- The trusted-publisher record matches again: its Organization field has to carry
  GitHub's canonical casing, `The-Sovereign-Protocol`, because the registry
  compares it against the OIDC `repository_owner` claim.

## 0.2.0-alpha.4

Documentation-only release; no code, no wire format, no API change.

It does three jobs at once:

- carries the partnership footer into the README **that npm publishes**, since
  npmjs.com renders the README out of the tarball rather than from GitHub;
- corrects the alpha-alias sentence shipped in alpha.3, which claimed `@alpha`
  tracked the same version while the tag still pointed one release back;
- gives the trusted publisher its first successful publish, which is what
  validates the configuration (npm keeps it "pending validation" until then).


- Footer carries the two links worth having there: the partnership call, and
  **Lifeline** — the reference app that shares this package's scheme codes and
  account layout.
- **The word "unaudited" appeared six times across the README and the site, and
  is now stated once per document.** Repetition does not make a package safer; it
  reads as a disclaimer, and disclaimers are what people skip. The status is
  stated once, next to what was actually checked — the audit pass in
  `docs/AUDIT.md` (build, 141 tests, byte-exact vectors, size budgets, consumer
  install, secret hygiene) — and the remaining limits live in `SECURITY.md`,
  where a reader goes when they want them.

## 0.2.0-alpha.3

Documentation and release-tooling change; no code, no wire format, no API change.

The package previously published to the `alpha` tag only, on the theory that a
prerelease must never sit on `latest`. That theory is wrong for this package, and it
produced the worst possible outcome: npm's install box — which is generated from the
package name and cannot be edited — prints `npm i bobquantum`, that command resolved to
nothing, and npmjs.com renders the README of whatever `latest` points at, so the page
kept showing an older release.

### Changed

- **`latest` follows the release line, prerelease or not.** `npm i bobquantum` installs
  the current version. The version string already says `0.x` and `alpha`; a second tag
  was never what communicated that.
- **Prereleases also carry an `alpha` alias**, so `npm i bobquantum@alpha` keeps working
  for anything that already pins it. The publish workflow mirrors the release onto both.
- README, documentation site and runbook now lead with `npm i bobquantum`. The site's
  nav chip, quick start and call to action all copy that command.
- `package.json`: `publish:alpha` became `publish:release` (`--tag latest`), since the
  name no longer described what it did.

## 0.2.0-alpha.2

Documentation-only release. No code, no wire format, no API change — 0.2.0-alpha.1
consumers do not need to move.

It exists because **npmjs.com renders the README from inside the published
tarball**, so the install guidance on the package page cannot be corrected any
other way than by publishing a version that contains the correction.

### Changed

- **README leads with `npm i bobquantum@alpha` and says why.** The install box on
  the npm page always prints `npm i bobquantum`, and this package carried no
  `latest` tag at the time — so that command resolved to nothing. Saying it plainly
  beat letting people guess why the copy-paste failed. (Reversed in 0.2.0-alpha.3.)
- README's npm badge is live, pinned to the `alpha` tag, since there is no
  `latest` for a default badge to resolve.
- Documentation site: the quick start explains the same thing under the install
  box, and the release label matches this version.

## Unreleased — repository, docs and release tooling

- **Publishing moved to trusted publishing (OIDC).** npm 12 retired the assumptions the old runbook was built on: 2FA-bypass granular tokens lose direct publishing around January 2027, and trusted publishers created after 3 Sep 2026 default to staged publishing only. The workflow no longer reads `NPM_TOKEN`; it authenticates over OIDC and requires `npm publish` to be ticked in the trusted-publisher config.
- **Bootstrap publish path.** The workflow accepts an optional `NPM_TOKEN` for the single release that cannot use trusted publishing (the package does not exist yet), warns loudly when it does, and the runbook covers doing the whole first release from a phone browser.
- **CI now tests under npm 12** on the Node 24 leg, so the install-time security defaults (`allowScripts` off) are exercised rather than assumed.
- **The first publish succeeded and exposed two gaps, both now closed.** (1) The registry gives the first version of a brand-new package a `latest` tag even when it is published with `--tag alpha`, so `npm i bobquantum` briefly resolved to an alpha. (The step added then removed the tag again; 0.2.0-alpha.3 reverses that decision — see above.) (2) `Verify what landed` failed on a run that published fine — it slept 5 s and then exited 1 when the registry had not caught up; it now polls for up to a minute and asserts the tag points at the version just published, instead of printing whatever it finds.
- **The publish workflow now says when a release was staged.** npm 12 can accept an `npm publish`, exit 0, and leave the version in a staging area for a maintainer's 2FA approval. The step used to look identical to a real publish; it now surfaces npm's own explanation as annotations, warns explicitly when staging happened, and the verifier distinguishes "staged, waiting for approval" from "landed but the tag is wrong". The alias step runs after a successful verification and warns rather than fails when the credential cannot write tags.
- **Tag removal needs a permission publishing does not grant.** Removing `latest` with the bootstrap token answers `403` on the dist-tag endpoint: a *stage only* token can publish by staging but cannot edit tags. The runbook now documents the two browser-only ways to grant it — OIDC with **Allow npm dist-tag**, or a Read-and-write token — and notes that npmjs.com renders the README of the version `latest` points at, so tag state decides what the package page shows.
- **`.github/workflows/npm-dist-tags.yml`** — manual workflow to list or delete a dist-tag, so tag surgery does not require a terminal (relevant when the maintainer only has a phone).

Not part of the published tarball; listed so the repository's own history is legible.

- **Pre-publish audit** of the uploaded archive, recorded in [`docs/AUDIT.md`](docs/AUDIT.md): build, 141 tests, type surface, packed tarball, consumer install, size claims, secret hygiene.
- **Documentation site** in `site/` — no build step, no external requests — deployed to GitHub Pages by `.github/workflows/pages.yml`. Hero artwork is original to the site (Bob and the lattice) and used as a full-bleed backdrop with `background-size: cover` — it scales with the viewport, never distorts, and the copy sits in front of a legibility scrim.
- **CI** (`.github/workflows/ci.yml`) on every push and pull request: Node 20.19 / 22 / 24, examples, pack check, and a consumer install of the packed tarball.
- **Publish workflow**: npm pinned to major 11 instead of `@latest`; the dist-tag is resolved in one step (prerelease → `alpha`, stable → `latest`) so the safety check and the publish command cannot disagree.
- **`package.json`**: added `main` for tools that ignore `exports`, an npm engine floor, and `homepage` pointing at the documentation site.
- **README**: banner uses an absolute URL so it renders on npmjs.com; install block now leads with `npm i bobquantum@alpha`.

## 0.2.0-alpha.1

The alpha that turns a signature wrapper into a toolkit. Backwards compatible at the wire level: scheme codes, account layout and the default domain tag are unchanged, so signatures and accounts produced by 0.1.0-alpha.1 still verify and decode.

### Fixed

- **`amount` coercion in bonded intents.** `normalizeIntent` tested `amount` with a regex only, so `/^[0-9]+$/` coerced the number `1000` to `"1000"` and accepted it. Two callers could construct what they believed was the same intent and produce different bytes. The check is now a `typeof` guard before the regex, and `decodeIntent` re-validates everything it reads.
- `decodeAccount` now rejects scheme code 0 (Ed25519) instead of accepting a slot the program could never have written; the commitment check runs on every slot.
- Instruction decoders reject trailing bytes rather than ignoring them.
- **CLI crashed on a closed pipe.** `bobquantum size | head` raised an unhandled
  `EPIPE`, printed a stack trace and exited 1 — the normal way to read a CLI's
  output looked like a broken tool. Now exits 0, with a regression test.
- `publishConfig.tag` does not do what it looks like it does (npm 10 ignores it),
  so the tag is passed explicitly by the `publish:alpha` script instead.

### Added

- Seven parameter sets (was two), each with a published-spec size table asserted by tests.
- Domain separation per standard: FIPS 204 / FIPS 205 context strings, and length-prefixed framing for Falcon, which has no context parameter.
- Seeded `keygen(seed)` for every scheme, with the seed length enforced — reproducible recovery keys.
- Wire format for `RegisterSlot` / `RecoverAuthority` and the account layout, with encoders, decoders and byte-exact length guarantees.
- Transaction-size budget: legacy 1,232 B, v1 4,096 B, with per-scheme verdicts (`legacy` / `v1-only` / `oversize`).
- An executable rule engine: 8 registration rules, 9 recovery rules, guarded and emergency modes, with a `detail` on every check.
- Readiness scanning: coverage scoring 0–3 by hardness family, fleet reports, deduplicated remediation plans, and a stress test that withdraws each scheme in turn.
- `RecoverySimulator`: an in-memory program enforcing the same rules, for testing wallets before the native program exists.
- CLI: `schemes`, `size`, `keygen`, `drill`, `scan`, `stress`.
- `bobquantum/intent` subpath, so bonded intents can be imported without the
  scheme providers.
- 141 tests, including the numeric-`amount` regression, account commitment tampering, and three attacks that must fail.

### Changed

- `createProvider` returns a frozen provider with an explicit `domain`; the domain is no longer optional at the signature layer.
- `@noble/post-quantum` pinned to `0.8.0`; `@noble/curves` added for Ed25519 verification of the guarded-mode authority signature.

## 0.1.0-alpha.1

First published shape: ML-DSA-44 and Falcon-512 providers behind one interface, canonical intent encoding, seven smoke tests. Two modules of a planned nine; no wire format, no rules, no scanner.
