/* QueueLess Copilot — the assistant's brain.
 *
 * Runs entirely in the browser, so it works on a static host with no
 * backend and no internet. When a backend is reachable the host page feeds
 * it live data through `env`; the reasoning is the same either way.
 *
 * What it does (all deterministic - no model, no API key):
 *   - typo-tolerant understanding (edit-distance correction against a
 *     vocabulary built from the live venue data) + Hindi / Hinglish input
 *   - conversation memory: follow-ups ("and in Delhi?"), pronouns ("book
 *     it"), offers ("yes" after a recommendation)
 *   - safety triage: critical symptoms get emergency numbers FIRST, then the
 *     nearest emergency counters ranked by live wait
 *   - symptom / need -> the right counter, ranked by live wait
 *   - a full multi-turn booking flow that fills slots from a single sentence
 *   - "when should I leave?" planning from live ETA + your travel time
 *
 * Contract: `create(env).handle(text)` -> Promise<{parts, chips, intent, lang}>
 * where parts are {t:'text'|'venues'|'token'|'effect'|'note', ...}.
 * See the `env` description above `create`.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QLCopilot = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ───────────────────────── text utilities ───────────────────────── */

  function norm(s) {
    return String(s || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC')
      .toLowerCase()
      .replace(/[’‘`]/g, "'")
      .replace(/[^\p{L}\p{M}\p{N}#+'\s.:/&-]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Damerau-Levenshtein (adjacent transposition counts as one edit) so
  // "wiat" -> "wait" is distance 1, like a real typo.
  function distance(a, b) {
    if (a === b) return 0;
    const al = a.length, bl = b.length;
    if (Math.abs(al - bl) > 2) return 3;
    const d = [];
    for (let i = 0; i <= al; i++) { d[i] = [i]; }
    for (let j = 0; j <= bl; j++) { d[0][j] = j; }
    for (let i = 1; i <= al; i++) {
      for (let j = 1; j <= bl; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
      }
    }
    return d[al][bl];
  }

  const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + 's')}`;

  function fmtMins(m) {
    m = Math.round(m);
    if (m < 1) return 'under a minute';
    if (m < 90) return `${m} min`;
    const h = Math.floor(m / 60), r = m % 60;
    return r ? `${h} h ${r} min` : `${h} h`;
  }

  function fmtClock(date) {
    return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
      .replace(/\s?(am|pm)/i, (m) => ' ' + m.trim().toUpperCase());
  }

  const pick = (arr, seed) => arr[Math.abs(seed | 0) % arr.length];

  /* ───────────────────── Hindi / Hinglish understanding ───────────────────── */

  // Mapped to the English trigger words the intent patterns already know.
  // Phrases first (longest wins); matched on space-padded text so it works
  // for Devanagari, where \b does not.
  const HI_MAP = [
    ['सीने में दर्द', 'chest pain'], ['seene mein dard', 'chest pain'], ['seene me dard', 'chest pain'],
    ['सांस नहीं', 'cannot breathe'], ['saans nahi', 'cannot breathe'], ['सांस लेने में', 'difficulty breathing'],
    ['सबसे कम', 'shortest'], ['sabse kam', 'shortest'], ['sabse jaldi', 'fastest'], ['सबसे जल्दी', 'fastest'],
    ['कितना इंतज़ार', 'how long wait'], ['कितना इंतजार', 'how long wait'], ['kitna wait', 'how long wait'],
    ['kitna intezaar', 'how long wait'], ['kitna intezar', 'how long wait'], ['kitni der', 'how long'],
    ['कितनी देर', 'how long'], ['कितना समय', 'how long'], ['kitna time', 'how long'],
    ['मेरा टोकन', 'my token'], ['mera token', 'my token'], ['meri baari', 'my turn'], ['मेरी बारी', 'my turn'],
    ['टोकन चाहिए', 'need token'], ['token chahiye', 'need token'], ['टोकन बुक', 'book token'], ['token book', 'book token'],
    ['अपॉइंटमेंट', 'appointment'], ['appointment chahiye', 'need appointment'],
    ['वापस कॉल', 'call me back'], ['call karo', 'call me'], ['mujhe call', 'call me'], ['कॉल करो', 'call me'],
    ['कब निकलूं', 'when should i leave'], ['kab niklu', 'when should i leave'], ['kab nikalna', 'when should i leave'],
    ['रद्द करो', 'cancel'], ['radd karo', 'cancel'], ['cancel karo', 'cancel'],
    ['सबसे अच्छा समय', 'best time'], ['sabse accha time', 'best time'], ['kab jana', 'best time'],
    ['kab khulta', 'when opens'], ['कब खुलता', 'when opens'], ['kab band', 'when closes'], ['कब बंद', 'when closes'],
    ['नमस्ते', 'hello'], ['नमस्कार', 'hello'], ['हेलो', 'hello'], ['namaste', 'hello'],
    ['धन्यवाद', 'thanks'], ['शुक्रिया', 'thanks'], ['shukriya', 'thanks'], ['dhanyavaad', 'thanks'], ['dhanyavad', 'thanks'],
    ['अस्पताल', 'hospital'], ['aspatal', 'hospital'], ['हॉस्पिटल', 'hospital'], ['अस्पताल', 'hospital'],
    ['डॉक्टर', 'doctor'], ['बैंक', 'bank'], ['रेस्टोरेंट', 'restaurant'], ['रेस्तरां', 'restaurant'],
    ['सैलून', 'salon'], ['कॉलेज', 'college'], ['सरकारी', 'government'], ['पासपोर्ट', 'passport'], ['आधार', 'aadhaar'],
    ['इंतज़ार', 'wait'], ['इंतजार', 'wait'], ['intezaar', 'wait'], ['intezar', 'wait'], ['प्रतीक्षा', 'wait'],
    ['कतार', 'queue'], ['लाइन', 'line'], ['टोकन', 'token'], ['बुक', 'book'],
    ['बुखार', 'fever'], ['bukhar', 'fever'], ['खांसी', 'cough'], ['khansi', 'cough'], ['दर्द', 'pain'], ['dard', 'pain'],
    ['सिरदर्द', 'headache'], ['पेट दर्द', 'stomach pain'], ['चोट', 'injury'], ['chot', 'injury'],
    ['आपातकाल', 'emergency'], ['इमरजेंसी', 'emergency'], ['एमरजेंसी', 'emergency'],
    ['नज़दीक', 'nearby'], ['नजदीक', 'nearby'], ['najdik', 'nearby'], ['paas mein', 'nearby'], ['पास में', 'nearby'],
    ['दिखाओ', 'show me'], ['dikhao', 'show me'], ['दिखाइए', 'show me'], ['बताओ', 'tell me'], ['batao', 'tell me'],
    ['बताइए', 'tell me'], ['मदद', 'help'], ['madad', 'help'], ['भाषा', 'language'], ['bhasha', 'language'],
    ['बुज़ुर्ग', 'elderly'], ['बुजुर्ग', 'elderly'], ['buzurg', 'elderly'], ['गर्भवती', 'pregnant'], ['दिव्यांग', 'disabled'],
    ['दिल्ली', 'delhi'], ['मुंबई', 'mumbai'], ['पुणे', 'pune'], ['चेन्नई', 'chennai'], ['बेंगलुरु', 'bengaluru'],
    ['बेंगलोर', 'bengaluru'], ['हैदराबाद', 'hyderabad'], ['लखनऊ', 'lucknow'], ['अपोलो', 'apollo'], ['एम्स', 'aiims'],
    ['कीमत', 'price'], ['qimat', 'price'], ['kimat', 'price'],
  ].sort((a, b) => b[0].length - a[0].length);

  const HINGLISH_MARKERS = new Set(['kitna', 'kitni', 'chahiye', 'batao', 'dikhao', 'mujhe', 'mera', 'meri', 'nahi', 'shukriya', 'intezaar', 'kab', 'karo', 'hai']);

  function applyHiMap(n) {
    let s = ` ${n} `;
    for (const [from, to] of HI_MAP) {
      const key = ` ${norm(from)} `;
      let guard = 0;
      while (s.includes(key) && guard++ < 8) s = s.replace(key, ` ${to} `);
    }
    return s.replace(/\s+/g, ' ').trim();
  }

  const hasDevanagari = (s) => /[ऀ-ॿ]/.test(s);

  /* ─────────────────────────── Hindi replies ─────────────────────────── */

  const HI = {
    greeting: 'नमस्ते! 👋 मैं QueueLess AI असिस्टेंट हूँ। मैं किसी भी अस्पताल, बैंक, रेस्टोरेंट, कॉलेज, सरकारी दफ़्तर, सैलून या स्टोर का लाइव इंतज़ार बता सकता हूँ और आपके लिए टोकन भी बुक कर सकता हूँ। क्या चाहिए?',
    thanks: 'कोई बात नहीं! 🙂 और कुछ चाहिए तो बताइए।',
    fallback: 'माफ़ कीजिए, मैं समझ नहीं पाया। आप पूछ सकते हैं: "Apollo में कितना इंतज़ार है?", "सबसे कम इंतज़ार कहाँ है?" या "टोकन बुक करो"।',
    ask_venue: 'किस जगह के लिए बुक करूँ? किसी अस्पताल, बैंक या सैलून का नाम बताइए (जैसे "Apollo", "HDFC")। बीच में कभी भी **रद्द** कह सकते हैं।',
    ask_counter: '**{venue}** में कौन सा काउंटर? नंबर या नाम बताइए:',
    ask_name: 'टोकन पर कौन सा नाम लिखूँ?',
    ask_phone: 'आपका मोबाइल नंबर? (जब आपकी बारी पास होगी तब अलर्ट भेजेंगे)',
    ask_priority: 'कोई प्राथमिकता? **आपातकाल**, **गर्भवती**, **बुज़ुर्ग**, **दिव्यांग** या **सामान्य**। (काउंटर पर स्टाफ़ पुष्टि करता है।)',
    confirm: 'पुष्टि कीजिए: **{name}** के लिए **{venue}** — {dept}, प्राथमिकता: {priority}। टोकन ले लूँ?',
    booked: 'हो गया! टोकन **#{n}** — **{venue}** ({dept})। आपके आगे **{ahead}** लोग, लगभग **{eta}**। आप निश्चिंत होकर जा सकते हैं।',
    cancelled_flow: 'ठीक है, कुछ भी बुक नहीं हुआ। जब चाहें "टोकन बुक करो" कहिए।',
    emergency: '⚠️ यह आपातकाल लग रहा है। **तुरंत 112 (या एम्बुलेंस के लिए 108) पर कॉल करें** — कतार में न रुकें। नीचे नज़दीकी इमरजेंसी काउंटर हैं। मैं डॉक्टर नहीं हूँ; मैं सिर्फ़ रास्ता बता सकता हूँ।',
    shortest: 'अभी सबसे कम इंतज़ार वाले विकल्प ({n} काउंटर में से, लाइव):',
    wait_at: '**{venue}** की लाइव कतार:',
    status_none: 'अभी आपके पास कोई सक्रिय टोकन नहीं है। कहिए तो मैं बुक कर दूँ।',
    status: 'टोकन **#{n}** — **{venue}**: आपके आगे **{ahead}** लोग, लगभग **{eta}**।',
    yes_yes: 'ठीक है।',
  };

  /* ───────────────────────── knowledge tables ───────────────────────── */

  const CATEGORY_KEYWORDS = {
    hospital: ['hospital', 'clinic', 'doctor', 'opd', 'medical', 'patient', 'physician', 'specialist', 'nursing home'],
    bank: ['bank', 'atm', 'cheque', 'check deposit', 'passbook', 'deposit', 'loan', 'forex', 'kyc', 'locker'],
    restaurant: ['restaurant', 'cafe', 'coffee', 'dine', 'dining', 'table', 'eat', 'food', 'lunch', 'dinner', 'biryani'],
    college: ['college', 'university', 'campus', 'admission', 'hostel', 'student', 'exam', 'placement', 'fees'],
    govt: ['govt', 'government', 'passport', 'rto', 'aadhaar', 'aadhar', 'licence', 'license', 'municipal', 'certificate', 'property tax', 'ration'],
    salon: ['salon', 'spa', 'haircut', 'barber', 'beauty', 'grooming', 'facial', 'massage', 'beard', 'hair'],
    service: ['repair', 'servicing', 'mechanic', 'warranty', 'service cent', 'car service', 'garage', 'laptop', 'phone repair'],
    retail: ['retail', 'mall', 'grocery', 'shopping', 'checkout', 'store', 'food court', 'trial room'],
  };
  const CATEGORY_LABEL = {
    hospital: 'hospitals', bank: 'banks', restaurant: 'restaurants', college: 'colleges', govt: 'government offices',
    salon: 'salons & spas', service: 'service centres', retail: 'retail & food courts',
  };
  const CATEGORY_SINGULAR = {
    hospital: 'hospital', bank: 'bank', restaurant: 'restaurant', college: 'college', govt: 'government office',
    salon: 'salon', service: 'service centre', retail: 'store',
  };

  // need / symptom -> the counter that serves it. [keyword pattern, counter-name pattern]
  const NEED_TO_COUNTER = [
    [/\b(heart|cardio\w*|cardiac|ecg|palpitation\w*|blood pressure|bp)\b/, /cardi|ecg/i],
    [/\b(bone|ortho\w*|fracture|knee|joint|spine|sprain\w*|back pain|shoulder)\b/, /ortho/i],
    [/\b(eye|eyes|vision|cataract|optic\w*|glasses|spectacles?)\b/, /\beye|optical/i],
    [/\b(child|children|kid|kids|baby|infant|pediatric\w*|paediatric\w*|newborn)\b/, /pediatric/i],
    [/\b(vaccin\w*|immuni[sz]\w*|jab|booster)\b/, /vaccin/i],
    [/\b(pregnan\w*|maternity|antenatal|delivery|gynae?c\w*)\b/, /maternity/i],
    [/\b(cancer|oncolog\w*|chemo\w*|tumou?r)\b/, /oncolog/i],
    [/\b(brain|neuro\w*|migraine|epilep\w*)\b/, /neuro/i],
    [/\b(x.?ray|blood test|scan|mri|diagnostic\w*|sample|urine|lab|test report)\b/, /lab|diagnos|tests/i],
    [/\b(medicine|medicines|pharmacy|chemist|tablet\w*|prescription)\b/, /pharmacy/i],
    [/\b(emergency|trauma|accident|ambulance)\b/, /emergency|trauma/i],
    [/\b(fever|cough|cold|flu|stomach|headache|vomit\w*|nausea|diarrh\w*|rash|sore throat|infection|dizz\w*|checkup|check.?up|general|opd|sick|unwell|body ache)\b/, /general opd|\bopd\b/i],
    [/\b(forex|currency|foreign exchange|dollars?|demat|wealth|investment)\b/, /forex|demat|wealth/i],
    [/\b(loans?|mortgage|emi|home loan|car loan)\b/, /loan|mortgage/i],
    [/\b(new account|open an? account|account opening|kyc|savings account)\b/, /account|kyc/i],
    [/\b(cash|withdraw\w*|teller|cheque|deposit)\b/, /cash|teller/i],
    [/\b(pension\w*|senior citizen\w*)\b/, /pension|senior/i],
    [/\b(lockers?)\b/, /locker/i],
    [/\b(relationship manager|rm desk)\b/, /relationship/i],
    [/\b(table|seating|dine in|dining|eat in)\b/, /table|seating|dine/i],
    [/\b(takeaway|take away|pickup|pick up|parcel|take out|order pickup)\b/, /takeaway|pickup/i],
    [/\b(sweets?|mithai|dessert|ice cream)\b/, /sweets|dessert/i],
    [/\b(bar|drinks?|cocktail\w*)\b/, /bar counter/i],
    [/\b(admissions?|apply|counselling|counseling)\b/, /admission/i],
    [/\b(fees?|challan|scholarship\w*)\b/, /fee|challan|scholar/i],
    [/\b(library)\b/, /library/i],
    [/\b(placements?|internship\w*|campus hiring)\b/, /placement/i],
    [/\b(hostel|accommodation)\b/, /hostel/i],
    [/\b(registrar|bonafide|transcripts?|degree|marksheet|convocation)\b/, /registrar|transcript|degree/i],
    [/\b(exam|hall ticket|revaluation)\b/, /exam/i],
    [/\b(id card|student id|biometric\w*)\b/, /student id|biometric/i],
    [/\b(document verification|verify documents?)\b/, /verification|document/i],
    [/\b(aadhaar|aadhar|enrol\w*)\b/, /enrolment|update/i],
    [/\b(update|correction|address change|name change)\b/, /update|correction/i],
    [/\b(bills?|electricity|water bill|utility)\b/, /bill/i],
    [/\b(khata|property tax|mutation|property)\b/, /khata|property/i],
    [/\b(birth|death)\b/, /birth|death/i],
    [/\b(grievance|complaint)\b/, /grievance/i],
    [/\b(passport)\b/, /document check|biometric|granting/i],
    [/\b(driving|licen[cs]e|dl)\b/, /driving|learner/i],
    [/\b(vehicle registration|rc book)\b/, /vehicle registration/i],
    [/\b(learner|l licen[cs]e)\b/, /learner/i],
    [/\b(hair|haircut|hairstyle|styling)\b/, /hair/i],
    [/\b(spa|massage)\b/, /spa/i],
    [/\b(beard|shave|trim)\b/, /beard/i],
    [/\b(skin|facial|cleanup)\b/, /skin|facial/i],
    [/\b(colou?r|dye|keratin|treatment)\b/, /colou?r|treatment/i],
    [/\b(phone|mobile|laptop|device|screen)\b/, /device|repair/i],
    [/\b(repair)\b/, /repair/i],
    [/\b(collect|collection)\b/, /collection/i],
    [/\b(car service|servicing|service booking|oil change)\b/, /service booking/i],
    [/\b(dent|denting|painting|body shop|estimate)\b/, /body shop/i],
    [/\b(insurance|claims?)\b/, /insurance/i],
    [/\b(billing|checkout|bill counter)\b/, /billing/i],
    [/\b(express|few items)\b/, /express/i],
    [/\b(biryani)\b/, /biryani/i],
    [/\b(noodles?|wok|chinese)\b/, /wok|noodle/i],
    [/\b(trial rooms?|try clothes|fitting)\b/, /trial/i],
  ];

  // Symptoms that need an ambulance, not a queue.
  // Someone plainly saying it IS an emergency ("emergency", "I need emergency
  // help", "this is an emergency") gets the 112 answer. Anchored on purpose so
  // a question like "emergency counter wait at apollo" is still a normal query.
  const EMERGENCY_SAY_RE = /^(?:(?:it'?s|its|this is|i have|i need|we have|there'?s|there is|i'?m having|having|help[ ,!]*)\s+)?(?:an?\s+)?(?:medical\s+|health\s+)?emergency(?:\s+help|\s+please|\s+now)?[.! ]*$/;
  const CRITICAL_RE = /\b(he?a?rt attack|(can'?t|cannot|unable to|not able to|hard to|trouble|difficulty|problem) ?(to )?breath\w*|(serious|major|severe|bad|terrible|horrible) (car |road |bike |train )?(accident|crash)|accident\b.{0,25}\b(serious|severe|injur\w*|bleeding|hurt)|chest pain|chest tightness|heart attack|cardiac arrest|cannot breathe|can'?t breathe|difficulty breathing|trouble breathing|short(ness)? of breath|not breathing|breathless\w*|unconscious\w*|unresponsive|passed out|fainted|seizure\w*|convuls\w*|stroke|face droop\w*|slurred speech|severe bleeding|heavy bleeding|bleeding (a lot|heavily|badly|profusely)|snake ?bite|poison\w*|overdose|collapsed|choking|major accident|serious accident|severe burn\w*)\b/;
  const SELF_HARM_RE = /\b(suicid\w*|kill myself|end(ing)? (my|his|her|their) (own )?life|end(ing)? it all|take my own life|self.?harm|want to die|hurt myself|(don'?t|do not) want to live|no reason to live)\b/;
  const SYMPTOM_RE = /\b(fever|cough|cold|flu|headache|migraine|stomach|vomit\w*|nausea|diarrh\w*|rash|pain|ache|sore throat|infection|injur\w*|sprain\w*|fracture|swelling|dizz\w*|allergy|toothache|earache|sick|unwell|not feeling well|body ache|weak|weakness)\b/;

  const CITY_ALIASES = {
    bangalore: 'Bengaluru', blr: 'Bengaluru', bombay: 'Mumbai', madras: 'Chennai', delhi: 'New Delhi',
    'new delhi': 'New Delhi', hyd: 'Hyderabad', poona: 'Pune', ncr: 'New Delhi',
  };
  const VENUE_ALIASES = {
    sbi: 'State Bank of India', pnb: 'Punjab National Bank', bob: 'Bank of Baroda', kokilaben: 'Kokilaben Dhirubhai Ambani Hospital',
    cmc: 'CMC Vellore', kgmu: 'KGMU Trauma Centre', max: 'Max Super Speciality Hospital',
  };

  const GENERIC_NAME_WORDS = new Set(['hospital', 'hospitals', 'clinic', 'bank', 'salon', 'spa', 'service', 'centre', 'center', 'college', 'university', 'office', 'kendra', 'seva', 'mall', 'food', 'court', 'national', 'general', 'state', 'city', 'authorised', 'district', 'government', 'municipal', 'central', 'billing', 'rooms', 'trial', 'student', 'services', 'admissions', 'campus', 'north', 'wellness', 'cuts', 'the', 'and', 'for', 'new', 'one', 'hub', 'super', 'health', 'care', 'speciality', 'institute', 'children', 'trauma', 'coffee', 'cafe', 'regional']);

  // Common English words the typo-corrector must never touch ("want" is one
  // letter from "wait", for instance).
  const COMMON = new Set('the and for with want need have this that what when where which there here from about near time long will would could should name number phone please help show tell give find take make much many some more less best good like just also open close today now one two three four five six seven eight nine ten who how why can you your yours mine mind live line lines here then them they their been being does done into only over very after again than that those these such same other any all each both few most own too out off down also still even ever must might shall may let get got put say said see seen way day days week month year hours hour mins minute minutes people person place places thing things work works book booked token tokens right left back next last first second turn turns lets cant dont wont isnt arent wasnt life die dying dead hurt kill end myself himself herself body heart head chest hand hands leg legs arm arms blood breath'.split(' '));

  const INTENT_WORDS = 'wait waiting waits queue token tokens appointment booking book cancel callback hospital hospitals clinic doctor bank banks salon salons restaurant restaurants college colleges office government passport aadhaar shortest quickest fastest crowded busy emergency pain fever cough headache stomach cardiology orthopedics pediatrics maternity oncology neurology pharmacy emergency opd loan forex account pension locker table takeaway haircut massage repair billing admission hostel library placement hours timings pricing priority elderly pregnant disabled accessibility language compare nearby nearest best recommend status position leave appointment network'.split(' ');

  /* ─────────────────────────── intent patterns ─────────────────────────── */

  // [regex, weight]. Score = sum of matched weights. Ties go to the earlier
  // intent, so order below is also specificity order.
  const INTENTS = [
    ['demo', [[/\b(guided demo|walk ?through|take (me )?on a tour|product tour|show me what you can do|run the demo|pitch)\b/, 6]]],
    ['forget', [[/\b(forget|delete|erase|clear|remove|wipe)\b.{0,14}\b(my )?(details|data|info|information|name|number|phone|history|chat|memory)\b/, 7]]],
    ['cancel', [
      [/\b(cancel|withdraw|drop|release|delete|exit|quit|leave|give up)\b.{0,22}\b(token|queue|booking|appointment|turn|line|place|spot)\b/, 6],
      [/\b(token|booking|appointment|queue)\b.{0,14}\b(cancel|withdraw|release)\b/, 6],
      [/\bgive up\b/, 3]]],
    ['leave', [
      [/\bwhen (should|do|can|must) i (leave|start|head out|set out|depart|get going|reach|come) ?(now|home|out|off)?\b.{0,24}\b(leave|start|head|depart|reach|get there|turn|token)\b/, 7],
      [/\bwhen (should|do|can) i (leave|depart|set out|head out|start from)\b/, 7],
      [/\b(time to leave|leave (by|at|for|now|home)|what time (should|do) i (leave|go))\b/, 7],
      [/\bi(?: am|'m| live| stay| reach)\s+(?:about |around |almost |roughly )?\d+(?:\.\d+)? ?(?:min|mins|minutes|hour|hours|hr|hrs|km)\b/, 5],
      [/\bi(?: am|'m)\s+(?:about |around |almost )?(?:half an hour|an hour|one hour|a quarter hour)\b/, 5],
      [/\b(travel time|commute|away from (the )?(hospital|bank|venue|there))\b/, 4]]],
    ['status', [
      [/\bmy (token|turn|position|number|place|queue|status|spot)\b/, 5],
      [/\bwhere am i\b/, 6],
      [/\bam i (next|close|up|nearly)\b/, 6],
      [/\bhow many (people )?(are )?(ahead|before|in front)\b/, 6],
      [/\bcheck (my )?(token|status|turn)\b/, 5],
      [/\btoken #?\d+\b/, 2],
      [/\bhow (far|close) (am i|is my)\b/, 6]]],
    ['book', [
      [/\b(book|booking|reserve|reservation|appointment|schedule)\b/, 5],
      [/\b(get|take|need|want|give|issue|generate|create|grab) (me )?(a |an |my |one )?(new )?token\b/, 5],
      [/\b(need|want) (a )?(token|appointment)\b/, 5],
      [/\b(join|enter|register|sign me up|enrol)\b.{0,16}\b(queue|line|waitlist|waiting list)\b/, 5],
      [/\b(line me up|queue me|put me in|get me in)\b/, 6],
      [/\bslot\b/, 2], [/\b(join|register)\b/, 1]]],
    ['compare', [[/\b(compare|versus|vs\.?|better than|which is better|difference between|or)\b/, 3]]],
    ['shortest', [
      [/\b(shortest|quickest|fastest|least busy|lowest wait|minimum wait|less wait|least crowded|least waiting|smallest queue|where should i go|where to go|go where)\b/, 6],
      [/\b(recommend|suggest|best (place|option|hospital|bank|clinic|salon|branch)|nearest|closest|which (one )?(is )?(best|better|faster|quicker))\b/, 4],
      [/\b(which|what)\b.{0,30}\b(least|lowest|shortest|minimum|smallest|less)\b/, 6]]],
    ['network', [[/\b(how busy|network status|busiest|across (the )?(network|all)|total (queue|waiting|people)|everywhere|overall|citywide|statistics now|live status)\b/, 6]]],
    ['best_time', [
      [/\b(best time|good time|right time|ideal time|when (should|to) i (come|visit|go|arrive)|when (to|should) (come|visit|go|arrive)|when is it (quiet|less crowded)|less crowded|avoid (the )?(crowd|rush)|quiet\w*|off.?peak|peak hours?|busiest (time|hour)|free time|least crowded time)\b/, 6]]],
    ['hours', [[/\b(what time (does|do|is|will)\b.{0,40}\b(open|opens|close|closes)|is\b.{0,30}\bopen\b|open(ing)? (time|hours?)|clos(e|ing) (time|at)|are you open|is it open|open (now|today|on|till|until)|timings?|working hours|when (does|do|is|are)\b.{0,40}\b(opens?|closes?)|when (opens|closes))\b/, 6]]],
    ['callback', [[/\b(call ?back|call me|ring me|phone me|talk to (an? )?(advisor|counsell?or|agent|person|human|someone)|request a call|speak to)\b/, 6]]],
    ['contact', [[/\b(contact|support|helpline|email|sales|book a demo|demo call|reach (you|us|the team))\b/, 3]]],
    ['pricing', [[/\b(price|pricing|cost|plans?|subscription|how much does|fees? for you|free trial|charges?)\b/, 5]]],
    ['no_show', [[/\b(no.?show|missed (my )?turn|i (was|got) skipped|skipped|didn'?t show|late for my turn|not present when called|rejoin)\b/, 6]]],
    ['privacy', [[/\b(privacy|private|my data|personal data|data safe|secure|security|store my|track me|gdpr|is it safe)\b/, 5]]],
    ['priority_info', [
      [/\b(priority|vip|jump (the )?(queue|line)|skip (the )?(queue|line)|how (does|do) (you )?prioriti[sz]e)\b/, 4],
      [/\b(elderly|senior citizens?|pregnan\w*|disab\w*|wheelchair|differently.?abled)\b/, 2]]],
    ['accessibility', [[/\b(accessib\w*|blind|deaf|voice (call|guidance|help)|large.?text|no smartphone|feature phone|basic phone|missed call|sms|whatsapp|kiosk|offline)\b/, 4]]],
    ['languages', [[/\b(language|languages|hindi|bengali|tamil|telugu|marathi|punjabi|gujarati|kannada|malayalam|regional|translate|in my language)\b/, 5]]],
    ['how_it_works', [[/\b(how does (it|this|queueless) work|how it works|what is queueless|what does queueless|explain|features?|tell me about (queueless|this)|about (you|queueless)|overview)\b/, 5]]],
    ['impact', [[/\b(impact|how much (time|money)|saves?|statistics|stats|results|benefits?|why queueless)\b/, 4]]],
    ['identity', [[/\b(who are you|what are you|are you (a |an )?(bot|human|real|ai|robot|person)|your name|who (made|built|created) you)\b/, 6]]],
    ['smalltalk', [[/\b(how are you|how'?s it going|what'?s up|how do you do)\b/, 5]]],
    ['joke', [[/\b(joke|funny|make me laugh|riddle)\b/, 6]]],
    ['thanks', [[/\b(thanks?|thank you|thx|ty|appreciate|cheers)\b/, 5]]],
    ['bye', [[/\b(bye|goodbye|see you|cya|that'?s all|nothing else|good night|talk later)\b/, 5]]],
    ['greeting', [[/^(hi+|hello+|hey+|hola|good (morning|afternoon|evening)|yo|sup)\b/, 5], [/\b(hello|hey there)\b/, 2]]],
    ['capabilities', [[/\b(what can you do|what do you do|how can you help|can you help|help me|help|capabilit\w*|menu|options|commands|what (all )?can i ask)\b/, 3]]],
    ['wait', [
      [/\b(wait|waits|waiting|eta|time left|estimates?|queue length|how many people)\b/, 2],
      [/\bhow long\b/, 3],
      [/\b(crowd\w*|busy|rush|line|queue)\b/, 1]]],
    ['find', [
      [/\b(show|list|find|nearby|near me|near|around|available|options|any|which|where|looking for|search)\b/, 1],
      [/\b(hospitals?|clinics?|banks?|restaurants?|caf[eé]s?|colleges?|universit\w*|salons?|spas?|venues?|offices?|cent(re|er)s?|stores?|malls?)\b/, 1]]],
  ];

  const FOLLOWABLE = new Set(['wait', 'shortest', 'find', 'best_time', 'hours', 'network', 'compare']);
  const INTERRUPTIBLE = new Set(['status', 'leave', 'wait', 'hours', 'best_time', 'priority_info', 'pricing', 'shortest', 'network', 'how_it_works', 'privacy', 'accessibility', 'languages', 'contact', 'identity', 'smalltalk']);

  const QUEUE_JOKES = [
    'Why did the token go to therapy? It had too many unresolved issues in the queue. 😄',
    'A queue is the only place where "next" is a motivational speech. 🙂',
    'I asked the counter how long. It said "five minutes". That was in 2019. ⏳',
    'The best part of a virtual queue: your feet never get an opinion about it. 🦶',
  ];

  /* ═══════════════════════════ the engine ═══════════════════════════ */

  /* env — supplied by the host page:
   *   venues()                  -> [{id,name,city,category,icon,rating,phone,open_time?,close_time?,
   *                                  departments:[{id,name,icon,counters,waiting,eta_minutes}]}]
   *   activeToken()             -> {tokenNumber, hospitalName, hospitalId, departmentName, simulated}|null
   *   tokenStatus()             -> Promise<{people_ahead, eta_minutes}|null>
   *   join({venueId,deptId,name,phone,priority}) -> Promise<booking>   (booking: see 'token' part)
   *   cancelToken()             -> Promise<void>
   *   peakHours(deptId)         -> Promise<{peak_hour, quiet_hour, suggested_best_time}|null>   (optional)
   *   now()                     -> Date
   *   siteLang()                -> 'en' | 'hi' | ...
   *   backendOnline()           -> boolean
   *   store                     -> {get(key), set(key,val), remove(key)}  (optional persistence)
   */
  function create(env) {
    const store = env.store || { get: () => null, set: () => {}, remove: () => {} };
    const now = () => (env.now ? env.now() : new Date());

    let memory = {
      last: null,          // {intent, venueId, deptId, category, city, hints}
      flow: null,          // booking / cancel confirmation in progress
      offer: null,         // {type:'book', venueId, deptId} the bot just suggested
      travelMin: null,
      misses: 0,
      turns: 0,
    };
    const profile = (() => { try { return JSON.parse(store.get('ql_profile') || '{}'); } catch (e) { return {}; } })();
    const saveProfile = () => store.set('ql_profile', JSON.stringify(profile));

    /* ── data helpers ── */
    const venues = () => env.venues() || [];
    const venueById = (id) => venues().find((v) => v.id === id) || null;
    const deptOf = (v, did) => (v && v.departments || []).find((d) => d.id === did) || null;

    const vocabCache = { key: '', set: null, list: null };
    function vocab() {
      const vs = venues();
      const key = vs.length + ':' + (vs[0] && vs[0].id);
      if (vocabCache.key === key) return vocabCache;
      const set = new Set();
      const add = (w) => { if (w && w.length >= 3) set.add(w); };
      INTENT_WORDS.forEach(add);
      // every literal word the intent patterns recognise is, by definition, a
      // known word - the corrector must never rewrite "call" into "cell"
      const addSource = (re) => (re.source.replace(/\\[a-zA-Z]/g, ' ').match(/[a-z]{3,}/g) || []).forEach(add);
      INTENTS.forEach(([, rules]) => rules.forEach(([re]) => addSource(re)));
      NEED_TO_COUNTER.forEach(([re]) => addSource(re));
      [CRITICAL_RE, SELF_HARM_RE, SYMPTOM_RE].forEach(addSource);
      Object.keys(CATEGORY_KEYWORDS).forEach((c) => CATEGORY_KEYWORDS[c].forEach((w) => w.split(' ').forEach(add)));
      Object.keys(CITY_ALIASES).forEach((w) => w.split(' ').forEach(add));
      vs.forEach((v) => {
        (norm(v.name).match(/[a-z]+/g) || []).forEach(add);
        (norm(v.city).match(/[a-z]+/g) || []).forEach(add);
        (v.departments || []).forEach((d) => (norm(d.name).match(/[a-z]+/g) || []).forEach(add));
      });
      vocabCache.key = key; vocabCache.set = set; vocabCache.list = Array.from(set);
      return vocabCache;
    }

    function typoFix(n) {
      const { set, list } = vocab();
      return n.split(' ').map((tok) => {
        if (!/^[a-z]+$/.test(tok) || tok.length < 4 || COMMON.has(tok) || set.has(tok)) return tok;
        const maxD = tok.length >= 8 ? 2 : 1;
        let best = null, bestD = 99;
        for (const w of list) {
          if (w[0] !== tok[0] || Math.abs(w.length - tok.length) > maxD) continue;
          const d = distance(tok, w);
          if (d < bestD) { bestD = d; best = w; if (d === 1) break; }
        }
        return best && bestD <= maxD ? best : tok;
      }).join(' ');
    }

    function prepare(raw) {
      const mapped = applyHiMap(norm(raw));
      const t = typoFix(mapped);
      const devanagari = hasDevanagari(raw);
      const lang = devanagari || env.siteLang && env.siteLang() === 'hi' ? 'hi' : 'en';
      const hinglish = norm(raw).split(' ').some((w) => HINGLISH_MARKERS.has(w));
      // `n` is the text BEFORE typo correction. Safety checks read both: a
      // corrector that turns "life" into "line" must never hide a crisis.
      return { raw, t, n: mapped, lang, hinglish };
    }

    const tr = (lang, key, params, fallback) => {
      let s = (lang === 'hi' && HI[key]) || fallback || HI[key] || key;
      if (params) Object.keys(params).forEach((k) => { s = s.split('{' + k + '}').join(params[k]); });
      return s;
    };

    /* ── entity extraction ── */
    function findVenues(t) {
      const vs = venues();
      const found = new Map();
      const add = (v, score) => found.set(v.id, Math.max(found.get(v.id) || 0, score));
      // aliases (sbi, pnb ...)
      Object.keys(VENUE_ALIASES).forEach((a) => {
        if (new RegExp(`\\b${a}\\b`).test(t)) {
          const v = vs.find((x) => x.name === VENUE_ALIASES[a]);
          if (v) add(v, 8);
        }
      });
      const cityWords = new Set(vs.flatMap((v) => norm(v.city).split(' ')).concat(Object.keys(CITY_ALIASES)));
      vs.forEach((v) => {
        const name = norm(v.name);
        if (t.includes(name)) { add(v, 10); return; }
        const words = (name.match(/[a-z]+/g) || []).filter((w) => w.length >= 3 && !GENERIC_NAME_WORDS.has(w) && !cityWords.has(w));
        const hits = words.filter((w) => new RegExp(`\\b${w}\\b`).test(t));
        if (hits.length) add(v, 3 + hits.length);
      });
      return Array.from(found.entries()).sort((a, b) => b[1] - a[1]).map(([id]) => venueById(id));
    }

    function findCity(t) {
      const vs = venues();
      for (const alias of Object.keys(CITY_ALIASES)) {
        if (new RegExp(`\\b${alias}\\b`).test(t)) return CITY_ALIASES[alias];
      }
      const cities = Array.from(new Set(vs.map((v) => v.city)));
      for (const c of cities) if (new RegExp(`\\b${norm(c)}\\b`).test(t)) return c;
      return null;
    }

    function findCategory(t) {
      let best = null, bestScore = 0;
      Object.keys(CATEGORY_KEYWORDS).forEach((cat) => {
        let score = 0;
        CATEGORY_KEYWORDS[cat].forEach((w) => { if (new RegExp(`\\b${w}\\w*\\b`).test(t)) score += 1; });
        if (score > bestScore) { bestScore = score; best = cat; }
      });
      return best;
    }

    function findHints(t) {
      return NEED_TO_COUNTER.filter(([kw]) => kw.test(t)).map(([, counter]) => counter);
    }

    function findPriority(t) {
      if (/\b(emergency|urgent|critical)\b/.test(t)) return 'emergency';
      if (/\b(pregnan\w*|expecting)\b/.test(t)) return 'pregnant';
      if (/\b(disab\w*|wheelchair|differently.?abled|handicap\w*|blind|deaf)\b/.test(t)) return 'disabled';
      if (/\b(elderly|senior|old age|aged|(6\d|7\d|8\d|9\d) ?(years?|yrs?|yo)?( old)?)\b/.test(t) && /\b(elderly|senior|old|years?|yrs?|aged|father|mother|dad|mom|grand\w*)\b/.test(t)) return 'elderly';
      if (/\b(normal|regular|standard|no priority|general priority)\b/.test(t)) return 'normal';
      return null;
    }

    function parseMinutes(t) {
      let m;
      if ((m = t.match(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h)\b/))) return Math.round(parseFloat(m[1]) * 60);
      if ((m = t.match(/(\d+)\s*(minutes?|mins?|m)\b/))) return parseInt(m[1], 10);
      if (/\bhalf (an )?hour\b/.test(t)) return 30;
      if (/\b(an|one) hour\b/.test(t)) return 60;
      if (/\bquarter (of an )?hour\b/.test(t)) return 15;
      if ((m = t.match(/(\d+(?:\.\d+)?)\s*km\b/))) return Math.round(parseFloat(m[1]) * 3); // ~20 km/h city traffic
      return null;
    }

    function parsePhone(raw) {
      let d = String(raw).replace(/\D/g, '');
      if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
      if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
      return /^[6-9]\d{9}$/.test(d) ? d : null;
    }

    const NOT_A_NAME = /\b(elderly|senior|pregnant|disabled|emergency|normal|urgent|fine|ok|okay|here|away|ready|sure|back|late|new|sick|unwell|fever|ill|hungry|confused|stuck|lost|waiting|coming|outside|inside|near|nearby|yes|no|cancel|stop|book|token|wait|help|please|thanks)\b/i;
    function parseName(raw) {
      const cleaned = String(raw).replace(/\b(my name is|i am|i'm|this is|name is|it'?s|call me|for)\b[:\s]*/gi, '').replace(/[.,!?]+$/g, '').trim();
      if (!/^[\p{L}][\p{L} .'-]{1,59}$/u.test(cleaned)) return null;
      if (NOT_A_NAME.test(cleaned)) return null;
      return cleaned.replace(/\s+/g, ' ').replace(/\b\p{L}/gu, (c) => c.toUpperCase());
    }

    function entities(t, raw) {
      const vs = findVenues(t);
      const phone = parsePhone(raw);
      const nameM = String(raw).match(/\b(?:my name is|name is|this is|i am|i'm)\s+([\p{L}][\p{L} .'-]{1,40})/iu);
      let forName = null;
      const forM = String(raw).match(/\bfor\s+([A-Z][\p{L}'-]+(?:\s+[A-Z][\p{L}'-]+)?)/u);
      if (forM && !findVenues(norm(forM[1])).length && !findCity(norm(forM[1]))) forName = parseName(forM[1]);
      return {
        venues: vs,
        city: findCity(t),
        category: findCategory(t),
        hints: findHints(t),
        priority: findPriority(t),
        minutes: parseMinutes(t),
        phone,
        name: (nameM ? parseName(nameM[1].replace(/\b(and|my|phone|number|mobile)\b.*$/i, '').trim()) : null) || forName,
        tokenNo: (t.match(/(?:token|#)\s?#?(\d{1,4})\b/) || [])[1] || null,
      };
    }

    /* ── ranking ── */
    function counterRows({ category, city, hints, venueIds }) {
      let rows = [];
      venues().forEach((v) => {
        if (category && v.category !== category) return;
        if (city && v.city !== city) return;
        if (venueIds && !venueIds.includes(v.id)) return;
        (v.departments || []).forEach((d) => rows.push({ v, d }));
      });
      let usedHints = false;
      if (hints && hints.length) {
        const filtered = rows.filter((r) => hints.some((h) => h.test(r.d.name)));
        if (filtered.length) { rows = filtered; usedHints = true; }
      }
      rows.sort((a, b) => (a.d.eta_minutes - b.d.eta_minutes) || (a.d.waiting - b.d.waiting));
      rows.usedHints = usedHints;
      return rows;
    }

    const bestCounter = (v, hints) => {
      const rows = counterRows({ venueIds: [v.id], hints });
      return rows[0] || null;
    };

    const rowLine = (r) => `${r.v.icon || '📍'} **${r.v.name}** (${r.v.city}) — ${r.d.name}: ${plural(r.d.waiting, 'person', 'people')} waiting, **~${fmtMins(r.d.eta_minutes)}**`;
    const cards = (rows, mode) => ({ t: 'venues', mode: mode || 'wait', items: rows.map((r) => ({ venueId: r.v.id, deptId: r.d.id })) });
    const say = (text) => ({ t: 'text', text });
    const effect = (name, arg) => ({ t: 'effect', name, arg });
    const note = (text) => ({ t: 'note', text });

    const scopeLabel = (cat, city) => `${cat ? CATEGORY_LABEL[cat] : 'venues'}${city ? ' in ' + city : ''}`;
    const dataNote = () => (env.backendOnline && env.backendOnline() ? null : note('Demo data — simulated queues. Connect the backend for live server numbers.'));

    /* ── reply plumbing ── */
    const R = (parts, chips, extra) => Object.assign({ parts: parts.filter(Boolean), chips: chips || [], intent: 'unknown' }, extra);

    // Replace, never merge: carrying a stale city or counter into the next
    // question is how an assistant ends up answering the wrong thing.
    function remember(intent, ctx) {
      const c = ctx || {};
      memory.last = { intent, venueId: c.venueId || null, deptId: c.deptId || null, category: c.category || null, city: c.city || null, hints: c.hints || [] };
    }

    const defaultChips = () => {
      const tok = env.activeToken && env.activeToken();
      if (tok) return ['Where am I in the queue?', 'When should I leave?', 'Cancel my token'];
      return ['Book a token', 'Shortest wait near me', 'I have a fever', 'Run the guided demo'];
    };

    /* ═════════════════════ intent handlers ═════════════════════ */

    const H = {};

    H.greeting = (ctx) => {
      const name = profile.name ? `, ${profile.name.split(' ')[0]}` : '';
      const text = ctx.lang === 'hi' ? tr('hi', 'greeting')
        : `Hey${name}! 👋 I'm the QueueLess Copilot. I can check live waits across every venue, **find the quickest option for what you need**, **book you a token** end to end, and tell you **when to leave home**. Try "I have a fever", "shortest wait for a haircut", or just "book a token".`;
      return R([say(text)], defaultChips());
    };

    H.thanks = (ctx) => R([say(ctx.lang === 'hi' ? tr('hi', 'thanks') : 'Anytime! 🙂 Want another wait check, or shall I help you book?')], defaultChips());
    H.bye = () => R([say('Take care! Your token (if you have one) stays safe — just open me again to check your place. 👋')], []);
    H.smalltalk = () => R([say("Doing great — I never stand in a queue. 😄 What can I sort out for you?")], defaultChips());
    H.joke = () => R([say(pick(QUEUE_JOKES, memory.turns))], ['Another one', 'Shortest wait near me', 'Book a token']);
    H.identity = () => R([say("I'm the **QueueLess Copilot** — an AI assistant that runs right in your browser, so it works even offline. I read live queue data, plan your visit and book tokens. I'm not a human and I'm not a doctor: for health emergencies I'll always point you to **112 / 108** first.")], ['What can you do?', 'Is my data safe?']);

    H.capabilities = () => R([say("Here's what I can do:\n- **Find the quickest counter** — \"shortest wait for a haircut\", \"which bank has the least queue in Pune\"\n- **Match symptoms to the right department** — \"my child has a fever\" (I'll flag real emergencies first)\n- **Book a token** — one sentence is enough: \"book Apollo cardiology for Asha, 98765 43210\"\n- **Track & plan** — \"where am I in the queue?\", \"when should I leave? I'm 25 min away\"\n- **Compare** — \"Apollo vs Fortis\"\n- **Speak your language** — Hindi & Hinglish work too, and there's a mic button 🎤")], ['Run the guided demo', 'Book a token', 'I have a fever']);

    H.demo = () => R([say("Starting a 60-second guided tour — watch the chat. 🎬"), effect('demo')], []);

    H.privacy = () => R([say("Your privacy, plainly:\n- This assistant runs **on your device**; chat text isn't sent anywhere when no backend is connected.\n- If you let me remember your name/number it's stored **only in this browser** — say **\"forget my details\"** to wipe it.\n- With the backend connected, a token needs your name and number so the venue can call you; nothing else is collected.")], ['Forget my details', 'Book a token']);

    H.forget = () => {
      ['name', 'phone'].forEach((k) => delete profile[k]);
      store.remove('ql_profile');
      memory = { last: null, flow: null, offer: null, travelMin: null, misses: 0, turns: memory.turns };
      return R([say('Done — I\'ve forgotten your saved details and this conversation\'s context. 🧹'), effect('clear_chat_store')], defaultChips());
    };

    H.how_it_works = (ctx) => R([say("You get a **digital token** (QR, SMS, WhatsApp or kiosk) instead of standing in line. QueueLess predicts your wait from live counter speed + the hour-of-day pattern, re-orders the line by priority (emergency → pregnant/disabled → elderly → everyone), and pings you when your turn is near. **You're free until then.**")], ['Book a token', 'How is priority decided?', 'Run the guided demo']);

    H.impact = () => R([say("The case for QueueLess: people lose hours to physical lines — and the burden lands hardest on elders and daily-wage workers who can't spare the time. A token you can hold from anywhere gives that time back. (Figures on the site are **illustrative targets**, not measured results — I won't quote numbers I can't back.)")], ['How does it work?', 'Pricing']);

    H.priority_info = () => R([say("Priority is a live score, not first-come-first-served: **emergency (1000) › pregnant (500) › disabled (450) › elderly (400) › normal (100)**, plus a small bonus for every minute you've waited so nobody starves. Priority is self-declared at booking and **verified by staff at the counter**.")], ['Book a token', 'I have a fever']);

    H.accessibility = () => R([say("QueueLess is built for people without smartphones too: **missed-call / SMS joining**, **WhatsApp** updates in regional languages, **voice alerts**, a large-text mode and **senior-friendly kiosks** with voice guidance. This chat also has a **mic** 🎤 and can **read replies aloud** 🔊.")], ['Language options', 'Book a token']);

    H.languages = () => R([say("The site runs in **English, हिन्दी, বাংলা, தமிழ், తెలుగు, मराठी, ਪੰਜਾਬੀ** and more — use the 🌐 picker. I understand **Hindi and Hinglish** here too: try \"सबसे कम इंतज़ार कहाँ है?\" or \"kitna wait hai Apollo mein?\".")], ['सबसे कम इंतज़ार कहाँ है?', 'Book a token']);

    H.pricing = () => R([say("QueueLess is a monthly SaaS subscription per venue — pricing scales with locations and counters. See the **Pricing** section, or I can arrange a call with sales."), effect('scroll', 'pricing')], ['Request a callback', 'How does it work?']);
    H.contact = () => R([say("Happy to connect you — I can arrange a **callback** from a counsellor (8 AM–8 PM), or you can use the **Free Trial / Enterprise** forms on this page.")], ['Request a callback', 'Pricing']);
    H.callback = () => R([say('Opening the callback form — leave your number and a counsellor rings you back. 📞 They\'re on the phone **8:00 AM to 8:00 PM**.'), effect('callback')], ['Book a token', 'Shortest wait near me']);

    H.no_show = () => R([say("If you miss your turn, the no-show detector flags it after a short grace period and the queue moves on — nobody is left blocking the counter. Just rejoin; I can book a fresh token in one sentence.")], ['Book a token', 'Where am I in the queue?']);

    H.wait = (ctx) => {
      const { ents } = ctx;
      const rankingAsk = ents.category || ents.city || ents.hints.length;
      const v = ents.venues[0] || (rankingAsk ? null : ctx.pronounVenue);
      if (ents.tokenNo && !v && env.activeToken && env.activeToken() && String(env.activeToken().tokenNumber) === ents.tokenNo) return H.status(ctx);
      if (v) {
        const rows = counterRows({ venueIds: [v.id], hints: ents.hints });
        const lines = rows.map((r) => `- ${r.d.icon || '•'} **${r.d.name}**: ${plural(r.d.waiting, 'person', 'people')} waiting, ~${fmtMins(r.d.eta_minutes)}`);
        const best = rows[0];
        const hdr = ctx.lang === 'hi' ? tr('hi', 'wait_at', { venue: v.name }) : `Live queue at **${v.name}** (${v.city}):`;
        memory.offer = best ? { type: 'book', venueId: v.id, deptId: best.d.id } : null;
        remember('wait', { venueId: v.id, deptId: best && best.d.id, category: v.category, city: v.city });
        const verdict = best && rows.length > 1 ? `\n\nQuickest here: **${best.d.name}** (~${fmtMins(best.d.eta_minutes)}).` : '';
        return R([say(hdr + '\n' + lines.join('\n') + verdict), cards(rows.slice(0, 3)), dataNote()], ['Book a token here', 'Best time to visit', 'When should I leave?']);
      }
      // category / city / need but no venue -> that is a ranking question
      if (ents.category || ents.city || ents.hints.length) return H.shortest(ctx);
      return R([say('Which venue? Name a place (e.g. "Apollo", "HDFC", "the passport office"), a city, or what you need ("blood test", "haircut") and I\'ll pull the live wait.')], ['Shortest wait near me', 'I have a fever', 'Network status']);
    };

    H.shortest = (ctx) => {
      const { ents } = ctx;
      const rows = counterRows({ category: ents.category, city: ents.city, hints: ents.hints });
      if (!rows.length) {
        return R([say(`I couldn't find ${scopeLabel(ents.category, ents.city)} on the network. We're live in Mumbai, Delhi, Bengaluru, Pune, Chennai, Hyderabad, Lucknow and more — try one of those, or a type like "banks".`)], ['Network status', 'Find a venue']);
      }
      const top = rows.slice(0, 3);
      const needTxt = ents.hints.length && rows.usedHints ? ' for what you need' : '';
      const hdr = ctx.lang === 'hi' ? tr('hi', 'shortest', { n: rows.length })
        : `Quickest ${scopeLabel(ents.category, ents.city)}${needTxt} right now — ranked live across ${plural(rows.length, 'counter')}:`;
      const best = top[0];
      memory.offer = { type: 'book', venueId: best.v.id, deptId: best.d.id };
      remember('shortest', { category: ents.category, city: ents.city, hints: ents.hints, venueId: best.v.id, deptId: best.d.id });
      const body = top.map((r, i) => `${i + 1}. ${rowLine(r)}`).join('\n');
      const saved = rows.length > 1 ? Math.max(0, rows[Math.min(rows.length - 1, 5)].d.eta_minutes - best.d.eta_minutes) : 0;
      const tip = saved >= 5 ? `\n\nPicking **${best.v.name}** saves you roughly **${fmtMins(saved)}** versus a typical alternative.` : `\n\nGo to **${best.v.name}** — that's your shortest wait.`;
      return R([say(hdr + '\n' + body + tip), cards(top, 'join'), dataNote()], ['Yes, book it', 'Show more options', 'When should I leave?']);
    };

    H.find = (ctx) => {
      const { ents } = ctx;
      if (ents.venues[0]) return H.wait(ctx);
      const rows = counterRows({ category: ents.category, city: ents.city, hints: ents.hints });
      // one best counter per venue, for a readable list
      const seen = new Set(); const perVenue = [];
      rows.forEach((r) => { if (!seen.has(r.v.id)) { seen.add(r.v.id); perVenue.push(r); } });
      if (!perVenue.length) return R([say(`I couldn't find ${scopeLabel(ents.category, ents.city)} yet. Try a city like Mumbai, or a type like hospitals, banks or salons.`)], ['Network status', 'Shortest wait near me']);
      remember('find', { category: ents.category, city: ents.city, hints: ents.hints });
      const shown = perVenue.slice(0, 4);
      const more = perVenue.length > 4 ? note(`…and ${perVenue.length - 4} more in the Live Venue Network section below.`) : null;
      memory.offer = { type: 'book', venueId: shown[0].v.id, deptId: shown[0].d.id };
      const label = scopeLabel(ents.category, ents.city);
      const lead = perVenue.length === 1 ? `Found 1 match in ${label}:` : `${perVenue.length} ${label} on the network — here are the quickest:`;
      return R([say(lead), cards(shown, 'join'), more, dataNote()], ['Shortest wait overall', 'Book a token', 'Best time to visit']);
    };

    H.network = () => {
      const rows = counterRows({});
      if (!rows.length) return R([say('No live queue data available right now.')], []);
      const total = rows.reduce((s, r) => s + r.d.waiting, 0);
      const avg = Math.round(rows.reduce((s, r) => s + r.d.eta_minutes, 0) / rows.length);
      const busiest = rows[rows.length - 1];
      const quiet = rows.find((r) => r.d.waiting > 0) || rows[0];
      remember('network', {});
      return R([say(`**Live network status:** ${total} people queuing across ${venues().length} venues and ${rows.length} counters, averaging ~${fmtMins(avg)}.\n- Busiest: ${rowLine(busiest)}\n- Quietest: ${rowLine(quiet)}`), cards([quiet, busiest]), dataNote()], ['Shortest wait near me', 'Find a venue']);
    };

    H.compare = (ctx) => {
      const { ents } = ctx;
      if (ents.venues.length < 2) return H.wait(ctx);
      const [a, b] = ents.venues;
      const ra = bestCounter(a, ents.hints), rb = bestCounter(b, ents.hints);
      if (!ra || !rb) return H.wait(ctx);
      const winner = ra.d.eta_minutes <= rb.d.eta_minutes ? ra : rb;
      const loser = winner === ra ? rb : ra;
      const diff = loser.d.eta_minutes - winner.d.eta_minutes;
      const cmp = (r) => `**${r.v.name}** (${r.v.city}) — ${r.d.name}: ${plural(r.d.waiting, 'person', 'people')}, ~${fmtMins(r.d.eta_minutes)}${r.v.rating ? `, rated ${r.v.rating}★` : ''}`;
      memory.offer = { type: 'book', venueId: winner.v.id, deptId: winner.d.id };
      remember('compare', { venueId: winner.v.id });
      const verdict = diff === 0 ? 'They\'re level on wait right now — pick on rating or distance.'
        : `**${winner.v.name}** is quicker by about **${fmtMins(diff)}** right now.`;
      return R([say(`Head to head:\n- ${cmp(ra)}\n- ${cmp(rb)}\n\n${verdict}`), cards([ra, rb], 'join'), dataNote()], ['Yes, book it', 'Best time to visit']);
    };

    H.hours = (ctx) => {
      const v = ctx.ents.venues[0] || ctx.pronounVenue;
      if (!v) return R([say('Which venue? Name a place and I\'ll check its hours. (Our own counsellors are on the phone **8:00 AM to 8:00 PM**.)')], ['Apollo hours', 'Network status']);
      const open = v.open_time || '08:00', close = v.close_time || '21:00';
      const n = now(); const cur = n.getHours() * 60 + n.getMinutes();
      const [oh, om] = open.split(':').map(Number), [ch, cm] = close.split(':').map(Number);
      const isOpen = cur >= oh * 60 + om && cur < ch * 60 + cm;
      remember('hours', { venueId: v.id, category: v.category, city: v.city });
      const state = isOpen ? '🟢 **Open now**' : `🔴 **Closed now** — opens ${open}`;
      return R([say(`${v.icon || '📍'} **${v.name}** (${v.city}) is open **${open} to ${close}** — ${state}.${v.phone ? ` Phone: ${v.phone}.` : ''}`), note('Hours shown are the listed defaults — confirm with the venue for holidays.')], ['Book a token here', 'Best time to visit']);
    };

    const TYPICAL = {
      hospital: { quiet: '2–4 PM (post-lunch lull)', busy: '9–12 AM and 5–7 PM', tip: 'Monday mornings are heaviest.' },
      bank: { quiet: '10–11 AM or after 4 PM', busy: '12–3 PM (lunch + salary-week)', tip: 'Avoid the 1st and last working day of the month.' },
      restaurant: { quiet: '3:30–6 PM', busy: '1–2:30 PM and 8–10 PM', tip: 'Weekend evenings fill fastest.' },
      college: { quiet: '3–5 PM', busy: '10 AM–1 PM', tip: 'Fee and admission deadlines spike the last 3 days.' },
      govt: { quiet: '2:30–4 PM mid-week', busy: '10 AM–1 PM', tip: 'Avoid Mondays and the day after a holiday.' },
      salon: { quiet: '11 AM–3 PM on weekdays', busy: '5–8 PM and weekends', tip: 'Festival weeks book out early.' },
      service: { quiet: '2–5 PM on weekdays', busy: '10 AM–12 PM and Saturdays', tip: 'Drop-offs are quickest right after opening.' },
      retail: { quiet: '10 AM–12 PM on weekdays', busy: '6–9 PM and weekends', tip: 'Express billing cuts most waits.' },
    };

    H.best_time = async (ctx) => {
      const v = ctx.ents.venues[0] || ctx.pronounVenue;
      const cat = (v && v.category) || ctx.ents.category;
      if (!v && !cat) return R([say('For which venue or type of place? (e.g. "best time to visit Apollo" or "when are banks quiet?")')], ['Apollo', 'Banks', 'Government offices']);
      let live = null;
      if (v && env.peakHours) {
        const best = bestCounter(v, ctx.ents.hints);
        try { live = best ? await env.peakHours(best.d.id) : null; } catch (e) { live = null; }
      }
      remember('best_time', { venueId: v && v.id, category: cat, city: v && v.city });
      if (live && live.suggested_best_time) {
        const peak = live.peak_hour != null ? `${String(live.peak_hour).padStart(2, '0')}:00` : null;
        return R([say(`At **${v.name}**, the quietest hour is usually **${live.suggested_best_time}**${peak ? `; avoid around **${peak}**, historically the busiest` : ''}. That's from this counter's own join history, not a guess.`)], ['Book a token here', 'When should I leave?']);
      }
      const p = TYPICAL[cat];
      const who = v ? `**${v.name}**` : (CATEGORY_LABEL[cat] || 'venues');
      return R([say(`For ${who}, the typical pattern is: quietest **${p.quiet}**, busiest **${p.busy}**. ${p.tip}`), note('Typical pattern for this kind of venue — the backend replaces this with the venue\'s own history.')], v ? ['Book a token here', 'What\'s the wait now?'] : ['Shortest wait near me']);
    };

    /* ── safety triage ── */
    H.triage_critical = (ctx) => {
      const rows = counterRows({ category: 'hospital', city: ctx.ents.city, hints: [/emergency|trauma/i] });
      const top = rows.slice(0, 3);
      const text = ctx.lang === 'hi' ? tr('hi', 'emergency')
        : "⚠️ **This sounds like an emergency. Call 112 (or 108 for an ambulance) right now — don't wait in a queue.**\n\nIf someone can take you, these are the nearest emergency counters, ranked by live wait. I'm not a doctor; I can only point you the right way.";
      memory.offer = top[0] ? { type: 'book', venueId: top[0].v.id, deptId: top[0].d.id, priority: 'emergency' } : null;
      remember('triage', { category: 'hospital' });
      return R([say(text), top.length ? cards(top, 'join') : null], ['Join emergency queue', 'Call 112 info']);
    };

    H.self_harm = () => R([say("I'm really sorry you're feeling this way — you deserve support right now. **If you're in immediate danger, call 112.** In India you can also reach **Tele-MANAS on 14416** (free, 24×7) to talk to a trained counsellor. Please reach out to someone you trust and stay with them. I'm here if you want help finding a nearby hospital.")], ['Find a hospital near me']);

    H.triage_symptom = (ctx) => {
      const { ents } = ctx;
      const hints = ents.hints.length ? ents.hints : [/general opd|\bopd\b/i];
      const rows = counterRows({ category: 'hospital', city: ents.city, hints });
      if (!rows.length) return H.find(ctx);
      const top = rows.slice(0, 3);
      const dept = top[0].d.name;
      memory.offer = { type: 'book', venueId: top[0].v.id, deptId: top[0].d.id };
      remember('triage', { category: 'hospital', city: ents.city, hints });
      const child = /\b(child|kid|baby|infant)\b/.test(ctx.t) ? ' For a child, the pediatrics counter is the better fit when available.' : '';
      return R([
        say(`Sorry you're not feeling well. For this, the **${dept}** counter is the usual first stop — here are the quickest options right now:\n${top.map((r, i) => `${i + 1}. ${rowLine(r)}`).join('\n')}${child}\n\nIf it gets worse suddenly (trouble breathing, chest pain, confusion), skip the queue and call **112**. I can route you but I can't diagnose.`),
        cards(top, 'join'), dataNote(),
      ], ['Yes, book it', 'Show more options', 'Is this an emergency?']);
    };

    /* ── status / leave / cancel ── */
    const noToken = (lang) => R([say(lang === 'hi' ? tr('hi', 'status_none') : "You don't have an active token yet. Want me to book one? Tell me where, or say **\"shortest wait near me\"**.")], ['Book a token', 'Shortest wait near me']);

    H.status = async (ctx) => {
      const tok = env.activeToken && env.activeToken();
      if (!tok) return noToken(ctx.lang);
      let st = null;
      try { st = await env.tokenStatus(); } catch (e) { st = null; }
      if (!st) return R([say(`Token **#${tok.tokenNumber}** at **${tok.hospitalName}** (${tok.departmentName}) — I can't reach live status right now; open the tracker for the latest.`), effect('open_tracker')], ['Open tracker']);
      remember('status', { venueId: tok.hospitalId });
      const ahead = st.people_ahead, eta = st.eta_minutes;
      let advice = '';
      if (ahead === 0) advice = "\n\n🔔 **You're at the front — head to the counter now.**";
      else if (ahead <= 2) advice = `\n\n🔔 **Almost there** — start heading back now.`;
      else if (memory.travelMin != null) advice = `\n\nYou said you're ~${fmtMins(memory.travelMin)} away — ${leaveAdvice(eta, memory.travelMin)}`;
      else advice = '\n\nTell me how far away you are and I\'ll tell you exactly when to leave.';
      const text = ctx.lang === 'hi'
        ? tr('hi', 'status', { n: tok.tokenNumber, venue: tok.hospitalName, ahead, eta: fmtMins(eta) })
        : `Token **#${tok.tokenNumber}** at **${tok.hospitalName}** (${tok.departmentName}): **${plural(ahead, 'person', 'people')} ahead**, about **${fmtMins(eta)}**.`;
      return R([say(text + advice), tok.simulated ? note('Demo token — simulated queue movement.') : null], ['When should I leave?', 'Cancel my token', 'Open tracker']);
    };

    function leaveAdvice(etaMin, travelMin) {
      const buffer = 5; // arrive a little early; a missed call-up costs more than 5 minutes
      const wait = etaMin - travelMin - buffer;
      if (wait <= 0) return `**leave now** — your turn lands about when you'd arrive.`;
      const at = new Date(now().getTime() + wait * 60000);
      return `**leave around ${fmtClock(at)}** (in ${fmtMins(wait)}), which gets you there ~${buffer} min before your turn. Until then you're free.`;
    }

    H.leave = async (ctx) => {
      const { ents } = ctx;
      if (ents.minutes != null) memory.travelMin = ents.minutes;
      if (memory.travelMin == null) {
        return R([say('How far away are you? (e.g. "I\'m 25 minutes away", "1 hour", "5 km") — then I\'ll tell you exactly when to leave.')], ['10 min', '20 min', '30 min', '1 hour'].map((m) => `I'm ${m} away`));
      }
      const tok = env.activeToken && env.activeToken();
      let eta = null, where = null;
      if (tok) { try { const st = await env.tokenStatus(); eta = st && st.eta_minutes; } catch (e) { eta = null; } where = `your token **#${tok.tokenNumber}** at **${tok.hospitalName}**`; }
      if (eta == null) {
        const v = ents.venues[0] || ctx.pronounVenue || (memory.last && venueById(memory.last.venueId));
        if (v) { const b = bestCounter(v, ents.hints); if (b) { eta = b.d.eta_minutes; where = `a token taken now at **${v.name}**`; } }
      }
      if (eta == null) return R([say(`Noted — you're ~${fmtMins(memory.travelMin)} away. I need a token or a venue to plan around: say **"book a token"**, or name the place.`)], ['Book a token', 'Shortest wait near me']);
      remember('leave', {});
      return R([say(`For ${where} (~${fmtMins(eta)} wait): ${leaveAdvice(eta, memory.travelMin)}`), note('ETA updates as the queue moves — ask me again closer to the time.')], ['Where am I in the queue?', 'Cancel my token']);
    };

    H.cancel = async (ctx) => {
      const tok = env.activeToken && env.activeToken();
      if (!tok) return noToken(ctx.lang);
      memory.flow = { type: 'cancel_confirm' };
      return R([say(`Cancel token **#${tok.tokenNumber}** at **${tok.hospitalName}**? You'll lose your place and the people behind you move up. Sure?`)], ['Yes, cancel it', 'No, keep it']);
    };

    /* ═════════════════════ booking flow ═════════════════════ */

    const STEPS = ['venue', 'counter', 'name', 'phone', 'priority', 'confirm'];
    const PRIORITY_NAME = { normal: 'Normal', elderly: 'Elderly (60+)', pregnant: 'Pregnant', disabled: 'Differently-abled', emergency: 'Emergency' };
    const PRIORITY_CHIPS = ['Normal', 'Elderly', 'Pregnant', 'Disabled', 'Emergency'];

    function nextStep(f) {
      if (!f.venueId) return 'venue';
      if (!f.deptId) return 'counter';
      if (!f.name) return 'name';
      if (!f.phone) return 'phone';
      if (!f.priority) return 'priority';
      return 'confirm';
    }

    function counterMenu(v) {
      return (v.departments || []).map((d, i) => `${i + 1}. ${d.icon || '•'} **${d.name}** — ${d.waiting} waiting, ~${fmtMins(d.eta_minutes)}`).join('\n');
    }

    function promptFor(f, lang, lead) {
      const step = nextStep(f);
      f.step = step;
      const v = venueById(f.venueId);
      const pre = lead ? lead + ' ' : '';
      switch (step) {
        case 'venue':
          return R([say(pre + tr(lang, 'ask_venue', null, 'Which venue should I book? Name a hospital, bank, salon, office… (e.g. "Apollo", "HDFC"), or a city. Say **cancel** any time to stop.'))], ['Shortest wait near me', 'Apollo', 'Cancel']);
        case 'counter': {
          const best = bestCounter(v);
          return R([say(pre + tr(lang, 'ask_counter', { venue: v.name }, `Which counter at **${v.name}**? Reply with the number or name — or say **fastest**.`) + '\n' + counterMenu(v)), cards(counterRows({ venueIds: [v.id] }).slice(0, 3), 'pick')], ['Fastest', best ? best.d.name : 'Cancel', 'Cancel']);
        }
        case 'name': {
          const suggest = profile.name ? [profile.name, 'Cancel'] : ['Cancel'];
          return R([say(pre + tr(lang, 'ask_name', null, 'What name should I put on the token?') + (profile.name ? ` (or tap **${profile.name}**)` : ''))], suggest);
        }
        case 'phone': {
          const suggest = profile.phone ? [profile.phone, 'Cancel'] : ['Cancel'];
          return R([say(pre + tr(lang, 'ask_phone', null, 'And a mobile number, so we can alert you when your turn is close?') + (profile.phone ? ` (or tap your saved number)` : ''))], suggest);
        }
        case 'priority':
          return R([say(pre + tr(lang, 'ask_priority', null, 'Any priority need? **Emergency**, **pregnant**, **elderly**, **disabled** — or **normal**. (Staff verify priority at the counter.)'))], PRIORITY_CHIPS);
        default: {
          const d = deptOf(v, f.deptId);
          return R([say(pre + tr(lang, 'confirm', { name: f.name, venue: v.name, dept: d.name, priority: PRIORITY_NAME[f.priority] }, `Please confirm: token for **${f.name}** at **${v.name}** — ${d.name}, priority **${PRIORITY_NAME[f.priority]}**. Book it?`))], ['Yes, book it', 'Change name', 'Cancel']);
        }
      }
    }

    function startBooking(seed, ctx, lead) {
      const f = Object.assign({ type: 'book', venueId: null, deptId: null, name: null, phone: null, priority: null }, seed || {});
      const ents = ctx && ctx.ents;
      if (ents) {
        const v = ents.venues[0];
        if (v && !f.venueId) f.venueId = v.id;
        if (ents.priority && !f.priority) f.priority = ents.priority;
        if (ents.phone && !f.phone) f.phone = ents.phone;
        if (ents.name && !f.name) f.name = ents.name;
        const v0 = venueById(f.venueId);
        if (v0 && !f.deptId) {
          if (ents.hints.length) { const hit = counterRows({ venueIds: [v0.id], hints: ents.hints }); if (hit.usedHints) f.deptId = hit[0].d.id; }
          else if ((v0.departments || []).length === 1) f.deptId = v0.departments[0].id;
        }
      }
      if (f.venueId && !f.deptId) { const v0 = venueById(f.venueId); if (v0 && (v0.departments || []).length === 1) f.deptId = v0.departments[0].id; }
      // an emergency seed implies the emergency priority
      if (f.emergency) f.priority = 'emergency';
      memory.flow = f;
      memory.offer = null;
      // one token at a time: tracking a second would orphan the first in the queue
      const tok = env.activeToken && env.activeToken();
      if (tok && !f.dupHandled) {
        f.step = 'dup';
        return R([say(`You already hold token **#${tok.tokenNumber}** at **${tok.hospitalName}**. Booking another would replace it in the tracker. What would you like?`)], ['Keep my token', 'Cancel old & book new']);
      }
      const v1 = venueById(f.venueId);
      const d1 = v1 && deptOf(v1, f.deptId);
      const ready = [v1 && `**${v1.name}**`, d1 && `the ${d1.name} counter`, f.name && f.name, f.phone && 'your number', f.priority && `${PRIORITY_NAME[f.priority]} priority`].filter(Boolean);
      const heard = ready.length > 1 ? `Got it: ${ready.join(', ')}.` : '';
      return promptFor(f, ctx ? ctx.lang : 'en', lead || heard);
    }

    function venueFromPick(t, ctxEnts) {
      if (ctxEnts.venues[0]) return ctxEnts.venues[0];
      return null;
    }

    async function continueFlow(ctx) {
      const f = memory.flow;
      const raw = ctx.raw, t = ctx.t, ents = ctx.ents;
      const lang = ctx.lang;
      const lower = norm(raw);

      if (f.type === 'cancel_confirm') {
        if (/^(yes|y|yeah|yep|sure|ok|okay|haan|han|confirm)\b|yes, cancel|cancel it/.test(lower)) {
          memory.flow = null;
          const tok = env.activeToken && env.activeToken();
          try { await env.cancelToken(); } catch (e) { /* host reports */ }
          return R([say(`Done — token **#${tok ? tok.tokenNumber : ''}** is cancelled and the queue has closed up. Want to book somewhere quicker?`), effect('token_cancelled')], ['Shortest wait near me', 'Book a token']);
        }
        memory.flow = null;
        return R([say('Okay — your token stays exactly where it is. 👍')], ['Where am I in the queue?', 'When should I leave?']);
      }

      if (f.step === 'dup') {
        if (/keep|no\b|nahi|stay/.test(lower)) { memory.flow = null; return R([say('Okay, keeping your current token. 👍')], ['Where am I in the queue?']); }
        if (/cancel|replace|new|yes|haan/.test(lower)) {
          try { await env.cancelToken(); } catch (e) { /* host reports */ }
          f.dupHandled = true;
          return promptFor(f, lang, 'Old token released.');
        }
        return R([say('Keep your current token, or cancel it and book a new one?')], ['Keep my token', 'Cancel old & book new']);
      }

      // universal: abort
      if (/\b(cancel|stop|never ?mind|forget it|abort|quit|exit)\b/.test(lower)) {
        memory.flow = null;
        return R([say(tr(lang, 'cancelled_flow', null, 'No problem — nothing was booked. Say "book a token" whenever you like.'))], defaultChips());
      }
      if (/\b(start over|restart|reset)\b/.test(lower)) { return startBooking({}, null, 'Starting over.'); }
      if (/\bchange (the )?name\b/.test(lower)) { f.name = null; return promptFor(f, lang); }
      if (/\bchange (the )?(number|phone)\b/.test(lower)) { f.phone = null; return promptFor(f, lang); }
      if (/\bchange (the )?(venue|place|hospital)\b/.test(lower)) { f.venueId = null; f.deptId = null; return promptFor(f, lang); }
      if (/\bchange (the )?(counter|department)\b/.test(lower)) { f.deptId = null; return promptFor(f, lang); }

      const step = nextStep(f);

      // Details volunteered early ("...for Asha, 98765 43210, I'm elderly") are
      // kept, not discarded - only the slot being asked for right now is
      // parsed by its own case below.
      const absorbed = [];
      if (step !== 'priority' && ents.priority && !f.priority) { f.priority = ents.priority; absorbed.push(`${PRIORITY_NAME[f.priority]} priority`); }
      if (step !== 'phone' && ents.phone && !f.phone) { f.phone = ents.phone; absorbed.push('your number'); }
      if (step !== 'name' && ents.name && !f.name) { f.name = ents.name; absorbed.push(ents.name); }

      // helper: answer an interruption, then put the pending question back
      const interrupt = async () => {
        if (absorbed.length) return promptFor(f, lang, `Noted — ${absorbed.join(', ')}.`);
        const { id } = classify(t, ents);
        if (!INTERRUPTIBLE.has(id) || !H[id]) return null;
        const side = await H[id](Object.assign({}, ctx, { intent: id }));
        const back = promptFor(f, lang, 'Back to your booking —');
        return R(side.parts.concat(back.parts), back.chips);
      };

      switch (step) {
        case 'venue': {
          const v = venueFromPick(t, ents);
          if (v) { f.venueId = v.id; if ((v.departments || []).length === 1) f.deptId = v.departments[0].id; return promptFor(f, lang, `**${v.name}** (${v.city}).`); }
          if (ents.category || ents.city) {
            const rows = counterRows({ category: ents.category, city: ents.city });
            const seen = new Set(); const per = [];
            rows.forEach((r) => { if (!seen.has(r.v.id)) { seen.add(r.v.id); per.push(r); } });
            if (per.length) return R([say(`Here are the quickest ${scopeLabel(ents.category, ents.city)}. Name one (or tap Pick) and I'll continue:`), cards(per.slice(0, 4), 'pick')], per.slice(0, 3).map((r) => r.v.name));
          }
          return (await interrupt()) || R([say("I couldn't find that venue. Try the name (e.g. \"Fortis\", \"HDFC\") or a city — or say **shortest wait near me**.")], ['Shortest wait near me', 'Apollo', 'Cancel']);
        }
        case 'counter': {
          const v = venueById(f.venueId);
          const depts = v.departments || [];
          let dept = null;
          const num = lower.match(/^#?(\d{1,2})\.?$/);
          if (num) dept = depts[parseInt(num[1], 10) - 1] || null;
          if (!dept && /\b(fastest|quickest|shortest|any|whichever|least|first available)\b/.test(lower)) { const b = bestCounter(v); dept = b && b.d; }
          if (!dept) dept = depts.find((d) => norm(d.name) === lower || lower.includes(norm(d.name)));
          if (!dept && ents.hints.length) { const hit = counterRows({ venueIds: [v.id], hints: ents.hints }); if (hit.usedHints) dept = hit[0].d; }
          if (!dept) {
            const words = lower.split(' ').filter((w) => w.length >= 3);
            dept = depts.find((d) => words.some((w) => norm(d.name).includes(w)));
          }
          if (!dept) return (await interrupt()) || promptFor(f, lang, "I didn't catch which counter.");
          f.deptId = dept.id;
          return promptFor(f, lang, `${dept.icon || ''} **${dept.name}** — ~${fmtMins(dept.eta_minutes)} right now.`);
        }
        case 'name': {
          const name = (profile.name && lower === norm(profile.name)) ? profile.name : parseName(raw);
          if (!name) return (await interrupt()) || R([say('Just the name please — letters only (e.g. "Asha Verma").')], profile.name ? [profile.name, 'Cancel'] : ['Cancel']);
          f.name = name;
          return promptFor(f, lang, `Thanks, ${name.split(' ')[0]}.`);
        }
        case 'phone': {
          const phone = parsePhone(raw) || (profile.phone && /saved|same|that/.test(lower) ? profile.phone : null);
          if (!phone) return (await interrupt()) || R([say('That doesn\'t look like a valid Indian mobile — I need 10 digits starting 6–9 (a +91 prefix is fine).')], profile.phone ? [profile.phone, 'Cancel'] : ['Cancel']);
          f.phone = phone;
          return promptFor(f, lang);
        }
        case 'priority': {
          const p = ents.priority || (/^(none|no|nope|nahi|normal|regular)$/.test(lower) ? 'normal' : null);
          if (!p) return (await interrupt()) || R([say('Please pick one: **emergency**, **pregnant**, **elderly**, **disabled** or **normal**.')], PRIORITY_CHIPS);
          f.priority = p;
          return promptFor(f, lang);
        }
        default: { // confirm
          if (/^(yes|y|yeah|yep|sure|ok|okay|haan|han|confirm|book( it)?|go ahead|do it|correct|right)\b|yes, book/.test(lower)) {
            const v = venueById(f.venueId);
            let booking;
            try { booking = await env.join({ venueId: f.venueId, deptId: f.deptId, name: f.name, phone: f.phone, priority: f.priority }); }
            catch (e) {
              memory.flow = null;
              return R([say(`I couldn't issue that token: ${e && e.message ? e.message : 'the queue refused it'}. Nothing was booked — want to try again?`)], ['Book a token', 'Shortest wait near me']);
            }
            profile.name = f.name; profile.phone = f.phone; saveProfile();
            memory.flow = null;
            remember('book', { venueId: f.venueId, deptId: f.deptId });
            const ahead = booking.people_ahead;
            const aheadTxt = ahead === 0 ? "you're next" : `**${plural(ahead, 'person', 'people')}** ahead of you`;
            const text = lang === 'hi'
              ? tr('hi', 'booked', { n: booking.token_number, venue: booking.hospital_name || v.name, dept: booking.department_name, ahead, eta: fmtMins(booking.eta_minutes) })
              : `Booked! 🎫 Token **#${booking.token_number}** at **${booking.hospital_name || v.name}** (${booking.department_name}) — ${aheadTxt}, about **${fmtMins(booking.eta_minutes)}**. You're free to go; I'll keep your place.`;
            const extra = f.priority === 'emergency' ? '\n\n⚠️ If this is a real emergency, tell on-site staff now — priority is verified at the counter.' : '';
            // Only promise a message when the server says one is really going out.
            let tokenNote = null;
            if (booking.simulated) tokenNote = note('Demo token — start the backend to make it a real server-side token.');
            else if (booking.alert_channel) tokenNote = note(`We'll ${booking.alert_channel === 'whatsapp' ? 'WhatsApp' : 'text'} you on ${f.phone} when you're 2 away.`);
            else if (booking.alert_channel === null) tokenNote = note('This server has no WhatsApp/SMS set up, so alerts come only from this page — keep it open.');
            return R([say(text + extra), { t: 'token', booking }, tokenNote, say('Tell me how far away you are and I\'ll work out when to leave.')],
              ['Where am I in the queue?', "I'm 20 minutes away", 'Cancel my token']);
          }
          if (/^(no|nope|nahi|wrong)\b/.test(lower)) { memory.flow = null; return R([say('Okay, nothing booked. Anything you want to change? Say "book a token" to restart.')], defaultChips()); }
          return (await interrupt()) || R([say('Shall I book it? Say **yes** to confirm, or tell me what to change (e.g. "change name").')], ['Yes, book it', 'Change name', 'Cancel']);
        }
      }
    }

    /* ═════════════════════ classification & dispatch ═════════════════════ */

    function classify(t, ents) {
      let best = { id: null, score: 0 };
      INTENTS.forEach(([id, rules]) => {
        let score = 0;
        const hits = new Set();
        rules.forEach(([re, w]) => { const m = t.match(re); if (m && !hits.has(m[0])) { hits.add(m[0]); score += w; } });
        if (score > best.score) best = { id, score };
      });
      // "compare" needs two venues, else it was just the word "or"
      if (best.id === 'compare' && ents && ents.venues.length < 2) best = { id: null, score: 0 };
      // a bare "wait"/"queue" with a category and nothing stronger is a ranking question
      return best;
    }

    const YES_RE = /^(yes|y|yeah|yep|yup|sure|ok|okay|haan|han|ji|ji haan|please|do it|go ahead|book it|yes book it|yes, book it)\b/;
    const NO_RE = /^(no|nope|nah|nahi|not now|later)\b/;

    async function handle(raw) {
      memory.turns++;
      const ctx = prepare(raw);
      ctx.ents = entities(ctx.t, raw);
      ctx.lang = ctx.lang;
      const lower = norm(raw);

      // 1. safety always wins, even mid-booking
      const both = (re) => re.test(ctx.t) || re.test(ctx.n);
      if (both(SELF_HARM_RE)) { memory.flow = null; return finish(H.self_harm(ctx), 'self_harm', ctx); }
      const accidentOnly = /\baccident\b/.test(ctx.n) && !/\b(claim|insurance|repair|estimate|dent|service|policy|report)\b/.test(ctx.n);
      if (both(CRITICAL_RE) || accidentOnly || EMERGENCY_SAY_RE.test(ctx.n) || /\bmedical emergency\b/.test(ctx.n)) {
        memory.flow = null;
        return finish(H.triage_critical(ctx), 'triage_critical', ctx);
      }

      // 2. a flow in progress owns the conversation
      if (memory.flow) {
        const r = await continueFlow(ctx);
        return finish(r, 'flow', ctx);
      }

      // 3. "yes" to something the bot just offered
      if (memory.offer && YES_RE.test(lower) && lower.split(' ').length <= 4) {
        const o = memory.offer;
        return finish(startBooking({ venueId: o.venueId, deptId: o.deptId, emergency: o.priority === 'emergency' }, ctx), 'book', ctx);
      }
      if (memory.offer && NO_RE.test(lower) && lower.split(' ').length <= 3) {
        memory.offer = null;
        return finish(R([say('No problem. Ask me anything else — or I can show you other options.')], defaultChips()), 'decline', ctx);
      }

      // 4. "join emergency queue" after a critical triage
      if (/join emergency queue/.test(lower)) {
        const o = memory.offer;
        return finish(startBooking({ venueId: o && o.venueId, deptId: o && o.deptId, emergency: true }, ctx), 'book', ctx);
      }
      if (/call 112 info|is this an emergency/.test(lower)) {
        return finish(H.triage_critical(ctx), 'triage_critical', ctx);
      }
      if (/^(show more options|shortest wait overall)$/.test(lower) && memory.last) {
        ctx.ents = Object.assign({}, ctx.ents, { category: memory.last.category, city: memory.last.city, hints: memory.last.hints || [] });
        return finish(await H.shortest(ctx), 'shortest', ctx);
      }

      // 5. understand
      let { id: intent, score } = classify(ctx.t, ctx.ents);
      const words = ctx.t.split(' ').length;
      ctx.pronounVenue = null;
      const usesPronoun = /\b(there|it|that one|this one|same (place|one)|here|that place|that hospital|that bank)\b/.test(ctx.t) || words <= 3;
      if (memory.last && memory.last.venueId && usesPronoun) ctx.pronounVenue = venueById(memory.last.venueId);

      const hasEntity = ctx.ents.venues.length || ctx.ents.city || ctx.ents.category || ctx.ents.hints.length;
      const symptom = SYMPTOM_RE.test(ctx.t);
      if (symptom && !ctx.ents.venues.length && (!intent || score < 2 || ['wait', 'find', 'shortest'].includes(intent))) {
        // a new health question: never inherit the previous turn's city/category
        intent = 'triage_symptom';
      } else if (symptom && ctx.ents.venues.length && (!intent || intent === 'find')) {
        intent = 'wait';
      } else if (!intent || score < 2) {
        const last = memory.last;
        if (!intent && hasEntity && last && FOLLOWABLE.has(last.intent)) {
          // "Apollo?" / "and in Delhi?" / "what about banks?" -> re-run the last question
          const venueNamed = ctx.ents.venues.length > 0;
          const FOLLOW = { wait: 'shortest', compare: 'shortest', shortest: 'shortest', find: 'find', best_time: 'best_time', hours: 'find', network: 'shortest' };
          intent = venueNamed ? (last.intent === 'compare' || last.intent === 'network' ? 'wait' : last.intent) : FOLLOW[last.intent];
          if (!venueNamed) {
            if (!ctx.ents.category) ctx.ents.category = last.category || null;
            if (!ctx.ents.hints.length && last.hints) ctx.ents.hints = last.hints;
            ctx.pronounVenue = null;
          }
        } else if (ctx.ents.venues.length) {
          intent = 'wait';
        } else if (hasEntity && !intent) {
          intent = (ctx.ents.hints.length || ctx.ents.category) ? 'shortest' : 'find';
        }
      }

      if (!intent || (intent !== 'book' && !H[intent])) {
        memory.misses++;
        return finish(fallback(ctx), 'fallback', ctx);
      }
      memory.misses = 0;

      if (intent === 'book') return finish(startBooking({}, ctx), 'book', ctx);
      const r = await H[intent](ctx);
      return finish(r, intent, ctx);
    }

    function fallback(ctx) {
      if (memory.misses >= 2) {
        memory.misses = 0;
        return R([say("I'm still not getting it — sorry! I can connect you with a person: they'll call you back (8 AM–8 PM). Or try one of these:")], ['Request a callback', 'Shortest wait near me', 'Book a token']);
      }
      const text = ctx.lang === 'hi' ? tr('hi', 'fallback')
        : 'I can check live waits, find the quickest counter for what you need, book a token, or plan when to leave. Try "I have a fever", "shortest wait for a haircut in Pune", "Apollo vs Fortis", or "book a token".';
      return R([say(text)], ['Shortest wait near me', 'Book a token', 'I have a fever', 'What can you do?']);
    }

    function finish(reply, intent, ctx) {
      reply.intent = intent;
      reply.lang = ctx.lang;
      if (!reply.chips || !reply.chips.length) reply.chips = defaultChips();
      // the chips for "Book a token here" must know the venue
      return reply;
    }

    // chip / card taps that carry structure instead of free text
    async function act(action, venueId, deptId) {
      const v = venueById(venueId);
      if (!v) return R([say("That venue isn't available any more — pick another.")], defaultChips());
      const ctx = { raw: '', t: '', ents: { venues: [v], hints: [], priority: null, phone: null, name: null, category: null, city: null, minutes: null }, lang: 'en' };
      if (action === 'join') return finish(startBooking({ venueId, deptId: deptId || null }, ctx), 'book', ctx);
      if (action === 'pick' && memory.flow) {
        const f = memory.flow;
        if (!f.venueId) f.venueId = venueId;
        if (deptId) f.deptId = deptId;
        return finish(promptFor(f, 'en', `**${v.name}** it is.`), 'flow', ctx);
      }
      return finish(startBooking({ venueId, deptId: deptId || null }, ctx), 'book', ctx);
    }

    // text chips that mean "book here" resolve through memory
    const BOOK_HERE_RE = /^book a token here$/i;

    return {
      handle: async (raw) => {
        const text = String(raw || '').trim();
        if (!text) return R([say('Say something and I\'ll help — try "shortest wait near me".')], defaultChips());
        if (BOOK_HERE_RE.test(text) && memory.last && memory.last.venueId) {
          const v = venueById(memory.last.venueId);
          const ctx = { raw: text, t: norm(text), ents: { venues: [v], hints: [], priority: null, phone: null, name: null, category: null, city: null, minutes: null }, lang: 'en' };
          return finish(startBooking({ venueId: v.id, deptId: memory.last.deptId || null }, ctx), 'book', ctx);
        }
        if (/^(another one|more)$/i.test(text) && memory.last && memory.last.intent === 'joke') return finish(H.joke(), 'joke', { lang: 'en' });
        if (/^(apollo hours)$/i.test(text)) return handle('what time does apollo open');
        if (/^(open (the )?tracker|track (my )?token)$/i.test(text)) {
          return finish(R([say(env.activeToken && env.activeToken() ? 'Opening your live tracker…' : "You don't have an active token yet."), env.activeToken && env.activeToken() ? effect('open_tracker') : null], defaultChips()), 'tracker', { lang: 'en' });
        }
        return handle(text);
      },
      act,
      state: () => ({ flow: memory.flow, last: memory.last, offer: memory.offer, travelMin: memory.travelMin, profile: Object.assign({}, profile) }),
      resetConversation: () => { memory = { last: null, flow: null, offer: null, travelMin: null, misses: 0, turns: 0 }; },
      // exposed for tests
      _internals: { prepare, entities, classify, counterRows },
    };
  }

  return { create, norm, distance, fmtMins, HI };
});
