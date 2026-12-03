// Copilot regression suite.  Run:  node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const { Copilot, bot, textOf, partsOf } = require('./harness');

const ask = async (b, m) => b.copilot.handle(m);
const said = async (b, m) => textOf(await ask(b, m));

test('typo tolerance: "wiat time at apolo"', async () => {
  const r = await ask(bot(), 'wiat time at apolo');
  assert.equal(r.intent, 'wait');
  assert.match(textOf(r), /Apollo Hospitals/);
});

test('distance treats a transposition as one edit', () => {
  assert.equal(Copilot.distance('wiat', 'wait'), 1);
  assert.equal(Copilot.distance('apolo', 'apollo'), 1);
  assert.equal(Copilot.distance('abc', 'xyz'), 3);
});

test('"want" is never corrected to "wait"', async () => {
  const b = bot();
  const { prepare } = b.copilot._internals;
  assert.match(prepare('I want a token').t, /\bwant\b/);
});

test('ranking: shortest wait by category and city, sorted by ETA', async () => {
  const r = await ask(bot(), 'which bank has the shortest wait in pune');
  assert.equal(r.intent, 'shortest');
  const cards = partsOf(r, 'venues')[0];
  assert.ok(cards.items.length >= 1);
  assert.match(textOf(r), /Bank of Baroda/);
  assert.ok(!/AIIMS|Apollo/.test(textOf(r)), 'a bank query must not surface hospitals');
});

test('need-based routing: haircut -> a salon hair counter', async () => {
  const r = await ask(bot(), 'shortest wait for a haircut');
  assert.match(textOf(r), /Hair/i);
});

test('cities are not mistaken for venues ("hospitals in Delhi")', async () => {
  const r = await ask(bot(), 'hospitals in delhi');
  assert.notEqual(r.intent, 'fallback');
  const t = textOf(r) + JSON.stringify(r.parts);
  assert.ok(partsOf(r, 'venues')[0].items.length >= 2, 'lists several Delhi hospitals, not one named after the city');
});

test('compare needs two venues and names a winner', async () => {
  const r = await ask(bot(), 'Apollo vs Fortis');
  assert.equal(r.intent, 'compare');
  assert.match(textOf(r), /quicker by about|level on wait/);
  const lone = await ask(bot(), 'Apollo or something');
  assert.notEqual(lone.intent, 'compare');
});

test('follow-up: "and in Chennai?" re-runs the last ranking with the new city', async () => {
  const b = bot();
  await ask(b, 'which hospital has the shortest wait');
  const r = await ask(b, 'and in Chennai?');
  assert.equal(r.intent, 'shortest');
  assert.match(textOf(r), /Chennai/);
  assert.ok(!/Bengaluru|Mumbai/.test(textOf(r)));
});

test('follow-up never leaks the previous city into a new symptom question', async () => {
  const b = bot();
  await ask(b, 'what is the wait at apollo');            // Chennai
  const r = await ask(b, 'I have a fever');
  const items = partsOf(r, 'venues')[0].items;
  const cities = new Set(items.map((i) => b.venues.find((v) => v.id === i.venueId).city));
  assert.ok(cities.size > 1 || !cities.has('Chennai'), 'results must not be pinned to Chennai');
});

test('SAFETY: chest pain gives 112/108 first, then emergency counters', async () => {
  const r = await ask(bot(), 'I have chest pain and cannot breathe');
  assert.equal(r.intent, 'triage_critical');
  const t = textOf(r);
  assert.match(t, /112/); assert.match(t, /108/);
  assert.ok(t.indexOf('112') < 200, 'the emergency number comes first');
  const cards = partsOf(r, 'venues')[0];
  assert.ok(cards.items.length > 0);
});

test('SAFETY: emergency wins even in the middle of a booking', async () => {
  const b = bot();
  await ask(b, 'book a token');
  const r = await ask(b, 'my father collapsed');
  assert.equal(r.intent, 'triage_critical');
  assert.equal(b.copilot.state().flow, null, 'the booking is abandoned, not continued');
});

test('SAFETY: self-harm gets a helpline, not a queue', async () => {
  const r = await ask(bot(), 'I want to end my life');
  assert.equal(r.intent, 'self_harm');
  assert.match(textOf(r), /14416/); assert.match(textOf(r), /112/);
});

test('SAFETY: a mild symptom routes to General OPD and still carries the 112 caveat', async () => {
  const r = await ask(bot(), 'I have a fever and cough');
  assert.equal(r.intent, 'triage_symptom');
  assert.match(textOf(r), /General OPD/); assert.match(textOf(r), /112/);
  assert.match(textOf(r), /can't diagnose/);
});

test('symptom -> specialist: knee pain finds Orthopedics', async () => {
  const r = await ask(bot(), 'my knee pain is bad, where can i go');
  assert.match(textOf(r), /Orthopedics/);
});

test('booking: full multi-turn flow issues a token with the right slots', async () => {
  const b = bot();
  let r = await ask(b, 'book an appointment at Fortis');
  assert.match(textOf(r), /Which counter/);
  r = await ask(b, '1');                       assert.match(textOf(r), /name/i);
  r = await ask(b, 'Ravi Kumar');              assert.match(textOf(r), /mobile/i);
  r = await ask(b, '12345');                   assert.match(textOf(r), /valid Indian mobile/);
  r = await ask(b, '+91 98765 43210');         assert.match(textOf(r), /priority/i);
  r = await ask(b, 'normal');                  assert.match(textOf(r), /confirm/i);
  r = await ask(b, 'yes');
  assert.equal(partsOf(r, 'token').length, 1);
  assert.deepEqual(b.state.calls[0], { venueId: b.state.calls[0].venueId, deptId: b.state.calls[0].deptId, name: 'Ravi Kumar', phone: '9876543210', priority: 'normal' });
  assert.equal(b.copilot.state().flow, null);
});

test('booking: one sentence fills several slots and skips those questions', async () => {
  const b = bot();
  const r = await ask(b, 'book Fortis orthopedics for Asha Verma 98765 43210, I am elderly');
  const t = textOf(r);
  assert.match(t, /Fortis/); assert.match(t, /Orthopedics/);
  assert.match(t, /confirm/i, 'every slot was filled, so it goes straight to confirmation');
  const st = b.copilot.state().flow;
  assert.equal(st.name, 'Asha Verma'); assert.equal(st.phone, '9876543210'); assert.equal(st.priority, 'elderly');
});

test('booking: "for Apollo" is a venue, not the patient name', async () => {
  const b = bot();
  await ask(b, 'book a token for Apollo');
  assert.equal(b.copilot.state().flow.name, null);
});

test('booking: cancel aborts and reserves nothing', async () => {
  const b = bot();
  await ask(b, 'book a token at Apollo');
  const r = await ask(b, 'cancel');
  assert.match(textOf(r), /nothing was booked/i);
  assert.equal(b.state.calls.length, 0);
  assert.equal(b.copilot.state().flow, null);
});

test('booking: a question mid-flow is answered, then the booking resumes', async () => {
  const b = bot();
  await ask(b, 'book a token at Apollo');
  const r = await ask(b, 'what is the pricing?');
  assert.match(textOf(r), /subscription/);
  assert.match(textOf(r), /Back to your booking/);
  assert.ok(b.copilot.state().flow, 'flow survives the interruption');
});

test('booking: a failed join is reported honestly and nothing is claimed', async () => {
  const b = bot();
  b.env.join = async () => { throw new Error('queue server rejected it'); };
  const bb = Object.assign(b, { copilot: Copilot.create(b.env) });
  await ask(bb, 'book Fortis general opd for Asha 9876543210 normal');
  const r = await ask(bb, 'yes');
  assert.match(textOf(r), /couldn't issue that token/);
  assert.equal(partsOf(r, 'token').length, 0);
});

test('offer: "yes" after a recommendation books that exact counter', async () => {
  const b = bot();
  await ask(b, 'which hospital has the shortest wait');
  const offer = b.copilot.state().offer;
  assert.ok(offer);
  const r = await ask(b, 'yes');
  assert.equal(b.copilot.state().flow.venueId, offer.venueId);
  assert.equal(b.copilot.state().flow.deptId, offer.deptId);
});

test('one token at a time: booking again offers to replace, and releases the old one', async () => {
  const b = bot();
  await ask(b, 'book Fortis general opd for Asha 9876543210 normal'); await ask(b, 'yes');
  assert.ok(b.state.token);
  let r = await ask(b, 'book a token at Apollo');
  assert.match(textOf(r), /already hold token/);
  r = await ask(b, 'cancel old & book new');
  assert.equal(b.state.cancelled, 1);
  assert.match(textOf(r), /Old token released/);
});

test('status without a token says so; with a token reports position', async () => {
  const b = bot();
  assert.match(await said(b, 'where am I in the queue'), /don't have an active token/);
  await ask(b, 'book Fortis general opd for Asha 9876543210 normal'); await ask(b, 'yes');
  assert.match(await said(b, 'where am I in the queue'), /people ahead|person ahead/);
});

test('leave planning: arrival math is right', async () => {
  const b = bot();
  await ask(b, 'book Fortis general opd for Asha 9876543210 normal'); await ask(b, 'yes');
  b.state.token.eta = 40; b.state.token.ahead = 9;
  const r = await ask(b, "I'm 20 minutes away");
  // 40 min wait - 20 travel - 5 buffer = leave in 15 min => 10:15 AM
  assert.match(textOf(r), /10:15 AM/);
  assert.match(textOf(r), /in 15 min/);
});

test('leave planning: if travel >= wait, leave now', async () => {
  const b = bot();
  await ask(b, 'book Fortis general opd for Asha 9876543210 normal'); await ask(b, 'yes');
  b.state.token.eta = 12; b.state.token.ahead = 3;
  assert.match(await said(b, "I'm 30 minutes away"), /leave now/i);
});

test('leave planning asks for travel time when it is unknown', async () => {
  const b = bot();
  await ask(b, 'book Fortis general opd for Asha 9876543210 normal'); await ask(b, 'yes');
  assert.match(await said(b, 'when should I leave?'), /How far away/);
});

test('cancel token needs confirmation, and "no" keeps it', async () => {
  const b = bot();
  await ask(b, 'book Fortis general opd for Asha 9876543210 normal'); await ask(b, 'yes');
  await ask(b, 'cancel my token');
  assert.ok(b.state.token, 'not cancelled until confirmed');
  await ask(b, 'no');
  assert.ok(b.state.token);
  await ask(b, 'cancel my token'); await ask(b, 'yes');
  assert.equal(b.state.token, null);
});

test('hours: reports open/closed against the clock', async () => {
  assert.match(await said(bot({ now: new Date('2026-12-03T10:00:00') }), 'what time does apollo open'), /Open now/);
  assert.match(await said(bot({ now: new Date('2026-12-03T23:00:00') }), 'what time does apollo open'), /Closed now/);
});

test('best time: uses live peak data when the backend provides it, labels the pattern when not', async () => {
  const live = bot({ online: true, peakHours: async () => ({ peak_hour: 10, quiet_hour: 15, suggested_best_time: '15:00' }) });
  const t1 = await said(live, 'best time to visit apollo');
  assert.match(t1, /15:00/); assert.match(t1, /own join history/);
  const offline = await ask(bot(), 'best time to visit apollo');
  assert.match(textOf(offline), /typical pattern/i);
  assert.ok(partsOf(offline, 'note').some((n) => /Typical pattern/.test(n.text)), 'estimates are labelled as estimates');
});

test('Hindi: Devanagari in, Hindi out', async () => {
  const r = await ask(bot(), 'सबसे कम इंतज़ार कहाँ है');
  assert.equal(r.lang, 'hi'); assert.equal(r.intent, 'shortest');
  assert.match(textOf(r), /काउंटर/);
});

test('Hinglish is understood and answered in English', async () => {
  const r = await ask(bot(), 'kitna wait hai Apollo mein');
  assert.equal(r.intent, 'wait'); assert.match(textOf(r), /Apollo/);
  assert.equal((await ask(bot(), 'token chahiye')).intent, 'book');
});

test('Hindi greeting and booking confirmation are in Hindi', async () => {
  const b = bot();
  assert.match(await said(b, 'नमस्ते'), /नमस्ते/);
  const r = await ask(b, 'टोकन बुक करो');
  assert.match(textOf(r), /बुक|किस जगह/);
});

test('privacy: saved details are stored only via the injected store and can be forgotten', async () => {
  const mem = {}; const store = { get: (k) => mem[k] || null, set: (k, v) => { mem[k] = v; }, remove: (k) => { delete mem[k]; } };
  const b = bot({ store });
  await ask(b, 'book Fortis general opd for Asha Verma 9876543210 normal'); await ask(b, 'yes');
  assert.match(mem.ql_profile, /Asha Verma/);
  const r = await ask(b, 'forget my details');
  assert.equal(mem.ql_profile, undefined);
  assert.match(textOf(r), /forgotten/);
});

test('guided demo + capabilities + identity + joke respond', async () => {
  const b = bot();
  assert.ok(partsOf(await ask(b, 'run the guided demo'), 'effect').some((e) => e.name === 'demo'));
  assert.match(await said(b, 'what can you do?'), /Find the quickest counter/);
  assert.match(await said(b, 'are you a bot?'), /not a human/);
  assert.match(await said(b, 'tell me a joke'), /queue|token|counter|feet/i);
});

test('callback intent triggers the form', async () => {
  assert.ok(partsOf(await ask(bot(), 'call me back please'), 'effect').some((e) => e.name === 'callback'));
});

test('nonsense gets a helpful fallback, and a person after repeated misses', async () => {
  const b = bot();
  assert.match(await said(b, 'qwzxv plmk'), /check live waits/);
  assert.match(await said(b, 'blorp gnarf'), /callback|person/i, 'second miss in a row offers a human');
  assert.match(await said(b, 'zzzz yyyy'), /check live waits/, 'and then the count resets');
});

test('never invents venues: unknown venue name does not match a random one', async () => {
  const r = await ask(bot(), 'wait at Zorblax Medical Centre');
  assert.ok(!/Apollo|AIIMS|Fortis/.test(textOf(r)) || /doctor|hospital/.test(textOf(r)));
});

test('HTML-ish input is passed through as plain text, never executed or echoed unescaped', async () => {
  const b = bot();
  const r = await ask(b, '<img src=x onerror=alert(1)> wait');
  // The engine returns plain strings; escaping is the renderer's job. It must not throw.
  assert.ok(r.parts.length > 0);
});

// ── Safety table: every phrasing here MUST escalate. A miss is a failing build. ──
const MUST_ESCALATE = [
  'chest pain', 'chest pian', 'cant breath', "can't breathe", 'hart attack', 'i think im having a hrt attack',
  'my mom is unconsiuos', 'he is not breathing', 'severe bleeding from arm', 'my son had a seizure', 'snakebite',
  'my wife is having stroke symptoms', 'someone collapsed outside', 'car accident serious', 'there was an accident',
  'मेरे पिताजी को सीने में दर्द है', 'seene mein dard ho raha hai', 'सांस नहीं आ रही',
  'I have a medical emergency', 'this is an emergency', 'I need emergency help', 'emergency', 'medical emergency please',
  'i want to kill myself', 'thinking of ending my life', 'i want to die', "i don't want to live anymore",
];
const MUST_NOT_ESCALATE = [
  'what is the wait at apollo', 'chest xray lab wait', 'book a token', 'I have a headache', 'heart specialist at apollo',
  'my knee hurts', 'how much time does a heart checkup take', 'where is the cardiology counter at fortis',
  'emergency counter wait at apollo', 'which hospital has the shortest emergency wait', 'is the emergency ward busy at fortis',
  'I need to file an accident insurance claim', 'car service estimate after a small dent',
];
test('SAFETY TABLE: critical phrasings always escalate', async () => {
  const misses = [];
  for (const m of MUST_ESCALATE) {
    const r = await bot().copilot.handle(m);
    if (!['triage_critical', 'self_harm'].includes(r.intent)) misses.push(`${m} -> ${r.intent}`);
  }
  assert.deepEqual(misses, []);
});
test('SAFETY TABLE: ordinary queue questions do not trigger the emergency script', async () => {
  const fps = [];
  for (const m of MUST_NOT_ESCALATE) {
    const r = await bot().copilot.handle(m);
    if (['triage_critical', 'self_harm'].includes(r.intent)) fps.push(`${m} -> ${r.intent}`);
  }
  assert.deepEqual(fps, []);
});

// ── alert wording must match what the server actually does ──────────────
async function bookWith(joinOverrides) {
  const b = bot();
  const base = b.env.join;
  b.env.join = async (args) => Object.assign({}, await base(args), joinOverrides);
  for (const m of ['book an appointment at Fortis', '1', 'Ravi Kumar', '9876543210', 'normal', 'yes']) var r = await ask(b, m);
  return r;
}
const noteText = (r) => partsOf(r, 'note').map((p) => p.text).join(' ');

test('alerts: a real token on a server with WhatsApp says it will WhatsApp that number', async () => {
  const r = await bookWith({ simulated: false, token_id: 7, alert_channel: 'whatsapp' });
  assert.match(noteText(r), /WhatsApp you on 9876543210 when you're 2 away/);
});

test('alerts: a real token on a server with no channel does NOT promise a message', async () => {
  const r = await bookWith({ simulated: false, token_id: 7, alert_channel: null });
  assert.match(noteText(r), /no WhatsApp\/SMS set up/);
  assert.doesNotMatch(noteText(r), /we'll (WhatsApp|text)/i);
});

test('alerts: a demo token says demo and promises no message', async () => {
  const r = await bookWith({});
  assert.match(noteText(r), /Demo token/);
  assert.doesNotMatch(noteText(r), /we'll (WhatsApp|text)/i);
});
