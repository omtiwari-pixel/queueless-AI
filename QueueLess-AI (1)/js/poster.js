/* Printable "scan to join" posters, one A4 page per counter.
 *
 *   /poster.html?d=[[7,"General OPD"]]&v=Apollo%20Hospitals     names in the URL
 *   /poster.html?dept=7                                           names from the API
 *
 * The QR encodes  <site address>/?join=<counter id>  — scanning it opens the
 * join dialog for exactly that counter, so a walk-in needs no app and does
 * not have to find the venue. Works offline once loaded (the QR library is
 * vendored). All text comes from the URL and is inserted with textContent.
 */
(function () {
  'use strict';
  const qs = new URLSearchParams(location.search);
  const API_BASE = window.QUEUELESS_API_BASE ||
    (['localhost', '127.0.0.1', ''].includes(location.hostname) ? 'http://localhost:8000' : location.origin);
  const baseInput = document.getElementById('base');
  const sheets = document.getElementById('sheets');
  const hint = document.getElementById('hint');
  let counters = [];
  let venue = (qs.get('v') || '').slice(0, 80);

  function parseCounters() {
    try {
      const list = JSON.parse(qs.get('d') || '[]');
      return list.map((x) => ({ id: Number(x[0]), name: String(x[1] || '').slice(0, 60) })).filter((x) => x.id > 0).slice(0, 40);
    } catch (e) { return []; }
  }

  async function fromApi(id) {
    try {
      const res = await fetch(`${API_BASE}/api/hospitals`);
      const data = await res.json();
      for (const h of data.hospitals) {
        const d = (h.departments || []).find((x) => x.id === id);
        if (d) return { venue: h.name, counter: { id, name: d.name } };
      }
    } catch (e) { /* offline: fall through to a generic label */ }
    return null;
  }

  function cleanBase(raw) {
    try {
      const u = new URL(raw);
      return /^https?:$/.test(u.protocol) ? u.origin + u.pathname.replace(/\/+$/, '') : null;
    } catch (e) { return null; }
  }

  function render() {
    const base = cleanBase(baseInput.value);
    sheets.replaceChildren();
    if (!base) { hint.textContent = 'Enter the full site address, e.g. https://queueless.example'; return; }
    hint.textContent = 'Print at 100% on A4 (turn off "headers and footers"). Scan one with your phone before you print the lot.';
    counters.forEach((c) => {
      const url = `${base}/?join=${c.id}`;
      const qr = qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      const sheet = document.createElement('section');
      sheet.className = 'sheet';
      sheet.innerHTML = '<div class="brand"><span aria-hidden="true">⚡</span><span>Queue<b>Less</b></span></div>' +
        '<div class="venue"></div><h1 class="counter"></h1><div class="qr"></div>' +
        '<div class="cta">Scan to join the queue</div><div class="cta-hi" lang="hi">स्कैन करें और अपना टोकन लें</div>' +
        '<ol class="steps"><li><b>1</b>Scan</li><li><b>2</b>Get your token</li><li><b>3</b>Sit anywhere — we\'ll message you</li></ol>' +
        '<div class="url"></div>';
      sheet.querySelector('.venue').textContent = venue;
      sheet.querySelector('.counter').textContent = c.name || `Counter ${c.id}`;
      sheet.querySelector('.qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true, alt: `QR code: ${url}` });
      sheet.querySelector('.url').textContent = url;
      sheets.appendChild(sheet);
    });
  }

  async function init() {
    baseInput.value = qs.get('base') || location.origin;
    counters = parseCounters();
    const single = Number(qs.get('dept'));
    if (!counters.length && single > 0) {
      const found = await fromApi(single);
      counters = [found ? found.counter : { id: single, name: '' }];
      if (found && !venue) venue = found.venue;
    }
    if (!counters.length) { hint.textContent = 'No counters given. Open this page from the staff queue board, or add ?dept=<id>.'; return; }
    render();
  }

  baseInput.addEventListener('input', render);
  document.getElementById('print').addEventListener('click', () => window.print());
  init();
})();
