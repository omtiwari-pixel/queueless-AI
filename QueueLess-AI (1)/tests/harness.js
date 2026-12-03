// Shared test harness: loads the real fallback venue data out of app.js and
// builds a stub `env` so the Copilot can be exercised without a browser.
const fs = require('fs');
const path = require('path');
const Copilot = require('../js/copilot.js');

function loadVenues() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
  const m = src.match(/const FALLBACK_HOSPITALS = (\[[\s\S]*?\n\]);/);
  if (!m) throw new Error('FALLBACK_HOSPITALS not found in app.js');
  return (0, eval)(m[1]);
}

function makeEnv(opts = {}) {
  const venues = opts.venues || loadVenues();
  const state = { token: null, calls: [], cancelled: 0 };
  const env = {
    venues: () => venues,
    activeToken: () => state.token,
    tokenStatus: async () => (state.token ? { people_ahead: state.token.ahead, eta_minutes: state.token.eta } : null),
    join: async ({ venueId, deptId, name, phone, priority }) => {
      state.calls.push({ venueId, deptId, name, phone, priority });
      const v = venues.find((x) => x.id === venueId); const d = v.departments.find((x) => x.id === deptId);
      const ahead = priority === 'emergency' ? 0 : d.waiting;
      state.token = { tokenNumber: 40 + d.waiting + 1, hospitalName: v.name, hospitalId: v.id, departmentName: d.name, ahead, eta: ahead * 4 || 1, simulated: true };
      return { token_id: null, token_number: state.token.tokenNumber, people_ahead: ahead, eta_minutes: state.token.eta,
        hospital_id: v.id, hospital_name: v.name, department_id: d.id, department_name: d.name, patient_name: name, simulated: true };
    },
    cancelToken: async () => { state.cancelled++; state.token = null; },
    peakHours: opts.peakHours,
    now: () => opts.now || new Date('2026-12-03T10:00:00'),
    siteLang: () => opts.lang || 'en',
    backendOnline: () => !!opts.online,
    store: opts.store,
  };
  return { env, state, venues };
}

function bot(opts) {
  const h = makeEnv(opts);
  return Object.assign(h, { copilot: Copilot.create(h.env) });
}

const textOf = (reply) => reply.parts.filter((p) => p.t === 'text').map((p) => p.text).join('\n');
const partsOf = (reply, t) => reply.parts.filter((p) => p.t === t);

module.exports = { Copilot, loadVenues, makeEnv, bot, textOf, partsOf };
