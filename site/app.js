/* BobQuantum documentation site — no dependencies. */
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ------------------------------------------------------------------ nav */

  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('stuck', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const menuBtn = $('#menuBtn');
  const mobileNav = $('#mobileNav');
  menuBtn?.addEventListener('click', () => {
    const open = menuBtn.getAttribute('aria-expanded') === 'true';
    menuBtn.setAttribute('aria-expanded', String(!open));
    mobileNav.hidden = open;
  });
  $$('#mobileNav a').forEach((a) =>
    a.addEventListener('click', () => {
      mobileNav.hidden = true;
      menuBtn.setAttribute('aria-expanded', 'false');
    }),
  );

  // scroll spy
  const sections = $$('main section[id]');
  const navLinks = $$('.nav-links a');
  if (sections.length && navLinks.length && 'IntersectionObserver' in window) {
    const spy = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.id;
          navLinks.forEach((link) =>
            link.classList.toggle('active', link.getAttribute('href') === `#${id}`),
          );
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    sections.forEach((s) => spy.observe(s));
  }

  /* --------------------------------------------------------------- reveal */

  const reveals = $$('.reveal');
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry, i) => {
          if (!entry.isIntersecting) return;
          entry.target.style.transitionDelay = `${Math.min(i * 60, 180)}ms`;
          entry.target.classList.add('in');
          obs.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  /* ---------------------------------------------------------------- toast */

  const toast = $('#toast');
  let toastTimer;
  const showToast = (message) => {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 1900);
  };

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try { document.execCommand('copy'); } finally { area.remove(); }
    }
    showToast(`Copied  ${text}`);
  };

  document.addEventListener('click', (event) => {
    const el = event.target.closest('[data-copy]');
    if (!el) return;
    copy(el.dataset.copy || el.textContent.trim());
  });

  /* ----------------------------------------------------------------- tabs */

  const tabs = $$('.tab');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => {
        const selected = t === tab;
        t.setAttribute('aria-selected', String(selected));
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !selected;
      });
    });
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      const index = tabs.indexOf(tab);
      const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      next.click();
    });
  });

  /* ------------------------------------------------------------ size lab */

  // Mirrors src/schemes/specs.ts and src/solana/size.ts.
  const SCHEMES = {
    'falcon-512': { pk: 897, sig: 666 },
    'falcon-1024': { pk: 1793, sig: 1280 },
    'ml-dsa-44': { pk: 1312, sig: 2420 },
    'ml-dsa-65': { pk: 1952, sig: 3309 },
    'ml-dsa-87': { pk: 2592, sig: 4627 },
    'slh-dsa-sha2-128s': { pk: 32, sig: 7856 },
    'slh-dsa-sha2-128f': { pk: 32, sig: 17088 },
  };
  const OVERHEAD = 201;
  const LEGACY = 1232;
  const V1 = 4096;
  const num = (n) => n.toLocaleString('en-US');

  const compactU16 = (n) => (n < 0x80 ? 1 : n < 0x4000 ? 2 : 3);

  const state = { scheme: 'falcon-512', ix: 'register' };
  const el = {
    scheme: $('#labScheme'), verdict: $('#labVerdict'), fill: $('#barFill'),
    legacyMark: $('#markLegacy'), v1Mark: $('#markV1'), ix: $('#labIx'),
    tx: $('#labTx'), head: $('#labHead'), chunks: $('#labChunks'),
    summary: $('#labSummary'), bar: $('#bar'),
  };

  function renderLab() {
    const spec = SCHEMES[state.scheme];
    const ixBytes = state.ix === 'register' ? 39 + spec.pk + spec.sig : 70 + spec.sig;
    const tx = OVERHEAD + compactU16(ixBytes) + ixBytes;
    const verdict = tx <= LEGACY ? 'legacy' : tx <= V1 ? 'v1-only' : 'oversize';
    const scale = Math.max(tx, V1) * 1.06;

    el.scheme.textContent = `${state.scheme} · ${state.ix === 'register' ? 'RegisterSlot' : 'RecoverAuthority'}`;
    el.verdict.textContent = verdict === 'legacy' ? 'fits legacy' : verdict === 'v1-only' ? 'needs v1' : 'oversize';
    el.verdict.className = `lab-verdict ${verdict === 'legacy' ? 'legacy' : verdict === 'v1-only' ? 'v1' : 'oversize'}`;

    el.fill.style.width = `${Math.min((tx / scale) * 100, 100)}%`;
    el.fill.classList.toggle('oversize', verdict === 'oversize');
    el.legacyMark.style.left = `${(LEGACY / scale) * 100}%`;
    el.v1Mark.style.left = `${(V1 / scale) * 100}%`;

    el.ix.textContent = `${num(ixBytes)} B`;
    el.tx.textContent = `${num(tx)} B`;

    const headroom = (verdict === 'legacy' ? LEGACY : V1) - tx;
    el.head.textContent = headroom >= 0 ? `${num(headroom)} B` : `−${num(-headroom)} B`;
    el.head.closest('div').querySelector('dt').textContent = headroom >= 0 ? 'Headroom' : 'Over ceiling';

    const chunks = verdict === 'oversize' ? Math.ceil(ixBytes / (V1 - OVERHEAD - 2)) : 1;
    el.chunks.textContent = `${chunks} tx${chunks === 1 ? '' : 's'}`;

    let summary;
    if (verdict === 'legacy') {
      summary = `Fits a legacy transaction with ${num(headroom)} bytes to spare — no transaction-v1 dependency.`;
    } else if (verdict === 'v1-only') {
      summary = `Fits transaction v1 with ${num(headroom)} bytes to spare; it does not fit the 1,232-byte legacy ceiling.`;
    } else {
      summary = `Does not fit: ${num(-headroom)} bytes over the 4,096-byte ceiling, so the payload needs ${chunks} transactions.`;
    }
    el.summary.textContent = summary;
    el.bar.setAttribute('aria-label', `${state.scheme} ${state.ix}: ${num(tx)} bytes — ${summary}`);
  }

  $$('#schemeChips .chip').forEach((chip) =>
    chip.addEventListener('click', () => {
      state.scheme = chip.dataset.scheme;
      $$('#schemeChips .chip').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      renderLab();
    }),
  );
  $$('[data-ix]').forEach((chip) =>
    chip.addEventListener('click', () => {
      state.ix = chip.dataset.ix;
      $$('[data-ix]').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      renderLab();
    }),
  );
  if (el.tx) renderLab();

  /* ------------------------------------------------------------ CLI demo */

  const OUTPUTS = {
    'drill falcon-512': `
── Drill · register falcon-512 on devnet ─────────────────────────────
authority    8mpkK7SEwFdiahNYf2NZUk32jz6mdp4X96o6ZDEiChQs
pq scheme    falcon-512 (FN-DSA — not yet final)
program id   DuGc4wLZUHdbtrXt7wPHPsfDxrVhWdQsXLmHqvxeXwgy
protocol tag bobquantum/v1
  [ ok ] Domain separation
  [ ok ] Signed message matches the fields
  [ ok ] Current authority signed
  [ ok ] Proof of possession of the PQ key
  [ ok ] Scheme accepted by the network
  [ ok ] Intent is fresh
  [ ok ] No live slot for this scheme
  [ ok ] Slot capacity
  mode: guarded · all required rules passed
  account    1 slot · 1589 B ix data
  tx size    1792 B — requires transaction v1, 2291 B to spare
  decoded    falcon-512 · pk 897 B · sig 653 B

── Drill · recover with falcon-512 ───────────────────────────────────
  [ ok ] PQ recovery signature
  [ ok ] Nonce unused
  [ ok ] Destination is a valid distinct key
  [ ok ] Classical signature requirement
  new auth   2EzpX5eDPc3PNkQgbchx5nRHQzqJQR2zdZHyBVDTx69G
  tx size    929 B — fits a legacy transaction with 293 B to spare
  slot       used · rotated=true

── Replay the same recovery ──────────────────────────────────────────
  rejected: no recovery account at 8mpkK7…iChQs
  the account moved, the slot is spent and the nonce is used.

── What the rules catch ──────────────────────────────────────────────
redirect   rejected by PQ recovery signature
staleness  rejected by Intent is fresh`,

    size: `
── Transaction footprint ─────────────────────────────────────────────
scheme             ix        data B  tx B   verdict   headroom
─────────────────  ────────  ──────  ─────  ────────  ────────
falcon-512         register  1602    1805   v1-only   2291
falcon-512         recover   736     939    legacy    293
falcon-1024        register  3112    3315   v1-only   781
ml-dsa-44          register  3771    3974   v1-only   122
ml-dsa-65          register  5300    5503   oversize  -1407
ml-dsa-87          register  7258    7461   oversize  -3365
slh-dsa-sha2-128s  register  7927    8130   oversize  -4034
slh-dsa-sha2-128f  register  17159   17363  oversize  -13267`,

    schemes: `
── Scheme catalogue ──────────────────────────────────────────────────
scheme             pk B  sig B  family      domain separation
─────────────────  ────  ─────  ──────────  ───────────────────────
falcon-512         897   666    lattice     length-prefixed-framing
falcon-1024        1793  1280   lattice     length-prefixed-framing
ml-dsa-44          1312  2420   lattice     fips204-context
ml-dsa-65          1952  3309   lattice     fips204-context
ml-dsa-87          2592  4627   lattice     fips204-context
slh-dsa-sha2-128s  32    7856   hash-based  fips205-context
slh-dsa-sha2-128f  32    17088  hash-based  fips205-context`,

    'keygen falcon-512': `
── Keygen · falcon-512 ───────────────────────────────────────────────
public key   897 B
secret key   1281 B (not printed)
domain       BobQuantum:client-signature:v1
register ix  1602 B → tx 1805 B`,

    scan: `
── Readiness · devnet ────────────────────────────────────────────────
account          score  risk      coverage
───────────────  ─────  ────────  ───────────────────────────
Treasury         0/3    critical  Unprotected
Deployer         1/3    high      Single point of failure
Fee payer        1/3    high      Single point of failure
Cold vault       1/3    high      Single point of failure
Ops hot wallet   2/3    moderate  Two independent assumptions

5/6 accounts survive an Ed25519 withdrawal (83%), 1 unprotected.

Most urgent:
  P1  Register a falcon-512 recovery key
      Nothing protects this account today.
  P1  Add a slh-dsa-sha2-128s (hash-based) slot — 3 accounts
      Your live slots are all lattice-based; one advance takes them all.`,

    stress: `
── Stress test · one scheme withdrawn at a time ──────────────────────
withdrawn scheme   survive  stranded
─────────────────  ───────  ────────
falcon-512         4        2
falcon-1024        5        1
ml-dsa-44          4        2
ml-dsa-65          5        1
ml-dsa-87          5        1
slh-dsa-sha2-128s  4        2
slh-dsa-sha2-128f  5        1
ed25519            5        1

A wallet holding only lattice slots disappears when the whole lattice
family does. That is what the hash-based backup is for.`,
  };

  const esc = (s) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const paint = (text) =>
    esc(text)
      .replace(/\[ ok \]/g, '[ <span class="g">ok</span> ]')
      .replace(/\b(rejected|oversize|critical)\b/g, '<span class="r">$1</span>')
      .replace(/^(── .*)$/gm, '<span class="dim">$1</span>')
      .replace(/^(──.*)$/gm, '<span class="dim">$1</span>');

  const termOut = $('#termOut');
  const termTitle = $('#termTitle');
  const cmds = $$('.cli-cmd');
  cmds.forEach((btn) =>
    btn.addEventListener('click', () => {
      cmds.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      const cmd = btn.dataset.cmd;
      termTitle.textContent = `$ npx bobquantum ${cmd}`;
      termOut.innerHTML = `<code>${paint(OUTPUTS[cmd] || '')}</code>`;
      if (reduceMotion) return;
      termOut.animate?.(
        [{ opacity: 0.15, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
        { duration: 260, easing: 'ease-out' },
      );
    }),
  );
  if (termOut && OUTPUTS['drill falcon-512']) {
    termOut.innerHTML = `<code>${paint(OUTPUTS['drill falcon-512'])}</code>`;
  }

  /* ------------------------------------------------------ lattice canvas */

  const canvas = $('#lattice');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    let nodes = [];
    let width = 0;
    let height = 0;
    let raf = 0;
    let visible = true;

    const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

    function build() {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const ratio = dpr();
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      nodes = [];
      const step = width < 640 ? 76 : 64;
      const cols = Math.ceil(width / step) + 1;
      const rows = Math.ceil(height / step) + 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          nodes.push({
            x: c * step + (r % 2 ? step / 2 : 0) + (Math.random() - 0.5) * step * 0.35,
            y: r * step + (Math.random() - 0.5) * step * 0.35,
            px: Math.random() * Math.PI * 2,
            py: Math.random() * Math.PI * 2,
            speed: 0.0012 + Math.random() * 0.0016,
            gold: Math.random() < 0.18,
            size: 1 + Math.random() * 1.5,
          });
        }
      }
    }

    const field = [];
    function draw(time) {
      ctx.clearRect(0, 0, width, height);
      const t = time || 0;

      for (const n of nodes) {
        n.dx = Math.sin(t * n.speed + n.px) * 7;
        n.dy = Math.cos(t * n.speed + n.py) * 7;
      }

      const maxDist = width < 640 ? 82 : 70;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        const ax = a.x + (a.dx || 0);
        const ay = a.y + (a.dy || 0);

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const bx = b.x + (b.dx || 0);
          const by = b.y + (b.dy || 0);
          const dx = ax - bx;
          const dy = ay - by;
          const dist2 = dx * dx + dy * dy;
          if (dist2 > maxDist * maxDist) continue;
          const alpha = (1 - Math.sqrt(dist2) / maxDist) * 0.5;
          ctx.strokeStyle = `rgba(247, 182, 44, ${alpha * 0.28})`;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
      }

      for (const n of nodes) {
        const x = n.x + (n.dx || 0);
        const y = n.y + (n.dy || 0);
        const shimmer = 0.55 + Math.sin(t * n.speed * 2 + n.px) * 0.35;
        ctx.beginPath();
        ctx.arc(x, y, n.size, 0, Math.PI * 2);
        ctx.fillStyle = n.gold
          ? `rgba(255, 216, 122, ${0.5 + shimmer * 0.4})`
          : `rgba(200, 214, 232, ${0.12 + shimmer * 0.12})`;
        ctx.fill();

        if (n.gold) {
          const grad = ctx.createRadialGradient(x, y, 0, x, y, 16);
          grad.addColorStop(0, `rgba(247, 182, 44, ${0.16 * shimmer})`);
          grad.addColorStop(1, 'rgba(247, 182, 44, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, y, 16, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function loop(time) {
      if (visible && !document.hidden) draw(time);
      raf = requestAnimationFrame(loop);
    }

    build();
    draw(0);
    if (!reduceMotion) raf = requestAnimationFrame(loop);

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { build(); draw(performance.now()); }, 160);
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(
        ([entry]) => { visible = entry.isIntersecting; },
        { threshold: 0 },
      ).observe(canvas);
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !reduceMotion && !raf) raf = requestAnimationFrame(loop);
    });
  }

  /* --------------------------------------------------------- year in footer */
  const year = new Date().getFullYear();
  const copyEl = $('.footer-base span');
  if (copyEl && year !== 2026) copyEl.textContent = `© ${year} BobQuantum contributors`;
})();
