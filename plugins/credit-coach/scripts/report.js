// Reads Claude Code's own logs on this computer and shows what they were used for.
// Makes no network calls. One chat counts as one task.
const fs = require('fs'), os = require('os'), path = require('path');
const HOME = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const DATA = path.join(HOME, 'credit-coach');
const LABELS = path.join(DATA, 'labels.json');
const TYPES = { website: 'Websites', app: 'Apps', agent: 'Agents and plugins', video: 'Videos and images', writing: 'Writing and study', chat: 'Questions and chat', other: 'Other work' };

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return {}; } };
const fail = m => { console.log(m); process.exit(0); };

const labels = readJson(LABELS);
if (args.includes('--set')) {
  const i = args.indexOf('--set'), id = args[i + 1], type = (args[i + 2] || '').toLowerCase();
  if (!/^[0-9a-f]{8}/.test(id || '') || !TYPES[type]) fail(`Use: --set <id> <type>. Types: ${Object.keys(TYPES).join(', ')}`);
  labels[id.slice(0, 8)] = type;
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(LABELS, JSON.stringify(labels, null, 1));
  fail(`Saved: ${id.slice(0, 8)} is now "${TYPES[type]}".`);
}

// USD per million tokens: input, 5-min cache write, 1-hour cache write, cache read, output.
// From platform.claude.com pricing, 27 December 2026. Used only to weigh usage, not as a bill.
function price(m, prompt) {
  const p = (i, read, o) => [i, i * 1.25, i * 2, i * read, o];
  if (/fable|mythos/.test(m)) return /5-2/.test(m) ? p(8, .025, 40) : /5-1/.test(m) ? p(10, .025, 50) : p(10, .1, 50);
  if (/opus/.test(m)) return /opus-5-[56]/.test(m) ? p(4, .05, 20) : /opus-4(-1)?(-\d{8})?$/.test(m) ? p(15, .1, 75) : p(5, .1, 25);
  if (/haiku/.test(m)) return /5-5/.test(m) ? (prompt > 1e5 ? p(.5, .1, 2.5) : p(.1, .1, .5)) : p(1, .1, 5);
  return /sonnet-5-[56]/.test(m) ? p(2, .05, 10) : /sonnet-5/.test(m) ? p(2, .1, 10) : /sonnet/.test(m) ? p(3, .1, 15) : p(4, .05, 20);
}
const family = m => (/(fable|mythos|opus|sonnet|haiku)/.exec(m) || [, 'other'])[1].replace(/^./, c => c.toUpperCase());

const only = /^[0-9a-f-]{36}$/.test(opt('--session') || '') ? opt('--session') : null;
if (args.includes('--session') && !only) fail('Could not tell which chat this is. Run the report without "this chat".');
const days = Math.min(Math.max(Number(opt('--days')) || 7, 1), 3650);
const since = only ? 0 : Date.now() - days * 864e5;

const root = path.join(HOME, 'projects');
if (!fs.existsSync(root)) fail('No Claude Code usage found on this computer yet.');
const files = fs.readdirSync(root, { recursive: true }).filter(f => f.endsWith('.jsonl')).map(f => path.join(root, f))
  .filter(f => !only || f.includes(only))
  .map(f => [f, fs.statSync(f)]).filter(([, st]) => st.mtimeMs >= since)
  .sort((a, b) => a[1].birthtimeMs - b[1].birthtimeMs).map(([f]) => f);

const chats = new Map(), calls = new Map();
const clean = t => t.replace(/<([a-z][\w-]*)[^>]*>[\s\S]*?<\/\1[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

for (const file of files) {
  // Subagent logs sit in <chat id>/subagents/, so their usage goes to the chat that started them.
  const id = (/([0-9a-f]{8}-[0-9a-f-]{27})[\\/]/.exec(path.relative(root, file)) || [, path.basename(file, '.jsonl')])[1];
  if (!chats.has(id)) chats.set(id, { id, words: '', edits: {}, tools: 0, prompts: 0, cwd: '', title: '', first: '' });
  const c = chats.get(id);
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    // Skip tool results and bookkeeping lines before parsing: they are most of the file and hold no usage.
    if (!/"type":"(user|assistant)"|"(custom|ai)Title":/.test(line) || line.includes('"toolUseResult":')) continue;
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (o.customTitle || o.aiTitle) c.title = o.customTitle || c.title || o.aiTitle;
    if (o.cwd && !c.cwd) c.cwd = o.cwd;
    const msg = o.message;
    if (o.type === 'user' && msg && !o.isMeta && !o.isSidechain && !o.toolUseResult) {
      const raw = typeof msg.content === 'string' ? msg.content : (msg.content || []).filter(b => b.type === 'text').map(b => b.text).join(' ');
      const text = clean(raw);
      if (text) { c.prompts++; c.first = c.first || text; if (c.words.length < 2e4) c.words += ' ' + text.slice(0, 1500).toLowerCase(); }
    }
    if (o.type !== 'assistant' || !msg || !msg.usage || msg.model === '<synthetic>') continue;
    for (const b of Array.isArray(msg.content) ? msg.content : []) if (b.type === 'tool_use') {
      c.tools++;
      const f = b.input && (b.input.file_path || b.input.notebook_path);
      if (f && /^(Edit|Write|MultiEdit|NotebookEdit)$/.test(b.name)) {
        const key = /SKILL\.md$|plugin\.json$|[\\/](agents|hooks|mcp)[\\/]/i.test(f) ? 'agentfile' : path.extname(f).toLowerCase();
        c.edits[key] = (c.edits[key] || 0) + 1;
      }
    }
    if (Date.parse(o.timestamp) < since) continue;
    // One reply is logged on several lines, and resumed chats copy old lines: count each reply once.
    const key = msg.id || o.requestId || o.uuid, old = calls.get(key);
    if (!old) calls.set(key, { chat: id, model: msg.model || '', u: msg.usage });
    else if ((msg.usage.output_tokens || 0) > (old.u.output_tokens || 0)) old.u = msg.usage;
  }
}

function typeOf(c) {
  if (labels[c.id.slice(0, 8)]) return labels[c.id.slice(0, 8)];
  // The chat's title and folder say more about the task than single words inside it.
  const head = (c.title + ' ' + path.basename(c.cwd.replace(/\\/g, '/'))).toLowerCase().replace(/[-_]/g, ' ');
  const n = re => Math.min((c.words.match(re) || []).length, 8) + (head.match(re) || []).length * 8;
  const e = (...x) => Math.min(x.reduce((s, k) => s + (c.edits[k] || 0), 0), 12);
  const s = {
    website: n(/\b(web ?sites?|landing page|web ?page|homepage|portfolio)\b/g) * 2 + e('.html', '.css', '.astro'),
    app: n(/\b(apps?|android|ios|software|installer|exe|game)\b/g) * 2 + e('.py', '.kt', '.swift', '.java', '.cs', '.rs', '.go', '.dart'),
    agent: n(/\b(agents?|plugins?|mcp|skills?|bots?|automations?)\b/g) * 2 + e('agentfile') * 2,
    video: n(/\b(videos?|reels?|edit(ing|or)?|captions?|thumbnails?|animations?|render|shorts|images?)\b/g) * 2,
    writing: n(/\b(essay|exam|study|homework|write|letter|email|script|notes|lesson|chapter|resume)\b/g) * 1.5 + e('.docx', '.txt'),
  };
  const [best, score] = Object.entries(s).sort((a, b) => b[1] - a[1])[0];
  const edited = Object.keys(c.edits).length > 0;
  if (!edited && c.tools < 5) return 'chat';
  return score >= 2 ? best : edited ? 'other' : 'chat';
}

let total = 0;
const models = {};
for (const { chat, model, u } of calls.values()) {
  const c = chats.get(chat), cc = u.cache_creation || {};
  const w1 = cc.ephemeral_1h_input_tokens || 0, w5 = Math.max((u.cache_creation_input_tokens || 0) - w1, 0);
  const inp = u.input_tokens || 0, read = u.cache_read_input_tokens || 0, out = u.output_tokens || 0;
  const p = price(model, inp + w1 + w5 + read);
  const cost = (inp * p[0] + w5 * p[1] + w1 * p[2] + read * p[3] + out * p[4]) / 1e6;
  const f = family(model);
  c.cost = (c.cost || 0) + cost; c.tokens = (c.tokens || 0) + inp + w1 + w5 + read + out;
  c.models = c.models || {}; c.models[f] = (c.models[f] || 0) + cost;
  models[f] = (models[f] || 0) + cost; total += cost;
}
const used = [...chats.values()].filter(c => c.cost > 0).sort((a, b) => b.cost - a.cost);
if (!used.length) fail(only ? 'No usage found for this chat yet.' : `No Claude Code usage found in the last ${days} days.`);

const pct = x => { const v = x / total * 100; return v < 1 ? '<1%' : Math.round(v) + '%'; };
const tok = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : Math.max(1, Math.round(n / 1e3)) + 'K';
const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0][0];
const name = c => { const t = clean(c.title || c.first || 'Untitled').replace(/[|`*\[\]<>]/g, ' ').trim(); return t.length > 48 ? t.slice(0, 47) + '…' : t; };
const out = [];

if (only) {
  const c = used[0];
  out.push(`**This chat:** ${name(c)}`, '', '| Type | Tokens | Main model | Worth at API prices |', '|---|---|---|---|',
    `| ${TYPES[typeOf(c)]} | ${tok(c.tokens)} | ${top(c.models)} | about $${c.cost.toFixed(2)} |`);
} else {
  const groups = {};
  for (const c of used) { const g = groups[c.type = typeOf(c)] = groups[c.type] || { cost: 0, tokens: 0, list: [] }; g.cost += c.cost; g.tokens += c.tokens; g.list.push(c); }
  out.push(`**What you used Claude Code for: last ${days} days**`, '', '| Used for | Share | Tokens | Chats | Biggest one |', '|---|---|---|---|---|');
  for (const [t, g] of Object.entries(groups).sort((a, b) => b[1].cost - a[1].cost))
    out.push(`| ${TYPES[t]} | ${pct(g.cost)} | ${tok(g.tokens)} | ${g.list.length} | ${name(g.list[0])} |`);
  out.push('', '**Biggest chats**', '', '| Chat | Type | Share | Main model | Folder | id |', '|---|---|---|---|---|---|');
  for (const c of used.slice(0, 8))
    out.push(`| ${name(c)} | ${TYPES[c.type]} | ${pct(c.cost)} | ${top(c.models)} | ${path.basename(c.cwd.replace(/\\/g, '/')) || '-'} | ${c.id.slice(0, 8)} |`);
  out.push('', '**Models:** ' + Object.entries(models).sort((a, b) => b[1] - a[1]).map(([m, v]) => `${m} ${pct(v)}`).join(', '));
  const lim = readJson(path.join(DATA, 'limits.json')), l = [];
  for (const [k, n] of [['five_hour', '5-hour'], ['seven_day', 'weekly']]) if (lim[k] && lim[k].resets_at * 1000 > Date.now()) l.push(`${n} ${Math.round(lim[k].used_percentage)}% used`);
  if (l.length) out.push('', `**Limits (last seen in the terminal):** ${l.join(', ')}`);

  const big = x => /Opus|Fable|Mythos/.test(top(x.models));
  const easy = used.filter(c => big(c) && (c.type === 'chat' || c.type === 'writing')), easyCost = easy.reduce((s, c) => s + c.cost, 0);
  let tip = 'Start a new chat for each new topic. Long chats use more with every message.';
  if (easyCost / total > .1) tip = `${easy.length} question or writing chats used a top model (${pct(easyCost)} of your use). Try Sonnet for those.`;
  else if (used[0].cost / total > .3 && used[0].prompts > 10) tip = `One chat took ${pct(used[0].cost)} of your use, over ${used[0].prompts} messages. Split long work into new chats.`;
  else if (used.filter(big).length / used.length > .8) tip = 'Most of your chats used a top model. Try Sonnet on your next ordinary task and compare the result.';
  out.push('', `**Tip:** ${tip}`);
}
out.push('', '_Estimates from the logs on this computer, weighed by each model\'s API price. Not your bill or your exact limit. Normal chat is not included._');
console.log(out.join('\n'));
