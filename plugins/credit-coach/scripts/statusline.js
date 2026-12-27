// Prints the 5-hour and weekly limits, and keeps the latest values for the report.
const fs = require('fs'), os = require('os'), path = require('path');
let d = {};
try { d = JSON.parse(fs.readFileSync(0, 'utf8')); } catch {}
const r = d.rate_limits || {}, parts = [d.model && d.model.display_name].filter(Boolean);
for (const [key, name] of [['five_hour', '5-hour'], ['seven_day', 'Weekly']]) {
  const w = r[key];
  if (!w || w.used_percentage == null) continue;
  const when = new Date(w.resets_at * 1000).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  parts.push(`${name}: ${Math.round(w.used_percentage)}% used (resets ${when})`);
}
console.log(parts.join(' | '));
if (r.five_hour || r.seven_day) try {
  const dir = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'credit-coach');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'limits.json'), JSON.stringify({ five_hour: r.five_hour, seven_day: r.seven_day }));
} catch {}
