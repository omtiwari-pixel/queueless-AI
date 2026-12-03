'use strict';

// ═══════════════════════════════════════
// ANNOUNCEMENT BAR CLOSE
// ═══════════════════════════════════════
(function () {
  const bar = document.getElementById('annoBar');
  const btn = document.getElementById('annoClose');
  if (!bar || !btn) return;
  btn.addEventListener('click', () => {
    bar.style.transform = 'translateY(-100%)';
    bar.style.marginBottom = `-${bar.offsetHeight}px`;
    bar.style.transition = 'transform .3s ease, margin .3s ease';
    setTimeout(() => bar.remove(), 300);
  });
})();

// ═══════════════════════════════════════
// MOBILE NAV
// ═══════════════════════════════════════
(function () {
  const ham = document.getElementById('hamburger');
  const nav = document.getElementById('mobileNav');
  const close = document.getElementById('mobileNavClose');
  const backdrop = document.getElementById('mobileBackdrop');
  const links = document.querySelectorAll('.mob-link');
  if (!ham || !nav) return;

  const open = () => { nav.classList.add('open'); nav.setAttribute('aria-hidden', 'false'); backdrop.classList.add('open'); ham.setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden'; };
  const close_ = () => { nav.classList.remove('open'); nav.setAttribute('aria-hidden', 'true'); backdrop.classList.remove('open'); ham.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; };

  ham.addEventListener('click', open);
  close?.addEventListener('click', close_);
  backdrop?.addEventListener('click', close_);
  links.forEach(l => l.addEventListener('click', close_));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close_(); });
})();

// ═══════════════════════════════════════
// SCROLL REVEAL
// ═══════════════════════════════════════
(function () {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); } });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
  els.forEach(el => obs.observe(el));
})();

// ═══════════════════════════════════════
// COUNT-UP (trust stats)
// ═══════════════════════════════════════
(function () {
  const nums = document.querySelectorAll('.trust-num[data-count]');
  if (!nums.length) return;
  const ease = t => t * (2 - t);
  const animate = (el, target, dur = 1800) => {
    const start = performance.now();
    const tick = now => {
      const p = Math.min((now - start) / dur, 1);
      el.textContent = Math.floor(ease(p) * target);
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = target;
    };
    requestAnimationFrame(tick);
  };
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { animate(e.target, +e.target.dataset.count); obs.unobserve(e.target); }
    });
  }, { threshold: 0.5 });
  nums.forEach(el => obs.observe(el));
})();

// ═══════════════════════════════════════
// FOOTER YEAR
// ═══════════════════════════════════════
const yr = document.getElementById('yr');
if (yr) yr.textContent = new Date().getFullYear();

// ═══════════════════════════════════════
// TOAST
// ═══════════════════════════════════════
window.showToast = function () {
  const t = document.getElementById('toast');
  if (!t) return;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 4000);
};

// Mini toast helper
function miniToast(msg, type = 'success') {
  const old = document.getElementById('miniToastEl');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'miniToastEl';
  const color = type === 'danger' ? 'hsl(0,84%,58%)' : type === 'warn' ? 'hsl(38,98%,50%)' : 'hsl(142,72%,40%)';
  // Clear the chat FAB, and step aside when the chat panel itself is open.
  const chatPanelOpen = document.body.classList.contains('chat-open') && window.innerWidth > 560;
  const right = chatPanelOpen ? 420 : 24;
  el.style.cssText = `position:fixed;bottom:96px;right:${right}px;background:#fff;border:1.5px solid ${color};border-radius:12px;padding:12px 18px;font-size:.84rem;font-weight:600;color:#111;z-index:9998;transform:translateY(20px);opacity:0;transition:all .3s ease;box-shadow:0 8px 32px rgba(0,0,0,.12);max-width:300px;font-family:inherit`;
  el.textContent = msg;
  document.body.appendChild(el);
  requestAnimationFrame(() => { el.style.transform = 'translateY(0)'; el.style.opacity = '1'; });
  setTimeout(() => { el.style.transform = 'translateY(20px)'; el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 2800);
}

// ═══════════════════════════════════════
// SMOOTH SCROLL
// ═══════════════════════════════════════
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', e => {
    const id = link.getAttribute('href');
    if (id === '#') return;
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    const offset = 70;
    const top = target.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top, behavior: 'smooth' });
  });
});

// ═══════════════════════════════════════
// ACTIVE NAV LINKS
// ═══════════════════════════════════════
(function () {
  const sections = document.querySelectorAll('section[id]');
  const links = document.querySelectorAll('.nav-links a');
  if (!sections.length || !links.length) return;
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        const id = e.target.id;
        links.forEach(l => {
          const match = l.getAttribute('href') === `#${id}`;
          l.classList.toggle('active', match);
          l.style.color = '';
          l.style.background = '';
        });
      }
    });
  }, { threshold: 0.35, rootMargin: '-70px 0px -40% 0px' });
  sections.forEach(s => obs.observe(s));
})();

// ═══════════════════════════════════════
// BUTTON PARTICLE EFFECT
// ═══════════════════════════════════════
(function () {
  const particle = (x, y, color) => {
    const p = document.createElement('div');
    p.style.cssText = `position:fixed;width:6px;height:6px;background:${color};border-radius:50%;left:${x}px;top:${y}px;pointer-events:none;z-index:9999;transform:translate(-50%,-50%)`;
    document.body.appendChild(p);
    const angle = Math.random() * Math.PI * 2, vel = Math.random() * 80 + 40;
    const vx = Math.cos(angle) * vel, vy = Math.sin(angle) * vel;
    const life = 600, t0 = performance.now();
    const tick = now => {
      const prog = (now - t0) / life;
      if (prog >= 1) { p.remove(); return; }
      p.style.left = `${x + vx * prog}px`;
      p.style.top = `${y + vy * prog - 50 * prog * prog}px`;
      p.style.opacity = 1 - prog;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  document.querySelectorAll('.btn-primary,.btn-white,.btn-accent,.tc-notify-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      const r = btn.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const colors = ['#60a5fa', '#34d399', '#a78bfa', '#f59e0b', '#f472b6'];
      for (let i = 0; i < 8; i++) particle(cx, cy, colors[Math.floor(Math.random() * colors.length)]);
    });
  });
})();

// ═══════════════════════════════════════
// FAQ ACCORDION
// ═══════════════════════════════════════
window.toggleFaq = function (id) {
  const item = document.getElementById(id);
  if (!item) return;
  const isOpen = item.classList.contains('open');
  document.querySelectorAll('.faq-item').forEach(el => {
    el.classList.remove('open');
    const q = el.querySelector('.faq-q');
    if (q) q.setAttribute('aria-expanded', 'false');
  });
  if (!isOpen) {
    item.classList.add('open');
    item.querySelector('.faq-q')?.setAttribute('aria-expanded', 'true');
  }
};

// ═══════════════════════════════════════
// MINI CHART (Demo Section)
// ═══════════════════════════════════════
function buildMiniChartForData(data) {
  const wrap = document.getElementById('miniChartBars');
  if (!wrap || !data) return;
  const max = Math.max(...data, 1);
  wrap.innerHTML = data.map((v, i) => `<div class="mcb-bar" style="height:${(v / max) * 100}%;animation-delay:${i * .05}s" title="${v} volume at period ${i + 1}"></div>`).join('');
}

function buildMiniChart() {
  buildMiniChartForData([9, 24, 48, 41, 55, 62, 50, 38, 29, 16]);
}

// DASHBOARD CHART
function buildDashChart() {
  const wrap = document.getElementById('dashChart');
  if (!wrap) return;
  const today = [12, 28, 45, 38, 55, 48, 62, 44, 31, 19];
  const yesterday = [10, 24, 40, 35, 50, 44, 56, 40, 28, 16];
  const max = Math.max(...today, ...yesterday);
  wrap.innerHTML = today.map((v, i) => `
    <div style="flex:1;display:flex;flex-direction:column;gap:2px;align-items:stretch">
      <div class="dcb-bar a" style="height:${(v / max) * 100}%;animation-delay:${i * .07}s" title="Today: ${v}"></div>
      <div class="dcb-bar b" style="height:${(yesterday[i] / max) * 100}%;animation-delay:${i * .07 + .04}s" title="Yesterday: ${yesterday[i]}"></div>
    </div>`).join('');
}

// ═══════════════════════════════════════
// DEMO QUEUE SIMULATOR (Hospital, Restaurant, Bank)
// ═══════════════════════════════════════
const QueueSim = (() => {
  let mode = 'hospital';

  const MODES = {
    hospital: {
      title: '🏥 City Hospital OPD — Live Queue',
      status: 'Live OPD Queue · 3 Doctor Desks Open · Virtual Check-in',
      topbarClass: '',
      addBtn: '+ Add Patient',
      serveBtn: '✓ Serve Next',
      urgentBtn: '🚨 Emergency',
      addToast: token => `Patient #${token} registered for OPD`,
      serveToast: '✓ Patient served — next token called!',
      urgentToast: token => `🚨 Emergency #${token} moved to priority!`,
      panelLabel: '📋 Hospital OPD Queue',
      avgLabel: 'Avg Wait',
      avgBase: 25,
      avgUnit: 'min',
      avgDelta: '▼ 12% vs yesterday',
      servedLabel: 'Patients Served',
      satLabel: 'Patient Satisfaction',
      satUnit: '/5',
      satBase: 4.7,
      satDelta: '▲ 0.3 this week',
      noShowLabel: 'No-Shows Today',
      noShowCount: 2,
      noShowDelta: '▼ 40% vs manual queues',
      chartLabel: '📈 Hourly Patient Traffic — Today',
      chartData: [9, 24, 48, 41, 55, 62, 50, 38, 29, 16],
      aiTitle: '💡 Live OPD Desk Advisory',
      aiRows: [
        { label: 'Peak rush expected', val: '11:00 AM – 12:30 PM' },
        { label: 'Quietest arrival window', val: 'After 2:00 PM' },
        { label: 'Active doctor desks', val: '3 Consultations in progress' },
        { label: 'Average consultation', val: '~4.5 min per patient' }
      ],
      names: ['Rahul Sharma', 'Priya Patel', 'Arun Mehta', 'Sunita Das', 'Vikram Singh', 'Meena Joshi', 'Kiran Reddy', 'Anjali Roy', 'Suresh Kumar', 'Lakshmi Nair'],
      depts: ['OPD · General Medicine', 'OPD · Cardiology', 'OPD · Orthopedic', 'OPD · Pediatrics', 'Lab · Blood Test', 'Pharmacy Desk', 'OPD · ENT'],
      urgentDept: '🚨 Emergency · Critical Triage',
      nextToken: 50,
      initial: [
        { id: 43, name: 'Rahul Sharma', dept: 'OPD · General Medicine', status: 'serving', wait: 'Now' },
        { id: 44, name: 'Priya Patel', dept: 'OPD · Cardiology', status: 'waiting', wait: '5 min' },
        { id: 45, name: 'Arun Mehta', dept: 'OPD · Orthopedic', status: 'waiting', wait: '10 min' },
        { id: 46, name: 'Sunita Das', dept: 'OPD · Pediatrics', status: 'waiting', wait: '15 min' },
        { id: 47, name: 'Vikram Singh', dept: 'OPD · General Medicine', status: 'waiting', wait: '20 min' },
        { id: 48, name: 'Meena Joshi', dept: 'Lab · Blood Test', status: 'waiting', wait: '25 min' },
        { id: 49, name: 'Kiran Reddy', dept: 'OPD · ENT', status: 'waiting', wait: '30 min' },
        { id: 50, name: 'Anjali Roy', dept: 'Pharmacy Desk', status: 'waiting', wait: '35 min' }
      ]
    },
    restaurant: {
      title: '🍽️ The Amber Bistro & Bar — Live Table Waitlist',
      status: 'Dining Room Live · 18 Tables · Walk-in Waitlist Active',
      topbarClass: 'theme-restaurant',
      addBtn: '+ Add Party (Walk-in)',
      serveBtn: '✓ Seat Next Table',
      urgentBtn: '⭐ VIP / Large Group',
      addToast: token => `Party #${token} added to table waitlist`,
      serveToast: '🍽️ Table seated! SMS alert sent to guests.',
      urgentToast: token => `⭐ VIP Party #${token} prioritized for next available booth!`,
      panelLabel: '🍽️ Live Dining Waitlist',
      avgLabel: 'Avg Table Wait',
      avgBase: 18,
      avgUnit: 'min',
      avgDelta: '▼ 45% vs traditional buzzers',
      servedLabel: 'Parties Seated',
      satLabel: 'Diner Rating',
      satUnit: '★',
      satBase: 4.9,
      satDelta: '▲ Zero walkaways recorded',
      noShowLabel: 'Table Turnover',
      noShowCount: '+34%',
      noShowDelta: '↑ Faster table turns',
      chartLabel: '📈 Hourly Dining Rush — Tonight',
      chartData: [5, 12, 28, 46, 32, 22, 65, 84, 72, 38],
      aiTitle: '🍽️ Floor & Table Management',
      aiRows: [
        { label: 'Peak dinner rush', val: '8:15 PM – 9:45 PM' },
        { label: 'Next table turning over', val: 'Table 12 (~6 min)' },
        { label: 'Average dining duration', val: '38 min per party' },
        { label: 'Bar lounge seating', val: 'Open for immediate walk-ins' }
      ],
      names: ['The Kapoor Family', 'Aman & Sneha', 'Tech Team Lunch', 'Meera Sen & Friends', 'Deepak Singhal', 'Priya & Rohan', 'The Roy Family', 'Anand Verma', 'Tanvi & Group'],
      depts: ['Party of 4 · Indoor AC', 'Table for 2 · Window Booth', 'Party of 6 · Rooftop Terrace', 'Table for 2 · Bar Counter', 'Party of 8 · Private Dining Room', 'Party of 3 · Garden Patio'],
      urgentDept: '⭐ VIP · Priority Table (Patio Lounge)',
      nextToken: 108,
      initial: [
        { id: 101, name: 'The Kapoor Family (Party of 4)', dept: 'Table 14 · Indoor AC', status: 'serving', wait: 'Seating Now' },
        { id: 102, name: 'Aman & Sneha (Table for 2)', dept: 'Window Booth · AC', status: 'waiting', wait: '6 min' },
        { id: 103, name: 'Vikram Birthday Group (Party of 8)', dept: 'Rooftop Terrace', status: 'urgent', wait: 'Priority' },
        { id: 104, name: 'Meera Sen & Guests (Party of 3)', dept: 'Garden Patio', status: 'waiting', wait: '12 min' },
        { id: 105, name: 'Deepak Singhal (Party of 5)', dept: 'Main Dining Hall', status: 'waiting', wait: '18 min' },
        { id: 106, name: 'Priya & Rohan (Table for 2)', dept: 'Bar Counter High-Top', status: 'waiting', wait: '24 min' },
        { id: 107, name: 'The Roy Family (Party of 6)', dept: 'Private Dining Room', status: 'waiting', wait: '30 min' }
      ]
    },
    bank: {
      title: '🏦 Apex National Bank — Central Branch Queue',
      status: 'Branch Floor Live · 5 Tellers Active · Kiosk Tokens',
      topbarClass: 'theme-bank',
      addBtn: '+ Add Customer',
      serveBtn: '✓ Call Next Token',
      urgentBtn: '👴 Senior / Priority Desk',
      addToast: token => `Token #${token} issued at reception kiosk`,
      serveToast: '✓ Token called to counter desk!',
      urgentToast: token => `👴 Senior Citizen #${token} routed to Priority Counter 1!`,
      panelLabel: '🏦 Live Branch Queue',
      avgLabel: 'Avg Wait Time',
      avgBase: 12,
      avgUnit: 'min',
      avgDelta: '▼ 62% shorter branch wait',
      servedLabel: 'Tokens Served',
      satLabel: 'Branch CSAT',
      satUnit: '/5',
      satBase: 4.8,
      satDelta: '▲ 98% SLA target met',
      noShowLabel: 'Counter Efficiency',
      noShowCount: '94%',
      noShowDelta: '↑ 5 Active Counters',
      chartLabel: '📈 Hourly Branch Footfall — Monday Rush',
      chartData: [15, 38, 52, 60, 48, 35, 42, 38, 20, 12],
      aiTitle: '🏦 Branch Floor Insights',
      aiRows: [
        { label: 'Peak rush window', val: '11:30 AM – 1:00 PM' },
        { label: 'Floor manager advice', val: 'Counter 5 open for Cash & Cheques' },
        { label: 'Average service speed', val: '3.8 min per customer' },
        { label: 'Priority desk status', val: 'Counter 2 dedicated for Seniors & KYC' }
      ],
      names: ['Rajesh Gupta', 'Kavita Reddy', 'Ramesh Chandra', 'Sanjay Singhania', 'Aditi Deshmukh', 'Harish Nair', 'Pooja Iyer', 'Manoj Joshi'],
      depts: ['Counter 1 · Cash Deposit', 'Counter 4 · Home Loans', 'Counter 2 · Senior / Pension Desk', 'Counter 5 · Forex & Demat', 'Counter 3 · New Account Opening'],
      urgentDept: '👴 Senior Citizen / NRI Priority Desk',
      nextToken: 206,
      initial: [
        { id: 201, name: 'Rajesh Gupta', dept: 'Counter 1 · Cash Deposit', status: 'serving', wait: 'At Counter' },
        { id: 202, name: 'Kavita Reddy', dept: 'Counter 4 · Home Loans', status: 'waiting', wait: '4 min' },
        { id: 203, name: 'Ramesh Chandra (Senior Citizen)', dept: 'Counter 2 · Pension & KYC', status: 'urgent', wait: 'Priority' },
        { id: 204, name: 'Sanjay Singhania', dept: 'Counter 5 · Forex & Demat', status: 'waiting', wait: '8 min' },
        { id: 205, name: 'Aditi Deshmukh', dept: 'Counter 3 · Account Opening', status: 'waiting', wait: '14 min' }
      ]
    },
    college: {
      title: '🎓 State University — Admissions & Registrar Queue',
      status: 'Admissions Hall Live · 4 Verification Desks · 1,200 Students Tracked',
      topbarClass: 'theme-college',
      addBtn: '+ Register Student',
      serveBtn: '✓ Call Next Student',
      urgentBtn: '♿ Differently-Abled / Triage',
      addToast: token => `Student #${token} added to admissions queue`,
      serveToast: '🎓 Student called to verification desk! SMS alert sent.',
      urgentToast: token => `♿ Special quota student #${token} prioritized!`,
      panelLabel: '🎓 Live Admissions Roster',
      avgLabel: 'Avg Desk Time',
      avgBase: 8,
      avgUnit: 'min',
      avgDelta: '▼ 70% less hall crowding',
      servedLabel: 'Students Processed',
      satLabel: 'Student CSAT',
      satUnit: '%',
      satBase: 94,
      satDelta: '▲ Zero physical line chaos',
      noShowLabel: 'Doc Readiness',
      noShowCount: '98%',
      noShowDelta: '↑ WhatsApp checklist sent',
      chartLabel: '📈 Hourly Admissions Traffic — Day 1',
      chartData: [20, 55, 80, 95, 88, 60, 45, 30, 18, 10],
      aiTitle: '🎓 Registrar Office Advisory',
      aiRows: [
        { label: 'Peak rush expected', val: '10:30 AM – 1:00 PM' },
        { label: 'Verification desks', val: '4 Desks active (B.Tech & B.Com)' },
        { label: 'Average verification speed', val: '~6.2 min per student' },
        { label: 'Cafeteria waiting mode', val: '68 students waiting in canteen' }
      ],
      names: ['Aryan Verma', 'Sneha Kulkarni', 'Tanvi Sengupta', 'Aditya Nair', 'Rohan Mathur', 'Ishaan Malhotra', 'Diya Chawla', 'Kavya Sharma'],
      depts: ['Desk 1 · Document Verification', 'Desk 2 · Fee & Challan Receipt', 'Desk 3 · Hostel Allotment', 'Desk 4 · Student ID & Biometrics', 'Desk 5 · Sports & NRI Quota'],
      urgentDept: '♿ Differently-Abled / Medical Triage Desk',
      nextToken: 310,
      initial: [
        { id: 301, name: 'Aryan Verma (B.Tech CS)', dept: 'Desk 1 · Document Verification', status: 'serving', wait: 'At Desk' },
        { id: 302, name: 'Sneha Kulkarni (B.Com Hons)', dept: 'Desk 2 · Fee Receipt', status: 'waiting', wait: '6 min' },
        { id: 303, name: 'Tanvi Sengupta (Hostel Form)', dept: 'Desk 3 · Hostel Allotment', status: 'waiting', wait: '12 min' },
        { id: 304, name: 'Aditya Nair (Special Quota)', dept: '♿ Special Triage Desk', status: 'urgent', wait: 'Priority' },
        { id: 305, name: 'Rohan Mathur (B.Sc Physics)', dept: 'Desk 4 · Student ID', status: 'waiting', wait: '18 min' },
        { id: 306, name: 'Ishaan Malhotra (Doc Verify)', dept: 'Desk 1 · Document Verification', status: 'waiting', wait: '24 min' }
      ]
    },
    govt: {
      title: '🏛️ Regional Passport & Civic Seva Kendra',
      status: 'Civic Hall Live · 8 Counters Active · Daily Tokens: 2,400+',
      topbarClass: 'theme-govt',
      addBtn: '+ Register Citizen',
      serveBtn: '✓ Call Next Citizen',
      urgentBtn: '👴 Senior / Ex-Servicemen',
      addToast: token => `Citizen #${token} registered at entry kiosk`,
      serveToast: '🏛️ Citizen called to counter! Public screen updated.',
      urgentToast: token => `👴 Senior citizen #${token} routed to Priority Counter 1!`,
      panelLabel: '🏛️ Live Civic Queue Roster',
      avgLabel: 'Avg Processing',
      avgBase: 11,
      avgUnit: 'min',
      avgDelta: '▼ 60% faster turnaround',
      servedLabel: 'Citizens Served',
      satLabel: 'Civic Rating',
      satUnit: '/5',
      satBase: 4.8,
      satDelta: '▲ 96% on-time appointments',
      noShowLabel: 'Staff Efficiency',
      noShowCount: '96%',
      noShowDelta: '↑ Zero queue corruption',
      chartLabel: '📈 Hourly Footfall — Passport & RTO',
      chartData: [35, 75, 90, 85, 70, 40, 65, 55, 30, 15],
      aiTitle: '🏛️ Civic Administrator Insights',
      aiRows: [
        { label: 'Peak window', val: '10:00 AM – 12:30 PM' },
        { label: 'Active biometric stations', val: '6 Stations operational' },
        { label: 'Average counter time', val: '4.8 min per applicant' },
        { label: 'Paperless token rate', val: '88% digital WhatsApp passes' }
      ],
      names: ['Manoj Tiwari', 'Rekha Banerjee', 'Sardar Harpreet Singh', 'Fatima Sheikh', 'Devendra Patil', 'Shanthi Subramanian'],
      depts: ['Counter 1 · Passport Bio-Verification', 'Counter 2 · RTO License & Fitness', 'Counter 3 · Senior & Pension Desk', 'Counter 4 · Birth & Marriage Cert.', 'Counter 5 · Ration & Aadhaar Update'],
      urgentDept: '👴 Senior Citizen / Priority Counter 1',
      nextToken: 412,
      initial: [
        { id: 401, name: 'Manoj Tiwari', dept: 'Counter 1 · Passport Bio-Verification', status: 'serving', wait: 'At Counter' },
        { id: 402, name: 'Rekha Banerjee', dept: 'Counter 4 · Birth Certificate', status: 'waiting', wait: '5 min' },
        { id: 403, name: 'Sardar Harpreet Singh (Senior)', dept: 'Counter 3 · Senior Desk', status: 'urgent', wait: 'Priority' },
        { id: 404, name: 'Fatima Sheikh', dept: 'Counter 2 · RTO License', status: 'waiting', wait: '10 min' },
        { id: 405, name: 'Devendra Patil', dept: 'Counter 5 · Aadhaar Update', status: 'waiting', wait: '15 min' }
      ]
    },
    salon: {
      title: '✂️ Glamour Cuts & Wellness Spa — Stylist Live Queue',
      status: 'Salon Floor Live · 6 Stylist Stations · Walk-in & Appts Synced',
      topbarClass: 'theme-salon',
      addBtn: '+ Add Client',
      serveBtn: '✓ Take Next Chair',
      urgentBtn: '⭐ Bridal / VIP Spa',
      addToast: token => `Client #${token} added to stylist waitlist`,
      serveToast: '✂️ Station ready! Client welcomed to stylist chair.',
      urgentToast: token => `⭐ Bridal VIP #${token} prioritized for Master Stylist!`,
      panelLabel: '✂️ Live Salon Chair Queue',
      avgLabel: 'Avg Chair Wait',
      avgBase: 14,
      avgUnit: 'min',
      avgDelta: '▼ Zero idle dead time',
      servedLabel: 'Clients Styled',
      satLabel: 'Client Rating',
      satUnit: '★',
      satBase: 4.9,
      satDelta: '▲ +35% revenue jump',
      noShowLabel: 'Chair Utilization',
      noShowCount: '96%',
      noShowDelta: '↑ 100% booked slots',
      chartLabel: '📈 Weekend Salon Rush',
      chartData: [10, 25, 45, 60, 55, 40, 70, 65, 40, 20],
      aiTitle: '✂️ Salon Manager Tips',
      aiRows: [
        { label: 'Master stylist status', val: 'All 4 Hair Stations Active' },
        { label: 'Spa treatment room', val: 'Room 2 Free in 15 mins' },
        { label: 'Average haircut duration', val: '22 mins per client' },
        { label: 'Off-peak booking discount', val: 'Auto-sent to WhatsApp' }
      ],
      names: ['Zara Khan', 'Aakash Mehra', 'Simran Kaur', 'Natasha Dsouza', 'Kabir Bedi'],
      depts: ['Chair 1 · Haircut & Styling', 'Chair 2 · Beard Grooming', 'Chair 3 · Hair Spa & Color', 'Treatment Room 1 · Facial & Skin', 'Chair 4 · Express Trim'],
      urgentDept: '⭐ Bridal & VIP Deluxe Spa Suite',
      nextToken: 508,
      initial: [
        { id: 501, name: 'Zara Khan', dept: 'Chair 1 · Haircut & Styling', status: 'serving', wait: 'In Chair' },
        { id: 502, name: 'Aakash Mehra', dept: 'Chair 2 · Beard Grooming', status: 'waiting', wait: '8 min' },
        { id: 503, name: 'Simran Kaur (Bridal Party)', dept: '⭐ VIP Deluxe Suite', status: 'urgent', wait: 'Priority' },
        { id: 504, name: 'Natasha Dsouza', dept: 'Treatment Room 1 · Skin', status: 'waiting', wait: '16 min' }
      ]
    },
    retail: {
      title: '🛒 Metro Central Mall & Food Court — Virtual Buzzer',
      status: 'Mall Floor Live · 14 Food Vendors & 8 Fitting Rooms Synced',
      topbarClass: 'theme-retail',
      addBtn: '+ Add Order / Shopper',
      serveBtn: '✓ Order / Room Ready',
      urgentBtn: '⚡ Express Pickup',
      addToast: token => `Buzzer #${token} sent to customer smartphone`,
      serveToast: '🛒 Buzzer buzzed! Order ready for pickup at food counter.',
      urgentToast: token => `⚡ Express pickup #${token} prioritized at Dispatch Desk!`,
      panelLabel: '🛒 Live Mall Buzzer Queue',
      avgLabel: 'Avg Pickup Wait',
      avgBase: 9,
      avgUnit: 'min',
      avgDelta: '▼ Zero crowd around counters',
      servedLabel: 'Orders Picked Up',
      satLabel: 'Shopper CSAT',
      satUnit: '★',
      satBase: 4.8,
      satDelta: '▲ +42% more mall browsing',
      noShowLabel: 'On-Time Pickup',
      noShowCount: '99%',
      noShowDelta: '↑ WhatsApp buzzer ring',
      chartLabel: '📈 Food Court Lunch & Dinner Rush',
      chartData: [15, 30, 65, 95, 80, 45, 60, 90, 85, 35],
      aiTitle: '🛒 Food Court Manager Advisory',
      aiRows: [
        { label: 'Peak dining rush', val: '1:00 PM – 2:30 PM' },
        { label: 'Kitchen speed index', val: '94% within 8 mins' },
        { label: 'Active vendor buzzers', val: '14 Stalls live on WhatsApp' },
        { label: 'Fitting room wait', val: '2 min average turn' }
      ],
      names: ['Rohit Saxena', 'Komal Jain', 'David Fernandes', 'Megha Sen', 'Faizan Ali'],
      depts: ['Counter 1 · Wok & Noodles', 'Counter 2 · Pizza & Pasta', 'Counter 3 · Biryani Express', 'Fitting Rooms · Level 2 Menswear', 'Counter 4 · Dessert & Coffee'],
      urgentDept: '⚡ Express Pre-Order Pickup Desk',
      nextToken: 615,
      initial: [
        { id: 601, name: 'Rohit Saxena', dept: 'Counter 3 · Biryani Express', status: 'serving', wait: 'Order Ready' },
        { id: 602, name: 'Komal Jain', dept: 'Counter 1 · Wok & Noodles', status: 'waiting', wait: '4 min' },
        { id: 603, name: 'David Fernandes (Express)', dept: '⚡ Express Dispatch', status: 'urgent', wait: 'Priority' },
        { id: 604, name: 'Megha Sen', dept: 'Fitting Rooms · Level 2', status: 'waiting', wait: '8 min' }
      ]
    }
  };

  let servedCount = { hospital: 0, restaurant: 0, bank: 0, college: 0, govt: 0, salon: 0, retail: 0 };

  // Real-time adaptive wait estimator: tracks how long each "serving" actually
  // takes in this session and keeps a rolling (exponentially-weighted) average
  // per venue type, instead of relying purely on a fixed assumption. Falls
  // back to a sensible default average until enough real samples exist.
  const DEFAULT_SERVICE_MIN = { hospital: 4, restaurant: 6, bank: 4, college: 5, govt: 4, salon: 8, retail: 4 };
  const avgServiceMin = { ...DEFAULT_SERVICE_MIN };
  const serviceSampleCount = { hospital: 0, restaurant: 0, bank: 0, college: 0, govt: 0, salon: 0, retail: 0 };
  const servingStartedAt = { hospital: null, restaurant: null, bank: null, college: null, govt: null, salon: null, retail: null };
  const EWMA_ALPHA = 0.35; // weight given to the newest observed sample

  function recordServiceSample(activeMode, ms) {
    const observedMin = Math.max(0.5, ms / 60000);
    serviceSampleCount[activeMode]++;
    avgServiceMin[activeMode] = serviceSampleCount[activeMode] === 1
      ? observedMin
      : (EWMA_ALPHA * observedMin) + ((1 - EWMA_ALPHA) * avgServiceMin[activeMode]);
  }
  let queues = {
    hospital: JSON.parse(JSON.stringify(MODES.hospital.initial)),
    restaurant: JSON.parse(JSON.stringify(MODES.restaurant.initial)),
    bank: JSON.parse(JSON.stringify(MODES.bank.initial)),
    college: JSON.parse(JSON.stringify(MODES.college.initial)),
    govt: JSON.parse(JSON.stringify(MODES.govt.initial)),
    salon: JSON.parse(JSON.stringify(MODES.salon.initial)),
    retail: JSON.parse(JSON.stringify(MODES.retail.initial))
  };

  // ═══════════════════════════════════════
  // PERSISTENCE — survives page refresh via localStorage.
  // No backend needed; this is what makes the demo "real" rather than
  // resetting to a blank slate every time a judge reloads the tab.
  // ═══════════════════════════════════════
  const PERSIST_KEY = 'ql_queue_state_v1';
  const ALL_MODES = Object.keys(MODES);

  function persistState() {
    try {
      const nextTokens = {};
      ALL_MODES.forEach(k => { nextTokens[k] = MODES[k].nextToken; });
      localStorage.setItem(PERSIST_KEY, JSON.stringify({
        queues, servedCount, avgServiceMin, serviceSampleCount, nextTokens, mode
      }));
    } catch (e) { /* storage unavailable (private browsing etc.) — non-fatal */ }
  }

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(PERSIST_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.queues) Object.assign(queues, saved.queues);
      if (saved.servedCount) Object.assign(servedCount, saved.servedCount);
      if (saved.avgServiceMin) Object.assign(avgServiceMin, saved.avgServiceMin);
      if (saved.serviceSampleCount) Object.assign(serviceSampleCount, saved.serviceSampleCount);
      if (saved.nextTokens) ALL_MODES.forEach(k => {
        if (typeof saved.nextTokens[k] === 'number') MODES[k].nextToken = saved.nextTokens[k];
      });
      if (saved.mode && MODES[saved.mode]) mode = saved.mode;
    } catch (e) { /* corrupt/unavailable — fall back to fresh defaults */ }
  }

  // Captured before loadPersisted() can overwrite them, so Reset restores
  // the original token numbering instead of continuing from wherever the
  // demo left off.
  const SEED_NEXT_TOKENS = {};
  ALL_MODES.forEach(k => { SEED_NEXT_TOKENS[k] = MODES[k].nextToken; });

  function clearPersisted() {
    try { localStorage.removeItem(PERSIST_KEY); } catch (e) { /* non-fatal */ }
    ALL_MODES.forEach(k => {
      queues[k] = JSON.parse(JSON.stringify(MODES[k].initial));
      servedCount[k] = 0;
      avgServiceMin[k] = DEFAULT_SERVICE_MIN[k];
      serviceSampleCount[k] = 0;
      servingStartedAt[k] = null;
      MODES[k].nextToken = SEED_NEXT_TOKENS[k];
    });
  }

  loadPersisted();

  function recalcWaits() {
    const q = queues[mode];
    let w = 0;
    // Predicted wait = position in line × the real average service time
    // observed for this venue so far in the session (EWMA), not a fixed guess.
    const waitStep = avgServiceMin[mode];
    q.forEach(p => {
      if (p.status === 'waiting') {
        w++;
        p.wait = `${Math.round(w * waitStep)} min`;
      }
      if (p.status === 'urgent') { p.wait = 'Priority'; }
      if (p.status === 'serving') { p.wait = mode === 'restaurant' ? 'Seating Now' : mode === 'bank' ? 'At Desk' : 'Now'; }
    });
  }

  function render() {
    const list = document.getElementById('queueList');
    const badge = document.getElementById('qCountBadge');
    const m = MODES[mode];
    const q = queues[mode];

    if (!list) return;
    const waiting = q.filter(p => p.status === 'waiting' || p.status === 'urgent').length;
    if (badge) badge.textContent = `${waiting} waiting`;

    list.innerHTML = q.map(p => `
      <div class="q-item ${p.status}" role="listitem">
        <div class="q-token">#${p.id}</div>
        <div class="q-info">
          <div class="q-name">${p.name}</div>
          <div class="q-detail">${p.dept}</div>
        </div>
        <div class="q-time">${p.wait}</div>
        <span class="q-badge ${p.status}">
          ${p.status === 'serving' ? '🟢 ' + (mode === 'restaurant' ? 'Seating' : 'Now') : p.status === 'urgent' ? (mode === 'restaurant' ? '⭐ VIP' : '🚨 Urgent') : '⏳'}
        </span>
      </div>`).join('');

    // Update stat boxes
    const sServed = document.getElementById('sServed');
    if (sServed) sServed.textContent = servedCount[mode];

    const sAvg = document.getElementById('sAvgWait');
    if (sAvg) {
      const waitingCount = q.filter(p => p.status === 'waiting').length;
      sAvg.textContent = Math.max(3, Math.round(waitingCount * avgServiceMin[mode]));
    }
    const avgLabelEl = document.getElementById('sbAvgLabel');
    if (avgLabelEl) {
      const suffix = serviceSampleCount[mode] > 0 ? ' (live)' : ' (est.)';
      avgLabelEl.textContent = m.avgLabel + suffix;
    }

    syncPhonePass();
    if (typeof window.renderAdminDashboard === 'function') window.renderAdminDashboard();
    const nsBoard = document.getElementById('nowServingBackdrop');
    if (nsBoard && nsBoard.classList.contains('open') && typeof syncNowServing === 'function') {
      syncNowServing();
    }
    persistState();
  }

  function updateModeUI() {
    const m = MODES[mode];

    // Topbar titles and classes
    const titleEl = document.getElementById('demoTitle');
    if (titleEl) titleEl.textContent = m.title;

    const statusEl = document.getElementById('demoStatus');
    if (statusEl) statusEl.innerHTML = `<span class="status-dot"></span> ${m.status}`;

    const topbar = document.getElementById('demoTopbar');
    if (topbar) {
      topbar.className = 'demo-topbar ' + m.topbarClass;
    }

    // Buttons
    const addBtn = document.getElementById('demoAddBtn');
    if (addBtn) addBtn.textContent = m.addBtn;

    const serveBtn = document.getElementById('demoServeBtn');
    if (serveBtn) serveBtn.textContent = m.serveBtn;

    const urgentBtn = document.getElementById('demoUrgentBtn');
    if (urgentBtn) urgentBtn.textContent = m.urgentBtn;

    // Panel label
    const panelLabel = document.getElementById('qPanelLabel');
    if (panelLabel) panelLabel.textContent = m.panelLabel;

    // Stat labels
    const avgLabel = document.getElementById('sbAvgLabel');
    if (avgLabel) avgLabel.textContent = m.avgLabel;

    const avgUnit = document.getElementById('sAvgUnit');
    if (avgUnit) avgUnit.textContent = m.avgUnit;

    const avgDelta = document.getElementById('sAvgDelta');
    if (avgDelta) avgDelta.textContent = m.avgDelta;

    const servedLabel = document.getElementById('sbServedLabel');
    if (servedLabel) servedLabel.textContent = m.servedLabel;

    const satLabel = document.getElementById('sbSatLabel');
    if (satLabel) satLabel.textContent = m.satLabel;

    const satUnit = document.getElementById('sSatUnit');
    if (satUnit) satUnit.textContent = m.satUnit;

    const satVal = document.getElementById('sSatisfy');
    if (satVal) satVal.textContent = m.satBase.toFixed(1).replace('4.', '');

    const satDelta = document.getElementById('sbSatDelta');
    if (satDelta) satDelta.textContent = m.satDelta;

    const noShowLabel = document.getElementById('sbNoShowLabel');
    if (noShowLabel) noShowLabel.textContent = m.noShowLabel;

    const noShowVal = document.getElementById('sNoShow');
    if (noShowVal) noShowVal.textContent = m.noShowCount;

    const noShowDelta = document.getElementById('sbNoShowDelta');
    if (noShowDelta) noShowDelta.textContent = m.noShowDelta;

    // Chart label and bars
    const chartLabel = document.getElementById('mcbLabel');
    if (chartLabel) chartLabel.textContent = m.chartLabel;
    buildMiniChartForData(m.chartData);

    // Advisory Insight box
    const aibTitle = document.getElementById('aibTitle');
    if (aibTitle) aibTitle.textContent = m.aiTitle;

    const aibContent = document.getElementById('aibContent');
    if (aibContent) {
      aibContent.innerHTML = m.aiRows.map(r => `
        <div class="aib-row"><span>${r.label}</span><span class="aib-val">${r.val}</span></div>
      `).join('');
    }

    // Tabs active state
    ['hospital', 'restaurant', 'bank', 'college', 'govt', 'salon', 'retail'].forEach(mKey => {
      const tab = document.getElementById(`demoTab${mKey.charAt(0).toUpperCase() + mKey.slice(1)}`);
      if (tab) {
        if (mKey === mode) {
          tab.classList.add('active');
          tab.setAttribute('aria-selected', 'true');
          tab.classList.add(`theme-${mKey}`);
        } else {
          tab.classList.remove('active', 'theme-restaurant', 'theme-bank', 'theme-college', 'theme-govt', 'theme-salon', 'theme-retail');
          tab.setAttribute('aria-selected', 'false');
        }
      }
    });

    // Keep the admin counter staff in step even while that modal is closed,
    // so it never opens showing the previous venue's team.
    if (typeof syncAdminCounterStaff === 'function') syncAdminCounterStaff(mode);

    recalcWaits();
    render();
  }

  function setMode(newMode) {
    if (!MODES[newMode]) return;
    mode = newMode;
    updateModeUI();
    const modeLabel = newMode === 'restaurant' ? '🍽️ Restaurant & Dine-In'
      : newMode === 'bank' ? '🏦 Bank Branch'
      : newMode === 'college' ? '🎓 University Admissions'
      : newMode === 'govt' ? '🏛️ Civic / Government Office'
      : newMode === 'salon' ? '✂️ Salon & Stylist Waitlist'
      : newMode === 'retail' ? '🛒 Retail & Food Court'
      : '🏥 Hospital OPD';
    miniToast(`Switched scenario to ${modeLabel}`);
  }

  function add() {
    const m = MODES[mode];
    const q = queues[mode];
    m.nextToken++;
    const name = m.names[Math.floor(Math.random() * m.names.length)];
    const dept = m.depts[Math.floor(Math.random() * m.depts.length)];
    q.push({ id: m.nextToken, name, dept, status: 'waiting', wait: '' });
    recalcWaits();
    render();
    miniToast(m.addToast(m.nextToken));
  }

  function serve() {
    const m = MODES[mode];
    const q = queues[mode];
    if (!q.length) {
      miniToast('Queue is empty — nobody left to serve', 'warn');
      return;
    }
    const idx = q.findIndex(p => p.status === 'serving');
    if (idx !== -1) {
      q.splice(idx, 1);
      servedCount[mode]++;
      if (servingStartedAt[mode]) {
        recordServiceSample(mode, Date.now() - servingStartedAt[mode]);
        servingStartedAt[mode] = null;
      }
    }
    const next = q.findIndex(p => p.status === 'waiting' || p.status === 'urgent');
    if (next !== -1) {
      q[next].status = 'serving';
      servingStartedAt[mode] = Date.now();
      q[next].wait = mode === 'restaurant' ? 'Seating Now' : mode === 'bank' ? 'At Desk' : 'Now';
      speakAnnouncement(mode === 'restaurant' 
        ? `${q[next].name}, table is now ready!` 
        : mode === 'bank' 
        ? `Token ${q[next].id}, ${q[next].name}, please proceed to counter desk.` 
        : `Token ${q[next].id}, ${q[next].name}, please proceed to doctor desk.`);
    }
    recalcWaits();
    render();
    miniToast(m.serveToast);
  }

  function urgent() {
    const m = MODES[mode];
    const q = queues[mode];
    m.nextToken++;
    const name = m.names[Math.floor(Math.random() * m.names.length)];
    const servingIdx = q.findIndex(p => p.status === 'serving');
    const p = { id: m.nextToken, name, dept: m.urgentDept, status: 'urgent', wait: 'Priority' };
    q.splice(servingIdx + 1, 0, p);
    speakAnnouncement(`Priority alert! Emergency token ${m.nextToken} moved to front!`);
    recalcWaits();
    render();
    miniToast(m.urgentToast(m.nextToken), mode === 'restaurant' ? 'warn' : 'danger');
  }

  function getMode() { return mode; }

  return {
    render, add, serve, urgent, setMode, updateModeUI, getMode, clearPersisted,
    getQueue: () => queues[mode],
    getServedCount: () => servedCount[mode],
    recalcWaits,
    removePatient: (id) => {
      const q = queues[mode];
      const idx = q.findIndex(p => p.id === id);
      if (idx !== -1) {
        q.splice(idx, 1);
        recalcWaits();
        render();
        if (typeof window.renderAdminDashboard === 'function') window.renderAdminDashboard();
      }
    },
    prioritizePatient: (id) => {
      const q = queues[mode];
      const idx = q.findIndex(p => p.id === id);
      if (idx > 0) {
        const item = q.splice(idx, 1)[0];
        item.status = 'urgent';
        item.wait = 'Priority';
        const servingIdx = q.findIndex(p => p.status === 'serving');
        q.splice(servingIdx + 1, 0, item);
        recalcWaits();
        render();
        if (typeof window.renderAdminDashboard === 'function') window.renderAdminDashboard();
      }
    }
  };
})();

window.demoAdd = () => QueueSim.add();
window.demoServe = () => QueueSim.serve();
window.demoUrgent = () => QueueSim.urgent();
window.switchDemoMode = mode => QueueSim.setMode(mode);

// ═══════════════════════════════════════
// VOICE ANNOUNCEMENTS & WEB AUDIO CHIME
// ═══════════════════════════════════════
let voiceEnabled = false;
window.toggleVoiceAudio = function () {
  voiceEnabled = !voiceEnabled;
  const btn = document.getElementById('demoVoiceBtn');
  if (btn) {
    btn.textContent = voiceEnabled ? '🔔 Voice: ON' : '🔔 Voice: OFF';
    btn.classList.toggle('active', voiceEnabled);
  }
  if (voiceEnabled) {
    playChime();
    miniToast('🔊 Voice announcements enabled for queue callouts');
  } else {
    miniToast('🔇 Voice announcements muted');
  }
};

// Browsers cap concurrent AudioContexts (~6 in Chrome), so one context is
// created lazily and reused — otherwise the chime dies partway through
// an Auto-Play run.
let sharedAudioCtx = null;

function playChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    const ctx = sharedAudioCtx;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now); // C5
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(659.25, now + 0.12); // E5

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.2);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.45);
  } catch (e) {
    // AudioContext blocked before interaction
  }
}

function speakAnnouncement(text) {
  playChime();
  if (!voiceEnabled || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.rate = 0.95;
    utt.pitch = 1.02;
    window.speechSynthesis.speak(utt);
  } catch (e) {}
}

// ═══════════════════════════════════════
// MULTILINGUAL SPEECH ENGINE
// One place that owns text-to-speech for the whole site. The rule that
// matters: a bare utt.lang like "hi" is NOT enough — if you don't also
// pick a matching voice, the browser reads Devanagari with the default
// English voice and it comes out as gibberish. So always resolve a real
// locale AND a real voice before speaking.
// ═══════════════════════════════════════
const SPEECH_LOCALES = {
  en: 'en-IN', hi: 'hi-IN', bn: 'bn-IN', te: 'te-IN', mr: 'mr-IN', ta: 'ta-IN',
  gu: 'gu-IN', kn: 'kn-IN', ml: 'ml-IN', pa: 'pa-IN', or: 'or-IN', as: 'as-IN',
  ur: 'ur-IN', sa: 'hi-IN', ne: 'ne-NP', si: 'si-LK',
  es: 'es-ES', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR', ru: 'ru-RU', it: 'it-IT',
  ar: 'ar-SA', zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR', nl: 'nl-NL', tr: 'tr-TR'
};

const LANG_LABELS = {
  en: 'English', hi: 'Hindi', bn: 'Bengali', te: 'Telugu', mr: 'Marathi',
  ta: 'Tamil', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', pa: 'Punjabi',
  ur: 'Urdu', es: 'Spanish', fr: 'French', de: 'German', ar: 'Arabic',
  zh: 'Chinese', ja: 'Japanese', ko: 'Korean'
};

// speechSynthesis.getVoices() can return empty on a fresh page load until
// the browser fires 'voiceschanged' — wait briefly for that instead of
// speaking with whatever (possibly empty) voice list happens to exist yet.
function getVoicesReady(timeoutMs = 800) {
  return new Promise(resolve => {
    if (!('speechSynthesis' in window)) return resolve([]);
    const existing = window.speechSynthesis.getVoices();
    if (existing.length) return resolve(existing);
    const timer = setTimeout(() => resolve(window.speechSynthesis.getVoices()), timeoutMs);
    window.speechSynthesis.onvoiceschanged = () => {
      clearTimeout(timer);
      resolve(window.speechSynthesis.getVoices());
    };
  });
}

function currentLangCode() {
  if (typeof QueueLessI18n !== 'undefined') return QueueLessI18n.getLang();
  return localStorage.getItem('ql_lang') || 'en';
}

// Speaks `text` in `code`, picking the best installed voice for it.
// Resolves to { spoken, voiceMatched, label } so callers can tell the user
// when their device simply has no voice for that language.
async function speakInLanguage(text, code = currentLangCode(), { rate = 0.92 } = {}) {
  const label = LANG_LABELS[code] || code.toUpperCase();
  if (!('speechSynthesis' in window) || !text) return { spoken: false, voiceMatched: false, label };
  const locale = SPEECH_LOCALES[code] || code;
  try {
    const voices = await getVoicesReady();
    const lower = locale.toLowerCase();
    const voice = voices.find(v => v.lang && v.lang.toLowerCase().replace('_', '-') === lower)
      || voices.find(v => v.lang && v.lang.toLowerCase().startsWith(code.toLowerCase() + '-'))
      || voices.find(v => v.lang && v.lang.toLowerCase().startsWith(code.toLowerCase()));
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = locale;
    if (voice) utt.voice = voice;
    utt.rate = rate;
    window.speechSynthesis.speak(utt);
    return { spoken: true, voiceMatched: !!voice, label };
  } catch (e) {
    return { spoken: false, voiceMatched: false, label };
  }
}
window.speakInLanguage = speakInLanguage;

// Warn once per language when the device has no voice installed, so a
// silent/garbled read is explained rather than looking broken.
const warnedMissingVoice = new Set();
function reportSpeech(result, prefix) {
  if (!result.spoken) {
    miniToast('Speech is not supported on this browser', 'warn');
    return;
  }
  if (!result.voiceMatched && !warnedMissingVoice.has(result.label)) {
    warnedMissingVoice.add(result.label);
    miniToast(`🔊 No ${result.label} voice installed on this device — install one in your OS settings for correct pronunciation`, 'warn');
    return;
  }
  miniToast(`${prefix} ${result.label}`);
}

const LANG_GREETINGS = {
  hi: 'नमस्ते! क्यूलेस में आपका स्वागत है। अब आप पूरी वेबसाइट हिंदी में देख सकते हैं।',
  en: "Welcome to QueueLess! You're now browsing the site in English."
};

async function playLanguageGreeting(code, { silent = false } = {}) {
  const text = LANG_GREETINGS[code];
  if (!text) return;
  const result = await speakInLanguage(text, code, { rate: 0.95 });
  if (!silent) reportSpeech(result, '🔊 Playing greeting in');
}
window.playLanguageGreeting = playLanguageGreeting;

// ═══════════════════════════════════════
// SMARTPHONE PASS CONTROLLER
// ═══════════════════════════════════════
// The phone pass follows the second token of whichever demo mode is
// active, so it stays in sync across all seven venue types.
const PHONE_PASS_BY_MODE = {
  hospital:   { venue: 'City General Hospital',      dept: 'OPD · General Medicine',        token: 44 },
  restaurant: { venue: 'The Amber Bistro & Bar',     dept: 'Dining Room · Table Waitlist',  token: 102 },
  bank:       { venue: 'Apex National Bank',         dept: 'Central Branch · Counter Desk', token: 202 },
  college:    { venue: 'State University',           dept: 'Admissions · Registrar Desk',   token: 302 },
  govt:       { venue: 'Regional Passport Seva Kendra', dept: 'Civic Services · Counter',   token: 402 },
  salon:      { venue: 'Glamour Cuts & Wellness Spa', dept: 'Stylist Chair · Grooming',     token: 502 },
  retail:     { venue: 'Metro Central Food Court',   dept: 'Virtual Buzzer · Pickup',       token: 602 }
};

function syncPhonePass() {
  const mode = QueueSim.getMode ? QueueSim.getMode() : 'hospital';
  const tokenEl = document.getElementById('phoneTokenNum');
  if (!tokenEl) return;

  const cfg = PHONE_PASS_BY_MODE[mode] || PHONE_PASS_BY_MODE.hospital;
  const venueEl = document.getElementById('phoneVenueName');
  if (venueEl) venueEl.textContent = cfg.venue;
  const deptEl = document.getElementById('phoneDeptName');
  if (deptEl) deptEl.textContent = cfg.dept;

  const targetId = cfg.token;
  const list = document.getElementById('queueList');
  const items = list ? Array.from(list.querySelectorAll('.q-item')) : [];
  
  const tokenCard = items.find(el => el.querySelector('.q-token')?.textContent.includes(String(targetId)));
  const nameEl = document.getElementById('phoneUserName');
  const statusPill = document.getElementById('phoneStatusPill');
  const statusText = document.getElementById('phoneStatusText');
  const statusDot = document.getElementById('phoneStatusDot');
  const estTimeEl = document.getElementById('phoneEstTime');
  const deskEl = document.getElementById('phoneDeskName');

  tokenEl.textContent = `#${targetId}`;

  if (tokenCard) {
    const isServing = tokenCard.classList.contains('serving');
    const myName = tokenCard.querySelector('.q-name')?.textContent || 'Patient';
    const myWait = tokenCard.querySelector('.q-time')?.textContent || 'Soon';
    if (nameEl) nameEl.textContent = myName;

    if (isServing) {
      if (statusPill) statusPill.className = 'phone-status-pill calling';
      if (statusDot) statusDot.textContent = '🟢';
      if (statusText) statusText.textContent = mode === 'restaurant' ? 'Table Ready! Please be seated.' : 'NOW SERVING: Head to Counter!';
      if (estTimeEl) estTimeEl.textContent = 'Now';
      if (deskEl) deskEl.textContent = mode === 'restaurant' ? 'Table 14' : mode === 'bank' ? 'Desk 4' : 'Doctor Desk 2';
    } else {
      const cardIndex = items.indexOf(tokenCard);
      const servingIdx = items.findIndex(el => el.classList.contains('serving'));
      const ahead = Math.max(0, cardIndex - (servingIdx >= 0 ? servingIdx + 1 : 0));

      if (statusPill) statusPill.className = 'phone-status-pill';
      if (ahead === 0) {
        if (statusDot) statusDot.textContent = '⚡';
        if (statusText) statusText.textContent = 'You are next in line!';
      } else {
        if (statusDot) statusDot.textContent = '⏳';
        if (statusText) statusText.textContent = `${ahead} ${ahead === 1 ? 'person' : 'people'} ahead of you`;
      }
      if (estTimeEl) estTimeEl.textContent = myWait;
      if (deskEl) deskEl.textContent = mode === 'restaurant' ? 'Floor Booth' : mode === 'bank' ? 'Counter 4' : 'Desk 2';
    }
  } else {
    // Already served or cleared
    if (statusPill) statusPill.className = 'phone-status-pill calling';
    if (statusDot) statusDot.textContent = '✓';
    if (statusText) statusText.textContent = 'Completed & Served. Thank you!';
    if (estTimeEl) estTimeEl.textContent = 'Done';
  }
}

window.openPhonePass = function () {
  const modal = document.getElementById('phoneModalBackdrop');
  if (modal) {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    syncPhonePass();
    const clock = document.getElementById('phoneClock');
    if (clock) {
      const d = new Date();
      clock.textContent = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    }
  }
};

window.closePhonePass = function () {
  const modal = document.getElementById('phoneModalBackdrop');
  if (modal) {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }
};

window.simulateWhatsAppPush = function () {
  const banner = document.getElementById('phonePushBanner');
  const msgEl = document.getElementById('ppnMsg');
  const statusText = document.getElementById('phoneStatusText')?.textContent || 'Your turn is approaching!';
  const mode = QueueSim.getMode ? QueueSim.getMode() : 'hospital';
  const targetId = mode === 'restaurant' ? 102 : mode === 'bank' ? 202 : 44;

  if (msgEl) {
    msgEl.textContent = `🔔 QueueLess Update: Token #${targetId} — ${statusText}`;
  }
  if (banner) {
    playChime();
    banner.classList.add('show');
    setTimeout(() => banner.classList.remove('show'), 3600);
  }
};

// ═══════════════════════════════════════
// IMPACT & HOURS SAVED CALCULATOR
// ═══════════════════════════════════════
let currentCalcType = 'hospital';
window.setCalcScenario = function (type, btn) {
  currentCalcType = type;
  document.querySelectorAll('.calc-chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  updateImpactCalc();
};

function updateImpactCalc() {
  const sVis = document.getElementById('sliderVisitors');
  const sWait = document.getElementById('sliderWait');
  if (!sVis || !sWait) return;

  const visitors = +sVis.value;
  const wait = +sWait.value;

  const bVis = document.getElementById('valVisitors');
  if (bVis) bVis.textContent = `${visitors} people / day`;

  const bWait = document.getElementById('valWait');
  if (bWait) bWait.textContent = `${wait} minutes`;

  const mult = currentCalcType === 'govt' ? 1.25 : currentCalcType === 'hospital' ? 1.0 : currentCalcType === 'bank' ? 0.85 : 0.75;
  const netSavedPerPerson = Math.max(10, wait - 6);
  const annualHours = Math.round((visitors * netSavedPerPerson * 310 * mult) / 60);

  const resHours = document.getElementById('resHours');
  if (resHours) resHours.textContent = annualHours.toLocaleString();

  const resDropoff = document.getElementById('resDropoff');
  if (resDropoff) resDropoff.textContent = Math.min(94, Math.round(68 + (wait / 120) * 24)) + '%';

  const resVisits = document.getElementById('resVisits');
  if (resVisits) resVisits.textContent = Math.round(visitors * 310).toLocaleString();

  const resEco = document.getElementById('resEco');
  if (resEco) resEco.textContent = ((visitors * 310 * 0.11) / 1000).toFixed(1) + ' Tons';
}

function initImpactCalculator() {
  const sVis = document.getElementById('sliderVisitors');
  const sWait = document.getElementById('sliderWait');
  if (sVis) sVis.addEventListener('input', updateImpactCalc);
  if (sWait) sWait.addEventListener('input', updateImpactCalc);
  updateImpactCalc();
}

// ═══════════════════════════════════════
// INITIALISE ON DOM READY
// ═══════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  QueueSim.updateModeUI();
  buildMiniChart();
  buildDashChart();
  initImpactCalculator();
  initLanguageSelector();
  initTokenFlowLangs();
  updateI18nUI();

  // Restore saved language display & direction
  const savedLang = localStorage.getItem('ql_lang') || 'en';
  const currentEl = document.getElementById('langCurrent');
  if (currentEl) currentEl.textContent = savedLang.toUpperCase();

  const isRTL = ['ar', 'ur', 'ks', 'sd'].includes(savedLang);
  document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
  document.documentElement.lang = savedLang;

  // A language switch just reloaded the page — play the greeting now that
  // we have a fresh JS context instead of trying (and failing) to speak
  // through the reload itself.
  const pendingAudio = sessionStorage.getItem('ql_pending_lang_audio');
  if (pendingAudio) {
    sessionStorage.removeItem('ql_pending_lang_audio');
    setTimeout(() => playLanguageGreeting(pendingAudio), 500);
  }
});

console.log('%c⚡ QueueLess', 'color:#0369A1;font-size:18px;font-weight:bold;');
console.log('%cHuman-crafted queue management · Eliminating waiting lines for everyone.', 'color:#1E293B;');

// ═══════════════════════════════════════
// WHOLE-WEBSITE TRANSLATION ENGINE
// ═══════════════════════════════════════
const GOOGLE_LANG_MAP = {
  en: 'en',
  hi: 'hi', bn: 'bn', te: 'te', mr: 'mr', ta: 'ta', ur: 'ur', gu: 'gu', kn: 'kn',
  ml: 'ml', or: 'or', pa: 'pa', as: 'as', mai: 'mai', sat: 'sat', ks: 'ks', ne: 'ne',
  sd: 'sd', kok: 'gom', doi: 'doi', mni: 'mni-Mtei', brx: 'brx', sa: 'sa',
  es: 'es', fr: 'fr', de: 'de', pt: 'pt', ar: 'ar', zh: 'zh-CN', ja: 'ja',
  ko: 'ko', ru: 'ru', th: 'th', vi: 'vi', id: 'id'
};

function clearGoogleTranslateCookies() {
  const host = window.location.hostname;
  const domains = ['', host, '.' + host, 'localhost', '.localhost'];
  const paths = ['/', window.location.pathname];
  domains.forEach(d => {
    paths.forEach(p => {
      let c = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC;';
      if (p) c += ' path=' + p + ';';
      if (d) c += ' domain=' + d + ';';
      document.cookie = c;
    });
  });
}

function switchWebsiteLanguage(code) {
  const currentLang = localStorage.getItem('ql_lang') || 'en';
  if (code === currentLang) return;

  // Save choice
  localStorage.setItem('ql_lang', code);
  if (typeof QueueLessI18n !== 'undefined') {
    QueueLessI18n.setLang(code);
  }

  // The page reloads right after this (Google Translate needs a fresh
  // load to apply), which would kill any speech mid-utterance — so queue
  // the greeting for the next page load instead of speaking now.
  if (code === 'hi' || code === 'en') {
    sessionStorage.setItem('ql_pending_lang_audio', code);
  }

  // Clear previous translation cookies
  clearGoogleTranslateCookies();

  if (code === 'en') {
    // Revert to English
    document.cookie = 'googtrans=/en/en; path=/;';
    window.location.reload();
    return;
  }

  // Set target language cookie and reload cleanly
  const targetCode = GOOGLE_LANG_MAP[code] || code;
  document.cookie = 'googtrans=/en/' + targetCode + '; path=/;';
  window.location.reload();
}

// ═══════════════════════════════════════
// LANGUAGE SELECTOR
// ═══════════════════════════════════════
function initLanguageSelector() {
  if (typeof QueueLessI18n === 'undefined') return;
  const toggle = document.getElementById('langToggle');
  const dropdown = document.getElementById('langDropdown');
  const indianList = document.getElementById('langListIndian');
  const globalList = document.getElementById('langListGlobal');
  const currentEl = document.getElementById('langCurrent');
  if (!toggle || !dropdown) return;

  const langs = QueueLessI18n.getLanguages();
  const currentLang = localStorage.getItem('ql_lang') || QueueLessI18n.getLang() || 'en';

  function buildLangItems(container, group) {
    if (!container) return;
    container.innerHTML = '';
    langs.filter(l => l.group === group).forEach(l => {
      const el = document.createElement('div');
      el.className = 'lang-item' + (l.code === currentLang ? ' active' : '');
      el.innerHTML = `<span class="lang-native">${l.native}</span><span class="lang-english">${l.name}</span>`;
      el.onclick = (e) => {
        e.stopPropagation();
        dropdown.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        switchWebsiteLanguage(l.code);
      };
      container.appendChild(el);
    });
  }

  buildLangItems(indianList, 'indian');
  buildLangItems(globalList, 'global');

  if (currentEl) currentEl.textContent = currentLang.toUpperCase();

  // aria-hidden must track the open state, or the dropdown stays
  // invisible to screen readers while it is on screen.
  const setDropdownOpen = (open) => {
    dropdown.classList.toggle('open', open);
    dropdown.setAttribute('aria-hidden', String(!open));
    toggle.setAttribute('aria-expanded', String(open));
  };

  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    setDropdownOpen(!dropdown.classList.contains('open'));
  });

  document.addEventListener('click', (e) => {
    if (!dropdown.contains(e.target) && e.target !== toggle) setDropdownOpen(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setDropdownOpen(false);
  });
}

// Update all i18n-tagged and dynamic tool elements
function updateI18nUI() {
  if (typeof QueueLessI18n === 'undefined') return;
  const t = QueueLessI18n.t.bind(QueueLessI18n);

  // FAB button
  const fabText = document.getElementById('tokenFabText');
  if (fabText) fabText.textContent = t('helpBtn');

  // Update explicit data-i18n elements
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });

  // Now Serving labels
  const nsLabel = document.getElementById('nsLabel');
  if (nsLabel) nsLabel.textContent = t('nowServing');
  const nsNextLabel = document.getElementById('nsNextLabel');
  if (nsNextLabel) nsNextLabel.textContent = t('nextUp');
  const nsDemoBadge = document.getElementById('nsDemoBadge');
  if (nsDemoBadge) nsDemoBadge.textContent = '🧪 ' + t('demoLabel');
  const demoBadge = document.getElementById('demoBadge');
  if (demoBadge) demoBadge.textContent = '🧪 ' + t('demoLabel');
}

// Listen for language changes
window.addEventListener('ql-lang-change', () => {
  updateI18nUI();
  updateTokenFlowI18n();
});

// ═══════════════════════════════════════
// HELP ME GET A TOKEN — Flow Controller
// ═══════════════════════════════════════
let tokenFlowStep = 1;
let tokenFlowService = 'hospital';
let tokenFlowVenueName = '';
let tokenFlowVenueId = null;
let tokenFlowDepartmentId = null;
let tokenFlowStaffMode = false;
let tokenFlowNumber = 0;

// The kiosk wizard used to carry its own hardcoded list of 3 fake venues
// per category, so it showed "AIIMS Hospital / Apollo / Fortis" while the
// rest of the site served 55 real ones. It now reads the same live network
// everything else uses, falling back to the bundled sample data offline.
function getTokenVenues(serviceKey) {
  const source = hospitalsData.length ? hospitalsData : FALLBACK_HOSPITALS;
  const matches = source.filter(v => v.category === serviceKey);
  const pool = matches.length ? matches : source;
  return pool.map(v => {
    const dept = (v.departments || [])[0];
    return {
      id: v.id,
      name: v.name,
      city: v.city,
      desc: dept ? `${dept.name} · ${dept.waiting} waiting · ~${dept.eta_minutes} min` : (v.address || v.city),
      departmentId: dept ? dept.id : null
    };
  });
}

// Common languages shown first (subset of 12)
const QUICK_LANGS = ['en', 'hi', 'bn', 'te', 'mr', 'ta', 'gu', 'kn', 'ml', 'es', 'fr', 'ar'];

function initTokenFlowLangs() {
  const grid = document.getElementById('tfLangGrid');
  if (!grid || typeof QueueLessI18n === 'undefined') return;
  const langs = QueueLessI18n.getLanguages();
  renderLangGrid(grid, QUICK_LANGS, langs);
}

function renderLangGrid(grid, codes, allLangs) {
  grid.innerHTML = '';
  const currentLang = typeof QueueLessI18n !== 'undefined' ? QueueLessI18n.getLang() : 'en';
  codes.forEach(code => {
    const lang = allLangs.find(l => l.code === code);
    if (!lang) return;
    const btn = document.createElement('button');
    btn.className = 'tf-lang-btn' + (code === currentLang ? ' active' : '');
    btn.innerHTML = `<span class="tf-lang-native">${lang.native}</span><span class="tf-lang-name">${lang.name}</span>`;
    btn.onclick = () => {
      QueueLessI18n.setLang(code);
      grid.querySelectorAll('.tf-lang-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      // Update navbar selector too
      const currentEl = document.getElementById('langCurrent');
      if (currentEl) currentEl.textContent = code.toUpperCase();
      updateTokenFlowI18n();
      updateI18nUI();
      // Auto-advance to next step
      setTimeout(() => goTokenStep(2), 300);
    };
    grid.appendChild(btn);
  });
}

window.showAllLangs = function () {
  const grid = document.getElementById('tfLangGrid');
  const moreBtn = document.getElementById('tfMoreLangBtn');
  if (!grid || typeof QueueLessI18n === 'undefined') return;
  const langs = QueueLessI18n.getLanguages();
  renderLangGrid(grid, langs.map(l => l.code), langs);
  if (moreBtn) moreBtn.style.display = 'none';
};

function updateTokenFlowI18n() {
  if (typeof QueueLessI18n === 'undefined') return;
  const t = QueueLessI18n.t.bind(QueueLessI18n);

  const map = {
    tfStep1Title: 'step1Title', tfStep1Desc: 'step1Desc',
    tfStep2Title: 'step2Title', tfStep2Desc: 'step2Desc',
    tfStep3Title: 'stepLocationTitle', tfStep3Desc: 'stepLocationDesc',
    tfStep4Title: 'step3Title', tfStep4Desc: 'step3Desc',
    tfStep5Title: 'step4Title', tfStep5Desc: 'step4Desc',
    tfNameLabel: 'nameLabel', tfPhoneLabel: 'phoneLabel',
    tfSkipBtn: 'skipBtn', tfGetTokenBtn: 'getTokenBtn',
    tfPrintBtn: 'printBtn', tfNotifyBtn: 'notifyBtn',
    tfNowServBtn: 'nowServingBtn', tfWaitLabel: 'estimatedWait',
    tfPosLabel: 'position', staffModeBtnText: 'staffMode',
    tfMoreLangBtn: 'moreLanguages'
  };

  Object.entries(map).forEach(([elId, key]) => {
    const el = document.getElementById(elId);
    if (el) el.textContent = t(key);
  });

  // Back buttons
  const backBtns = [document.getElementById('tfBack2'), document.getElementById('tfBack3'), document.getElementById('tfBack4')];
  backBtns.forEach(btn => { if (btn) btn.textContent = '← ' + t('backBtn'); });

  // Placeholder updates
  const nameInput = document.getElementById('tfName');
  if (nameInput) nameInput.placeholder = t('namePlaceholder');
  const phoneInput = document.getElementById('tfPhone');
  if (phoneInput) phoneInput.placeholder = t('phonePlaceholder');
}

window.selectService = function (svc) {
  tokenFlowService = svc;
  const grid = document.getElementById('tfVenueGrid');
  if (grid) {
    grid.innerHTML = '';
    const venues = getTokenVenues(svc);
    venues.forEach(v => {
      const btn = document.createElement('button');
      btn.className = 'tf-svc-btn tf-venue-btn';
      btn.innerHTML = `
        <span class="tf-venue-name">📍 ${escapeHtml(v.name)}</span>
        <span class="tf-venue-city">${escapeHtml(v.city || '')}</span>
        <span class="tf-svc-desc" style="margin-left:0;">${escapeHtml(v.desc)}</span>`;
      btn.onclick = () => {
        tokenFlowVenueName = v.name;
        tokenFlowVenueId = v.id;
        tokenFlowDepartmentId = v.departmentId;
        goTokenStep(tokenFlowStaffMode ? 5 : 4);
      };
      grid.appendChild(btn);
    });
    if (!venues.length) {
      grid.innerHTML = '<p class="tf-desc">No venues on the network for this category yet.</p>';
    }
  }
  goTokenStep(3);
};

window.goTokenStep = function (step) {
  tokenFlowStep = step;
  [1, 2, 3, 4, 5].forEach(s => {
    const el = document.getElementById('tfStep' + s);
    if (el) el.style.display = s === step ? 'block' : 'none';
  });
  const progress = document.getElementById('tfProgressFill');
  if (progress) progress.style.width = (step * 20) + '%';
  const indicator = document.getElementById('tfStepIndicator');
  if (indicator) indicator.textContent = `Step ${step} of 5`;

  if (step === 5) {
    generateToken();
  }
};

async function generateToken() {
  const t = typeof QueueLessI18n !== 'undefined' ? QueueLessI18n.t.bind(QueueLessI18n) : k => k;
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const svcNames = {
    hospital: 'svcHospital', bank: 'svcBank', restaurant: 'svcRestaurant',
    govt: 'svcGovt', salon: 'svcSalon', service: 'svcOther', retail: 'svcOther', other: 'svcOther'
  };
  const orgNames = {
    hospital: 'City General Hospital', bank: 'Apex National Bank',
    restaurant: 'The Amber Bistro', govt: 'District Administrative Office',
    salon: 'Glamour Cuts Salon', service: 'QueueLess Service Centre', other: 'QueueLess Venue'
  };

  // Fallbacks, used only if the queue server can't be reached.
  tokenFlowNumber = 100 + Math.floor(Math.random() * 900);
  let waitMin = 10 + Math.floor(Math.random() * 30);
  let pos = 2 + Math.floor(Math.random() * 8);
  const finalOrgName = tokenFlowVenueName || orgNames[tokenFlowService] || orgNames.other;

  // A kiosk token is a real token: register it on the backend so this
  // person actually appears in the live queue board and the venue's
  // counts, instead of being a number that exists only on this screen.
  if (tokenFlowDepartmentId) {
    const nameField = document.getElementById('tfName');
    const phoneField = document.getElementById('tfPhone');
    try {
      const res = await apiFetch('/api/queue/join', {
        method: 'POST',
        body: JSON.stringify({
          department_id: tokenFlowDepartmentId,
          patient_name: (nameField && nameField.value.trim()) || 'Kiosk Visitor',
          phone: (phoneField && phoneField.value.trim()) || '9800000000',
          priority_category: 'normal'
        })
      });
      tokenFlowNumber = res.token_number;
      pos = res.people_ahead;
      waitMin = res.eta_minutes;
      refreshHospitalNumbers();
    } catch {
      /* offline — keep the local sample numbers above */
    }
  }

  // Update flow token card
  const tokenNum = document.getElementById('tfTokenNum');
  if (tokenNum) tokenNum.textContent = '#' + tokenFlowNumber;
  const tokenOrg = document.getElementById('tfTokenOrg');
  if (tokenOrg) tokenOrg.textContent = finalOrgName;
  const tokenService = document.getElementById('tfTokenService');
  if (tokenService) tokenService.textContent = t(svcNames[tokenFlowService]) || tokenFlowService;
  const tokenWait = document.getElementById('tfTokenWait');
  if (tokenWait) tokenWait.textContent = '~' + waitMin + ' ' + t('minutes');
  const tokenPos = document.getElementById('tfTokenPos');
  if (tokenPos) tokenPos.textContent = t('peopleAhead', { n: pos });
  const tokenTime = document.getElementById('tfTokenTime');
  if (tokenTime) tokenTime.textContent = t('issuedAt', { time: timeStr });

  // Update print token
  const ptTokenNum = document.getElementById('ptTokenNum');
  if (ptTokenNum) ptTokenNum.textContent = '#' + tokenFlowNumber;
  const ptOrg = document.getElementById('ptOrg');
  if (ptOrg) ptOrg.textContent = finalOrgName;
  const ptService = document.getElementById('ptService');
  if (ptService) ptService.textContent = t(svcNames[tokenFlowService]) || tokenFlowService;
  const ptWait = document.getElementById('ptWait');
  if (ptWait) ptWait.textContent = '~' + waitMin + ' ' + t('minutes');
  const ptPos = document.getElementById('ptPos');
  if (ptPos) ptPos.textContent = '#' + pos;
  const ptTime = document.getElementById('ptTime');
  if (ptTime) ptTime.textContent = timeStr;
  const ptDate = document.getElementById('ptDate');
  if (ptDate) ptDate.textContent = now.toLocaleDateString();

  // Speak the token in the visitor's chosen language. This is the moment
  // the whole senior-friendly/low-literacy pitch hinges on — the person
  // who can't read the screen still hears their number.
  setTimeout(async () => {
    const result = await speakInLanguage(buildTokenSpeech());
    reportSpeech(result, '🔊 Token announced in');
  }, 450);
}

window.openTokenFlow = function () {
  const modal = document.getElementById('tokenFlowBackdrop');
  if (modal) {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  goTokenStep(1);
  updateTokenFlowI18n();
  const moreBtn = document.getElementById('tfMoreLangBtn');
  if (moreBtn) moreBtn.style.display = '';
  initTokenFlowLangs();
};

window.closeTokenFlow = function () {
  const modal = document.getElementById('tokenFlowBackdrop');
  if (modal) {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
};

window.toggleStaffMode = function () {
  tokenFlowStaffMode = !tokenFlowStaffMode;
  const btn = document.getElementById('staffModeBtn');
  if (btn) btn.classList.toggle('active', tokenFlowStaffMode);
  if (tokenFlowStaffMode) {
    miniToast('👤 Staff mode ON — simplified flow');
  } else {
    miniToast('Staff mode OFF');
  }
};

// ═══════════════════════════════════════
// READ ALOUD (SpeechSynthesis)
// ═══════════════════════════════════════
window.readCurrentStep = async function () {
  const stepEl = document.getElementById('tfStep' + tokenFlowStep);
  if (!stepEl) return;
  // On the final step, read the token itself — that is the thing a
  // visitor actually needs to hear, not the heading above it.
  const text = tokenFlowStep === 5
    ? buildTokenSpeech()
    : [stepEl.querySelector('.tf-title'), stepEl.querySelector('.tf-desc')]
        .filter(Boolean).map(el => el.textContent.trim()).join('. ');
  const result = await speakInLanguage(text);
  reportSpeech(result, '🔊 Reading aloud in');
};

// Builds the spoken token summary out of the same translated strings the
// card on screen uses, so Hindi is spoken as Hindi rather than an English
// sentence with Hindi numerals dropped in.
function buildTokenSpeech() {
  const t = typeof QueueLessI18n !== 'undefined' ? QueueLessI18n.t.bind(QueueLessI18n) : k => k;
  const num = document.getElementById('tfTokenNum');
  const org = document.getElementById('tfTokenOrg');
  const pos = document.getElementById('tfTokenPos');
  const wait = document.getElementById('tfTokenWait');
  return [
    `${t('tokenNumber')}: ${num ? num.textContent.replace('#', '') : tokenFlowNumber}`,
    org ? org.textContent : '',
    pos ? pos.textContent : '',
    wait ? wait.textContent : ''
  ].filter(Boolean).join('. ');
}

// ═══════════════════════════════════════
// PRINTABLE TOKEN
// ═══════════════════════════════════════
window.printToken = function () {
  window.print();
};

// ═══════════════════════════════════════
// BROWSER PUSH NOTIFICATIONS (Honest)
// ═══════════════════════════════════════
window.requestNotification = function () {
  const t = typeof QueueLessI18n !== 'undefined' ? QueueLessI18n.t.bind(QueueLessI18n) : k => k;
  const infoEl = document.getElementById('tfNotifInfo');

  if (!('Notification' in window)) {
    if (infoEl) {
      infoEl.style.display = 'block';
      infoEl.innerHTML = '⚠️ ' + t('notifUnsupported') + '<br/><br/><small>' + t('notifDeviceNote') + '</small>';
    }
    miniToast(t('notifUnsupported'), 'warn');
    return;
  }

  // Older Safari returns undefined here instead of a promise.
  Promise.resolve(Notification.requestPermission()).then(permission => {
    if (permission === 'granted') {
      new Notification('✅ QueueLess', {
        body: t('notifSupported'),
        icon: '/favicon.png'
      });
      if (infoEl) {
        infoEl.style.display = 'block';
        infoEl.innerHTML = '✅ ' + t('notifSupported') + '<br/><br/><small>' + t('notifDeviceNote') + '</small>';
        infoEl.style.borderColor = 'hsl(158,62%,36%)';
      }
      miniToast('✅ Notifications enabled!');
    } else {
      if (infoEl) {
        infoEl.style.display = 'block';
        infoEl.innerHTML = '🚫 ' + t('notifBlocked') + '<br/><br/><small>' + t('notifDeviceNote') + '</small>';
        infoEl.style.borderColor = 'hsl(0,72%,52%)';
      }
      miniToast(t('notifBlocked'), 'warn');
    }
  });
};

// ═══════════════════════════════════════
// NOW SERVING DISPLAY
// ═══════════════════════════════════════
let nsTimeInterval = null;

window.openNowServing = function () {
  const backdrop = document.getElementById('nowServingBackdrop');
  if (backdrop) {
    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  syncNowServing();
  // Update clock every second
  nsTimeInterval = setInterval(() => {
    const nsTime = document.getElementById('nsTime');
    if (nsTime) {
      const d = new Date();
      nsTime.textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' · ' + d.toLocaleDateString();
    }
  }, 1000);
  // Try fullscreen
  try {
    const el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => { /* user denied or not allowed */ });
  } catch (e) {}
};

window.closeNowServing = function () {
  const backdrop = document.getElementById('nowServingBackdrop');
  if (backdrop) {
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
  if (nsTimeInterval) { clearInterval(nsTimeInterval); nsTimeInterval = null; }
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
};

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const ns = document.getElementById('nowServingBackdrop');
    if (ns && ns.classList.contains('open')) { closeNowServing(); e.preventDefault(); }
    const tf = document.getElementById('tokenFlowBackdrop');
    if (tf && tf.classList.contains('open')) { closeTokenFlow(); e.preventDefault(); }
  }
});

function syncNowServing() {
  const mode = typeof QueueSim !== 'undefined' && QueueSim.getMode ? QueueSim.getMode() : 'hospital';
  const t = typeof QueueLessI18n !== 'undefined' ? QueueLessI18n.t.bind(QueueLessI18n) : k => k;

  // Org name
  const nsOrg = document.getElementById('nsOrgName');
  if (nsOrg) {
    nsOrg.textContent = mode === 'restaurant' ? '🍽️ The Amber Bistro & Bar'
      : mode === 'bank' ? '🏦 Apex National Bank'
      : mode === 'college' ? '🎓 Cambridge University Admissions'
      : mode === 'govt' ? '🏛️ Regional Civic & Citizen Center'
      : mode === 'salon' ? '💇 Glow & Glamour Salon & Spa'
      : mode === 'retail' ? '🛍️ Metro Central Mall & Food Court'
      : '🏥 City General Hospital';
  }
  const nsDept = document.getElementById('nsDeptName');
  if (nsDept) {
    nsDept.textContent = mode === 'restaurant' ? 'Dining Room · Table Waitlist'
      : mode === 'bank' ? 'Central Branch · Counter Desk'
      : mode === 'college' ? 'Admissions, Fee Payment & Counseling'
      : mode === 'govt' ? 'Passports, Licenses & Citizen Desks'
      : mode === 'salon' ? 'Styling Chairs & Private Spa Suites'
      : mode === 'retail' ? 'Food Vendors & Fitting Room Dispatch'
      : 'OPD · General Medicine';
  }

  // Labels
  const nsLabel = document.getElementById('nsLabel');
  if (nsLabel) nsLabel.textContent = t('nowServing');
  const nsNextLabel = document.getElementById('nsNextLabel');
  if (nsNextLabel) nsNextLabel.textContent = t('nextUp');

  // Get queue data from DOM
  const list = document.getElementById('queueList');
  if (!list) return;
  const items = Array.from(list.querySelectorAll('.q-item'));
  const servingItem = items.find(el => el.classList.contains('serving'));
  const waitingItems = items.filter(el => !el.classList.contains('serving'));

  const nsToken = document.getElementById('nsToken');
  const nsCounter = document.getElementById('nsCounter');
  if (servingItem) {
    const tokenText = servingItem.querySelector('.q-token')?.textContent || '#--';
    const nameText = servingItem.querySelector('.q-name')?.textContent || '';
    if (nsToken) nsToken.textContent = tokenText;
    if (nsCounter) nsCounter.textContent = t('counter') + ' 3 · ' + nameText;
  } else {
    if (nsToken) nsToken.textContent = '--';
    if (nsCounter) nsCounter.textContent = '';
  }

  // Next up list
  const nsNextList = document.getElementById('nsNextList');
  if (nsNextList) {
    const next5 = waitingItems.slice(0, 5);
    nsNextList.innerHTML = next5.map(item => {
      const num = item.querySelector('.q-token')?.textContent || '#--';
      const name = item.querySelector('.q-name')?.textContent || '';
      return `<div class="ns-next-item"><div class="ns-next-num">${num}</div><div class="ns-next-name">${name}</div></div>`;
    }).join('');
  }
}

// ═══════════════════════════════════════
// DEMO RESET & AUTO-PLAY
// ═══════════════════════════════════════
let autoPlayInterval = null;

window.resetDemo = function () {
  // Wipe localStorage-persisted demo state and restore every venue's
  // queue back to its original seed data.
  QueueSim.clearPersisted();
  QueueSim.setMode('hospital');
  // Clear auto-play if running
  if (autoPlayInterval) {
    clearInterval(autoPlayInterval);
    autoPlayInterval = null;
    const btn = document.getElementById('demoAutoPlayBtn');
    if (btn) { btn.textContent = '▶️ Auto-Play'; btn.classList.remove('active'); }
  }
  const t = typeof QueueLessI18n !== 'undefined' ? QueueLessI18n.t.bind(QueueLessI18n) : k => k;
  miniToast('🔄 ' + t('demoReset'));
};

window.toggleAutoPlay = function () {
  const btn = document.getElementById('demoAutoPlayBtn');
  const t = typeof QueueLessI18n !== 'undefined' ? QueueLessI18n.t.bind(QueueLessI18n) : k => k;

  if (autoPlayInterval) {
    clearInterval(autoPlayInterval);
    autoPlayInterval = null;
    if (btn) { btn.textContent = '▶️ ' + t('autoPlay'); btn.classList.remove('active'); }
    miniToast('⏸️ ' + t('pauseDemo'));
  } else {
    autoPlayInterval = setInterval(() => {
      demoServe();
      // Add a new person after serving to keep queue alive
      if (Math.random() > 0.4) demoAdd();
    }, 4000);
    if (btn) { btn.textContent = '⏸️ ' + t('pauseDemo'); btn.classList.add('active'); }
    miniToast('▶️ ' + t('autoPlay'));
  }
};

// ═══════════════════════════════════════
// ORGANIZATION / ADMIN DASHBOARD CONTROLLER
// ═══════════════════════════════════════
let adminActiveTab = 0;
let adminSearchQuery = '';
let counter4Active = false;
let counterBreakStates = { 1: false, 2: false, 3: false };

window.openAdminDashboard = function (tabIndex) {
  const backdrop = document.getElementById('adminDashboardBackdrop');
  if (backdrop) {
    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  if (typeof tabIndex === 'number') {
    switchAdminTab(tabIndex);
  } else {
    switchAdminTab(0);
  }
  renderAdminDashboard();
};

window.closeAdminDashboard = function () {
  const backdrop = document.getElementById('adminDashboardBackdrop');
  if (backdrop) {
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
};

window.switchAdminTab = function (index) {
  adminActiveTab = index;
  // Update tab buttons
  for (let i = 0; i <= 3; i++) {
    const tabBtn = document.getElementById(`admTab${i}`);
    const panel = document.getElementById(`admPanel${i}`);
    if (tabBtn) {
      tabBtn.classList.toggle('active', i === index);
      tabBtn.setAttribute('aria-selected', i === index ? 'true' : 'false');
    }
    if (panel) {
      panel.classList.toggle('active', i === index);
    }
  }
  renderAdminDashboard();
};

const ADMIN_VENUE_INFO = {
  hospital:   { name: 'City General Hospital',                meta: '4 Counters Configured · 14 Staff Active · Mode: Auto-Triage' },
  restaurant: { name: 'The Amber Bistro & Bar',               meta: '18 Tables Tracked · 6 Waitstaff · Mode: Seating Flow' },
  bank:       { name: 'Apex National Bank',                   meta: '5 Counters Active · 8 Tellers Logged In · Mode: KYC & Cash Priority' },
  college:    { name: 'State University Admissions',          meta: '6 Admissions Windows · 14 Advisors Active · Mode: Semester Fee & Exam Triage' },
  govt:       { name: 'Regional Civic & Citizen Center',      meta: '8 Counters Configured · 12 Officers Active · Mode: Citizen Token Dispatch' },
  salon:      { name: 'Glamour Cuts Salon & Spa',             meta: '10 Styling Chairs · 6 Therapists Booked · Mode: Stylist Station Routing' },
  retail:     { name: 'Metro Central Mall Food & Retail Hub', meta: '14 Food Counters · 8 Fitting Rooms · Mode: Virtual Buzzer Dispatch' }
};

// Counter staff per venue type — a bank branch shouldn't be staffed by
// doctors, which is what the hardcoded markup used to show in every mode.
const ADMIN_COUNTER_STAFF = {
  hospital: { unit: 'Counter', staff: [
    'Dr. Ananya Sharma · General OPD',
    'Dr. Vikram Malhotra · Senior & Triage',
    'Dr. Rohit Sen · Orthopedic & Rehab',
    'Dr. Sneha Verma · Overflow Pool'] },
  bank: { unit: 'Counter', staff: [
    'Kavita Iyer · Cash & Deposits',
    'Arjun Mehta · Loans & Mortgage',
    'Rakesh Nair · Senior / Pension Desk',
    'Neha Bansal · Overflow Teller'] },
  restaurant: { unit: 'Station', staff: [
    'Rohan Kapoor · Host & Seating',
    'Sana Sheikh · Bar Counter',
    'Imran Qureshi · Takeaway Pickup',
    'Divya Rao · Overflow Host'] },
  college: { unit: 'Desk', staff: [
    'Prof. Meera Joshi · Document Verification',
    'Anil Kumar · Fee & Challan',
    'Sunita Patel · Hostel Allotment',
    'Karan Gill · Overflow Desk'] },
  govt: { unit: 'Counter', staff: [
    'Suresh Yadav · Passport Bio-Verification',
    'Anita Deshmukh · RTO & Licence',
    'R. Krishnan · Senior Citizen Desk',
    'Pooja Sharma · Overflow Counter'] },
  salon: { unit: 'Chair', staff: [
    'Zoya Khan · Hair & Styling',
    'Aditya Rane · Beard Grooming',
    'Ritu Malhotra · Spa & Skin',
    'Farah Ali · Overflow Chair'] },
  retail: { unit: 'Till', staff: [
    'Manish Gupta · Express Billing',
    'Sneha Pillai · Regular Billing',
    'Vivek Shetty · Trial Rooms',
    'Asha Menon · Overflow Till'] }
};

function syncAdminCounterStaff(mode) {
  const cfg = ADMIN_COUNTER_STAFF[mode] || ADMIN_COUNTER_STAFF.hospital;
  for (let i = 1; i <= 4; i++) {
    const staffEl = document.getElementById(`accStaff${i}`);
    const numEl = document.getElementById(`accNum${i}`);
    if (staffEl) staffEl.textContent = cfg.staff[i - 1];
    if (numEl) numEl.textContent = `${cfg.unit} ${i}`;
  }
}

// The demo mode can also be changed from the Live Demo tabs, so the
// dashboard header reads the mode rather than trusting its own select.
function syncAdminVenueHeader() {
  const mode = QueueSim.getMode ? QueueSim.getMode() : 'hospital';
  const info = ADMIN_VENUE_INFO[mode] || ADMIN_VENUE_INFO.hospital;
  const nameEl = document.getElementById('admVenuName');
  const metaEl = document.getElementById('admVenueStatsText');
  const selectEl = document.getElementById('admVenueSelect');
  if (nameEl) nameEl.textContent = info.name;
  if (metaEl) metaEl.textContent = info.meta;
  if (selectEl && selectEl.value !== mode) selectEl.value = mode;
  syncAdminCounterStaff(mode);
}

window.onAdminVenueChange = function (venueKey) {
  if (typeof switchDemoMode === 'function') {
    switchDemoMode(venueKey === 'service' ? 'retail' : venueKey);
  }
  syncAdminVenueHeader();
  const info = ADMIN_VENUE_INFO[venueKey] || ADMIN_VENUE_INFO.hospital;
  miniToast(`Venue switched to ${info.name}`);
  renderAdminDashboard();
};

window.renderAdminDashboard = function () {
  const backdrop = document.getElementById('adminDashboardBackdrop');
  if (!backdrop || !backdrop.classList.contains('open')) return;

  const queue = (QueueSim && QueueSim.getQueue) ? QueueSim.getQueue() : [];
  const servedCount = (QueueSim && QueueSim.getServedCount) ? QueueSim.getServedCount() : 0;
  const mode = (QueueSim && QueueSim.getMode) ? QueueSim.getMode() : 'hospital';

  syncAdminVenueHeader();

  // Update KPI in Analytics tab
  const kpiServed = document.getElementById('admKpiServed');
  if (kpiServed) kpiServed.textContent = 248 + servedCount;

  const waitingOnly = queue.filter(p => p.status === 'waiting' || p.status === 'urgent');
  const countPill = document.getElementById('admQueueCountPill');
  if (countPill) countPill.textContent = `${waitingOnly.length} waiting`;

  // Update Counter Cards
  const servingItem = queue.find(p => p.status === 'serving');
  const servingToken = servingItem ? `#${servingItem.id}` : '#--';
  const servingName = servingItem ? servingItem.name : 'Waiting for next token';

  const num1 = document.getElementById('accServingNum1');
  const name1 = document.getElementById('accServingName1');
  if (num1) num1.textContent = counterBreakStates[1] ? 'On Break' : servingToken;
  if (name1) name1.textContent = counterBreakStates[1] ? 'Doctor currently away' : servingName;

  const nextItems = queue.filter(p => p.status === 'waiting' || p.status === 'urgent');
  const num2 = document.getElementById('accServingNum2');
  const name2 = document.getElementById('accServingName2');
  if (num2 && nextItems[0]) {
    num2.textContent = counterBreakStates[2] ? 'On Break' : `#${nextItems[0].id}`;
    if (name2) name2.textContent = counterBreakStates[2] ? 'Desk on Standby' : nextItems[0].name;
  }

  const num3 = document.getElementById('accServingNum3');
  const name3 = document.getElementById('accServingName3');
  if (num3 && nextItems[1]) {
    num3.textContent = counterBreakStates[3] ? 'On Break' : `#${nextItems[1].id}`;
    if (name3) name3.textContent = counterBreakStates[3] ? 'Desk on Standby' : nextItems[1].name;
  }

  // Update Counter 4 (Overflow)
  const status4 = document.getElementById('accStatus4');
  const btn4 = document.getElementById('accToggleBtn4');
  const box4 = document.getElementById('accBox4');
  const num4 = document.getElementById('accServingNum4');
  const name4 = document.getElementById('accServingName4');
  if (status4 && btn4 && box4 && num4 && name4) {
    if (counter4Active) {
      status4.className = 'acc-status active';
      status4.textContent = '● Active';
      box4.className = 'acc-serving-box';
      num4.textContent = nextItems[2] ? `#${nextItems[2].id}` : '#51';
      num4.style.fontSize = '2.2rem';
      num4.style.color = 'var(--accent)';
      name4.textContent = nextItems[2] ? nextItems[2].name : 'Fast-Track Queue Active';
      btn4.className = 'btn btn-outline';
      btn4.textContent = '⏸ Standby Counter 4';
    } else {
      status4.className = 'acc-status idle';
      status4.textContent = '⏸ Standby';
      box4.className = 'acc-serving-box standby';
      num4.textContent = 'Idle';
      num4.style.fontSize = '1.4rem';
      num4.style.color = '#64748b';
      name4.textContent = 'AI recommends opening at >20m wait';
      btn4.className = 'btn btn-accent';
      btn4.textContent = '⚡ Open Counter 4';
    }
  }

  // Render Queue Table
  const tbody = document.getElementById('admQueueTbody');
  if (!tbody) return;

  const filteredQueue = queue.filter(item => {
    if (!adminSearchQuery) return true;
    const q = adminSearchQuery.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      String(item.id).includes(q) ||
      (item.dept && item.dept.toLowerCase().includes(q)) ||
      item.status.toLowerCase().includes(q)
    );
  });

  if (filteredQueue.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--text-3);font-weight:600;">No visitors found matching "${adminSearchQuery}".</td></tr>`;
    return;
  }

  tbody.innerHTML = filteredQueue.map(p => {
    const isServing = p.status === 'serving';
    const isUrgent = p.status === 'urgent';
    const priorityBadge = isUrgent
      ? '<span class="priority-pill emergency">🚨 Emergency</span>'
      : (p.name.toLowerCase().includes('senior') || p.id % 2 === 0)
      ? '<span class="priority-pill senior">👴 Priority</span>'
      : '<span class="priority-pill normal">Normal</span>';

    const statusBadge = isServing
      ? '<span style="color:var(--primary);font-weight:800;">● Serving Now</span>'
      : isUrgent
      ? '<span style="color:var(--danger);font-weight:800;">⚡ Fast-Track</span>'
      : '<span style="color:var(--text-3);font-weight:600;">In Queue</span>';

    return `
      <tr>
        <td><strong>#${p.id}</strong></td>
        <td>
          <div style="font-weight:700;color:var(--text-1);">${p.name}</div>
          <div style="font-size:0.75rem;color:var(--text-3);">SMS & WhatsApp alerts active</div>
        </td>
        <td style="color:var(--text-2);font-size:0.84rem;">${p.dept || 'General Consultation'}</td>
        <td>${priorityBadge}</td>
        <td><strong style="color:var(--accent);">${p.wait || '5 min'}</strong></td>
        <td>${statusBadge}</td>
        <td style="text-align:right;">
          <div class="adm-actions-cell">
            ${!isServing ? `<button type="button" class="btn btn-primary btn-sm" onclick="adminServeRow(${p.id})" title="Call to desk immediately">Call</button>` : ''}
            ${!isServing && !isUrgent ? `<button type="button" class="btn btn-outline btn-sm" onclick="adminPrioritizeRow(${p.id})" title="Move patient up in line">⚡ Move Up</button>` : ''}
            <button type="button" class="btn btn-ghost btn-sm" onclick="adminRemoveRow(${p.id})" title="Mark done or cancel" style="color:var(--danger);">✕</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
};

window.filterAdminQueueTable = function (query) {
  adminSearchQuery = query || '';
  renderAdminDashboard();
};

window.adminServeNext = function (counterNum) {
  if (QueueSim && QueueSim.serve) {
    QueueSim.serve();
  }
  miniToast(`✓ Counter ${counterNum} called next patient!`);
  renderAdminDashboard();
};

window.adminToggleBreak = function (counterNum) {
  counterBreakStates[counterNum] = !counterBreakStates[counterNum];
  const btn = document.getElementById(`accBreakBtn${counterNum}`);
  const status = document.getElementById(`accStatus${counterNum}`);
  if (counterBreakStates[counterNum]) {
    if (btn) { btn.textContent = '▶ Resume'; btn.className = 'btn btn-primary'; }
    if (status) { status.textContent = '⏸ Break'; status.className = 'acc-status idle'; }
    miniToast(`Counter ${counterNum} put on break`, 'warn');
  } else {
    if (btn) { btn.textContent = '⏸ Break'; btn.className = 'btn btn-outline'; }
    if (status) { status.textContent = '● Active'; status.className = 'acc-status active'; }
    miniToast(`Counter ${counterNum} resumed service!`);
  }
  renderAdminDashboard();
};

window.adminToggleCounter4 = function () {
  counter4Active = !counter4Active;
  miniToast(counter4Active ? '✅ Counter 4 activated — overflow capacity live!' : 'Counter 4 returned to standby');
  renderAdminDashboard();
};

window.adminQuickAddPatient = function () {
  const patientName = prompt('Enter walk-in patient or visitor name:');
  if (!patientName || !patientName.trim()) return;
  if (QueueSim && QueueSim.add) {
    QueueSim.add();
    const q = QueueSim.getQueue();
    if (q && q.length > 0) {
      q[q.length - 1].name = patientName.trim();
    }
  }
  miniToast(`✅ Walk-in registered: ${patientName.trim()}`);
  renderAdminDashboard();
};

window.adminEmergencyOverride = function () {
  const name = prompt('Emergency Triage Protocol:\nEnter emergency patient name for immediate triage:', 'Acute Trauma / Critical');
  if (!name || !name.trim()) return;
  if (QueueSim && QueueSim.urgent) {
    QueueSim.urgent();
    const q = QueueSim.getQueue();
    const urgentItem = q.find(p => p.status === 'urgent');
    if (urgentItem) {
      urgentItem.name = name.trim();
    }
  }
  miniToast(`🚨 Emergency override authorized for: ${name.trim()}`, 'danger');
  renderAdminDashboard();
};

window.adminServeRow = function (id) {
  if (QueueSim && QueueSim.getQueue) {
    const q = QueueSim.getQueue();
    const target = q.find(p => p.id === id);
    if (target) {
      q.forEach(p => { if (p.status === 'serving') p.status = 'waiting'; });
      target.status = 'serving';
      target.wait = 'Now';
      QueueSim.recalcWaits();
      QueueSim.render();
      miniToast(`✓ Token #${id} (${target.name}) called to counter!`);
    }
  }
  renderAdminDashboard();
};

window.adminPrioritizeRow = function (id) {
  if (QueueSim && QueueSim.prioritizePatient) {
    QueueSim.prioritizePatient(id);
    miniToast(`⚡ Token #${id} moved forward in priority!`);
  }
};

window.adminRemoveRow = function (id) {
  if (confirm(`Remove token #${id} from the live queue?`)) {
    if (QueueSim && QueueSim.removePatient) {
      QueueSim.removePatient(id);
      miniToast(`Token #${id} cleared from queue`);
    }
  }
};

window.exportAdminCSV = function () {
  const queue = (QueueSim && QueueSim.getQueue) ? QueueSim.getQueue() : [];
  let csvContent = 'data:text/csv;charset=utf-8,';
  csvContent += 'Token,Name,Department,Status,Estimated_Wait,Date_Issued\n';

  const todayStr = new Date().toISOString().split('T')[0];
  queue.forEach(item => {
    csvContent += `"${item.id}","${item.name}","${item.dept || 'OPD'}","${item.status}","${item.wait}","${todayStr}"\n`;
  });

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `queueless-report-${todayStr}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  miniToast('📥 Daily report exported as CSV!');
};

window.printAdminReport = function () {
  window.print();
};

window.saveAdminSettings = function (event) {
  if (event) event.preventDefault();
  const name = document.getElementById('asVenueName')?.value || 'Facility';
  const branch = document.getElementById('asBranchId')?.value || 'HQ';
  const metaEl = document.getElementById('admVenueStatsText');
  const admVenuName = document.getElementById('admVenuName');
  if (admVenuName) admVenuName.textContent = name;
  if (metaEl) metaEl.textContent = `Branch: ${branch} · Settings Saved · All Channels Operational`;
  miniToast(`✅ Configuration saved for "${name}"!`);
  switchAdminTab(0);
};

// ═══════════════════════════════════════
// LEAD CAPTURE — REAL FORM SUBMISSION
// ═══════════════════════════════════════
// 1. Go to https://formspree.io, sign up free, create a form, and copy its
//    endpoint (looks like https://formspree.io/f/xxxxxxxx).
// 2. Paste it below. Until you do, submissions are safely saved to
//    localStorage (key: "ql_leads") so nothing is lost and the demo never
//    breaks — but you won't get an email/inbox notification for it.
const LEAD_ENDPOINT = ''; // e.g. 'https://formspree.io/f/xxxxxxxx'

async function submitLead(payload) {
  // Always keep a local backup, regardless of network result.
  try {
    const existing = JSON.parse(localStorage.getItem('ql_leads') || '[]');
    existing.push({ ...payload, savedAt: new Date().toISOString() });
    localStorage.setItem('ql_leads', JSON.stringify(existing));
  } catch (e) { /* localStorage unavailable — non-fatal */ }

  if (!LEAD_ENDPOINT) return { ok: false, reason: 'not-configured' };

  try {
    const res = await fetch(LEAD_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    });
    return { ok: res.ok, reason: res.ok ? 'sent' : 'server-error' };
  } catch (e) {
    return { ok: false, reason: 'network-error' };
  }
}

// ═══════════════════════════════════════
// FREE TRIAL MODAL CONTROLLER
// ═══════════════════════════════════════
// The trial/enterprise modals replace their own markup with a success
// screen on submit. Snapshot the form markup on first open so closing
// restores it — otherwise the form is gone for the rest of the session.
const MODAL_SNAPSHOTS = {};

function snapshotModal(id) {
  const el = document.getElementById(id);
  if (el && MODAL_SNAPSHOTS[id] === undefined) MODAL_SNAPSHOTS[id] = el.innerHTML;
}

function restoreModal(id) {
  const el = document.getElementById(id);
  if (el && MODAL_SNAPSHOTS[id] !== undefined) el.innerHTML = MODAL_SNAPSHOTS[id];
}

window.openTrialModal = function (planName) {
  snapshotModal('trialModal');
  restoreModal('trialModal');
  const modal = document.getElementById('trialModalBackdrop');
  const pill = document.getElementById('trialPlanPill');
  if (pill && planName) {
    pill.textContent = `✨ 30-DAY FREE TRIAL · ${planName.toUpperCase()} PLAN`;
  }
  if (modal) {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
};

window.closeTrialModal = function () {
  const modal = document.getElementById('trialModalBackdrop');
  if (modal) {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
};

window.submitTrialSetup = function (event) {
  if (event) event.preventDefault();
  // Escaped here because the success screens interpolate them into innerHTML.
  const orgName = escapeHtml(document.getElementById('trialOrgName')?.value || 'Your Organization');
  const adminName = escapeHtml(document.getElementById('trialAdminName')?.value || 'Manager');
  const adminEmail = escapeHtml(document.getElementById('trialAdminEmail')?.value || 'user@company.com');
  const industry = document.getElementById('trialIndustry')?.value || '';

  const modalContent = document.getElementById('trialModal');
  const showSubmittingState = () => {
    if (!modalContent) return;
    modalContent.innerHTML = `
      <div style="text-align:center;padding:40px 12px;">
        <div style="font-size:2.5rem;margin-bottom:12px;">⏳</div>
        <p class="tm-desc">Setting up your trial…</p>
      </div>`;
  };
  showSubmittingState();

  submitLead({ type: 'trial', orgName, adminName, adminEmail, industry }).then((result) => {
    if (modalContent) {
      modalContent.innerHTML = `
        <div style="text-align:center;padding:24px 12px;">
          <div style="font-size:3.5rem;margin-bottom:12px;">🎉</div>
          <span class="tm-pill" style="background:#dcfce7;color:#15803d;margin-bottom:12px;">✅ VENUE PORTAL PROVISIONED</span>
          <h2 class="tm-title" style="margin-bottom:10px;">Welcome to QueueLess, ${adminName}!</h2>
          <p class="tm-desc" style="margin-bottom:20px;">
            Your 30-day full access trial for <strong>${orgName}</strong> is activated.<br/>
            Login credentials &amp; setup QR codes have been dispatched to <strong>${adminEmail}</strong>.
          </p>

          <div style="background:#f8fafc;border:1.5px solid var(--border);border-radius:var(--r-lg);padding:18px;margin-bottom:24px;text-align:left;">
            <div style="font-size:0.8rem;color:var(--text-3);font-weight:700;margin-bottom:4px;">YOUR LIVE VENUE ACCESS</div>
            <div style="font-weight:800;font-size:1.1rem;color:var(--text-1);">Org ID: QL-PROV-9428</div>
            <div style="font-size:0.85rem;color:var(--text-2);margin-top:4px;">Status: 30-Day Free Trial (All 35 Languages Enabled)</div>
          </div>

          <button type="button" class="btn btn-primary btn-xl" onclick="closeTrialModal(); openAdminDashboard(0);" style="width:100%;">
            🚀 Enter Live Organization Dashboard Now →
          </button>
        </div>
      `;
    }
    miniToast(result.ok ? `🎉 Facility registered: ${orgName}! (sent)` : `🎉 Facility registered: ${orgName}!`);
  });
};

// ═══════════════════════════════════════
// ENTERPRISE INQUIRY MODAL CONTROLLER
// ═══════════════════════════════════════
window.openEnterpriseModal = function () {
  snapshotModal('enterpriseModal');
  restoreModal('enterpriseModal');
  const modal = document.getElementById('enterpriseModalBackdrop');
  if (modal) {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
};

window.closeEnterpriseModal = function () {
  const modal = document.getElementById('enterpriseModalBackdrop');
  if (modal) {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
};

window.submitEnterpriseInquiry = function (event) {
  if (event) event.preventDefault();
  const org = escapeHtml(document.getElementById('entOrg')?.value || 'Enterprise Client');
  const name = escapeHtml(document.getElementById('entName')?.value || 'Sir/Madam');
  const volume = document.getElementById('entVolume')?.value || '';
  const modalContent = document.getElementById('enterpriseModal');
  const ref = `QL-ENT-${Math.floor(1000 + Math.random() * 9000)}`;

  if (modalContent) {
    modalContent.innerHTML = `
      <div style="text-align:center;padding:40px 12px;">
        <div style="font-size:2.5rem;margin-bottom:12px;">⏳</div>
        <p class="tm-desc">Logging your inquiry…</p>
      </div>`;
  }

  submitLead({ type: 'enterprise', org, name, volume, ref }).then((result) => {
    if (modalContent) {
      modalContent.innerHTML = `
        <div style="text-align:center;padding:24px 12px;">
          <div style="font-size:3.5rem;margin-bottom:12px;">🏢</div>
          <span class="tm-pill enterprise" style="margin-bottom:12px;">INQUIRY REF #${ref}</span>
          <h2 class="tm-title" style="margin-bottom:10px;">Inquiry Confirmed, ${name}!</h2>
          <p class="tm-desc" style="margin-bottom:24px;">
            Thank you for reaching out on behalf of <strong>${org}</strong>.<br/>
            A senior solutions architect with healthcare and banking deployment clearance will contact you within <strong>2 business hours</strong>.
          </p>
          <button type="button" class="btn btn-primary btn-lg" onclick="closeEnterpriseModal()">
            ✓ Done
          </button>
        </div>
      `;
    }
    miniToast(result.ok ? '🏢 Enterprise inquiry logged — sent!' : '🏢 Enterprise inquiry logged — ticket generated!');
  });
};

// Add ESC key listener for Admin, Trial, Enterprise, and Industry modals
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const adm = document.getElementById('adminDashboardBackdrop');
    if (adm && adm.classList.contains('open')) { closeAdminDashboard(); e.preventDefault(); }
    const tr = document.getElementById('trialModalBackdrop');
    if (tr && tr.classList.contains('open')) { closeTrialModal(); e.preventDefault(); }
    const ent = document.getElementById('enterpriseModalBackdrop');
    if (ent && ent.classList.contains('open')) { closeEnterpriseModal(); e.preventDefault(); }
    const ind = document.getElementById('industryModalBackdrop');
    if (ind && ind.classList.contains('open')) { closeIndustryModal(); e.preventDefault(); }
  }
});

// ═══════════════════════════════════════
// INDUSTRY SHOWCASE & WORKFLOW MODAL CONTROLLER
// ═══════════════════════════════════════
const INDUSTRY_DATA = {
  hospital: {
    name: 'Hospitals & OPD Clinics',
    icon: '🏥',
    badge: 'Healthcare & Clinical Triage',
    tagline: 'Eliminate congested waiting rooms, cross-infection risks, and counter confusion with intelligent auto-triage and dignified patient calling.',
    demoMode: 'hospital',
    venueKey: 'hospital',
    steps: [
      { num: '1', head: '1-Tap Kiosk / QR', sub: 'Patients check in via tablet kiosk or QR scan from outside the waiting room' },
      { num: '2', head: 'Auto-Triage & Elderly', sub: 'Critical emergencies and senior citizens route to priority desks instantly' },
      { num: '3', head: 'Rest in Comfort', sub: 'Patients wait outdoors or cafeteria; phone displays live queue countdown' },
      { num: '4', head: 'Desk Audio & SMS', sub: 'Doctor screen calls next token; chime & SMS guide patient to door' }
    ],
    stats: [
      { val: '73%', label: 'Less Waiting Room Crowding' },
      { val: '2.4×', label: 'Doctor Patient Throughput' },
      { val: '99.4%', label: 'HIPAA & Privacy Compliant' }
    ],
    quote: '"QueueLess completely emptied our morning OPD corridor chaos. Elderly patients no longer stand for hours in humidity; they sit comfortably in the garden until their exact turn."',
    author: 'Dr. Anita Desai, Medical Superintendent, Metro City Hospital'
  },
  bank: {
    name: 'Banks & Financial Hubs',
    icon: '🏦',
    badge: 'Banking & Wealth Counters',
    tagline: 'Balance cash desks, forex counters, and loan interviews with predictive teller load-balancing and zero counter crowds.',
    demoMode: 'bank',
    venueKey: 'bank',
    steps: [
      { num: '1', head: 'Purpose Selection', sub: 'Customer selects Cash, KYC, Forex, or Loans on lobby tablet' },
      { num: '2', head: 'Multi-Desk Balancing', sub: 'Smart routing directs visitors to the fastest available teller desk' },
      { num: '3', head: '5-Min Warning Ping', sub: 'WhatsApp alert sounds before token reaches top of counter list' },
      { num: '4', head: 'Rapid Desk Turnaround', sub: 'Teller screen pre-loads service type for 40% faster transaction' }
    ],
    stats: [
      { val: '60%', label: 'Branch Crowding Cut' },
      { val: '85%', label: 'Customer CSAT Score' },
      { val: '4.8m', label: 'Avg Teller Service Time' }
    ],
    quote: '"Our tellers love the calm branch atmosphere. Customers arrive relaxed when their number is called, and our customer retention scores jumped to 94%."',
    author: 'Vikram Mehta, Regional Operations Head, Apex National Bank'
  },
  restaurant: {
    name: 'Restaurants, Bars & Cafes',
    icon: '🍽️',
    badge: 'Hospitality & Table Seating',
    tagline: 'Replace clunky, germ-ridden plastic buzzers with frictionless virtual waitlists. Let guests enjoy drinks at the bar or explore nearby shops.',
    demoMode: 'restaurant',
    venueKey: 'restaurant',
    steps: [
      { num: '1', head: '5-Sec Hostess Scan', sub: 'Guests scan QR or hostess logs party size in 2 taps' },
      { num: '2', head: 'Free-Roam Waiting', sub: 'Guests browse shops or grab a cocktail; live countdown on phone' },
      { num: '3', head: 'Table Ready Alert', sub: 'Automated WhatsApp ping alerts party 3 minutes before table clears' },
      { num: '4', head: 'Instant Seating', sub: 'Hostess seats party immediately; zero doorway clustering' }
    ],
    stats: [
      { val: '0', label: 'Entrance Doorway Crowds' },
      { val: '+28%', label: 'Bar & Appetizer Revenue' },
      { val: '8.2m', label: 'Faster Table Turn Rate' }
    ],
    quote: '"Friday evening lines used to block our front entrance and irritate neighbors. With QueueLess, our guests relax at the cocktail lounge, spending an extra ₹400 per party before seating!"',
    author: 'Chef Marcus Ray, Amber Bistro & Lounge'
  },
  college: {
    name: 'Colleges & Universities',
    icon: '🎓',
    badge: 'Higher Education & Registrar Desks',
    tagline: 'End semester admission crushes, fee payment scuffles, and exam hall queues with unified campus-wide digital token queues.',
    demoMode: 'college',
    venueKey: 'college',
    steps: [
      { num: '1', head: 'Student ID Check-in', sub: 'Students check in via student portal link or campus entrance kiosk' },
      { num: '2', head: 'Department Routing', sub: 'Tokens categorized into Admissions, Fee Desk, Hostel & Verification' },
      { num: '3', head: 'Campus Mobility', sub: 'Students study in the library or cafeteria without losing spot in line' },
      { num: '4', head: 'Window Callout', sub: 'Direct phone notification alerts student with window number' }
    ],
    stats: [
      { val: '91%', label: 'Student Satisfaction' },
      { val: '0', label: 'Corridor Stampedes' },
      { val: '12', label: 'Campus Windows Synced' }
    ],
    quote: '"Semester admission week used to mean 800 students suffocating in the admin building hallway. QueueLess transformed it into an orderly, digitized experience where students wait in the canteen."',
    author: 'Prof. Ramesh Kulkarni, Dean of Student Affairs'
  },
  govt: {
    name: 'Government & Civic Offices',
    icon: '🏛️',
    badge: 'Public Sector & Citizen Services',
    tagline: 'Guaranteed transparency, anti-bribery token sequences, and dignified citizen queues for passports, municipal licenses, and civil registry.',
    demoMode: 'govt',
    venueKey: 'govt',
    steps: [
      { num: '1', head: 'Citizen Token Kiosk', sub: 'Citizen selects service in local language; prints thermal ticket' },
      { num: '2', head: 'Anti-Tamper Queue', sub: 'Strict timestamped sequence ensures complete algorithmic fairness' },
      { num: '3', head: 'Lobby Display & Audio', sub: 'High-contrast TV monitors & vernacular voice announce each number' },
      { num: '4', head: 'Officer Desk Verification', sub: 'Officer processes application; citizen token logged for audit' }
    ],
    stats: [
      { val: '10K+', label: 'Daily Tokens / District' },
      { val: '40%', label: 'Staff Workload Saved' },
      { val: '100%', label: 'Audit Trail Accountability' }
    ],
    quote: '"QueueLess eliminated touts and queue-jumping completely at our Regional Passport Center. Every citizen is treated with absolute transparency and respect."',
    author: 'Shri S. Natarajan, IAS, Director of e-Governance'
  },
  salon: {
    name: 'Salons & Luxury Spas',
    icon: '✂️',
    badge: 'Beauty, Grooming & Wellness',
    tagline: 'Keep styling chairs active and eliminate waiting sofa awkwardness. Let clients arrive precisely when their stylist is sanitized and ready.',
    demoMode: 'salon',
    venueKey: 'salon',
    steps: [
      { num: '1', head: 'Service & Stylist Pick', sub: 'Client chooses Hair, Spa, or Styling with preferred master specialist' },
      { num: '2', head: 'Dynamic Chair Timing', sub: 'AI factors exact service duration per stylist to prevent idle gaps' },
      { num: '3', head: 'Coffee & Lounge Comfort', sub: 'Clients relax nearby or arrive from home just 5 mins prior' },
      { num: '4', head: 'Sanitized Station Call', sub: 'Stylist station pings customer phone when chair is ready' }
    ],
    stats: [
      { val: '+35%', label: 'Stylist Revenue Lift' },
      { val: '4.9★', label: 'Average Client Rating' },
      { val: '96%', label: 'Zero-Wait On-Time Starts' }
    ],
    quote: '"Our clients love that they do not have to sit awkwardly in our waiting area for 40 minutes. They arrive exactly when the shampoo station is ready for them."',
    author: 'Pooja Tandon, Creative Director, Glow & Glamour Luxury Salon'
  },
  service: {
    name: 'Authorized Service Centers',
    icon: '🔧',
    badge: 'Automotive & Electronics Repair',
    tagline: 'Provide end-to-end transparency for device check-ins, vehicle servicing, warranty diagnosis, and express customer collection.',
    demoMode: 'retail',
    venueKey: 'retail',
    steps: [
      { num: '1', head: 'Job Card Generation', sub: 'Customer logs issue at kiosk or pre-books diagnostic slot' },
      { num: '2', head: 'Technician Bay Routing', sub: 'Work order routed to specialist engineer with parts inventory sync' },
      { num: '3', head: 'Live Progress Tracker', sub: 'Customer tracks diagnosis, repair, and QA stages on phone pass' },
      { num: '4', head: 'Express Pickup Desk', sub: 'Instant WhatsApp token issued when device is tested and boxed' }
    ],
    stats: [
      { val: '50%', label: 'Fewer Walk-In Inquiries' },
      { val: '3×', label: 'Repeat Customer Loyalty' },
      { val: '99%', label: 'On-Time Device Dispatch' }
    ],
    quote: '"Customers used to call every 20 minutes asking for their vehicle status. Now they track the exact bay step on their phone and arrive only when the vehicle is washed and ready."',
    author: 'Kunal Singhania, Service Operations Manager, Autobahn Motors'
  },
  retail: {
    name: 'Retail Outlets & Food Courts',
    icon: '🛒',
    badge: 'Malls, Food Courts & Trial Rooms',
    tagline: 'Replace physical food court clustering and trial room lines with virtual buzzers that encourage continuous shopping and higher cart value.',
    demoMode: 'retail',
    venueKey: 'retail',
    steps: [
      { num: '1', head: 'Food / Room QR Scan', sub: 'Shoppers place order or join fitting room queue from phone' },
      { num: '2', head: 'Continue Mall Browsing', sub: 'Shoppers browse nearby apparel instead of standing at counter' },
      { num: '3', head: 'Kitchen / Room Ready', sub: 'Vendor taps "Ready"; customer phone vibrates with counter number' },
      { num: '4', head: 'Instant Pickup', sub: 'Shopper picks up piping-hot food or enters pre-assigned fitting room' }
    ],
    stats: [
      { val: '+42%', label: 'Additional Mall Browsing' },
      { val: '98%', label: 'On-Time Order Pickup' },
      { val: '0', label: 'Counter Chokepoints' }
    ],
    quote: '"QueueLess has been a game-changer for our food court. Diners keep shopping at surrounding stores instead of congesting the walkway, boosting overall mall retail sales!"',
    author: 'Tarun Mathur, VP Retail Operations, Metro Central Mall'
  }
};

window.openIndustryModal = function (key) {
  const data = INDUSTRY_DATA[key] || INDUSTRY_DATA.hospital;
  const modalBackdrop = document.getElementById('industryModalBackdrop');
  const container = document.getElementById('industryModalContent');
  if (!modalBackdrop || !container) return;

  container.innerHTML = `
    <div class="ind-hero-badge" style="background:#f1f5f9;color:var(--text-1);">
      ${data.icon} <span>${data.badge}</span>
    </div>
    <h2 class="ind-title">
      <span>${data.icon}</span> ${data.name}
    </h2>
    <p class="ind-tagline">${data.tagline}</p>

    <!-- 4-Step Operational Flow -->
    <div class="ind-flow-box">
      <div class="ind-flow-title">⚡ How It Works in Practice</div>
      <div class="ind-steps-grid">
        ${data.steps.map(s => `
          <div class="ind-step-item">
            <div class="ind-step-num">${s.num}</div>
            <div class="ind-step-head">${s.head}</div>
            <div class="ind-step-sub">${s.sub}</div>
          </div>
        `).join('')}
      </div>
    </div>

    <!-- Live Performance Metrics -->
    <div class="ind-stats-row">
      ${data.stats.map(st => `
        <div class="ind-stat-card">
          <div class="ind-stat-val">${st.val}</div>
          <div class="ind-stat-lab">${st.label}</div>
        </div>
      `).join('')}
    </div>

    <!-- Verified Testimonial -->
    <div class="ind-quote-card">
      ${data.quote}
      <strong>— ${data.author}</strong>
    </div>

    <!-- Available Locations -->
    <div class="ind-venues-box" style="margin-top: 2rem; border-top: 1px solid #e2e8f0; padding-top: 1.5rem;">
      <h3 style="margin-bottom: 1rem; font-size: 1.2rem; color: var(--text-1);">Book a Token at Top Locations</h3>
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px;">
        ${getTokenVenues(key).slice(0, 6).map(v => `
          <button class="btn btn-outline" style="text-align: left; padding: 1rem; display: flex; flex-direction: column;" onclick="bookDirectVenue('${key}', '${escapeAttr(v.name)}')">
            <strong style="font-size: 1rem; color: var(--text-1); margin-bottom: 0.25rem;">📍 ${escapeHtml(v.name)}</strong>
            <span style="font-size: 0.85rem; color: var(--text-2);">${escapeHtml(v.city)} · ${escapeHtml(v.desc)}</span>
          </button>
        `).join('')}
      </div>
    </div>

    <!-- Action Buttons -->
    <div class="ind-actions-row" style="margin-top: 2rem;">
      <button type="button" class="btn btn-primary btn-lg" onclick="launchIndustryDemo('${data.demoMode}')">
        ▶ Test Live Simulator
      </button>
      <button type="button" class="btn btn-accent btn-lg" onclick="launchIndustryAdmin('${data.venueKey}')">
        📊 Open Facility Portal
      </button>
      <button type="button" class="btn btn-outline btn-lg" onclick="launchIndustryTrial('${data.venueKey}')">
        🚀 Start Free Pilot
      </button>
    </div>
  `;

  modalBackdrop.classList.add('open');
  modalBackdrop.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
};

window.bookDirectVenue = function(svc, venueName) {
  // close industry modal
  const indModal = document.getElementById('industryModalBackdrop');
  if(indModal) {
    indModal.classList.remove('open');
    indModal.setAttribute('aria-hidden', 'true');
  }
  
  // setup token flow variables
  tokenFlowService = svc;
  tokenFlowVenueName = venueName;
  
  // open token flow modal directly at step 4 (Details)
  const tokenModal = document.getElementById('tokenFlowBackdrop');
  if (tokenModal) {
    tokenModal.classList.add('open');
    tokenModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  
  updateTokenFlowI18n();
  initTokenFlowLangs();
  goTokenStep(4);
};

window.closeIndustryModal = function () {
  const modalBackdrop = document.getElementById('industryModalBackdrop');
  if (modalBackdrop) {
    modalBackdrop.classList.remove('open');
    modalBackdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
};

window.launchIndustryDemo = function (modeKey) {
  closeIndustryModal();
  if (typeof QueueSim !== 'undefined' && QueueSim.setMode) {
    QueueSim.setMode(modeKey);
  }
  const demoSection = document.getElementById('demo');
  if (demoSection) {
    demoSection.scrollIntoView({ behavior: 'smooth' });
  }
};

window.launchIndustryAdmin = function (venueKey) {
  closeIndustryModal();
  openAdminDashboard(0);
  const sel = document.getElementById('admVenueSelect');
  if (sel) sel.value = venueKey;
  onAdminVenueChange(venueKey);
};

window.launchIndustryTrial = function (venueKey) {
  closeIndustryModal();
  openTrialModal(venueKey);
  const indSelect = document.getElementById('trialIndustry');
  if (indSelect) indSelect.value = venueKey;
};


// ═══════════════════════════════════════════════════════════════
// BACKEND API LAYER
// Point this at your backend. Defaults to the local FastAPI server
// (see backend/README.md). Every call degrades gracefully: if the
// backend is unreachable the UI falls back to local demo data so a
// judge can still see the whole flow without running Python.
// ═══════════════════════════════════════════════════════════════
const API_BASE = window.QUEUELESS_API_BASE
  || (['localhost', '127.0.0.1', ''].includes(location.hostname)
        ? 'http://localhost:8000'  // local dev: backend runs on its own port
        : location.origin);        // deployed: backend is served from /api on this host
const API_TIMEOUT_MS = 6000;

// Real server or demo data — decided by a health probe, not by the first
// failed request. A static host answers /api/* with its HTML page (or a
// 404), so "reachable" means "answers /api/health with {status:'ok'}".
let backendOnline = null;
let lastProbeAt = 0;
let probeInFlight = null;
const REPROBE_MS = 20000;

class ApiHttpError extends Error {
  constructor(status, message) { super(message || `HTTP ${status}`); this.status = status; }
}

async function rawFetch(path, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(API_BASE + path, {
      ...options,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
    if (!res.ok) {
      // The server answered, so it is online; the request itself was refused.
      let detail = '';
      try { const body = await res.json(); detail = typeof body.detail === 'string' ? body.detail : ''; } catch { /* not JSON */ }
      throw new ApiHttpError(res.status, detail || `HTTP ${res.status}`);
    }
    return await res.json(); // an HTML page from a static host throws here
  } finally {
    clearTimeout(timer);
  }
}

function probeBackend() {
  if (probeInFlight) return probeInFlight;
  probeInFlight = (async () => {
    let ok = false;
    try {
      const data = await rawFetch('/api/health', {}, 2500);
      ok = !!data && data.status === 'ok';
    } catch { ok = false; }
    lastProbeAt = Date.now();
    const wasOffline = backendOnline === false;
    setBackendStatus(ok);
    if (ok && wasOffline && typeof loadHospitals === 'function') loadHospitals();
    probeInFlight = null;
    return ok;
  })();
  return probeInFlight;
}

async function apiFetch(path, options = {}) {
  if (backendOnline === null) {
    await probeBackend();
  } else if (backendOnline === false && Date.now() - lastProbeAt > REPROBE_MS) {
    probeBackend(); // fire and forget — a recovered server is picked up for the next call
  }
  if (backendOnline !== true) throw new Error('backend offline');
  try {
    return await rawFetch(path, options, API_TIMEOUT_MS);
  } catch (err) {
    // A rejected request (4xx/5xx with CORS headers) means the server is up.
    // A network-level failure is ambiguous — a crashing endpoint's 500 reaches
    // the browser without CORS headers and looks identical to a dead server —
    // so ask the health endpoint before declaring the whole backend offline.
    if (!(err instanceof ApiHttpError)) await probeBackend();
    throw err;
  }
}

function setBackendStatus(online) {
  if (backendOnline === online) return;
  backendOnline = online;
  window.dispatchEvent(new CustomEvent('ql-backend', { detail: { online } }));
  const pill = document.getElementById('hospStatus');
  const text = document.getElementById('hospStatusText');
  if (!pill || !text) return;
  pill.classList.toggle('is-live', online);
  pill.classList.toggle('is-offline', !online);
  text.textContent = online
    ? 'Live — connected to the QueueLess queue server'
    : 'Demo data — simulated queues, no server connected';
}

// ═══════════════════════════════════════════════════════════════
// LIVE HOSPITAL NETWORK
// ═══════════════════════════════════════════════════════════════

// Mirrors the backend seed so the section works with the backend down.
const FALLBACK_HOSPITALS = [
  { id: 22, name: "Axis Bank", city: "Hyderabad", category: 'bank', icon: '🏦', address: "Jubilee Hills Branch", rating: 4.2, phone: "040-6717-8888", specialty_tags: ["Cash", "Forex", "Wealth"],
    departments: [ { id: 56, name: "Teller Counter", icon: '💵', counters: 3, waiting: 2, eta_minutes: 3 }, { id: 57, name: "Forex & Cards", icon: '💱', counters: 2, waiting: 2, eta_minutes: 9 } ] },
  { id: 21, name: "Bank of Baroda", city: "Pune", category: 'bank', icon: '🏦', address: "FC Road Branch", rating: 3.9, phone: "020-2553-4400", specialty_tags: ["Cash", "Loans", "Lockers"],
    departments: [ { id: 54, name: "Cash Counter", icon: '💵', counters: 3, waiting: 4, eta_minutes: 8 }, { id: 55, name: "Loans & Lockers", icon: '🏠', counters: 2, waiting: 3, eta_minutes: 18 } ] },
  { id: 23, name: "Canara Bank", city: "Chennai", category: 'bank', icon: '🏦', address: "Anna Salai Branch", rating: 3.7, phone: "044-2852-1100", specialty_tags: ["Cash", "Pension", "Accounts"],
    departments: [ { id: 58, name: "Cash Counter", icon: '💵', counters: 2, waiting: 5, eta_minutes: 15 }, { id: 59, name: "Senior Citizen / Pension", icon: '👵', counters: 1, waiting: 5, eta_minutes: 47 } ] },
  { id: 18, name: "HDFC Bank", city: "Bengaluru", category: 'bank', icon: '🏦', address: "MG Road Branch", rating: 4.3, phone: "080-4020-8888", specialty_tags: ["Cash", "Forex", "Wealth"],
    departments: [ { id: 46, name: "Teller Counter", icon: '💵', counters: 3, waiting: 3, eta_minutes: 3 }, { id: 47, name: "Forex & Demat", icon: '💱', counters: 2, waiting: 7, eta_minutes: 29 }, { id: 48, name: "Relationship Desk", icon: '🤝', counters: 2, waiting: 7, eta_minutes: 56 } ] },
  { id: 19, name: "ICICI Bank", city: "New Delhi", category: 'bank', icon: '🏦', address: "Connaught Place", rating: 4.1, phone: "011-3366-7777", specialty_tags: ["Cash", "Loans", "Senior Desk"],
    departments: [ { id: 49, name: "Teller Counter", icon: '💵', counters: 3, waiting: 3, eta_minutes: 5 }, { id: 50, name: "Senior Citizen / Pension", icon: '👵', counters: 1, waiting: 9, eta_minutes: 78 }, { id: 51, name: "Loans", icon: '🏠', counters: 2, waiting: 5, eta_minutes: 46 } ] },
  { id: 20, name: "Punjab National Bank", city: "Lucknow", category: 'bank', icon: '🏦', address: "Hazratganj Branch", rating: 3.8, phone: "0522-223-4455", specialty_tags: ["Cash", "Pension", "Govt Schemes"],
    departments: [ { id: 52, name: "Cash Counter", icon: '💵', counters: 3, waiting: 6, eta_minutes: 12 }, { id: 53, name: "Pension & Govt Schemes", icon: '📜', counters: 2, waiting: 5, eta_minutes: 27 } ] },
  { id: 17, name: "State Bank of India", city: "Mumbai", category: 'bank', icon: '🏦', address: "Nariman Point Main Branch", rating: 4.0, phone: "022-2202-1234", specialty_tags: ["Cash", "Loans", "Accounts"],
    departments: [ { id: 43, name: "Cash Deposit & Withdrawal", icon: '💵', counters: 4, waiting: 2, eta_minutes: 2 }, { id: 44, name: "Loans & Mortgage", icon: '🏠', counters: 2, waiting: 8, eta_minutes: 70 }, { id: 45, name: "New Account / KYC", icon: '📋', counters: 2, waiting: 6, eta_minutes: 41 } ] },
  { id: 36, name: "Amity University Noida", city: "Noida", category: 'college', icon: '🎓', address: "Sector 125", rating: 4.0, phone: "0120-439-2000", specialty_tags: ["Admissions", "Fee Desk", "Library"],
    departments: [ { id: 91, name: "Admissions Desk", icon: '📄', counters: 3, waiting: 3, eta_minutes: 8 }, { id: 92, name: "Fee & Challan Desk", icon: '🧾', counters: 2, waiting: 8, eta_minutes: 23 }, { id: 93, name: "Library Access", icon: '📚', counters: 2, waiting: 9, eta_minutes: 20 } ] },
  { id: 34, name: "Chandigarh University", city: "Mohali", category: 'college', icon: '🎓', address: "Gharuan, NH-95", rating: 4.2, phone: "0160-311-1000", specialty_tags: ["Admissions", "Placements", "Hostel"],
    departments: [ { id: 86, name: "Admissions Desk", icon: '📄', counters: 4, waiting: 2, eta_minutes: 4 }, { id: 87, name: "Placement Cell", icon: '💼', counters: 2, waiting: 4, eta_minutes: 28 }, { id: 88, name: "Hostel Allotment", icon: '🛏️', counters: 2, waiting: 8, eta_minutes: 37 } ] },
  { id: 31, name: "Delhi University North Campus", city: "New Delhi", category: 'college', icon: '🎓', address: "Chhatra Marg", rating: 4.3, phone: "011-2766-7777", specialty_tags: ["Admissions", "Library", "Registrar"],
    departments: [ { id: 77, name: "Admissions Desk", icon: '📄', counters: 5, waiting: 6, eta_minutes: 10 }, { id: 78, name: "Library Card & Access", icon: '📚', counters: 2, waiting: 5, eta_minutes: 9 }, { id: 79, name: "Registrar Office", icon: '🏛️', counters: 2, waiting: 4, eta_minutes: 26 } ] },
  { id: 32, name: "IIT Bombay Student Services", city: "Mumbai", category: 'college', icon: '🎓', address: "Powai Campus", rating: 4.7, phone: "022-2572-2545", specialty_tags: ["Registrar", "Hostel", "ID Cards"],
    departments: [ { id: 80, name: "Student ID & Biometrics", icon: '🪪', counters: 2, waiting: 6, eta_minutes: 13 }, { id: 81, name: "Registrar Office", icon: '🏛️', counters: 2, waiting: 9, eta_minutes: 38 } ] },
  { id: 33, name: "Lovely Professional University (LPU)", city: "Jalandhar", category: 'college', icon: '🎓', address: "Phagwara, Grand Trunk Road", rating: 4.3, phone: "01824-404-404", specialty_tags: ["Admissions", "Hostel", "Scholarship", "Exams"],
    departments: [ { id: 82, name: "Admissions & Counselling", icon: '📄', counters: 6, waiting: 4, eta_minutes: 6 }, { id: 83, name: "Fee & Scholarship Desk", icon: '🧾', counters: 4, waiting: 9, eta_minutes: 16 }, { id: 84, name: "Hostel Allotment", icon: '🛏️', counters: 3, waiting: 6, eta_minutes: 21 }, { id: 85, name: "Student ID & Biometrics", icon: '🪪', counters: 2, waiting: 5, eta_minutes: 9 } ] },
  { id: 37, name: "Savitribai Phule Pune University", city: "Pune", category: 'college', icon: '🎓', address: "Ganeshkhind", rating: 4.1, phone: "020-2560-1099", specialty_tags: ["Registrar", "Transcripts", "Exams"],
    departments: [ { id: 94, name: "Transcripts & Degrees", icon: '📜', counters: 3, waiting: 4, eta_minutes: 15 }, { id: 95, name: "Exam Cell", icon: '📝', counters: 2, waiting: 4, eta_minutes: 19 } ] },
  { id: 30, name: "State University Admissions", city: "Pune", category: 'college', icon: '🎓', address: "Ganeshkhind Road", rating: 4.1, phone: "020-2569-1234", specialty_tags: ["Admissions", "Exams", "Hostel"],
    departments: [ { id: 74, name: "Document Verification", icon: '📄', counters: 4, waiting: 3, eta_minutes: 6 }, { id: 75, name: "Fee & Challan Desk", icon: '🧾', counters: 3, waiting: 9, eta_minutes: 18 }, { id: 76, name: "Hostel Allotment", icon: '🛏️', counters: 2, waiting: 7, eta_minutes: 39 } ] },
  { id: 35, name: "VIT Vellore", city: "Vellore", category: 'college', icon: '🎓', address: "Katpadi Road", rating: 4.4, phone: "0416-224-3091", specialty_tags: ["Admissions", "Exams", "Registrar"],
    departments: [ { id: 89, name: "Admissions Desk", icon: '📄', counters: 4, waiting: 3, eta_minutes: 6 }, { id: 90, name: "Exam Cell", icon: '📝', counters: 2, waiting: 5, eta_minutes: 23 } ] },
  { id: 40, name: "Aadhaar Seva Kendra", city: "Lucknow", category: 'govt', icon: '🏛️', address: "Gomti Nagar", rating: 3.9, phone: "1947", specialty_tags: ["Aadhaar", "Updates", "Enrolment"],
    departments: [ { id: 102, name: "New Enrolment", icon: '🆕', counters: 3, waiting: 4, eta_minutes: 18 }, { id: 103, name: "Update / Correction", icon: '✏️', counters: 4, waiting: 9, eta_minutes: 18 } ] },
  { id: 42, name: "Bengaluru One Citizen Centre", city: "Bengaluru", category: 'govt', icon: '🏛️', address: "Indiranagar", rating: 3.8, phone: "080-6827-6827", specialty_tags: ["Bill Payment", "Certificates", "Khata"],
    departments: [ { id: 107, name: "Bill Payments", icon: '🧾', counters: 4, waiting: 5, eta_minutes: 6 }, { id: 108, name: "Khata & Property", icon: '🏠', counters: 2, waiting: 4, eta_minutes: 28 } ] },
  { id: 41, name: "Municipal Citizen Centre", city: "Hyderabad", category: 'govt', icon: '🏛️', address: "Tank Bund Road", rating: 3.6, phone: "040-2111-1111", specialty_tags: ["Certificates", "Tax", "Grievances"],
    departments: [ { id: 104, name: "Birth / Death Certificate", icon: '📜', counters: 2, waiting: 2, eta_minutes: 11 }, { id: 105, name: "Property Tax", icon: '🏠', counters: 2, waiting: 7, eta_minutes: 32 }, { id: 106, name: "Grievance Desk", icon: '📢', counters: 2, waiting: 9, eta_minutes: 57 } ] },
  { id: 38, name: "Passport Seva Kendra", city: "Mumbai", category: 'govt', icon: '🏛️', address: "Lower Parel", rating: 3.7, phone: "1800-258-1800", specialty_tags: ["Passport", "Verification", "Appointments"],
    departments: [ { id: 96, name: "Document Check (Counter A)", icon: '📄', counters: 5, waiting: 7, eta_minutes: 9 }, { id: 97, name: "Biometrics (Counter B)", icon: '🖐️', counters: 4, waiting: 5, eta_minutes: 6 }, { id: 98, name: "Granting Officer (Counter C)", icon: '✅', counters: 3, waiting: 7, eta_minutes: 10 } ] },
  { id: 39, name: "RTO Maharashtra", city: "Pune", category: 'govt', icon: '🏛️', address: "Sangam Bridge Office", rating: 3.5, phone: "020-2605-8888", specialty_tags: ["Licence", "Registration", "Permits"],
    departments: [ { id: 99, name: "Driving Licence", icon: '🚗', counters: 3, waiting: 8, eta_minutes: 22 }, { id: 100, name: "Vehicle Registration", icon: '📋', counters: 3, waiting: 4, eta_minutes: 17 }, { id: 101, name: "Learner Test", icon: '📝', counters: 2, waiting: 5, eta_minutes: 32 } ] },
  { id: 43, name: "Regional Transport Office", city: "New Delhi", category: 'govt', icon: '🏛️', address: "Sarai Kale Khan", rating: 3.4, phone: "011-2435-8888", specialty_tags: ["Licence", "Registration", "Fitness"],
    departments: [ { id: 109, name: "Driving Licence", icon: '🚗', counters: 4, waiting: 6, eta_minutes: 16 }, { id: 110, name: "Vehicle Registration", icon: '📋', counters: 3, waiting: 8, eta_minutes: 28 } ] },
  { id: 2, name: "AIIMS Delhi", city: "New Delhi", category: 'hospital', icon: '🏥', address: "Ansari Nagar, New Delhi", rating: 4.5, phone: "011-2658-8500", specialty_tags: ["Multi-specialty", "Research", "Emergency"],
    departments: [ { id: 4, name: "General OPD", icon: '🩺', counters: 5, waiting: 5, eta_minutes: 6 }, { id: 5, name: "Cardiology", icon: '❤️', counters: 3, waiting: 6, eta_minutes: 25 }, { id: 6, name: "Emergency", icon: '🚑', counters: 3, waiting: 3, eta_minutes: 8 } ] },
  { id: 3, name: "Apollo Hospitals", city: "Chennai", category: 'hospital', icon: '🏥', address: "Greams Lane, Thousand Lights", rating: 4.7, phone: "044-2829-3333", specialty_tags: ["Multi-specialty", "Cardiology", "Oncology"],
    departments: [ { id: 7, name: "General OPD", icon: '🩺', counters: 4, waiting: 7, eta_minutes: 10 }, { id: 8, name: "Oncology", icon: '🎗️', counters: 2, waiting: 5, eta_minutes: 28 }, { id: 9, name: "Lab & Diagnostics", icon: '🧪', counters: 3, waiting: 9, eta_minutes: 14 } ] },
  { id: 10, name: "Aravind Eye Hospital", city: "Madurai", category: 'hospital', icon: '🏥', address: "Anna Nagar", rating: 4.8, phone: "0452-435-6100", specialty_tags: ["Ophthalmology", "Cataract", "Free Camp"],
    departments: [ { id: 25, name: "Eye OPD", icon: '👁️', counters: 4, waiting: 8, eta_minutes: 11 }, { id: 26, name: "Optical Counter", icon: '👓', counters: 2, waiting: 5, eta_minutes: 12 } ] },
  { id: 13, name: "CMC Vellore", city: "Vellore", category: 'hospital', icon: '🏥', address: "Ida Scudder Road", rating: 4.8, phone: "0416-228-1000", specialty_tags: ["Multi-specialty", "Teaching", "Low-cost"],
    departments: [ { id: 33, name: "General OPD", icon: '🩺', counters: 6, waiting: 4, eta_minutes: 5 }, { id: 34, name: "Lab & Diagnostics", icon: '🧪', counters: 4, waiting: 7, eta_minutes: 8 }, { id: 35, name: "Emergency", icon: '🚑', counters: 3, waiting: 7, eta_minutes: 19 } ] },
  { id: 1, name: "City General Hospital", city: "Mumbai", category: 'hospital', icon: '🏥', address: "Linking Road, Bandra West", rating: 4.6, phone: "022-4000-1000", specialty_tags: ["Multi-specialty", "Emergency", "OPD"],
    departments: [ { id: 1, name: "General OPD", icon: '🩺', counters: 3, waiting: 4, eta_minutes: 8 }, { id: 2, name: "Emergency", icon: '🚑', counters: 2, waiting: 2, eta_minutes: 9 }, { id: 3, name: "Pharmacy", icon: '💊', counters: 2, waiting: 5, eta_minutes: 8 } ] },
  { id: 4, name: "Fortis Hospital", city: "Bengaluru", category: 'hospital', icon: '🏥', address: "Bannerghatta Road", rating: 4.4, phone: "080-6621-4444", specialty_tags: ["Multi-specialty", "Orthopedics", "Neurology"],
    departments: [ { id: 10, name: "General OPD", icon: '🩺', counters: 3, waiting: 2, eta_minutes: 4 }, { id: 11, name: "Orthopedics", icon: '🦴', counters: 2, waiting: 9, eta_minutes: 45 }, { id: 12, name: "Pharmacy", icon: '💊', counters: 2, waiting: 9, eta_minutes: 17 } ] },
  { id: 7, name: "Government District Hospital", city: "Lucknow", category: 'hospital', icon: '🏥', address: "Vidhan Sabha Marg", rating: 3.9, phone: "0522-262-1000", specialty_tags: ["General", "Free OPD", "Emergency"],
    departments: [ { id: 18, name: "General OPD", icon: '🩺', counters: 4, waiting: 4, eta_minutes: 7 }, { id: 19, name: "Vaccination", icon: '💉', counters: 2, waiting: 2, eta_minutes: 5 } ] },
  { id: 16, name: "Jayadeva Heart Institute", city: "Bengaluru", category: 'hospital', icon: '🏥', address: "Jayanagar 9th Block", rating: 4.3, phone: "080-2297-7226", specialty_tags: ["Cardiology", "Government", "Free Camp"],
    departments: [ { id: 41, name: "Cardiology OPD", icon: '❤️', counters: 5, waiting: 8, eta_minutes: 14 }, { id: 42, name: "ECG & Tests", icon: '🧪', counters: 3, waiting: 3, eta_minutes: 4 } ] },
  { id: 15, name: "KGMU Trauma Centre", city: "Lucknow", category: 'hospital', icon: '🏥', address: "Shah Mina Road, Chowk", rating: 4.0, phone: "0522-225-7540", specialty_tags: ["Trauma", "Emergency", "Government"],
    departments: [ { id: 39, name: "Emergency & Trauma", icon: '🚑', counters: 4, waiting: 5, eta_minutes: 14 }, { id: 40, name: "General OPD", icon: '🩺', counters: 4, waiting: 9, eta_minutes: 18 } ] },
  { id: 11, name: "Kokilaben Dhirubhai Ambani Hospital", city: "Mumbai", category: 'hospital', icon: '🏥', address: "Four Bungalows, Andheri West", rating: 4.7, phone: "022-3099-9999", specialty_tags: ["Multi-specialty", "Neurology", "Transplant"],
    departments: [ { id: 27, name: "General OPD", icon: '🩺', counters: 4, waiting: 9, eta_minutes: 11 }, { id: 28, name: "Neurology", icon: '🧠', counters: 2, waiting: 3, eta_minutes: 21 }, { id: 29, name: "Emergency", icon: '🚑', counters: 3, waiting: 3, eta_minutes: 11 } ] },
  { id: 5, name: "Manipal Hospital", city: "Pune", category: 'hospital', icon: '🏥', address: "Baner Road", rating: 4.5, phone: "020-3987-1000", specialty_tags: ["Multi-specialty", "Pediatrics", "Maternity"],
    departments: [ { id: 13, name: "General OPD", icon: '🩺', counters: 3, waiting: 6, eta_minutes: 12 }, { id: 14, name: "Pediatrics", icon: '👶', counters: 2, waiting: 3, eta_minutes: 12 }, { id: 15, name: "Maternity", icon: '🤰', counters: 2, waiting: 5, eta_minutes: 24 } ] },
  { id: 14, name: "Max Super Speciality Hospital", city: "New Delhi", category: 'hospital', icon: '🏥', address: "Saket", rating: 4.4, phone: "011-2651-5050", specialty_tags: ["Multi-specialty", "Oncology", "Orthopedics"],
    departments: [ { id: 36, name: "General OPD", icon: '🩺', counters: 3, waiting: 7, eta_minutes: 13 }, { id: 37, name: "Orthopedics", icon: '🦴', counters: 2, waiting: 3, eta_minutes: 17 }, { id: 38, name: "Oncology", icon: '🎗️', counters: 2, waiting: 8, eta_minutes: 47 } ] },
  { id: 12, name: "Narayana Health City", city: "Bengaluru", category: 'hospital', icon: '🏥', address: "Bommasandra, Hosur Road", rating: 4.5, phone: "080-7122-2222", specialty_tags: ["Cardiac", "Affordable", "Multi-specialty"],
    departments: [ { id: 30, name: "Cardiac OPD", icon: '❤️', counters: 4, waiting: 6, eta_minutes: 12 }, { id: 31, name: "General OPD", icon: '🩺', counters: 4, waiting: 2, eta_minutes: 3 }, { id: 32, name: "Pharmacy", icon: '💊', counters: 3, waiting: 3, eta_minutes: 3 } ] },
  { id: 8, name: "Rainbow Children's Hospital", city: "Hyderabad", category: 'hospital', icon: '🏥', address: "Banjara Hills", rating: 4.6, phone: "040-4455-6789", specialty_tags: ["Pediatrics", "NICU", "Vaccination"],
    departments: [ { id: 20, name: "Pediatrics OPD", icon: '👶', counters: 3, waiting: 4, eta_minutes: 9 }, { id: 21, name: "Vaccination", icon: '💉', counters: 1, waiting: 4, eta_minutes: 14 } ] },
  { id: 9, name: "Ruby Hall Clinic", city: "Pune", category: 'hospital', icon: '🏥', address: "Sassoon Road", rating: 4.4, phone: "020-6645-5000", specialty_tags: ["Multi-specialty", "Cardiology", "Emergency"],
    departments: [ { id: 22, name: "General OPD", icon: '🩺', counters: 3, waiting: 4, eta_minutes: 8 }, { id: 23, name: "Cardiology", icon: '❤️', counters: 2, waiting: 6, eta_minutes: 31 }, { id: 24, name: "Lab & Diagnostics", icon: '🧪', counters: 2, waiting: 8, eta_minutes: 17 } ] },
  { id: 6, name: "Sarvodaya Hospital", city: "Faridabad", category: 'hospital', icon: '🏥', address: "Sector 8, Faridabad", rating: 4.2, phone: "0129-402-2222", specialty_tags: ["Multi-specialty", "Emergency", "General"],
    departments: [ { id: 16, name: "General OPD", icon: '🩺', counters: 2, waiting: 7, eta_minutes: 27 }, { id: 17, name: "Emergency", icon: '🚑', counters: 2, waiting: 8, eta_minutes: 35 } ] },
  { id: 25, name: "Barbeque Nation", city: "Bengaluru", category: 'restaurant', icon: '🍽️', address: "Indiranagar 100ft Road", rating: 4.4, phone: "080-4123-9000", specialty_tags: ["Buffet", "Family", "Weekend Rush"],
    departments: [ { id: 63, name: "Table Waitlist", icon: '🪑', counters: 4, waiting: 9, eta_minutes: 62 }, { id: 64, name: "Takeaway Pickup", icon: '🥡', counters: 2, waiting: 9, eta_minutes: 38 } ] },
  { id: 27, name: "Blue Tokai Coffee", city: "Pune", category: 'restaurant', icon: '☕', address: "Koregaon Park", rating: 4.5, phone: "020-4567-1122", specialty_tags: ["Cafe", "Coffee", "Work-friendly"],
    departments: [ { id: 68, name: "Order Pickup", icon: '☕', counters: 2, waiting: 9, eta_minutes: 23 }, { id: 69, name: "Table Waitlist", icon: '🪑', counters: 2, waiting: 2, eta_minutes: 12 } ] },
  { id: 26, name: "Haldiram's", city: "New Delhi", category: 'restaurant', icon: '🍽️', address: "Karol Bagh", rating: 4.2, phone: "011-2875-3333", specialty_tags: ["Quick Service", "Sweets", "Takeaway"],
    departments: [ { id: 65, name: "Dine-in Seating", icon: '🪑', counters: 3, waiting: 8, eta_minutes: 38 }, { id: 66, name: "Sweets Counter", icon: '🍬', counters: 3, waiting: 3, eta_minutes: 5 }, { id: 67, name: "Takeaway Pickup", icon: '🥡', counters: 2, waiting: 3, eta_minutes: 7 } ] },
  { id: 28, name: "Mainland China", city: "Hyderabad", category: 'restaurant', icon: '🍽️', address: "Road No. 1, Banjara Hills", rating: 4.3, phone: "040-6678-4400", specialty_tags: ["Fine Dining", "Asian", "Family"],
    departments: [ { id: 70, name: "Table Waitlist", icon: '🪑', counters: 3, waiting: 3, eta_minutes: 24 }, { id: 71, name: "Takeaway Pickup", icon: '🥡', counters: 2, waiting: 7, eta_minutes: 32 } ] },
  { id: 29, name: "Saravana Bhavan", city: "Chennai", category: 'restaurant', icon: '🍽️', address: "K.K. Nagar", rating: 4.4, phone: "044-2489-1122", specialty_tags: ["South Indian", "Quick Service", "Family"],
    departments: [ { id: 72, name: "Dine-in Seating", icon: '🪑', counters: 4, waiting: 3, eta_minutes: 8 }, { id: 73, name: "Takeaway Counter", icon: '🥡', counters: 3, waiting: 6, eta_minutes: 11 } ] },
  { id: 24, name: "The Amber Bistro & Bar", city: "Mumbai", category: 'restaurant', icon: '🍽️', address: "Juhu Tara Road", rating: 4.6, phone: "022-2661-8080", specialty_tags: ["Fine Dining", "Bar", "Rooftop"],
    departments: [ { id: 60, name: "Table Waitlist", icon: '🪑', counters: 3, waiting: 6, eta_minutes: 47 }, { id: 61, name: "Bar Counter", icon: '🍹', counters: 2, waiting: 9, eta_minutes: 60 }, { id: 62, name: "Takeaway Pickup", icon: '🥡', counters: 2, waiting: 4, eta_minutes: 11 } ] },
  { id: 54, name: "Big Bazaar Billing", city: "Lucknow", category: 'retail', icon: '🛒', address: "Riverside Mall", rating: 3.8, phone: "0522-400-5566", specialty_tags: ["Billing", "Groceries", "Weekend Rush"],
    departments: [ { id: 133, name: "Express Billing (\u226410 items)", icon: '⚡', counters: 3, waiting: 9, eta_minutes: 9 }, { id: 134, name: "Regular Billing", icon: '🧾', counters: 5, waiting: 9, eta_minutes: 14 } ] },
  { id: 53, name: "Metro Central Mall Food Court", city: "Bengaluru", category: 'retail', icon: '🛒', address: "Level 3, Metro Central Mall", rating: 4.3, phone: "080-4567-8900", specialty_tags: ["Food Court", "Virtual Buzzer", "Family"],
    departments: [ { id: 130, name: "Biryani Express", icon: '🍛', counters: 3, waiting: 8, eta_minutes: 21 }, { id: 131, name: "Wok & Noodles", icon: '🍜', counters: 2, waiting: 7, eta_minutes: 21 }, { id: 132, name: "Dessert Counter", icon: '🍰', counters: 2, waiting: 8, eta_minutes: 20 } ] },
  { id: 55, name: "Zudio Trial Rooms", city: "Chennai", category: 'retail', icon: '🛒', address: "Phoenix Marketcity", rating: 4.1, phone: "044-6677-2200", specialty_tags: ["Fashion", "Trial Rooms", "Billing"],
    departments: [ { id: 135, name: "Trial Rooms", icon: '👗', counters: 4, waiting: 7, eta_minutes: 16 }, { id: 136, name: "Billing Counter", icon: '🧾', counters: 3, waiting: 8, eta_minutes: 14 } ] },
  { id: 44, name: "Glamour Cuts & Wellness Spa", city: "Mumbai", category: 'salon', icon: '✂️', address: "Andheri West", rating: 4.6, phone: "022-2634-7788", specialty_tags: ["Hair", "Spa", "Bridal"],
    departments: [ { id: 111, name: "Hair & Styling", icon: '💇', counters: 4, waiting: 5, eta_minutes: 44 }, { id: 112, name: "Spa & Massage", icon: '💆', counters: 2, waiting: 9, eta_minutes: 252 }, { id: 113, name: "Beard Grooming", icon: '🧔', counters: 2, waiting: 2, eta_minutes: 22 } ] },
  { id: 46, name: "Green Trends Salon", city: "Chennai", category: 'salon', icon: '✂️', address: "T Nagar", rating: 4.2, phone: "044-4285-1200", specialty_tags: ["Hair", "Family", "Affordable"],
    departments: [ { id: 116, name: "Hair & Styling", icon: '💇', counters: 3, waiting: 6, eta_minutes: 54 }, { id: 117, name: "Skin & Facial", icon: '✨', counters: 2, waiting: 5, eta_minutes: 105 } ] },
  { id: 45, name: "Looks Salon", city: "New Delhi", category: 'salon', icon: '✂️', address: "Saket Select City", rating: 4.4, phone: "011-4166-9900", specialty_tags: ["Hair", "Colour", "Bridal"],
    departments: [ { id: 114, name: "Hair & Styling", icon: '💇', counters: 5, waiting: 5, eta_minutes: 27 }, { id: 115, name: "Colour & Treatment", icon: '🎨', counters: 2, waiting: 6, eta_minutes: 153 } ] },
  { id: 47, name: "Naturals Salon & Spa", city: "Pune", category: 'salon', icon: '✂️', address: "Kalyani Nagar", rating: 4.3, phone: "020-2665-8899", specialty_tags: ["Hair", "Spa", "Bridal"],
    departments: [ { id: 118, name: "Hair & Styling", icon: '💇', counters: 3, waiting: 4, eta_minutes: 45 }, { id: 119, name: "Spa & Massage", icon: '💆', counters: 2, waiting: 6, eta_minutes: 139 } ] },
  { id: 48, name: "Truefitt & Hill Barbershop", city: "Bengaluru", category: 'salon', icon: '✂️', address: "Koramangala", rating: 4.7, phone: "080-4123-7788", specialty_tags: ["Men's Grooming", "Beard", "Premium"],
    departments: [ { id: 120, name: "Haircut & Beard", icon: '🧔', counters: 3, waiting: 5, eta_minutes: 43 } ] },
  { id: 51, name: "Apple Authorised Service", city: "Mumbai", category: 'service', icon: '📱', address: "Lower Parel, Phoenix Mills", rating: 4.5, phone: "022-6789-3400", specialty_tags: ["Mobile Repair", "Diagnostics", "Warranty"],
    departments: [ { id: 126, name: "Device Drop-off", icon: '📱', counters: 3, waiting: 2, eta_minutes: 7 }, { id: 127, name: "Diagnostics & Pickup", icon: '🔍', counters: 2, waiting: 2, eta_minutes: 7 } ] },
  { id: 52, name: "Croma Appliance Service", city: "Pune", category: 'service', icon: '🔧', address: "Aundh", rating: 3.9, phone: "020-6789-1200", specialty_tags: ["Appliance Repair", "Warranty"],
    departments: [ { id: 128, name: "Repair Drop-off", icon: '🛠️', counters: 2, waiting: 5, eta_minutes: 36 }, { id: 129, name: "Collection Counter", icon: '📦', counters: 2, waiting: 6, eta_minutes: 22 } ] },
  { id: 50, name: "Hyundai Service Centre", city: "Hyderabad", category: 'service', icon: '🔧', address: "Kukatpally", rating: 4.0, phone: "040-4455-9090", specialty_tags: ["Car Service", "Body Shop"],
    departments: [ { id: 124, name: "Service Booking", icon: '🔧', counters: 3, waiting: 6, eta_minutes: 33 }, { id: 125, name: "Body Shop Estimate", icon: '🚙', counters: 2, waiting: 5, eta_minutes: 52 } ] },
  { id: 49, name: "Maruti Suzuki Service", city: "Bengaluru", category: 'service', icon: '🔧', address: "Whitefield Main Road", rating: 4.1, phone: "080-4900-2200", specialty_tags: ["Car Service", "Warranty", "Pickup"],
    departments: [ { id: 121, name: "Service Booking", icon: '🔧', counters: 3, waiting: 3, eta_minutes: 14 }, { id: 122, name: "Vehicle Pickup", icon: '🔑', counters: 2, waiting: 5, eta_minutes: 23 }, { id: 123, name: "Insurance & Claims", icon: '📑', counters: 1, waiting: 2, eta_minutes: 38 } ] }
];

let hospitalsData = [];
let hospFilterCity = 'all';
let hospFilterCategory = 'hospital';
const HOSP_PAGE = 6;          // cards shown before "Show more"
let hospShowCount = HOSP_PAGE;
let hospSearchQuery = '';

async function loadHospitals() {
  const grid = document.getElementById('hospGrid');
  if (!grid) return;
  grid.innerHTML = Array.from({ length: 3 }, () => '<div class="hosp-skeleton"></div>').join('');
  try {
    const data = await apiFetch('/api/hospitals');
    hospitalsData = data.hospitals;
  } catch {
    hospitalsData = FALLBACK_HOSPITALS;
  }
  buildCategoryFilters();
  buildCityFilters();
  renderHospitals();
  renderActiveTokenBanner();
  populateAlbVenues();
  refreshDashboardKpis();
  refreshHeroCard();
  populateFeatureCardStats();
  handleDeepLinks();
}

// Links that land somewhere specific:
//   /?join=<counter id>   a QR code on a counter wall -> that counter's join dialog
//   /?token=<token id>    the tracking link in a WhatsApp/SMS alert -> live tracker
// Handled once, then removed from the address bar so a reload does not repeat it.
let deepLinksHandled = false;
async function handleDeepLinks() {
  if (deepLinksHandled) return;
  const params = new URLSearchParams(location.search);
  const joinId = Number(params.get('join'));
  const tokenId = Number(params.get('token'));
  if (!(joinId > 0) && !(tokenId > 0)) return;
  deepLinksHandled = true;
  params.delete('join'); params.delete('token');
  const rest = params.toString();
  history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);

  const warn = (m) => { if (typeof miniToast === 'function') miniToast(m, 'warn'); };
  if (tokenId > 0) {
    try {
      const st = await apiFetch(`/api/queue/token/${tokenId}`);
      if (['served', 'no_show', 'cancelled'].includes(st.status)) { warn(`Token #${st.token_number} is already finished`); return; }
      if (!activeToken || activeToken.tokenId !== tokenId) {
        activeToken = {
          tokenId, tokenNumber: st.token_number, hospitalName: st.hospital_name || '', hospitalId: st.hospital_id,
          departmentId: st.department_id, departmentName: st.department_name || '', patientName: '',
          issuedAt: Date.now(), simulated: false, startAhead: st.people_ahead
        };
        saveActiveToken();
      }
      openLiveToken(st);
    } catch { warn("Couldn't reach the queue server to open that token"); }
    return;
  }
  const venue = hospitalsData.find(h => (h.departments || []).some(d => d.id === joinId));
  if (!venue) {
    warn("That counter isn't available — pick a venue below");
    const sec = document.getElementById('hospitals');
    if (sec) sec.scrollIntoView({ behavior: 'auto', block: 'start' });
    return;
  }
  if (activeToken && activeToken.departmentId === joinId) {
    if (typeof miniToast === 'function') miniToast(`You already have token #${activeToken.tokenNumber} here`);
    reopenLiveToken();
    return;
  }
  openJoinQueue(venue.id, joinId);
}

// Display metadata for each venue type in the directory.
const CATEGORY_META = {
  hospital:   { label: 'Hospitals',       icon: '🏥' },
  bank:       { label: 'Banks',           icon: '🏦' },
  restaurant: { label: 'Restaurants',     icon: '🍽️' },
  college:    { label: 'Colleges',        icon: '🎓' },
  govt:       { label: 'Govt Offices',    icon: '🏛️' },
  salon:      { label: 'Salons & Spas',   icon: '✂️' },
  service:    { label: 'Service Centres', icon: '🔧' },
  retail:     { label: 'Retail & Food',   icon: '🛒' }
};

function categoryLabel(cat) {
  return (CATEGORY_META[cat] || { label: cat }).label;
}

function buildCategoryFilters() {
  const wrap = document.getElementById('hospCategories');
  if (!wrap) return;
  const counts = {};
  hospitalsData.forEach(h => { counts[h.category] = (counts[h.category] || 0) + 1; });
  // No "All venues" chip: one type at a time keeps the page scannable.
  const cats = Object.keys(CATEGORY_META).filter(c => counts[c]);
  if (!counts[hospFilterCategory]) hospFilterCategory = cats[0] || 'hospital';
  wrap.innerHTML = cats.map(cat => {
    const meta = CATEGORY_META[cat];
    const n = counts[cat];
    return `<button class="hosp-cat${cat === hospFilterCategory ? ' active' : ''}" onclick="setHospCategory('${cat}', this)">
      <span class="hosp-cat-icon">${meta.icon}</span>
      <span>${escapeHtml(meta.label)}</span>
      <span class="hosp-cat-count">${n}</span>
    </button>`;
  }).join('');
}

function setHospCategory(cat, btn) {
  hospFilterCategory = cat;
  hospFilterCity = 'all';
  hospShowCount = HOSP_PAGE;
  // Picking a type ends any search, otherwise the chip would appear to do nothing.
  hospSearchQuery = '';
  const si = document.getElementById('hospSearch');
  if (si) si.value = '';
  document.querySelectorAll('.hosp-cat').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  buildCityFilters();
  renderHospitals();
}

function buildCityFilters() {
  const wrap = document.getElementById('hospFilters');
  if (!wrap) return;
  // Only offer cities that actually exist inside the chosen category.
  const inCategory = hospitalsData.filter(h => h.category === hospFilterCategory);
  const cities = ['all', ...[...new Set(inCategory.map(h => h.city))].sort()];
  wrap.innerHTML = cities.map(city =>
    `<button class="hosp-filter${city === hospFilterCity ? ' active' : ''}" onclick="setHospFilter('${escapeAttr(city)}', this)">${city === 'all' ? 'Any city' : escapeHtml(city)}</button>`
  ).join('');
}

function setHospFilter(city, btn) {
  hospFilterCity = city;
  hospShowCount = HOSP_PAGE;
  document.querySelectorAll('.hosp-filter').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderHospitals();
}

function clearHospSearch() {
  const input = document.getElementById('hospSearch');
  if (input) input.value = '';
  hospSearchQuery = '';
  hospShowCount = HOSP_PAGE;
  renderHospitals();
}

function showMoreHospitals() {
  hospShowCount += HOSP_PAGE;
  renderHospitals();
}
window.showMoreHospitals = showMoreHospitals;

// Everyday words people actually type, mapped onto each venue type, so
// "haircut" finds salons and "atm" finds banks even though neither word
// appears in the venue's own name or counter list.
const CATEGORY_SEARCH_TERMS = {
  hospital:   'doctor clinic medical opd patient health checkup medicine emergency lab test scan',
  bank:       'atm cash cheque deposit withdrawal loan account kyc passbook money finance',
  restaurant: 'food eat dine dinner lunch table cafe coffee takeaway buffet bar',
  college:    'admission student exam hostel university campus fee library registrar',
  govt:       'passport rto licence license aadhaar certificate tax municipal government seva kendra',
  service:    'repair car mobile appliance servicing warranty mechanic pickup garage',
  salon:      'haircut hair beauty spa massage barber grooming facial bridal salon',
  retail:     'shopping mall billing grocery store trial room checkout food court'
};

// Every word typed has to match somewhere on the venue, so multi-word
// searches like "apollo cardiology" or "bank mumbai" work.
function venueMatchesQuery(h, words) {
  if (!words.length) return true;
  const hayWords = [
    h.name, h.city, h.address || '', h.category, categoryLabel(h.category),
    CATEGORY_SEARCH_TERMS[h.category] || '',
    (h.specialty_tags || []).join(' '),
    (h.departments || []).map(d => d.name).join(' ')
  ].join(' ').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  // Prefix match on whole words: "hosp" finds hospitals, but "atm" no
  // longer matches the middle of "treatment".
  return words.every(q => hayWords.some(w => w.startsWith(q)));
}

function loadBadge(waiting) {
  if (waiting <= 4) return { cls: 'hc-load-low', label: 'Light' };
  if (waiting <= 9) return { cls: 'hc-load-med', label: 'Moderate' };
  return { cls: 'hc-load-high', label: 'Busy' };
}

// A busy spa really can be a 4-hour wait, but "252 MIN" reads like a bug.
// Same number, stated the way a person would say it.
function formatEta(minutes) {
  if (minutes < 90) return { value: String(minutes), unit: 'min' };
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return { value: m ? `${h}h ${m}m` : `${h}h`, unit: 'wait' };
}

function renderHospitals() {
  const grid = document.getElementById('hospGrid');
  const empty = document.getElementById('hospEmpty');
  const countEl = document.getElementById('hospResultCount');
  const clearBtn = document.getElementById('hospSearchClear');
  if (!grid) return;

  const words = hospSearchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (clearBtn) clearBtn.hidden = words.length === 0;

  // Typing in the search box looks across every venue type; otherwise one
  // type (and optionally one city) is shown, a few cards at a time.
  const searching = words.length > 0;
  const filtered = hospitalsData.filter(h => {
    if (!searching) {
      if (h.category !== hospFilterCategory) return false;
      if (hospFilterCity !== 'all' && h.city !== hospFilterCity) return false;
    }
    return venueMatchesQuery(h, words);
  });
  const shown = filtered.slice(0, hospShowCount);
  const left = filtered.length - shown.length;

  document.querySelectorAll('.hosp-cat').forEach(b => b.classList.toggle('dim', searching));
  if (empty) empty.hidden = filtered.length > 0;

  if (countEl) {
    if (!filtered.length) countEl.textContent = '';
    else if (searching) countEl.textContent = `${filtered.length} result${filtered.length === 1 ? '' : 's'} across all venue types`;
    else {
      const noun = categoryLabel(hospFilterCategory).toLowerCase();
      const counters = filtered.reduce((sum, h) => sum + (h.departments || []).length, 0);
      countEl.textContent = `Showing ${shown.length} of ${filtered.length} ${noun}${hospFilterCity !== 'all' ? ' in ' + hospFilterCity : ''} · ${counters} live counters`;
    }
  }

  grid.innerHTML = shown.map(venueCardHtml).join('');

  const more = document.getElementById('hospMore');
  if (more) {
    more.innerHTML = left > 0
      ? `<button type="button" class="btn btn-outline" onclick="showMoreHospitals()">Show ${Math.min(HOSP_PAGE, left)} more <span class="hosp-more-left">· ${left} left</span></button>`
      : '';
  }
}

function venueCardHtml(h) {
    const depts = h.departments || [];
    const quickest = depts.reduce((best, d) => (!best || d.eta_minutes < best.eta_minutes) ? d : best, null);
    const totalWaiting = depts.reduce((sum, d) => sum + (d.waiting || 0), 0);
    const meta = CATEGORY_META[h.category] || { label: h.category, icon: '📍' };
    return `
      <article class="hosp-card">
        <div class="hc-top">
          <div>
            <span class="hc-cat-badge">${meta.icon} ${escapeHtml(meta.label)}</span>
            <h3 class="hc-name">${escapeHtml(h.name)}</h3>
            <div class="hc-city">📍 ${escapeHtml(h.city)}${h.address ? ' · ' + escapeHtml(h.address) : ''}</div>
          </div>
          <div class="hc-rating">★ ${h.rating}</div>
        </div>
        <div class="hc-tags">
          ${(h.specialty_tags || []).map(t => `<span class="hc-tag">${escapeHtml(t)}</span>`).join('')}
        </div>
        <div class="hc-insight">
          💡 ${totalWaiting} people in queue right now.
          ${quickest ? `Shortest wait is <strong>${escapeHtml(quickest.name)}</strong> at ~${formatEta(quickest.eta_minutes).value}${quickest.eta_minutes < 90 ? ' min' : ''}.` : ''}
        </div>
        <div class="hc-depts">
          ${depts.map(d => {
            const load = loadBadge(d.waiting);
            const eta = formatEta(d.eta_minutes);
            return `
              <button type="button" class="hc-dept" onclick="openJoinQueue(${h.id}, ${d.id})">
                <span class="hc-dept-icon">${d.icon || '🏥'}</span>
                <span class="hc-dept-main">
                  <span class="hc-dept-name">${escapeHtml(d.name)}</span>
                  <span class="hc-dept-meta"><span class="hc-load ${load.cls}"></span>${load.label} · ${d.waiting} waiting · ${d.counters} counters</span>
                </span>
                <span class="hc-dept-eta">
                  <span class="hc-eta-val">${eta.value}</span>
                  <span class="hc-eta-unit">${eta.unit}</span>
                </span>
              </button>`;
          }).join('')}
        </div>
        <div class="hc-foot">
          <button class="btn btn-primary" title="Take a token here as a visitor" onclick="openJoinQueue(${h.id}, ${depts[0] ? depts[0].id : 'null'})">🎫 Join Queue</button>
          <button class="btn btn-outline" title="Staff view — add people to the queue and serve them" onclick="openQueueBoard(${h.id}, ${depts[0] ? depts[0].id : 'null'})">👥 Live Queue</button>
          <button class="btn btn-outline" title="Ask the AI assistant about this venue" onclick="askBotAboutHospital(${h.id})">💬 Ask AI</button>
        </div>
      </article>`;
}

function initHospitalSection() {
  const search = document.getElementById('hospSearch');
  if (search) {
    let debounce;
    search.addEventListener('input', e => {
      clearTimeout(debounce);
      const val = e.target.value;
      debounce = setTimeout(() => { hospSearchQuery = val; hospShowCount = HOSP_PAGE; renderHospitals(); }, 180);
    });
  }
  loadHospitals();
  // Refresh live numbers periodically while the section is on screen.
  setInterval(() => {
    if (document.hidden) return;
    const section = document.getElementById('hospitals');
    if (!section) return;
    const rect = section.getBoundingClientRect();
    const visible = rect.top < window.innerHeight && rect.bottom > 0;
    if (visible) refreshHospitalNumbers();
  }, 15000);
}

async function refreshHospitalNumbers() {
  try {
    const data = await apiFetch('/api/hospitals');
    hospitalsData = data.hospitals;
    renderHospitals();
  } catch {
    // No server: let the labelled demo queues breathe so the page isn't frozen.
    if (backendOnline === false && driftDemoQueues()) renderHospitals();
  }
}

// Demo mode only. Nudges a few counters up or down, at most once per 10s, and
// stays close to each counter's starting load. This is simulated movement on
// sample data — the status pill says so.
let lastDriftAt = 0;
function driftDemoQueues() {
  if (Date.now() - lastDriftAt < 10000) return false;
  lastDriftAt = Date.now();
  hospitalsData.forEach(h => (h.departments || []).forEach(d => {
    if (d._base === undefined) {
      d._base = d.waiting;
      d._pace = d.waiting > 0 ? d.eta_minutes / d.waiting : (d.avg_service_min || 4) / Math.max(1, d.counters || 1);
    }
    if (Math.random() > 0.35) return;
    const pull = d.waiting > d._base + 2 ? -1 : d.waiting < Math.max(0, d._base - 2) ? 1 : (Math.random() < 0.5 ? -1 : 1);
    d.waiting = Math.max(0, d.waiting + pull);
    d.eta_minutes = Math.round(d.waiting * d._pace);
  }));
  return true;
}

// ═══════════════════════════════════════════════════════════════
// JOIN QUEUE FLOW
// ═══════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════
// SHARED OVERLAY HELPERS
// ═══════════════════════════════════════════════════════════════
function showBackdrop(id) {
  const b = document.getElementById(id);
  if (!b) return;
  b.classList.add('open');
  b.style.display = 'flex';
  b.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => { b.style.opacity = '1'; });
}
function hideBackdrop(id) {
  const b = document.getElementById(id);
  if (!b) return;
  b.style.opacity = '0';
  b.setAttribute('aria-hidden', 'true');
  setTimeout(() => { b.style.display = 'none'; b.classList.remove('open'); }, 260);
}

// ═══════════════════════════════════════════════════════════════
// EMERGENCY HELP
// A real emergency must never wait behind a token, so this screen leads
// with phone numbers. The hospital list below it is a convenience, and it
// says so.
// ═══════════════════════════════════════════════════════════════
const EMERGENCY_LINES = [
  { num: '112', label: 'Any emergency', note: 'India’s single emergency number: police, fire, ambulance', main: true },
  { num: '108', label: 'Ambulance', note: 'Free ambulance in most states' },
  { num: '102', label: 'Mother & newborn ambulance', note: 'Pregnancy and infant transport, available in many states' },
  { num: '101', label: 'Fire', note: '' },
  { num: '100', label: 'Police', note: '' }
];

function openSos() {
  const calls = document.getElementById('sosCalls');
  if (calls) {
    calls.innerHTML = EMERGENCY_LINES.map(l =>
      `<a class="sos-call${l.main ? ' sos-call-main' : ''}" href="tel:${l.num}">
         <span class="sos-num">${l.num}</span>
         <span class="sos-call-text"><b>${escapeHtml(l.label)}</b>${l.note ? `<small>${escapeHtml(l.note)}</small>` : ''}</span>
         <span class="sos-call-go" aria-hidden="true">📞</span>
       </a>`).join('');
  }
  const sel = document.getElementById('sosCity');
  if (sel) {
    const cities = [...new Set(hospitalsData.filter(h => h.category === 'hospital').map(h => h.city))].sort();
    let saved = '';
    try { saved = localStorage.getItem('ql_city') || ''; } catch { /* private mode */ }
    sel.innerHTML = '<option value="">Choose your city…</option>' +
      cities.map(c => `<option value="${escapeAttr(c)}"${c === saved ? ' selected' : ''}>${escapeHtml(c)}</option>`).join('');
  }
  sosRenderHospitals();
  showBackdrop('sosBackdrop');
}

function closeSos() { hideBackdrop('sosBackdrop'); }

function sosRenderHospitals() {
  const box = document.getElementById('sosHospitals');
  const note = document.getElementById('sosNote');
  const city = (document.getElementById('sosCity') || {}).value || '';
  if (note) {
    note.textContent = (backendOnline
      ? 'Waits are live estimates from the queue server. '
      : 'Waits shown are demo data, not real hospitals. ') +
      'A token does not replace calling 112: in an emergency clinicians see the sickest patient first.';
  }
  if (!box) return;
  if (!city) { box.innerHTML = ''; return; }
  try { localStorage.setItem('ql_city', city); } catch { /* private mode */ }
  const options = [];
  hospitalsData.filter(h => h.category === 'hospital' && h.city === city).forEach(h => {
    (h.departments || []).forEach(d => options.push({ h, d }));
  });
  options.sort((a, b) => a.d.eta_minutes - b.d.eta_minutes);
  box.innerHTML = options.slice(0, 3).map(({ h, d }) =>
    `<div class="sos-hosp">
       <div class="sos-hosp-main"><b>${escapeHtml(h.name)}</b>
         <small>${escapeHtml(d.name)} · ${d.waiting} waiting · ~${d.eta_minutes} min</small></div>
       <button type="button" class="btn btn-outline btn-sm" onclick="sosJoin(${h.id}, ${d.id})">Join as emergency</button>
     </div>`).join('') || '<p class="sos-empty">No hospital counters found in this city.</p>';
}

function sosJoin(hospitalId, deptId) {
  closeSos();
  setTimeout(() => {
    openJoinQueue(hospitalId, deptId);
    setJoinPriority('emergency', document.querySelector('.jq-pri[data-cat="emergency"]'));
  }, 280);
}

function sosAskAssistant() {
  closeSos();
  if (typeof sendChatText === 'function') setTimeout(() => sendChatText('I have a medical emergency'), 280);
}

// ═══════════════════════════════════════════════════════════════
// JOIN BY QR: pick a counter, get a scannable code and a printable poster.
// The code encodes  <site address>/?join=<counter id>.
// ═══════════════════════════════════════════════════════════════
function qrBase() {
  const raw = ((document.getElementById('qrBase') || {}).value || '').trim();
  try {
    const u = new URL(raw);
    return /^https?:$/.test(u.protocol) ? u.origin + u.pathname.replace(/\/+$/, '') : null;
  } catch { return null; }
}

function openQr() {
  const base = document.getElementById('qrBase');
  if (base && !base.value) base.value = location.origin;
  const typeSel = document.getElementById('qrType');
  const counts = {};
  hospitalsData.forEach(h => { counts[h.category] = (counts[h.category] || 0) + 1; });
  typeSel.innerHTML = Object.keys(CATEGORY_META).filter(c => counts[c]).map(c =>
    `<option value="${c}"${c === hospFilterCategory ? ' selected' : ''}>${CATEGORY_META[c].icon} ${escapeHtml(CATEGORY_META[c].label)}</option>`).join('');
  qrSync('type');
  showBackdrop('qrBackdrop');
}

function closeQr() { hideBackdrop('qrBackdrop'); }

function qrSync(level) {
  const typeSel = document.getElementById('qrType');
  const venueSel = document.getElementById('qrVenue');
  const deptSel = document.getElementById('qrDept');
  if (level === 'type') {
    const venues = hospitalsData.filter(h => h.category === typeSel.value).sort((a, b) => a.name.localeCompare(b.name));
    venueSel.innerHTML = venues.map(h => `<option value="${h.id}">${escapeHtml(h.name)} · ${escapeHtml(h.city)}</option>`).join('');
  }
  if (level === 'type' || level === 'venue') {
    const venue = hospitalsData.find(h => h.id === Number(venueSel.value));
    deptSel.innerHTML = ((venue && venue.departments) || []).map(d => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join('');
  }
  qrRender();
}

function qrSelection() {
  const venue = hospitalsData.find(h => h.id === Number((document.getElementById('qrVenue') || {}).value));
  const deptId = Number((document.getElementById('qrDept') || {}).value);
  const dept = venue && (venue.departments || []).find(d => d.id === deptId);
  return { venue, dept };
}

function qrRender() {
  const out = document.getElementById('qrCode');
  const urlEl = document.getElementById('qrUrl');
  const hint = document.getElementById('qrHint');
  if (!out) return;
  const { dept } = qrSelection();
  const base = qrBase();
  const local = ['localhost', '127.0.0.1', ''].includes(location.hostname);
  if (!base) {
    out.innerHTML = ''; urlEl.textContent = '';
    hint.textContent = 'Enter the full site address, for example https://queueless.example';
    return;
  }
  if (!dept || typeof qrcode !== 'function') { out.innerHTML = ''; urlEl.textContent = ''; return; }
  const url = `${base}/?join=${dept.id}`;
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  out.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true, alt: `QR code: ${url}` });
  urlEl.textContent = url;
  hint.textContent =
    (local && /\/\/(localhost|127\.0\.0\.1)/.test(base)
      ? 'Phones cannot open "localhost". Replace it with this computer’s network address (for example http://192.168.1.5:8200) or your deployed site. '
      : 'Scan it with your phone camera before you print. ') +
    (backendOnline ? '' : 'The server is not connected, so these counters are demo data and a scan will only work once a live server is running.');
}

function qrPoster(all) {
  const { venue, dept } = qrSelection();
  const base = qrBase();
  if (!venue || !base) return;
  const list = all ? (venue.departments || []) : (dept ? [dept] : []);
  if (!list.length) return;
  const d = encodeURIComponent(JSON.stringify(list.map(x => [x.id, x.name])));
  window.open(`/poster.html?d=${d}&v=${encodeURIComponent(venue.name)}&base=${encodeURIComponent(base)}`, '_blank', 'noopener');
}

function qrCopy() {
  const text = (document.getElementById('qrUrl') || {}).textContent;
  if (!text) return;
  const done = () => { if (typeof miniToast === 'function') miniToast('Link copied'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => {});
  else done();
}

// "Track on your phone" code on the live token card. Only for real tokens:
// a demo token has no id on any server, so a link to it would lead nowhere.
function renderTokenQr() {
  const box = document.getElementById('ltQr');
  if (!box) return;
  const ok = activeToken && activeToken.tokenId && !activeToken.simulated && typeof qrcode === 'function';
  box.hidden = !ok;
  if (!ok) return;
  const url = `${location.origin}/?token=${activeToken.tokenId}`;
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  document.getElementById('ltQrCode').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true, alt: `QR code: ${url}` });
  document.getElementById('ltQrUrl').textContent = url;
}

window.openSos = openSos; window.closeSos = closeSos;
window.sosRenderHospitals = sosRenderHospitals; window.sosJoin = sosJoin; window.sosAskAssistant = sosAskAssistant;
window.openQr = openQr; window.closeQr = closeQr; window.qrSync = qrSync; window.qrRender = qrRender;
window.qrPoster = qrPoster; window.qrCopy = qrCopy;

let joinSelection = { hospitalId: null, departmentId: null, priority: 'normal' };

function openJoinQueue(hospitalId, departmentId) {
  const hospital = hospitalsData.find(h => h.id === hospitalId);
  if (!hospital) return;
  const dept = (hospital.departments || []).find(d => d.id === departmentId) || (hospital.departments || [])[0];
  if (!dept) return;

  joinSelection = { hospitalId, departmentId: dept.id, priority: 'normal' };

  document.getElementById('jqHospitalName').textContent = hospital.name;
  document.getElementById('jqDeptName').textContent =
    `${dept.icon || ''} ${dept.name} · ${dept.waiting} waiting · ~${dept.eta_minutes} min`;
  document.querySelectorAll('.jq-pri').forEach(b => b.classList.toggle('active', b.dataset.cat === 'normal'));
  const hint = document.getElementById('jqPriorityHint');
  if (hint) hint.textContent = 'Priority cases are moved up automatically by the AI scheduler.';

  const backdrop = document.getElementById('joinQueueBackdrop');
  backdrop.classList.add('open');
  backdrop.style.display = 'flex';
  backdrop.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => { backdrop.style.opacity = '1'; });
  setTimeout(() => { const n = document.getElementById('jqName'); if (n) n.focus(); }, 120);
}

function closeJoinQueue() {
  const backdrop = document.getElementById('joinQueueBackdrop');
  backdrop.style.opacity = '0';
  backdrop.setAttribute('aria-hidden', 'true');
  setTimeout(() => { backdrop.style.display = 'none'; backdrop.classList.remove('open'); }, 260);
}

function setJoinPriority(cat, btn) {
  joinSelection.priority = cat;
  document.querySelectorAll('.jq-pri').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const hint = document.getElementById('jqPriorityHint');
  if (!hint) return;
  hint.textContent = cat === 'emergency'
    ? '🚨 Emergency tokens jump to the front. If life is at risk, call 112 first and alert on-site staff.'
    : cat === 'normal'
      ? 'Priority cases are moved up automatically by the AI scheduler.'
      : 'You will be moved up the queue automatically — no need to ask staff.';
}

// One way to take a token, used by the Join dialog and by the chat assistant.
// Server up -> real token. Server down -> a clearly flagged demo token built
// from the same numbers the card showed. A rejected request (bad phone etc.)
// is NOT silently turned into a demo token.
async function requestToken({ hospital, dept, name, phone, priority }) {
  try {
    return await apiFetch('/api/queue/join', {
      method: 'POST',
      body: JSON.stringify({
        department_id: dept.id,
        patient_name: name,
        phone: phone,
        priority_category: priority
      })
    });
  } catch (err) {
    if (err instanceof ApiHttpError) throw err;
    const ahead = priority === 'emergency' ? 0
      : priority === 'normal' ? dept.waiting
      : Math.max(0, Math.floor(dept.waiting / 3));
    const perPerson = dept.waiting > 0 ? dept.eta_minutes / dept.waiting : 5;
    const result = {
      token_id: null,
      token_number: 40 + dept.waiting + 1,
      people_ahead: ahead,
      eta_minutes: ahead === 0 ? 0 : Math.max(1, Math.round(ahead * perPerson)),
      avg_service_min: Math.round(perPerson * 10) / 10,
      active_counters: dept.counters,
      priority_category: priority,
      simulated: true
    };
    dept.waiting += 1;
    return result;
  }
}

async function submitJoinQueue(event) {
  event.preventDefault();
  const btn = document.getElementById('jqSubmitBtn');
  const name = document.getElementById('jqName').value.trim();
  const phone = document.getElementById('jqPhone').value.trim();
  if (!name || !phone) return;

  btn.disabled = true;
  btn.textContent = 'Getting your token…';

  const hospital = hospitalsData.find(h => h.id === joinSelection.hospitalId);
  const dept = hospital && (hospital.departments || []).find(d => d.id === joinSelection.departmentId);
  if (!dept) {
    btn.disabled = false;
    btn.textContent = 'Get My Token →';
    if (typeof miniToast === 'function') miniToast('That counter just closed — please pick another', 'warn');
    closeJoinQueue();
    return;
  }

  let result;
  try {
    result = await requestToken({ hospital, dept, name, phone, priority: joinSelection.priority });
  } catch (err) {
    btn.disabled = false;
    btn.textContent = 'Get My Token →';
    if (typeof miniToast === 'function') miniToast(err && err.message ? err.message : 'Could not take a token — please try again', 'warn');
    return;
  }

  btn.disabled = false;
  btn.textContent = 'Get My Token →';
  document.getElementById('joinQueueForm').reset();
  closeJoinQueue();

  activeToken = {
    tokenId: result.token_id,
    tokenNumber: result.token_number,
    hospitalName: hospital.name,
    hospitalId: hospital.id,
    departmentId: dept.id,
    departmentName: dept.name,
    patientName: name,
    issuedAt: Date.now(),
    simulated: !!result.simulated,
    startAhead: result.people_ahead,
    paceMin: result.avg_service_min
  };
  saveActiveToken();

  openLiveToken(result);
  if (typeof miniToast === 'function') {
    miniToast(`✅ Token #${result.token_number} confirmed — ${result.people_ahead} ahead`);
    if (result.alert_channel) setTimeout(() => miniToast(`📲 We'll ${result.alert_channel === 'whatsapp' ? 'WhatsApp' : 'text'} you when you're 2 away`), 2600);
  }
  if (!backendOnline) refreshHospitalNumbers();
}

// ═══════════════════════════════════════════════════════════════
// LIVE TOKEN TRACKER
// ═══════════════════════════════════════════════════════════════
let activeToken = null;
let tokenPollInterval = null;
let notifiedNear = false;

function saveActiveToken() {
  try { localStorage.setItem('ql_active_token', JSON.stringify(activeToken)); } catch { /* private mode */ }
}

function loadActiveToken() {
  try {
    const raw = localStorage.getItem('ql_active_token');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Tokens older than 4 hours are stale — a queue never runs that long.
    if (!parsed || Date.now() - parsed.issuedAt > 4 * 60 * 60 * 1000) {
      localStorage.removeItem('ql_active_token');
      return null;
    }
    return parsed;
  } catch { return null; }
}

function renderActiveTokenBanner() {
  const existing = document.getElementById('hospActiveBanner');
  if (existing) existing.remove();
  const stored = activeToken || loadActiveToken();
  if (!stored) return;
  activeToken = stored;

  const grid = document.getElementById('hospGrid');
  if (!grid || !grid.parentNode) return;
  const banner = document.createElement('div');
  banner.id = 'hospActiveBanner';
  banner.className = 'hc-insight';
  banner.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:20px;padding:14px 18px;font-size:.85rem';
  banner.innerHTML =
    `<span>🎫 You're in the queue at <strong>${escapeHtml(stored.hospitalName)}</strong> — Token <strong>#${stored.tokenNumber}</strong> (${escapeHtml(stored.departmentName)})</span>
     <button class="btn btn-primary btn-sm" onclick="reopenLiveToken()">View live status</button>`;
  grid.parentNode.insertBefore(banner, grid);
}

function openLiveToken(data) {
  document.getElementById('ltHospital').textContent = activeToken.hospitalName;
  document.getElementById('ltDept').textContent = activeToken.departmentName;
  document.getElementById('ltToken').textContent = `#${activeToken.tokenNumber}`;
  document.getElementById('ltIssued').textContent =
    `Issued at ${new Date(activeToken.issuedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  updateLiveTokenUI(data);
  renderTokenQr();

  const backdrop = document.getElementById('liveTokenBackdrop');
  backdrop.classList.add('open');
  backdrop.style.display = 'flex';
  backdrop.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => { backdrop.style.opacity = '1'; });

  notifiedNear = false;
  startTokenPolling();
  renderActiveTokenBanner();
}

function reopenLiveToken() {
  if (!activeToken) return;
  openLiveToken({ people_ahead: '—', eta_minutes: '—', avg_service_min: '—' });
  pollTokenOnce();
}

function closeLiveToken() {
  const backdrop = document.getElementById('liveTokenBackdrop');
  backdrop.style.opacity = '0';
  backdrop.setAttribute('aria-hidden', 'true');
  setTimeout(() => { backdrop.style.display = 'none'; backdrop.classList.remove('open'); }, 260);
  stopTokenPolling();
}

function updateLiveTokenUI(data) {
  const ahead = data.people_ahead;
  const eta = data.eta_minutes;
  document.getElementById('ltAhead').textContent = ahead;
  document.getElementById('ltEta').textContent = eta;
  document.getElementById('ltPace').textContent =
    data.avg_service_min !== undefined ? data.avg_service_min : '—';

  const refresh = document.getElementById('ltRefresh');
  if (refresh) {
    refresh.textContent = activeToken && activeToken.simulated
      ? 'Demo mode — start the backend for live server updates'
      : 'Auto-refreshing every 5s from the live server';
  }

  const banner = document.getElementById('ltStatusBanner');
  const text = document.getElementById('ltStatusText');
  const fill = document.getElementById('ltProgressFill');
  const ptext = document.getElementById('ltProgressText');
  if (!banner || !text) return;

  banner.classList.remove('is-near', 'is-turn');
  if (data.status === 'served') {
    text.textContent = 'You have been served. Thanks for using QueueLess!';
    if (fill) fill.style.width = '100%';
    if (ptext) ptext.textContent = 'Completed';
    stopTokenPolling();
    clearActiveToken();
    return;
  }
  if (data.status === 'no_show') {
    banner.classList.add('is-turn');
    text.textContent = 'Your turn was missed and the queue moved on. Please rejoin.';
    stopTokenPolling();
    clearActiveToken();
    return;
  }

  if (typeof ahead === 'number') {
    const start = activeToken && activeToken.startAhead !== undefined ? activeToken.startAhead : ahead;
    if (activeToken && activeToken.startAhead === undefined) {
      activeToken.startAhead = ahead;
      saveActiveToken();
    }
    const progress = start > 0 ? Math.min(100, Math.round(((start - ahead) / start) * 100)) : 100;
    if (fill) fill.style.width = `${progress}%`;
    if (ptext) ptext.textContent = ahead === 0 ? "You're at the front" : `${ahead} ahead of you · ${progress}% of the way there`;

    if (ahead === 0) {
      banner.classList.add('is-turn');
      text.textContent = "It's your turn! Please head to the counter now.";
      fireNearTurnAlert(true);
    } else if (ahead <= 2) {
      banner.classList.add('is-near');
      text.textContent = `Almost there — only ${ahead} ${ahead === 1 ? 'person' : 'people'} ahead. Start heading back.`;
      fireNearTurnAlert(false);
    } else {
      text.textContent = `You're in the queue — about ${eta} min away. Feel free to leave; we'll ping you when your turn is near.`;
    }
  }
}

function fireNearTurnAlert(isTurn) {
  if (notifiedNear) return;
  notifiedNear = true;
  if (typeof miniToast === 'function') {
    miniToast(isTurn ? '🔔 It\'s your turn — head to the counter!' : '🔔 Almost your turn — 2 people ahead');
  }
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification('QueueLess', {
      body: isTurn ? `Token #${activeToken.tokenNumber}: it's your turn now!` : `Token #${activeToken.tokenNumber}: you're 2 people away.`,
      icon: '/images/icons/icon-192.png'
    });
  }
}

// Where is my token right now? Real tokens ask the server; demo tokens
// advance on a local clock so the tracker still moves.
async function currentTokenStatus() {
  if (!activeToken) return null;
  if (!activeToken.tokenId) {
    const elapsedMin = (Date.now() - activeToken.issuedAt) / 60000;
    const ahead = Math.max(0, (activeToken.startAhead ?? 5) - Math.floor(elapsedMin / 1.5));
    const pace = activeToken.paceMin || 4;
    return {
      people_ahead: ahead,
      eta_minutes: ahead === 0 ? 0 : Math.max(1, Math.round(ahead * pace)),
      avg_service_min: pace,
      status: 'waiting',
      simulated: true
    };
  }
  return apiFetch(`/api/queue/token/${activeToken.tokenId}`);
}

async function pollTokenOnce() {
  if (!activeToken) return;
  try {
    const data = await currentTokenStatus();
    if (data) updateLiveTokenUI(data);
  } catch {
    const refresh = document.getElementById('ltRefresh');
    if (refresh) refresh.textContent = 'Reconnecting to the queue server…';
  }
}

function startTokenPolling() {
  stopTokenPolling();
  pollTokenOnce();
  tokenPollInterval = setInterval(pollTokenOnce, 5000);
}

function stopTokenPolling() {
  if (tokenPollInterval) { clearInterval(tokenPollInterval); tokenPollInterval = null; }
}

function clearActiveToken() {
  activeToken = null;
  try { localStorage.removeItem('ql_active_token'); } catch { /* ignore */ }
  const banner = document.getElementById('hospActiveBanner');
  if (banner) banner.remove();
}

async function leaveLiveQueue() {
  if (!activeToken) return;
  if (activeToken.tokenId) {
    try { await apiFetch(`/api/queue/token/${activeToken.tokenId}/cancel`, { method: 'POST' }); } catch { /* offline */ }
  }
  clearActiveToken();
  stopTokenPolling();
  closeLiveToken();
  if (typeof miniToast === 'function') miniToast('You have left the queue', 'warn');
  refreshHospitalNumbers();
}

// ═══════════════════════════════════════════════════════════════
// TEXT HELPERS (shared with js/chat.js — the chat UI lives there)
// ═══════════════════════════════════════════════════════════════
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/`/g, '&#96;');
}

// Escape first, then apply a tiny markdown subset (**bold**, `- ` lists,
// newlines) so bot replies can be formatted without an XSS hole.
function formatBotText(text) {
  const safe = escapeHtml(text);
  const lines = safe.split('\n');
  let html = '';
  let inList = false;
  lines.forEach(line => {
    const bolded = line.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    if (/^\s*-\s+/.test(line)) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += `<li>${bolded.replace(/^\s*-\s+/, '')}</li>`;
    } else {
      if (inList) { html += '</ul>'; inList = false; }
      html += bolded + '<br>';
    }
  });
  if (inList) html += '</ul>';
  return html.replace(/(<br>)+$/, '');
}


// ═══════════════════════════════════════════════════════════════
// WIRE UP
// ═══════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  initHospitalSection();
  activeToken = loadActiveToken();
});

// Escape closes the newest open overlay of the ones added here.
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const board = document.getElementById('queueBoardBackdrop');
  const live = document.getElementById('liveTokenBackdrop');
  const join = document.getElementById('joinQueueBackdrop');
  if (board && board.classList.contains('open')) { closeQueueBoard(); return; }
  if (live && live.classList.contains('open')) { closeLiveToken(); return; }
  if (join && join.classList.contains('open')) { closeJoinQueue(); return; }
});

// Large text mode: scales the whole rem-based layout and darkens secondary text.
function applyLargeText(on) {
  document.documentElement.classList.toggle('large-text', on);
  const b = document.getElementById('largeTextToggle');
  if (b) b.setAttribute('aria-pressed', String(on));
}
window.toggleLargeText = function (event) {
  if (event && event.preventDefault) event.preventDefault();
  const on = !document.documentElement.classList.contains('large-text');
  try { localStorage.setItem('ql_large_text', on ? '1' : '0'); } catch { /* private mode */ }
  applyLargeText(on);
  if (typeof announce === 'function') announce(on ? 'Large text on' : 'Large text off');
};
document.addEventListener('DOMContentLoaded', () => {
  let saved = null;
  try { saved = localStorage.getItem('ql_large_text'); } catch { /* ignore */ }
  if (saved === '1') applyLargeText(true);
});

window.openJoinQueue = openJoinQueue;
window.closeJoinQueue = closeJoinQueue;
window.setJoinPriority = setJoinPriority;
window.submitJoinQueue = submitJoinQueue;
window.closeLiveToken = closeLiveToken;
window.reopenLiveToken = reopenLiveToken;
window.leaveLiveQueue = leaveLiveQueue;
window.setHospFilter = setHospFilter;
window.setHospCategory = setHospCategory;
window.clearHospSearch = clearHospSearch;


// ═══════════════════════════════════════════════════════════════
// LIVE PREDICTION PANEL (AI Features section)
// Shows the actual inputs the estimator used, straight from the
// prediction API, so the "we predict wait times" claim is
// inspectable rather than decorative.
// ═══════════════════════════════════════════════════════════════
function populateAlbVenues() {
  const select = document.getElementById('albVenueSelect');
  if (!select || !hospitalsData.length) return;
  select.innerHTML = hospitalsData.flatMap(h =>
    (h.departments || []).map(d =>
      `<option value="${d.id}">${escapeHtml(h.name)} — ${escapeHtml(d.name)}</option>`
    )
  ).join('');
  select.onchange = () => refreshAlb(Number(select.value));
  refreshAlb(Number(select.value));
}

async function refreshAlb(departmentId) {
  if (!departmentId) return;
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  let dept = null;
  for (const h of hospitalsData) {
    const found = (h.departments || []).find(d => d.id === departmentId);
    if (found) { dept = found; break; }
  }
  if (dept) {
    set('albQueueLen', `${dept.waiting} people`);
    set('albCounters', `${dept.counters} counters`);
  }

  try {
    const pred = await apiFetch(`/api/predict/wait-time?department_id=${departmentId}`);
    set('albService', `${pred.avg_service_min} min/person`);
    set('albCounters', `${pred.active_counters} counters`);
    set('albLoad', `${pred.hourly_load_factor}× average`);
    set('albEstimate', `${pred.eta_minutes} mins`);
    set('albFooter', 'Computed live from this venue’s own service history');
  } catch {
    set('albFooter', 'Sample values — start the backend for live computation');
  }
}


// ═══════════════════════════════════════════════════════════════
// ANALYTICS SECTION — real numbers from /api/analytics
// The dashboard mockup keeps its sample figures when the backend
// is down; with it running these are today's actual aggregates.
// ═══════════════════════════════════════════════════════════════
async function refreshDashboardKpis() {
  if (!hospitalsData.length) return;
  const hospital = hospitalsData.find(h => h.category === 'hospital') || hospitalsData[0];
  const hospitalId = hospital.id;
  let data;
  try {
    data = await apiFetch(`/api/analytics/${hospitalId}`);
  } catch {
    return; // keep the sample figures
  }
  const depts = data.departments || [];
  if (!depts.length) return;

  const sum = (key) => depts.reduce((a, d) => a + (d[key] || 0), 0);
  const avg = (key) => sum(key) / depts.length;

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('dkTokens', sum('tokens_today'));
  set('dkWait', `${Math.round(avg('avg_wait_min'))}m`);
  set('dkOnTime', `${Math.round(100 - avg('no_show_rate_pct'))}%`);
  set('dkRating', `${avg('satisfaction').toFixed(1)}★`);
  set('dbcNoShow', `${avg('no_show_rate_pct').toFixed(1)}%`);
  set('dbcEfficiency', `${Math.round(avg('staff_efficiency_pct'))}%`);

  const title = document.querySelector('.dash-bar-title');
  if (title) title.textContent = `QueueLess Dashboard — ${data.hospital}`;
}


// ═══════════════════════════════════════════════════════════════
// HERO TOKEN CARD — live numbers from the first hospital's OPD.
// Keeps its illustrative defaults when the backend is offline.
// ═══════════════════════════════════════════════════════════════
async function refreshHeroCard() {
  // The hero card is drawn as a hospital OPD pass, so show a hospital
  // even though the venue list is sorted by category.
  const hospital = hospitalsData.find(h => h.category === 'hospital') || hospitalsData[0];
  if (!hospital) return;
  const dept = (hospital.departments || [])[0];
  if (!dept) return;

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  const ahead = dept.waiting;
  const eta = dept.eta_minutes;

  set('heroOrgName', hospital.name);
  set('heroOrgSub', `${dept.name} · ${dept.counters} counters · ${hospital.city}`);
  set('heroAheadText', `${ahead} ${ahead === 1 ? 'person' : 'people'} ahead of you`);
  set('heroAhead', ahead);
  set('hmWait', eta);

  // The bar shows how far through a typical queue this position sits.
  const pct = Math.max(8, Math.min(95, Math.round(100 - (ahead / 20) * 100)));
  set('heroPct', `${pct}%`);
  const fill = document.getElementById('heroBarFill');
  if (fill) fill.style.width = `${pct}%`;

  try {
    const pred = await apiFetch(`/api/predict/wait-time?department_id=${dept.id}`);
    set('heroPace', `~${Math.round(pred.avg_service_min)}`);

    const peak = await apiFetch(`/api/predict/peak-hours?department_id=${dept.id}`);
    const tip = document.getElementById('heroTip');
    if (tip && peak.suggested_best_time) {
      const peakHour = peak.peak_hour !== null && peak.peak_hour !== undefined
        ? `${String(peak.peak_hour).padStart(2, '0')}:00` : null;
      tip.innerHTML = `<strong>Helpful Tip:</strong> Quietest time here is <strong>${escapeHtml(peak.suggested_best_time)}</strong>.` +
        (peakHour ? ` Busiest is around <strong>${escapeHtml(peakHour)}</strong>. ☕` : ' ☕');
    }
  } catch {
    /* keep the sample tip */
  }
}


// ═══════════════════════════════════════════════════════════════
// AI FEATURE CARDS — a live-data line under each of the 6 pitch cards.
// Genuinely computed where the data is already on the page (card 1),
// or one extra cheap API call for peak-hours / analytics (cards 2, 5, 6).
// Card 3 (priority) and 4 (no-show) have no cheap network-wide aggregate
// endpoint, so they show one representative, explicitly-labelled example
// instead of implying it's a live global count — same "never claim more
// than is real" rule the rest of the site follows.
// ═══════════════════════════════════════════════════════════════
function setFeatStat(id, html, { demo = false } = {}) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.toggle('is-demo', demo);
  el.innerHTML = `<span class="feat-stat-dot"></span> ${html}`;
}

async function populateFeatureCardStats() {
  if (!hospitalsData.length) return;

  // Card 1 — Wait Time Prediction: a real aggregate over every counter
  // already loaded on the page. No extra network call needed.
  const allDepts = hospitalsData.flatMap(h => h.departments || []);
  const totalWaiting = allDepts.reduce((s, d) => s + (d.waiting || 0), 0);
  const weightedEta = allDepts.reduce((s, d) => s + d.eta_minutes * (d.waiting || 0), 0);
  const avgEta = totalWaiting ? Math.round(weightedEta / totalWaiting) : 0;
  setFeatStat('featStat1', `<strong>${totalWaiting} people</strong> waiting across ${allDepts.length} counters right now — avg <strong>~${avgEta} min</strong>`);

  // Cards 2, 5, 6 need one representative venue+department. Reuse the
  // same hospital the hero card and dashboard KPIs already pick.
  const hospital = hospitalsData.find(h => h.category === 'hospital') || hospitalsData[0];
  const dept = hospital && (hospital.departments || [])[0];

  // Card 3 — Smart Priority: no cheap "how many total across the network"
  // endpoint exists, so this is a clearly-labelled illustrative example
  // rather than a real aggregate.
  setFeatStat('featStat3', `Example: <strong>1 emergency</strong> + <strong>2 senior citizens</strong> fast-tracked past 9 people waiting today`, { demo: true });

  // Card 4 — No-Show Detection: same reasoning as card 3.
  setFeatStat('featStat4', `Example: <strong>2 no-shows</strong> caught and skipped this week, queue kept moving`, { demo: true });

  if (!dept) {
    setFeatStat('featStat2', 'Peak-hour data needs the backend running', { demo: true });
    setFeatStat('featStat5', 'Visit suggestions need the backend running', { demo: true });
    setFeatStat('featStat6', `${hospital ? escapeHtml(hospital.name) : 'Analytics'} — sample dashboard`, { demo: true });
    return;
  }

  try {
    const peak = await apiFetch(`/api/predict/peak-hours?department_id=${dept.id}`);
    const peakHour = peak.peak_hour !== null && peak.peak_hour !== undefined ? `${String(peak.peak_hour).padStart(2, '0')}:00` : null;
    setFeatStat('featStat2', peakHour
      ? `${escapeHtml(hospital.name)}: busiest around <strong>${escapeHtml(peakHour)}</strong>, from real queue history`
      : 'Not enough history yet for this venue', { demo: !peakHour });
    setFeatStat('featStat5', peak.suggested_best_time
      ? `Best time to visit ${escapeHtml(hospital.name)}: <strong>${escapeHtml(peak.suggested_best_time)}</strong>`
      : 'Not enough history yet for this venue', { demo: !peak.suggested_best_time });
  } catch {
    setFeatStat('featStat2', `${escapeHtml(hospital.name)}: peak hours typically 9–11 AM (sample)`, { demo: true });
    setFeatStat('featStat5', `Best time to visit (sample): <strong>2:00 PM</strong>`, { demo: true });
  }

  try {
    const analytics = await apiFetch(`/api/analytics/${hospital.id}`);
    const dep = analytics.departments && analytics.departments[0];
    if (dep) {
      setFeatStat('featStat6', `${escapeHtml(hospital.name)}: <strong>${dep.tokens_today} tokens</strong> · <strong>${dep.avg_wait_min}m</strong> avg wait · <strong>${dep.satisfaction}★</strong>`);
    } else {
      setFeatStat('featStat6', `${escapeHtml(hospital.name)} — no activity in the last 24h yet`, { demo: true });
    }
  } catch {
    setFeatStat('featStat6', `${escapeHtml(hospital.name)} — sample dashboard (238 tokens · 32m · 4.8★)`, { demo: true });
  }
}

// ═══════════════════════════════════════════════════════════════
// LIVE QUEUE BOARD — the staff-side view of a counter.
// Add a person by name and watch them slot into the AI-ordered
// queue; serve people off the front. Works against the backend,
// and falls back to a local in-memory queue when it's offline.
// ═══════════════════════════════════════════════════════════════
let qbVenue = null;
let qbDeptId = null;
let qbPollInterval = null;
let qbHighlightTokenId = null;
const qbLocalQueues = {};   // department_id -> [rows] when backend is down

const PRIORITY_BADGE = {
  emergency: { label: '🚨 Emergency', cls: 'qp-emergency' },
  pregnant:  { label: '🤰 Pregnant',  cls: 'qp-priority' },
  disabled:  { label: '♿ Assisted',  cls: 'qp-priority' },
  elderly:   { label: '👵 Senior',    cls: 'qp-priority' },
  normal:    { label: '', cls: '' }
};

function openQueueBoard(venueId, departmentId) {
  qbVenue = hospitalsData.find(h => h.id === venueId);
  if (!qbVenue) return;
  const dept = (qbVenue.departments || []).find(d => d.id === departmentId) || (qbVenue.departments || [])[0];
  if (!dept) return;
  qbDeptId = dept.id;

  document.getElementById('qbVenueName').textContent = qbVenue.name;
  document.getElementById('qbVenueMeta').textContent =
    `${qbVenue.icon || ''} ${categoryLabel(qbVenue.category)} · ${qbVenue.city}`;
  renderQbDeptTabs();

  const backdrop = document.getElementById('queueBoardBackdrop');
  backdrop.classList.add('open');
  backdrop.style.display = 'flex';
  backdrop.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => { backdrop.style.opacity = '1'; });

  refreshQueueBoard();
  qbPollInterval = setInterval(() => { if (!document.hidden) refreshQueueBoard(); }, 5000);
  setTimeout(() => { const n = document.getElementById('qbAddName'); if (n) n.focus(); }, 200);
}

// Staff: print "scan to join" posters for this counter, or the whole venue.
function openCounterPoster(all) {
  if (!qbVenue) return;
  const list = all ? (qbVenue.departments || []) : (qbVenue.departments || []).filter(d => d.id === qbDeptId);
  if (!list.length) return;
  const d = encodeURIComponent(JSON.stringify(list.map(x => [x.id, x.name])));
  window.open(`/poster.html?d=${d}&v=${encodeURIComponent(qbVenue.name)}`, '_blank', 'noopener');
}
window.openCounterPoster = openCounterPoster;

function closeQueueBoard() {
  const backdrop = document.getElementById('queueBoardBackdrop');
  backdrop.style.opacity = '0';
  backdrop.setAttribute('aria-hidden', 'true');
  setTimeout(() => { backdrop.style.display = 'none'; backdrop.classList.remove('open'); }, 260);
  if (qbPollInterval) { clearInterval(qbPollInterval); qbPollInterval = null; }
}

function renderQbDeptTabs() {
  const wrap = document.getElementById('qbDeptTabs');
  if (!wrap || !qbVenue) return;
  wrap.innerHTML = (qbVenue.departments || []).map(d =>
    `<button class="qb-dept-tab${d.id === qbDeptId ? ' active' : ''}" onclick="switchQbDept(${d.id})" role="tab" aria-selected="${d.id === qbDeptId}">
      ${d.icon || ''} ${escapeHtml(d.name)}
    </button>`
  ).join('');
}

function switchQbDept(deptId) {
  qbDeptId = deptId;
  renderQbDeptTabs();
  refreshQueueBoard();
}

// Seeded once per counter so the offline board isn't empty.
function ensureLocalQueue(dept) {
  if (qbLocalQueues[dept.id]) return qbLocalQueues[dept.id];
  const noun = { hospital: 'Patient', bank: 'Customer', restaurant: 'Guest', college: 'Student',
    govt: 'Applicant', salon: 'Client', service: 'Customer', retail: 'Shopper' }[qbVenue.category] || 'Guest';
  qbLocalQueues[dept.id] = Array.from({ length: dept.waiting }, (_, i) => ({
    id: -(dept.id * 100 + i),
    token_number: 40 + i,
    patient_name: `${noun} ${i + 1}`,
    priority_category: 'normal',
    status: i === 0 ? 'called' : 'waiting',
    position: i,
    eta_minutes: Math.max(1, Math.round((dept.eta_minutes / Math.max(1, dept.waiting)) * i)),
    no_show_risk: 0
  }));
  return qbLocalQueues[dept.id];
}

async function refreshQueueBoard() {
  if (!qbDeptId || !qbVenue) return;
  const dept = (qbVenue.departments || []).find(d => d.id === qbDeptId);
  let rows;
  let live = true;
  try {
    const data = await apiFetch(`/api/departments/${qbDeptId}/queue`);
    rows = data.queue;
  } catch {
    live = false;
    rows = ensureLocalQueue(dept);
  }
  renderQueueBoardList(rows, dept, live);
}

function renderQueueBoardList(rows, dept, live) {
  const list = document.getElementById('qbList');
  const stats = document.getElementById('qbStats');
  const refresh = document.getElementById('qbRefresh');
  if (!list) return;

  if (stats && dept) {
    const longest = rows.length ? rows[rows.length - 1].eta_minutes : 0;
    stats.innerHTML = `
      <div class="qb-stat"><div class="qb-stat-val">${rows.length}</div><div class="qb-stat-lab">In queue</div></div>
      <div class="qb-stat"><div class="qb-stat-val">${dept.counters}</div><div class="qb-stat-lab">Counters open</div></div>
      <div class="qb-stat"><div class="qb-stat-val">${longest}</div><div class="qb-stat-lab">Last person waits (min)</div></div>`;
  }

  if (refresh) {
    refresh.textContent = live
      ? 'Refreshing every 5s from the live server'
      : 'Demo mode — start the backend to share this queue across devices';
  }

  if (!rows.length) {
    list.innerHTML = '<p class="qb-empty">Queue is empty. Add someone above to see the AI ordering work.</p>';
    return;
  }

  list.innerHTML = rows.map((r, i) => {
    const badge = PRIORITY_BADGE[r.priority_category] || PRIORITY_BADGE.normal;
    const isNext = i === 0;
    const highlight = r.id === qbHighlightTokenId ? ' is-new' : '';
    return `
      <div class="qb-row${isNext ? ' is-next' : ''}${highlight}">
        <div class="qb-pos">${isNext ? 'NOW' : i + 1}</div>
        <div class="qb-token">#${r.token_number}</div>
        <div class="qb-person">
          <div class="qb-name">${escapeHtml(r.patient_name || 'Guest')}</div>
          <div class="qb-meta">
            ${badge.label ? `<span class="qb-badge ${badge.cls}">${badge.label}</span>` : ''}
            ${priorityReviewHtml(r, live)}
            ${r.no_show_risk > 60 ? `<span class="qb-badge qp-risk">👻 No-show risk ${r.no_show_risk}%</span>` : ''}
            <span>${isNext ? 'At the counter' : `~${r.eta_minutes} min`}</span>
          </div>
        </div>
        <button class="qb-remove" onclick="removeFromQueue(${r.id})" title="Remove from queue" aria-label="Remove ${escapeAttr(r.patient_name || 'person')}">✕</button>
      </div>`;
  }).join('');

  if (qbHighlightTokenId) {
    const el = list.querySelector('.qb-row.is-new');
    if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    setTimeout(() => { qbHighlightTokenId = null; }, 2500);
  }
}

async function addPersonToQueue(event) {
  if (event) event.preventDefault();
  const nameInput = document.getElementById('qbAddName');
  const priority = document.getElementById('qbAddPriority').value;
  const name = nameInput.value.trim();
  if (!name || !qbDeptId) return;

  const btn = document.getElementById('qbAddBtn');
  btn.disabled = true;
  btn.textContent = 'Adding…';

  const dept = (qbVenue.departments || []).find(d => d.id === qbDeptId);
  try {
    const res = await apiFetch('/api/queue/join', {
      method: 'POST',
      body: JSON.stringify({
        department_id: qbDeptId,
        patient_name: name,
        phone: '9800000000',
        priority_category: priority
      })
    });
    qbHighlightTokenId = res.token_id;
    miniToast(`✅ ${name} added — token #${res.token_number}, ${res.people_ahead} ahead, ~${res.eta_minutes} min`);
  } catch {
    // Offline: insert into the local queue using the same priority rules.
    const queue = ensureLocalQueue(dept);
    const id = -Date.now();
    const base = { emergency: 1000, pregnant: 500, disabled: 450, elderly: 400, normal: 100 }[priority];
    const row = {
      id, token_number: 40 + queue.length + 1, patient_name: name,
      priority_category: priority, status: 'waiting', eta_minutes: 0, no_show_risk: 0
    };
    const insertAt = queue.findIndex(r =>
      ({ emergency: 1000, pregnant: 500, disabled: 450, elderly: 400, normal: 100 }[r.priority_category] || 100) < base
    );
    // Same rule as the server: priority score alone decides the slot, so an
    // emergency lands at the front in both modes.
    if (insertAt === -1) queue.push(row); else queue.splice(insertAt, 0, row);
    const perPerson = Math.max(1, Math.round(dept.eta_minutes / Math.max(1, dept.waiting)));
    queue.forEach((r, i) => { r.eta_minutes = Math.max(1, i * perPerson); });
    qbHighlightTokenId = id;
    miniToast(`✅ ${name} added to the queue (demo mode)`);
  }

  nameInput.value = '';
  btn.disabled = false;
  btn.textContent = 'Add to queue';
  await refreshQueueBoard();
  refreshHospitalNumbers();
}

async function serveNextInQueue() {
  if (!qbDeptId) return;
  try {
    const res = await apiFetch(`/api/queue/serve?department_id=${qbDeptId}`, { method: 'POST' });
    miniToast(`✓ Served #${res.served_token_number} — ${res.patient_name}`);
  } catch {
    const queue = qbLocalQueues[qbDeptId];
    if (queue && queue.length) {
      const served = queue.shift();
      miniToast(`✓ Served #${served.token_number} — ${served.patient_name}`);
    } else {
      miniToast('Queue is empty — nobody left to serve', 'warn');
    }
  }
  await refreshQueueBoard();
  refreshHospitalNumbers();
}

// Staff-triggered rather than automatic: it calls the front of the queue,
// then skips anyone still silent past the grace period. Explicit so nobody
// vanishes from the board unexpectedly mid-demo.
async function runNoShowCheck() {
  if (!qbDeptId) return;
  try {
    const res = await apiFetch(`/api/departments/${qbDeptId}/no-show-check`, { method: 'POST' });
    if (res.flagged && res.flagged.length) {
      const names = res.flagged.map(f => `#${f.token_number} ${f.patient_name}`).join(', ');
      miniToast(`👻 No-show: ${names} — queue advanced`, 'warn');
    } else {
      miniToast('✅ Front of queue called. Nobody past the grace period yet.');
    }
  } catch {
    miniToast('No-show detection needs the backend running', 'warn');
  }
  await refreshQueueBoard();
  refreshHospitalNumbers();
}

// Priority is self-declared, so staff get a one-tap check on every claim.
function priorityReviewHtml(r, live) {
  if (!live || r.priority_category === 'normal' || !r.priority_category) {
    return r.priority_claimed && r.priority_category === 'normal'
      ? `<span class="qb-badge qp-risk" title="Claimed ${escapeAttr(r.priority_claimed)}; staff set it back to normal">↓ claim rejected</span>` : '';
  }
  if (r.priority_verified) return '<span class="qb-badge qp-ok">✔ verified</span>';
  return `<span class="qb-review">unverified
    <button type="button" onclick="reviewPriority(${r.id}, 'verify')" aria-label="Verify priority for ${escapeAttr(r.patient_name || 'person')}">✔ Verify</button>
    <button type="button" onclick="reviewPriority(${r.id}, 'downgrade')" aria-label="Set ${escapeAttr(r.patient_name || 'person')} back to normal priority">↓ Normal</button></span>`;
}

async function reviewPriority(tokenId, action) {
  try {
    await apiFetch(`/api/queue/token/${tokenId}/priority`, { method: 'POST', body: JSON.stringify({ action }) });
    miniToast(action === 'verify' ? 'Priority verified' : 'Moved back to normal priority', action === 'verify' ? 'success' : 'warn');
  } catch (err) {
    miniToast(err && err.message ? err.message : 'Could not update that token', 'warn');
  }
  await refreshQueueBoard();
  refreshHospitalNumbers();
}
window.reviewPriority = reviewPriority;

async function removeFromQueue(tokenId) {
  if (tokenId > 0) {
    try { await apiFetch(`/api/queue/token/${tokenId}/cancel`, { method: 'POST' }); } catch { /* offline */ }
  }
  const queue = qbLocalQueues[qbDeptId];
  if (queue) {
    const idx = queue.findIndex(r => r.id === tokenId);
    if (idx !== -1) queue.splice(idx, 1);
  }
  miniToast('Removed from the queue', 'warn');
  await refreshQueueBoard();
  refreshHospitalNumbers();
}

window.openQueueBoard = openQueueBoard;
window.closeQueueBoard = closeQueueBoard;
window.switchQbDept = switchQbDept;
window.addPersonToQueue = addPersonToQueue;
window.serveNextInQueue = serveNextInQueue;
window.removeFromQueue = removeFromQueue;
window.runNoShowCheck = runNoShowCheck;


// ═══════════════════════════════════════════════════════════════
// REQUEST A CALLBACK
// Posts to /api/callback, which queues the request and — when a
// telephony provider is configured on the server — dials it. There is
// deliberately no offline fallback here: everything else on this page
// can fake its data harmlessly, but telling someone "we'll call you"
// when the request never left the browser would be a lie.
// ═══════════════════════════════════════════════════════════════
const CALLBACK_OPEN_HOUR = 8;
const CALLBACK_CLOSE_HOUR = 20;
let callbackWhen = 'now';
let callbackContext = { topic: 'general', hospitalId: null };

function counsellorsAvailable() {
  const hour = new Date().getHours();
  return hour >= CALLBACK_OPEN_HOUR && hour < CALLBACK_CLOSE_HOUR;
}

window.openCallback = function (topic, hospitalId) {
  callbackContext = { topic: topic || 'general', hospitalId: hospitalId || null };
  resetCallbackForm();

  const topicSelect = document.getElementById('cbTopic');
  if (topicSelect && topic) topicSelect.value = topic;

  const available = counsellorsAvailable();
  const dot = document.getElementById('cbAvailDot');
  const text = document.getElementById('cbAvailText');
  if (dot) dot.classList.toggle('is-off', !available);
  if (text) {
    text.textContent = available
      ? 'Counsellors are online now · 8:00 AM – 8:00 PM'
      : 'Counsellors are offline right now — we will call you after 8:00 AM';
  }

  const backdrop = document.getElementById('callbackBackdrop');
  if (!backdrop) return;
  backdrop.classList.add('open');
  backdrop.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  trapFocus(document.getElementById('callbackModal'), closeCallback);
  setTimeout(() => document.getElementById('cbName')?.focus(), 60);
};

window.closeCallback = function () {
  const backdrop = document.getElementById('callbackBackdrop');
  if (!backdrop) return;
  backdrop.classList.remove('open');
  backdrop.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  releaseFocus();
};

window.setCallbackWhen = function (mode) {
  callbackWhen = mode === 'later' ? 'later' : 'now';
  const now = document.getElementById('cbTabNow');
  const later = document.getElementById('cbTabLater');
  const field = document.getElementById('cbWhenField');
  const submit = document.getElementById('cbSubmitBtn');
  const desc = document.getElementById('cbDesc');

  [[now, callbackWhen === 'now'], [later, callbackWhen === 'later']].forEach(([tab, on]) => {
    if (!tab) return;
    tab.classList.toggle('is-active', on);
    tab.setAttribute('aria-selected', String(on));
  });
  if (field) field.hidden = callbackWhen !== 'later';
  if (submit) submit.textContent = callbackWhen === 'later' ? 'Schedule my call' : 'Call me now';
  if (desc) {
    desc.textContent = callbackWhen === 'later'
      ? 'Pick a time that suits you and we will ring you then.'
      : "Leave your number and we'll call you back. No forms to chase, no waiting on hold.";
  }
};

function showCallbackError(fieldId, message) {
  const error = document.getElementById(fieldId + 'Error');
  const input = document.getElementById(fieldId);
  if (error) { error.textContent = message; error.hidden = !message; }
  if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
  return !message;
}

function validateCallback(name, digits, scheduled) {
  let ok = true;
  ok = showCallbackError('cbName', name.length >= 2 ? '' : 'Please tell us your name.') && ok;
  const countryCode = document.getElementById('cbCountry')?.value || '+91';
  const minimum = countryCode === '+91' ? 10 : 6;
  ok = showCallbackError('cbPhone',
    digits.length >= minimum ? '' : `That number looks short — we need at least ${minimum} digits.`) && ok;
  if (callbackWhen === 'later') {
    const valid = scheduled && new Date(scheduled).getTime() > Date.now();
    ok = showCallbackError('cbTime', valid ? '' : 'Pick a time in the future.') && ok;
  }
  return ok;
}

window.submitCallback = async function (event) {
  if (event) event.preventDefault();
  const button = document.getElementById('cbSubmitBtn');
  const name = (document.getElementById('cbName')?.value || '').trim();
  const rawPhone = document.getElementById('cbPhone')?.value || '';
  const digits = rawPhone.replace(/\D/g, '');
  const scheduled = document.getElementById('cbTime')?.value || null;

  if (!validateCallback(name, digits, scheduled)) {
    document.querySelector('#callbackForm [aria-invalid="true"]')?.focus();
    return;
  }

  button.disabled = true;
  button.textContent = callbackWhen === 'later' ? 'Scheduling…' : 'Connecting…';

  try {
    const data = await apiFetch('/api/callback', {
      method: 'POST',
      body: JSON.stringify({
        name,
        phone: digits,
        country_code: document.getElementById('cbCountry')?.value || '+91',
        topic: document.getElementById('cbTopic')?.value || 'general',
        hospital_id: callbackContext.hospitalId,
        language: (typeof currentLang !== 'undefined' && currentLang) ? currentLang : 'en',
        when_pref: callbackWhen,
        scheduled_for: callbackWhen === 'later' ? scheduled : null,
        notes: (document.getElementById('cbNotes')?.value || '').trim() || null
      })
    });
    renderCallbackDone(data);
  } catch {
    button.disabled = false;
    button.textContent = callbackWhen === 'later' ? 'Schedule my call' : 'Call me now';
    showCallbackError('cbPhone',
      'We could not reach the callback server, so nothing was booked. Please try again in a moment.');
    document.getElementById('cbPhone')?.focus();
  }
};

function renderCallbackDone(data) {
  const form = document.getElementById('callbackFormWrap');
  const done = document.getElementById('callbackDone');
  if (!form || !done) return;

  form.hidden = true;
  done.hidden = false;

  const scheduledLater = callbackWhen === 'later';
  document.getElementById('cbDoneTitle').textContent = data.already_queued
    ? 'You are already in the queue'
    : scheduledLater ? 'Your call is scheduled' : "You're in the callback queue";
  document.getElementById('cbDoneMsg').textContent = data.message || '';
  document.getElementById('cbDonePos').textContent =
    data.position === 0 ? 'Next in line' : `#${data.position + 1}`;
  document.getElementById('cbDoneEta').textContent =
    data.eta_minutes ? `~${data.eta_minutes} min` : `After ${data.opens_at || '8:00'}`;
  document.getElementById('cbDoneRef').textContent = `CB-${String(data.callback_id).padStart(4, '0')}`;

  // Be straight about what actually happened: with no carrier wired up the
  // request is queued for a human, and pretending otherwise helps nobody.
  const note = document.getElementById('cbDoneNote');
  if (note) {
    note.textContent = data.dialled && data.provider !== 'simulated'
      ? 'Your phone should ring in a moment. Keep it unlocked.'
      : 'Logged for our counsellors — no automated dialler is connected on this deployment, so a person will ring you back.';
  }

  announce(`Callback requested. ${data.message || ''}`);
  done.querySelector('.btn')?.focus();
}

window.resetCallbackForm = function () {
  const form = document.getElementById('callbackFormWrap');
  const done = document.getElementById('callbackDone');
  if (form) form.hidden = false;
  if (done) done.hidden = true;
  ['cbName', 'cbPhone', 'cbNotes', 'cbTime'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.value = ''; el.setAttribute('aria-invalid', 'false'); }
    const error = document.getElementById(id + 'Error');
    if (error) error.hidden = true;
  });
  const button = document.getElementById('cbSubmitBtn');
  if (button) button.disabled = false;
  setCallbackWhen('now');
};


// ═══════════════════════════════════════════════════════════════
// ACCESSIBILITY UTILITIES
// A dialog that keeps Tab inside it, an Escape handler, and a polite
// live region — so the queue, the assistant and the callback flow are
// usable by keyboard and announced to a screen reader instead of
// changing silently.
// ═══════════════════════════════════════════════════════════════
const FOCUSABLE = [
  'a[href]', 'button:not([disabled])', 'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])', 'textarea:not([disabled])', '[tabindex]:not([tabindex="-1"])'
].join(',');

let activeTrap = null;

function visibleFocusable(container) {
  return Array.from(container.querySelectorAll(FOCUSABLE))
    .filter(el => !el.hidden && el.offsetParent !== null && !el.closest('[hidden]'));
}

function trapFocus(container, onEscape) {
  if (!container) return;
  releaseFocus();

  const previous = document.activeElement;
  const handler = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (typeof onEscape === 'function') onEscape();
      return;
    }
    if (event.key !== 'Tab') return;

    const items = visibleFocusable(container);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];

    // Wrap at both ends so Tab can never land behind the dialog.
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (!container.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  };

  document.addEventListener('keydown', handler, true);
  activeTrap = { handler, previous };
}

function releaseFocus() {
  if (!activeTrap) return;
  document.removeEventListener('keydown', activeTrap.handler, true);
  // Send focus back where it came from, so keyboard users do not restart
  // at the top of the document every time a dialog closes.
  if (activeTrap.previous && document.contains(activeTrap.previous)) {
    activeTrap.previous.focus({ preventScroll: true });
  }
  activeTrap = null;
}

function announce(message) {
  const region = document.getElementById('a11yAnnouncer');
  if (!region || !message) return;
  // Clearing first guarantees the same message twice is still read out.
  region.textContent = '';
  setTimeout(() => { region.textContent = message; }, 60);
}

window.trapFocus = trapFocus;
window.releaseFocus = releaseFocus;
window.announce = announce;


// ═══════════════════════════════════════════════════════════════
// SECTION ROUTING
// Each part of the site gets a real, shareable URL (/pricing,
// /venues, ...) instead of only a #fragment. One document still
// holds every section — which keeps all the existing JS working,
// since nothing had to be split across files — and the router shows
// the one the URL asks for, retitling the document as it goes.
//
// Direct hits on these paths need the host to serve index.html for
// unknown paths; vercel.json does that, and 404.html bounces back
// through the router on hosts that do not.
// ═══════════════════════════════════════════════════════════════
const ROUTES = {
  '/': {
    sections: null, // null = the full one-page site
    title: 'QueueLess – Stop Standing in Queues. Live Your Life. | Human-Crafted Queue System',
    description: 'QueueLess gives you a digital token, predicts your wait with AI, and texts you when your turn is near — so you never stand in a queue again.'
  },
  '/how-it-works': {
    sections: ['how-it-works'], nav: 'How It Works',
    title: 'How QueueLess Works – Digital Tokens in Four Steps',
    description: 'Take a digital token, watch your live position, get an alert two people before your turn, and walk straight to the counter.'
  },
  '/venues': {
    sections: ['hospitals'], nav: 'Live Venues',
    title: 'Live Venue Network – Real-Time Queues Near You | QueueLess',
    description: 'Browse hospitals, banks, colleges, government offices, salons and stores with live queue lengths and estimated waits.'
  },
  '/live-demo': {
    sections: ['demo'], nav: 'Live Demo',
    title: 'Live Demo – Try the QueueLess Token Flow | QueueLess',
    description: 'Take a token, watch the queue move and see the staff dashboard, all with live data.'
  },
  '/impact': {
    sections: ['impact', 'analytics'], nav: 'Impact',
    title: 'Impact Calculator – Hours Saved by Skipping the Queue | QueueLess',
    description: 'Work out how many hours your venue and its visitors get back, and see the analytics behind the numbers.'
  },
  '/why-queueless': {
    sections: ['pillars', 'compare'], nav: 'Why QueueLess',
    title: 'Why QueueLess – How It Compares | QueueLess',
    description: 'What makes QueueLess different from token machines, apps and call systems.'
  },
  '/pricing': {
    sections: ['pricing'], nav: 'Pricing',
    title: 'Pricing – Plans for Every Venue Size | QueueLess',
    description: 'Simple monthly pricing that scales with your locations and counters. Free 30-day trial, no hardware required.'
  },
  '/accessibility': {
    sections: ['accessibility'],
    title: 'Simple For Everyone – Accessibility | QueueLess',
    description: 'Built for people without smartphones: staff help desk, family-helper joining, QR scan, WhatsApp/SMS alerts when a venue enables them, and a large-text mode. Missed-call joining and voice alerts are on the roadmap.'
  },
  '/faq': {
    sections: ['faq'],
    title: 'Common Questions | QueueLess',
    description: 'Answers about tokens, priority handling, no-shows, privacy and what happens if you miss your turn.'
  },
  '/contact': {
    sections: ['get-started'],
    title: 'Get Started – Talk to Us | QueueLess',
    description: 'Start a free trial or ask for a callback. Counsellors are on the phone 8:00 AM to 8:00 PM.'
  }
};

// Which page holds a given section, so an in-page link to something that
// is not on screen routes there instead of scrolling nowhere.
const SECTION_HOME = (() => {
  const map = {};
  Object.entries(ROUTES).forEach(([path, route]) => {
    (route.sections || []).forEach(id => { map[id] = path; });
  });
  return map;
})();

function normalisePath(path) {
  const clean = (path || '/').replace(/\/+$/, '') || '/';
  return ROUTES[clean] ? clean : '/';
}

function setMeta(name, content) {
  let tag = document.querySelector(`meta[name="${name}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute('name', name);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function applyRoute(path, options = {}) {
  const target = normalisePath(path);
  const route = ROUTES[target];
  const isHome = target === '/';

  document.title = route.title;
  setMeta('description', route.description);
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', location.origin + target);

  document.body.classList.toggle('is-section-page', !isHome);

  document.querySelectorAll('main > section, body > section').forEach(section => {
    const show = isHome || route.sections.includes(section.id);
    section.classList.toggle('route-hidden', !show);
    if (show && !isHome) {
      // The reveal observer only fires for things that were on screen at
      // load, so anything revealed by routing has to be told directly.
      section.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
    }
  });

  // Landing-page furniture (the trust marquee) belongs to "/" only.
  document.querySelectorAll('[data-home-only]').forEach(el => {
    el.classList.toggle('route-hidden', !isHome);
  });

  document.querySelectorAll('.nav-links a, .mob-link').forEach(link => {
    const active = !isHome && route.nav && link.textContent.trim() === route.nav;
    link.classList.toggle('is-current', !!active);
    if (active) { link.setAttribute('aria-current', 'page'); }
    else { link.removeAttribute('aria-current'); }
  });

  const banner = document.getElementById('sectionPageBar');
  if (banner) {
    banner.hidden = isHome;
    const label = document.getElementById('sectionPageLabel');
    if (label && !isHome) label.textContent = route.nav || route.title.split('–')[0].trim();
  }

  if (options.push) history.pushState({ path: target }, '', target);

  if (options.scroll !== false) {
    window.scrollTo({ top: 0, behavior: options.instant ? 'auto' : 'smooth' });
  }

  // Move keyboard focus to the new page, the way a real navigation would.
  if (!isHome && !options.initial) {
    const first = document.getElementById(route.sections[0]);
    if (first) {
      first.setAttribute('tabindex', '-1');
      first.focus({ preventScroll: true });
    }
    announce(`${route.nav || 'Page'} loaded`);
  }
}

window.navigateTo = function (path, event) {
  if (event) event.preventDefault();
  applyRoute(path, { push: true });
};

function initRouter() {
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || link.target === '_blank') return;

    const href = link.getAttribute('href') || '';

    // A real route on this site. Anything else starting with "/" is left
    // to the browser, so an unrelated path still navigates normally.
    if (href.startsWith('/')) {
      const path = href.replace(/\/+$/, '') || '/';
      if (ROUTES[path]) {
        event.preventDefault();
        applyRoute(path, { push: true });
        closeMobileNavIfOpen();
      }
      return;
    }

    // An in-page anchor: scroll if the target is on this page, otherwise
    // go to the page that holds it.
    if (href.startsWith('#') && href.length > 1) {
      const id = href.slice(1);
      const el = document.getElementById(id);
      if (!el) return;
      if (el.classList.contains('route-hidden') || el.closest('.route-hidden')) {
        const home = SECTION_HOME[id];
        if (home) {
          event.preventDefault();
          applyRoute(home, { push: true });
          closeMobileNavIfOpen();
        }
      }
    }
  });

  window.addEventListener('popstate', () => applyRoute(location.pathname, { instant: true }));

  // A host that could not serve this path stored it before bouncing here.
  let initial = location.pathname;
  try {
    const deferred = sessionStorage.getItem('ql_route');
    if (deferred) {
      sessionStorage.removeItem('ql_route');
      initial = deferred;
      history.replaceState({ path: deferred }, '', deferred);
    }
  } catch { /* private mode */ }

  applyRoute(initial, { initial: true, scroll: false, instant: true });
}

function closeMobileNavIfOpen() {
  const nav = document.getElementById('mobileNav');
  if (nav && nav.classList.contains('open')) {
    document.getElementById('mobileNavClose')?.click();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initRouter);
} else {
  initRouter();
}


// ═══════════════════════════════════════════════════════════════
// KEYBOARD SUPPORT FOR EVERY DIALOG
// The page has nine dialogs, each opened by its own function. Rather
// than edit all nine, watch the backdrops: when one opens, trap Tab
// inside it and wire Escape to its own close button; when it closes,
// hand focus back. New dialogs get this for free.
// ═══════════════════════════════════════════════════════════════
(function () {
  const BACKDROPS = '.token-flow-backdrop, .phone-modal-backdrop';
  const CLOSERS = '.token-flow-close, .phone-modal-close, .chat-close, [data-modal-close]';

  const isOpen = (el) =>
    el.classList.contains('open') && el.getAttribute('aria-hidden') !== 'true';

  function closeDialog(backdrop) {
    const closer = backdrop.querySelector(CLOSERS);
    if (closer) closer.click();
    else {
      backdrop.classList.remove('open');
      backdrop.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    }
  }

  function watch(backdrop) {
    // The callback dialog already manages its own focus, so skip it and
    // avoid two traps fighting over the same element.
    if (backdrop.id === 'callbackBackdrop') return;

    let wasOpen = isOpen(backdrop);
    const observer = new MutationObserver(() => {
      const open = isOpen(backdrop);
      if (open === wasOpen) return;
      wasOpen = open;
      if (open) {
        const dialog = backdrop.firstElementChild || backdrop;
        if (!dialog.hasAttribute('role')) dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        trapFocus(dialog, () => closeDialog(backdrop));
        const first = dialog.querySelector('input:not([type="hidden"]), select, textarea');
        setTimeout(() => (first || dialog.querySelector(CLOSERS))?.focus(), 60);
      } else {
        releaseFocus();
      }
    });
    observer.observe(backdrop, { attributes: true, attributeFilter: ['class', 'aria-hidden', 'style'] });
  }

  function init() {
    document.querySelectorAll(BACKDROPS).forEach(watch);

    // The assistant is a panel rather than a modal, so Tab is left free to
    // move past it — but Escape should still close it, and opening it
    // should put the cursor in the input.
    const fab = document.getElementById('chatFab');
    const panel = document.getElementById('chatPanel');
    if (panel) {
      const panelObserver = new MutationObserver(() => {
        if (panel.getAttribute('aria-hidden') === 'false' || panel.classList.contains('open')) {
          setTimeout(() => document.getElementById('chatInput')?.focus(), 80);
        }
      });
      panelObserver.observe(panel, { attributes: true, attributeFilter: ['class', 'aria-hidden'] });

      document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        const open = panel.getAttribute('aria-hidden') === 'false' || panel.classList.contains('open');
        if (!open) return;
        if (document.querySelector(BACKDROPS + '.open')) return; // a dialog on top wins
        toggleChat();
        fab?.focus();
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
