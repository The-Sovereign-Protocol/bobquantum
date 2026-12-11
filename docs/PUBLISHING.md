# Publishing `bobquantum` to npm

Exact commands, in order, for the first publish and for every release after it. Everything below was run against the packed tarball before it was written down; the only step this repository cannot perform is the login.

> **Never publish from a shared sandbox or CI box you do not control.** The publish token is equivalent to write access to the package name.

---

## 0. Preconditions

- Node **22+**, npm **10+** (`node -v && npm -v`)
- An npm account with **2FA enabled** — required to publish a public package
- Push access to `The-Sovereign-Protocol/bobquantum` (the `repository` field points there)
- The repository root **is** the package root — there is no subdirectory to `cd` into

## 0.1 Verified state of this tree

| Fact | Value |
|---|---|
| Version | `0.2.0-alpha.1` |
| Tests | **141 passing**, 26 suites (`npm test`) |
| Tarball | 101 files, **94.5 kB** packed, 378.4 kB unpacked |
| Registry name | `bobquantum` — **404, unclaimed** |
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
npm run publish:dry   # must print: "with tag alpha and public access (dry-run)"
```

If step 2's dry run prints **tag latest**, stop — a prerelease on `latest` means `npm i bobquantum` installs it for everyone who did not ask. Use the scripts, which pass `--tag` explicitly.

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

If you are on a box without a browser, create a **granular access token** on npmjs.com with:

- **Packages and scopes:** read and write, scoped to `bobquantum`
- **We recommend:** enable "Bypass 2FA" for this token, otherwise `npm publish` needs an OTP every time
- **Expiry:** short — 7 days for a one-off publish

Then:

```bash
npm config set //registry.npmjs.org/:_authToken=<TOKEN>   # or export NODE_AUTH_TOKEN=<TOKEN>
```

Do not commit a token, do not paste one into this repository, and `npm logout` afterwards if the machine is shared.

## 5. First publish

```bash
npm run publish:alpha        # = npm publish --tag alpha --access public
```

`prepublishOnly` runs the test suite first; a failure aborts the publish before anything reaches the registry.

The first publish of a new name is a **name claim**. Publish the alpha you actually mean people to install.

## 6. Verify what actually landed

```bash
# 1. tags: expect alpha, and no latest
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

Expected: `7 schemes`, an `897`-byte Falcon public key, a footprint table, and `alpha: 0.2.0-alpha.1` with **no `latest`**.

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
- [ ] `npm view bobquantum dist-tags` shows `alpha` and **not** `latest`
- [ ] tarball installed into an empty project; import + CLI work
- [ ] banner image visible on the npm package page
- [ ] `git tag v0.2.0-alpha.1` pushed and matches `package.json`
- [ ] provenance: publish via the workflow, `npm audit signatures` passes
- [ ] Pages deployed; `homepage` matches
- [ ] `SECURITY.md` linked from the npm page and the repo
- [ ] README install block switched from "clone" to `npm i bobquantum@alpha`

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

A stable version is the only one that may touch `latest`; the workflow enforces that by refusing the combination before it reaches the registry.

## CI path, with provenance

`.github/workflows/bobquantum-publish.yml` publishes from GitHub Actions and attaches a provenance attestation linking the tarball to this commit — the strongest signal available for a crypto library, and it means the publish token never touches a laptop.

One-time setup:

1. On npmjs.com → **Access Tokens** → *Granular* → package `bobquantum`, **Read and write**, **Bypass 2FA**, 30-day expiry.
2. In GitHub → **Settings → Secrets and variables → Actions** → new secret `NPM_TOKEN`.
3. GitHub → **Actions → Publish bobquantum → Run workflow** → choose `alpha`.

After the first publish you can drop the token entirely with **Trusted Publishing**: npmjs.com → package → *Settings → Trusted publisher* → GitHub Actions, repository `The-Sovereign-Protocol/bobquantum`, workflow `bobquantum-publish.yml`. Then delete `NPM_TOKEN` and the workflow publishes on OIDC alone (it upgrades the npm CLI for this — Node 22 ships npm 10, which predates trusted publishing).

The workflow refuses to:

- publish a version that does not match a `v*` tag,
- put a prerelease on `latest`,
- publish if the test suite fails.

---

## What must never happen

- A prerelease on `latest`.
- `--access restricted` on a public package (it is public by `publishConfig`).
- Publishing a tarball whose `dist/` predates `src/` — `prepublishOnly` rebuilds, so do not use `--ignore-scripts`.
- A token in a commit, a screenshot, or a chat message.
