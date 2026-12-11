# Audit — `bobquantum` repository archive

**Subject:** `bobquantum-repo.zip` (2,096,425 bytes, 46 files), extracted to the repository root.
**Version audited:** `0.2.0-alpha.1`
**Date:** 2026-12-11
**Auditor posture:** adversarial review of correctness, packaging and publish readiness. No line-by-line cryptographic proof is possible or claimed — the primitives are not implemented here.

---

## 1. What was checked, and how

| Check | Method | Result |
|---|---|---|
| Archive contents | `unzip -l`, then extracted to a staging directory before touching the repo | 46 files, no path traversal, no symlinks, no unexpected binaries |
| Build | `npm ci && npm run build` | Clean, `dist/` emitted with declarations, maps and the CLI shebang preserved |
| Test suite | `npm test` (build + `node --test`) | **141 tests / 26 suites, 141 pass, 0 fail** (10.9 s) |
| Type surface | `tsc --noEmit --strict` against the packed tarball from a consumer project | Passes under `moduleResolution: nodenext` |
| Package contents | `npm pack --dry-run` | 101 files, 94.5 kB tarball, 378.4 kB unpacked, no tests, no images |
| Consumer install | Installed the `.tgz` into an empty project, imported root + 4 subpaths, ran the CLI | Works: 7 schemes, 897-byte Falcon pk, self-verify true, tampered verify false |
| CJS interop | `require('bobquantum')` on Node 22 | Works via Node's ESM `require` support |
| Name availability | `GET registry.npmjs.org/bobquantum` | **404 → unclaimed** |
| Claims vs. code | Cross-checked README tables against `src/schemes/specs.ts`, `src/solana/size.ts`, live CLI output | Every size in the README matches the code and the CLI |
| Secret hygiene | grep for tokens, keys, `.env`, `console.log` of secrets, `child_process`, `eval` | Nothing found; `randomBytes` uses `globalThis.crypto` |
| CI/CD | Reviewed both workflows | Two real gaps fixed (below) |

Reproduce the important parts:

```bash
npm ci && npm test
npm pack --dry-run
mkdir /tmp/c && cd /tmp/c && npm init -y && npm i /path/to/bobquantum-0.2.0-alpha.1.tgz
node --input-type=module -e "import {createProvider} from 'bobquantum'; const p=createProvider('falcon-512'); const k=p.keygen(); console.log(k.publicKey.length)"
```

---

## 2. What the package claims, and whether it holds

- **"No primitive is implemented here."** True and verifiable: signatures come from `@noble/post-quantum@0.8.0`, Ed25519 from `@noble/curves@2.5.0`. The code above them is adapters, encoders and rules.
- **"Sizes are asserted by the test suite."** True: the size table is generated from `SPECS` and checked against live keypairs; the CLI's numbers matched the README exactly during the audit.
- **"Alpha, not deployed."** Stated once per document rather than repeated throughout (`SECURITY.md`, `README.md`). `PROGRAM_ID` is a documented deterministic placeholder, not a deployed program.
- **Domain separation** is done per standard rather than uniformly, and the one place it is a convention rather than a standard (Falcon's `u32le(len) ‖ domain ‖ message` framing) is called out in three separate documents.
- **The rule set is explicitly a proposal**, not Solana consensus. `docs/PROTOCOL.md` §7 and `SECURITY.md` both say so.

This is an unusually honest package. The risk is not misrepresentation; it is that alpha code is alpha code.

---

## 3. Findings

Severity: **B** = blocks a clean publish, **M** = should fix before announcing, **L** = polish.

| # | Sev | Finding | Status |
|---|---|---|---|
| 1 | B | README banner used a relative path (`./docs/img/banner.png`) while `docs/img` is excluded from `files`. npm's renderer does not reliably resolve relative image paths from a tarball, so the hero image could break on npmjs.com. | **Fixed** — absolute `raw.githubusercontent.com` URL |
| 2 | M | No `main` field; only `exports`. Older bundlers, Jest and some tools that ignore `exports` resolve to nothing. | **Fixed** — `"main": "./dist/index.js"` |
| 3 | M | No CI workflow on push/PR. Only the publish workflow ran tests, so a broken commit could sit on `main` unnoticed. | **Fixed** — `.github/workflows/ci.yml` (Node 20.19 / 22 / 24, examples, pack check, consumer install) |
| 4 | M | Publish workflow ran `npm install -g npm@latest`. An upstream npm release could change publish behaviour with no commit in this repo. | **Fixed** — pinned to `npm@11` |
| 5 | M | On a `v*` **stable** tag, the workflow published to `alpha` because it fell back to a hard-coded default; and the dist-tag decision was duplicated across two steps that could disagree. | **Fixed** — one `Resolve dist-tag` step; prerelease → `alpha`, stable → `latest`, `latest` refused for prereleases |
| 6 | L | `docs/PUBLISHING.md` quoted stale pack stats (100 files, ~89 kB). | **Fixed** — 101 files, 92.8 kB, re-verified |
| 7 | L | No `npm` engine floor, so an old npm could publish against a lockfile it cannot read. | **Fixed** — `engines.npm: ">=10"` |
| 8 | L | Documentation site did not exist. | **Added** — `site/` + Pages workflow |
| 9 | — | 2 MB source archive `bobquantum-repo.zip` stays in the repo root. Harmless (`files` excludes it, `.gitignore` covers future zips) but it is dead weight in a public clone. | **Left in place** — delete it when you are comfortable; the extracted tree is identical |
| 10 | — | ESM-only, no CommonJS build. | **By design** — Node ≥ 20.19 `require()`s ESM; documented in the FAQ and the README |

### Residual risks you must accept before publishing

1. **Unaudited cryptographic surface.** The layer above noble is reviewed here for logic, not proven. Independent review is still warranted before anyone puts assets behind it.
2. **Falcon's floating-point signing** is the highest-risk path in the toolkit, and that is inherent to Falcon, not to this package.
3. **FN-DSA is not final.** Registrations made against today's Falcon parameters may need re-registration.
4. **The rule set is a proposal.** A future Solana program may differ; `PROTOCOL.md` is the artefact to re-check when it ships.
5. **Placeholder program id.** Fine for receipts and demos, wrong for a deployment.
6. **Zip provenance.** The archive was uploaded, not built from a reviewed commit. The extracted tree is now the source of truth — review it as a commit, not as a download.

---

## 4. Verdict

**Suitable to publish as a prerelease (`0.2.0-alpha.1`, `--tag alpha`).** Not suitable for `latest`, not suitable for mainnet asset protection, and not a substitute for an independent security review.

Concretely: the package installs, type-checks, passes 141 tests, ships the right files, keeps its published numbers honest, and refuses to put a prerelease on `latest` by automation. Those were the things that had to be true.

The step-by-step publish procedure is in [`docs/PUBLISHING.md`](./PUBLISHING.md).
