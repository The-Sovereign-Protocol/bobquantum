# Publishing `bobquantum` to npm

Exact commands, in order, for the first publish and for every release after it. Everything below was run against the packed tarball before it was written down; the only step this repository cannot perform is the login.

> **Never publish from a shared sandbox or CI box you do not control.** The publish token is equivalent to write access to the package name.

---

## 0. Preconditions

- Node **22.14+**, npm **12** (`node -v && npm -v`) — trusted publishing requires npm ≥ 11.5.1 and Node ≥ 22.14
- An npm account with **2FA enabled** — required to publish a public package
- Push access to `The-Sovereign-Protocol/bobquantum` (the `repository` field points there)
- The repository root **is** the package root — there is no subdirectory to `cd` into

## 0.1 Verified state of this tree

| Fact | Value |
|---|---|
| Version | `0.2.0-alpha.1` |
| Tests | **141 passing**, 26 suites (`npm test`) |
| Tarball | 101 files, **94.5 kB** packed, 378.4 kB unpacked |
| Registry name | `bobquantum` — **published 2026-12-11 15:04 UTC**; `alpha` → `0.2.0-alpha.1` |
| Locales / runtime | Node ≥ 20.19, ESM only, no native deps |
| License | MIT |

If any of these changed, re-run `npm test` and `npm run pack:check` before believing the rest of this document.

## 1. Confirm the name is still free

The name is unclaimed but unregistered. Nothing reserves it until you publish.

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://registry.npmjs.org/bobquantum
# 404 → available   200 → taken, stop and pick another name
```

## 2. Sanity gate, locally

```bash
cd bobquantum
npm ci
npm test              # 141 tests; also runs as prepublishOnly, so a red suite blocks publishing
npm run pack:check    # 101 files, ~95 kB, no tests, dist present
npm run publish:dry   # must print: "with tag latest and public access (dry-run)"
```

If the dry run prints a tag you did not intend, stop. This package puts `latest` on every release on purpose — it is the tag npm's install box resolves, and a package whose default command installs nothing is a package nobody installs. See 6.1.

## 3. Decide the version

`0.2.0-alpha.1` is the right first publish **while FN-DSA is not final and the recovery rule set is a proposal, not the network's spec**. Semver for this package:

| Change | Version |
|---|---|
| New rule, new scheme, wire-visible change | minor (`0.3.0-alpha.1`) |
| Fix that keeps bytes and signatures identical | patch (`0.2.0-alpha.2`) |
| Anything that changes `DEFAULT_DOMAIN`, scheme codes or account layout | major, and say so loudly |

Bump it, then update `CHANGELOG.md` in the same commit:

```bash
npm version 0.2.0-alpha.2 --no-git-tag-version
```

## 4. Log in (interactive, your machine)

```bash
npm login --auth-type=web
npm whoami            # must print your username
```

> **Do not build on a 2FA-bypass token.** As of npm 12 (July 2026), granular access tokens configured to bypass 2FA are being retired: they already cannot perform sensitive account and package management, and **they are expected to lose direct publishing around January 2027**. Their publishing surface shrinks to staging a release that a human then approves with 2FA.
>
> The durable paths are the two below: an interactive publish (this section), or trusted publishing over OIDC from CI (see the end of this document). Neither needs a long-lived token.

Interactive login is unaffected by that change — a human with 2FA is exactly what npm wants.

If you genuinely have no browser on the machine, use a short-lived token **only for this one publish**, and expect it to stop publishing when the change lands:

```bash
export NODE_AUTH_TOKEN=<token>   # expires in hours; do not write it to disk
npm whoami
```

Do not commit a token, do not paste one into this repository, and `npm logout` afterwards if the machine is shared.

## 5. First publish

```bash
npm run publish:release      # = npm publish --tag latest --access public
```

`prepublishOnly` runs the test suite first; a failure aborts the publish before anything reaches the registry.

The first publish of a new name is a **name claim**. Publish the alpha you actually mean people to install.

## 6. Verify what actually landed

```bash
# 1. tags: latest must point at the version you just published
npm view bobquantum dist-tags

# 2. version metadata
npm view bobquantum version repository.url license

# 3. install it the way a stranger would
cd $(mktemp -d) && npm init -y >/dev/null
npm i bobquantum@alpha
node --input-type=module -e "import {createProvider,SCHEME_IDS} from 'bobquantum'; console.log(SCHEME_IDS.length, createProvider('falcon-512').keygen().publicKey.length)"
npx --no-install bobquantum size falcon-512 | head -5

# 4. signatures (provenance attestation, if published with --provenance)
npm audit signatures
```

Expected: `7 schemes`, an `897`-byte Falcon public key, a footprint table, and `latest` **and** `alpha` both pointing at the version just published.

Both tags on the same version is the intended end state: `latest` so `npm i bobquantum` works, `alpha` so anything that already pins `npm i bobquantum@alpha` keeps working. See 6.1.

Open the package page once and confirm the banner renders — that image is referenced by absolute URL precisely because npm does not resolve relative paths from the tarball reliably.

## 7. Tag the release in git

```bash
git tag -a v0.2.0-alpha.1 -m "bobquantum 0.2.0-alpha.1"
git push origin v0.2.0-alpha.1
```

The workflow file sits at `.github/workflows/bobquantum-publish.yml` in the repository root, and assumes the package is the root — no `working-directory` to keep in sync.

The tag is what the CI workflow listens for, and what the provenance attestation points at. If you already published in step 5, the tag push is safe: the workflow checks the registry first and **skips** a version that is already there instead of failing.

If you would rather have provenance on this release, skip step 5 and let step 7 publish it — the workflow publishes from the tag with `--provenance` and the version is attributed to this commit rather than a laptop.

## 8. Turn on CI for every push

`.github/workflows/ci.yml` runs the suite on Node 20.19, 22 and 24 for every push and pull request, then installs the packed tarball into an empty project and imports every entry point. Nothing to configure — open the **Actions** tab and check the first run is green.

Optionally make it required: **Settings → Branches → Branch protection → Require status checks → `test (22)`**.

## 9. Publish the documentation site (GitHub Pages)

The site lives in `site/` — plain HTML, CSS and one script, no build step, no external requests.

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. Push to `main` (or run **Actions → Deploy site to GitHub Pages → Run workflow**).
3. The URL will be `https://the-sovereign-protocol.github.io/bobquantum/`.

From the command line, once, with admin rights on the repo:

```bash
gh api -X POST repos/The-Sovereign-Protocol/bobquantum/pages \
  -f build_type=workflow
gh api repos/The-Sovereign-Protocol/bobquantum/pages   # expect build_type: workflow
```

Then confirm `https://the-sovereign-protocol.github.io/bobquantum/` loads, the banner art appears, and the size lab changes numbers when you click a scheme.

`package.json` points `homepage` at that URL. If your Pages URL differs, update `homepage` and re-publish (a metadata-only patch is fine).

## 10. First-release checklist

Copy this into the release issue and tick it:

- [ ] `npm test` green locally and in CI
- [ ] `npm run pack:check` shows 101 files and no tests
- [ ] `npm view bobquantum dist-tags` shows `latest` and `alpha` on the same version
- [ ] tarball installed into an empty project; import + CLI work
- [ ] banner image visible on the npm package page
- [ ] `git tag v0.2.0-alpha.1` pushed and matches `package.json`
- [ ] provenance: publish via the workflow, `npm audit signatures` passes
- [ ] Pages deployed; `homepage` matches
- [ ] `SECURITY.md` linked from the npm page and the repo
- [ ] README install block switched from "clone" to `npm i bobquantum`

---

## 6.1 Dist-tags: `latest` follows the release line

Earlier revisions of this document insisted that a prerelease must never sit on `latest`,
and the first releases were published under `alpha` only. That was wrong for this package,
and it was reversed on 2026-12-11. The reasons are worth keeping, because the instinct
comes back every time somebody notices an alpha on `latest`:

1. **npm's install box is generated.** Every package page prints `npm i <name>`. Nothing
   in the repository can change or remove it. The only available answer is to make that
   command resolve.
2. **With no `latest`, it resolves to nothing.** `npm i bobquantum` fails with *"No
   matching version found"*. The one command the page invites people to run is the one
   command that breaks.
3. **npmjs.com renders the README of the `latest` version.** A stale `latest` shows a stale
   page — which is exactly how the corrected README in 0.2.0-alpha.2 stayed invisible.
4. The risk the old rule was guarding against — somebody silently receiving a prerelease —
   is already answered by the version string. `0.2.0-alpha.3` says what it is, and semver
   ranges like `^1.0.0` will not match it.

So the policy is now npm's own: **`latest` points at the newest release, prerelease or
not**, and prereleases additionally carry an `alpha` alias for anything that already pins
that tag.

```
latest: 0.2.0-alpha.3
alpha:  0.2.0-alpha.3
```

The publish workflow does this by publishing with `--tag latest` and then mirroring the
version onto `alpha`. Mirroring is a dist-tag write, which is a **separate permission**
from publishing — see below.

### Moving a tag by hand

```bash
npm dist-tag add bobquantum@0.2.0-alpha.3 latest   # point the install box somewhere
npm dist-tag add bobquantum@0.2.0-alpha.3 alpha
npm dist-tag ls bobquantum
```

Or, without a terminal: **Actions → “npm dist-tags” → Run workflow**. It lists the tags and
can delete one, which is the only operation that ever needs doing by hand.

### The package page renders the `latest` version

npmjs.com shows the README of whatever version `latest` points at — not the newest
one. While `latest` sat on `0.2.0-alpha.1`, the page kept rendering alpha.1's README,
which is why the Install section shipped in alpha.2 was invisible there. Fixing the tag
fixes what the page displays.

### Why the bootstrap token cannot delete the tag

Removing a dist-tag is a **separate permission** from publishing. A granular token
issued as *Read and write (stage only)* — which is what npm now steers CI toward —
publishes by staging, and answers `403 Forbidden` on the tag endpoint. Observed here on
2026-12-11, from the `npm-dist-tags` workflow:

```
npm error code E403
npm error 403 Forbidden - DELETE https://registry.npmjs.org/-/package/bobquantum/dist-tags/latest
```

There is no dist-tag editor on npmjs.com; the CLI and OIDC are the only interfaces. So
the permission has to be granted, either way, in the browser:

| Route | Steps | Notes |
|---|---|---|
| **Trusted publisher** (recommended) | package → **Settings → Trusted publishing → GitHub Actions**, workflow `bobquantum-publish.yml`, tick **npm publish** *and* **Allow npm dist-tag** | OIDC tag operations need npm CLI ≥ 12.2.0; the workflow pins `npm@12`. Delete `NPM_TOKEN` afterwards so the job actually uses OIDC. |
| **Full-write token** | new granular token with **Read and write** (not *stage only*), saved over `NPM_TOKEN` | Works immediately, keeps a long-lived secret — the thing this repo is trying to get rid of. |

A trusted-publisher configuration must complete a successful publish within two days of
being created or it expires, so create it when the next release is close.

The same permission is what lets the workflow keep the `alpha` alias in step with `latest`.
If it is missing, the publish still lands on `latest` (that tag is set by the publish
itself) and the alias step reports a warning instead of failing the run.

Two other facts about the published package, so nobody has to rediscover them:

- `0.0.0-stage` appears in the version list. It is npm's staging placeholder, created
  when a publish is staged before it is approved — not a release, and not installable
  as anything but that exact string. Leave it alone.
- **npm's install box cannot be edited.** The panel above the README on npmjs.com prints
  `npm i <package-name>` — generated from the name, not from anything in the repo. With no
  `latest` tag that command resolves to nothing, so the correction has to live in the README
  text, which means it only reaches the page when a version containing it is published. That
  is why 0.2.0-alpha.2 exists with no code changes at all.
- The `Verify what landed` step failed on the run that published successfully. That was
  a false negative: it slept 5 s, then `npm view` hit a registry that had not caught up
  and exited 1. It now polls for up to a minute and asserts the tag actually points at
  the version it published.

---

## Publishing from a phone (no terminal)

Everything below is doable in a mobile browser. It uses a token **once**, because the first release can never use trusted publishing — a trusted publisher can only be attached to a package that already exists.

1. **npmjs.com** → *Access Tokens* → **Generate New Token → Granular**
   - Name: `bobquantum-bootstrap` · Expiry: **7 days**
   - Packages and scopes: **All packages**, **Read and write**
   - **Bypass 2FA:** on (needed for an unattended CI run)
   - Copy the token.
2. **github.com → this repo → Settings → Secrets and variables → Actions → New repository secret**
   - Name: `NPM_TOKEN` · Value: the token.
3. **Actions → Publish bobquantum → Run workflow** → branch `main`, tag `latest`, dry run **off** → **Run workflow**.
4. Watch it go green. It prints the dist-tags at the end; expect `latest` and `alpha` on the version it just published.
6. **Immediately afterwards:** create the trusted publisher (previous section, tick `npm publish` **and** `manage dist-tags`) and **delete the `NPM_TOKEN` secret**. Every later release then publishes with no token at all.

The workflow warns in the run log when it is using the bootstrap token, so a leftover secret is visible rather than silent. 2FA-bypass tokens are being switched off for direct publishing around January 2027 — this path exists for exactly one release.

### Releases may be staged, and that is expected

npm 12 can take an `npm publish` and put the version into a **staging area** instead of
the registry. The step exits 0, nothing is installable, and a maintainer approves the
release with 2FA. This is npm's policy for CI publishing, and it becomes the only path
as 2FA-bypass tokens are retired in January 2027 — so it is worth recognising rather
than debugging.

What it looks like here:

- `Publish` exits 0 and prints `::warning::This release was STAGED, not published`
- `Verify what landed` fails with `<version> is staged, not live`. That failure is
  correct: a verifier that calls a staged release published is lying to you.
- the release needs one person with a 2FA device:

  1. **npmjs.com → account settings → Staged Packages**
  2. check the version, the dist-tag it will publish under, and the SHASUM
  3. **Approve** (or **Add to batch → Approve**) and complete the 2FA challenge

The dist-tag is settled when the version is staged: approving a release staged with
`--tag alpha` puts it on `alpha`, and the tag cannot be changed afterwards. Staging the
wrong tag means **Reject**, then publish again.

A version that is already staged cannot be published again as a direct publish, so a
re-run of the workflow fails with a message saying so. That is not a second problem;
it is the same one waiting for approval.

### `E404` on the publish PUT means the OIDC identity is not recognised

Observed 2026-12-11 while publishing `0.2.0-alpha.3` over OIDC:

```
npm notice publish Signed provenance statement with source and build information from GitHub Actions
npm error code E404
npm error 404 Not Found - PUT https://registry.npmjs.org/bobquantum - Not found
```

Provenance signing succeeding proves the OIDC token was minted; the `404` is the registry
saying that token has no publish rights on this package. It is almost always the trusted
publisher record not matching the run. Check, in this order:

| Field | Must be exactly |
|---|---|
| Organization or user | `The-Sovereign-Protocol` |
| Repository | `bobquantum` |
| Workflow filename | `bobquantum-publish.yml` — **the filename only**, not `.github/workflows/bobquantum-publish.yml` |
| Environment name | empty — the workflow declares no `environment:` |
| Allowed actions | **npm publish** ticked (and **Allow npm dist-tag** for the alias) |

A record that only allows *staged publish* also produces a failed direct publish, though
usually with a staging message rather than a bare `404`.

### If the first CI publish fails

The workflow now runs a **Check registry auth** step before packing, so the failure names itself:

| Step says | Meaning | Fix |
|---|---|---|
| `OIDC token exchange error - package not found` (HTTP 404) | The registry found no trusted-publisher record matching the id token. npm reports every kind of mismatch this way | Check the record's fields against the claims the workflow prints. The one that bit this repo: **Organization or user must carry GitHub's canonical casing**, `The-Sovereign-Protocol`, because it is compared against the `repository_owner` claim — a lowercased copy of the name never matches. Also confirm Environment name is empty when the workflow declares no `environment:`. |
| `No NPM_TOKEN secret reached this job, and bobquantum does not exist` | The secret is not visible to the job | Add it at **Settings → Secrets and variables → Actions → Repository secrets**, named exactly `NPM_TOKEN`. Environment secrets and *Variables* are not visible here. |
| `npm could not authenticate with NPM_TOKEN` | npm either never read the credential or the registry refused it — the two are different problems with the same exit code | The notice line above it carries npm's own words. `ENEEDAUTH` means no credential reached npm at all, which is a wiring fault, not a token fault. `E401`/`E403` means the token itself is wrong: regenerate it as granular, **All packages: read and write**, **Bypass 2FA** on, future expiry. |
| `NPM_TOKEN is present (N characters)` then `Authenticated as: …` | Token works | Let the Publish step run. |

**`export NODE_AUTH_TOKEN` is not a credential.** npm only ever sees that variable
through a `//registry.npmjs.org/:_authToken=${NODE_AUTH_TOKEN}` line in `.npmrc`,
and the OIDC prep step deletes exactly that line — with an empty variable it
breaks OIDC. So on the token path the workflow writes the credential where npm
actually reads it:

```bash
npm config set //registry.npmjs.org/:_authToken "$NPM_TOKEN"
```

Omitting that makes a perfectly good token look revoked, because npm had nothing
to send. This cost a release cycle to find; the check now prints npm's own error
so the next person does not repeat it.

---

## Subsequent releases

```bash
# 1. make the change + tests
npm test
# 2. bump and document
npm version 0.2.0-alpha.3 --no-git-tag-version
$EDITOR CHANGELOG.md
# 3. commit, tag, push
git commit -am "bobquantum 0.2.0-alpha.3"
git tag -a v0.2.0-alpha.3 -m "bobquantum 0.2.0-alpha.3"
git push origin main --follow-tags
# 4. publish (or let CI do it from the tag)
npm run publish:alpha
```

Mistakes, in descending order of severity:

```bash
npm deprecate bobquantum@0.2.0-alpha.2 "Use 0.2.0-alpha.3: recovery nonce check was wrong"
npm unpublish bobquantum@0.2.0-alpha.2 --force   # only within 72h, and it breaks installs
```

Prefer **deprecate**; unpublish is a last resort.

### Moving from alpha to a stable line

When the rule set is no longer a proposal and FN-DSA is final:

```bash
npm version 1.0.0 --no-git-tag-version
npm publish --tag latest --access public
```

`latest` already follows the release line, so 1.0 needs no special handling: it is simply the newest version, and the install box starts pointing at it.

## CI path, with provenance

`.github/workflows/bobquantum-publish.yml` publishes from GitHub Actions and attaches a provenance attestation linking the tarball to this commit — the strongest signal available for a crypto library, and it means the publish token never touches a laptop.

**The workflow uses trusted publishing only — there is no `NPM_TOKEN` secret, and you should not create one.** npm detects the OIDC environment from the workflow's `id-token: write` permission and authenticates as the trusted publisher you register for this repository.

One-time setup, **after** the first manual publish (a trusted publisher can only be attached to a package that exists):

1. npmjs.com → your package → **Settings → Trusted publisher → GitHub Actions**
   - **Organization or user:** `The-Sovereign-Protocol`
   - **Repository:** `bobquantum`
   - **Workflow filename:** `bobquantum-publish.yml`
   - **Environment name:** leave empty (the workflow does not use one)
   - **Allowed actions:** tick **`npm publish`** and **`Allow npm dist-tag`**. Publishers created after 3 Sep 2026 default to *staged publish only*; without the first box the workflow can stage a release but not publish it, and without the second it cannot move the `alpha` alias.
2. GitHub → **Actions → Publish bobquantum → Run workflow** → choose `latest`. No secret to add.

If you would rather have a human approve every release, leave `npm publish` unticked and use **staged publishing**: CI stages the release, and you approve it on npmjs.com with 2FA. That is the closest thing npm has to "upload it on the website", and it is the direction the 2FA-bypass deprecation is pushing everyone.

The workflow refuses to:

- publish a version that does not match a `v*` tag pushed with it,
- publish if the test suite fails.

---

## What must never happen

- A `latest` that points anywhere other than the newest release: both `npm i bobquantum` and the package page follow that tag.
- A long-lived 2FA-bypass token used to publish — it is being switched off, and it is the single most valuable thing in this repo to steal.
- `--access restricted` on a public package (it is public by `publishConfig`).
- Publishing a tarball whose `dist/` predates `src/` — `prepublishOnly` rebuilds, so do not use `--ignore-scripts`.
- A token in a commit, a screenshot, or a chat message.
