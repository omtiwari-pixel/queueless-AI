const { bot, textOf, partsOf } = require('./harness');
(async () => {
  const b = bot();
  const say = async (m) => { const r = await b.copilot.handle(m); console.log('\n>>> ' + m + '   [' + r.intent + ']\n' + textOf(r) + (partsOf(r,'venues').length ? '\n   (cards: ' + partsOf(r,'venues')[0].items.length + ')' : '') + '\n   chips: ' + r.chips.join(' | ')); return r; };
  for (const m of process.argv.slice(2)) await say(m);
})();
