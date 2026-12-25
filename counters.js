// Statistik-Kanaele: Kanalnamen zeigen Zahlen (Mitglieder, Bots, Boosts ...)
const store = require('../store');

const TYPES = {
  members: (g) => g.memberCount,
  humans: (g) => g.members.cache.filter((m) => !m.user.bot).size,
  bots: (g) => g.members.cache.filter((m) => m.user.bot).size,
  boosts: (g) => g.premiumSubscriptionCount || 0,
  channels: (g) => g.channels.cache.size,
  roles: (g) => g.roles.cache.size - 1,
};

async function updateGuild(guild) {
  const cfg = store.get(guild.id).counters;
  if (!cfg.enabled || !cfg.items.length) return;
  const needsMembers = cfg.items.some((i) => i.type === 'humans' || i.type === 'bots');
  if (needsMembers && guild.members.cache.size < guild.memberCount && guild.memberCount <= 20000) await guild.members.fetch().catch(() => {});
  for (const item of cfg.items) {
    const ch = guild.channels.cache.get(item.channelId);
    const fn = TYPES[item.type];
    if (!ch || !fn) continue;
    const name = String(item.format || '{count}').replaceAll('{count}', Number(fn(guild)).toLocaleString('de-DE')).slice(0, 100);
    if (name && ch.name !== name) await ch.setName(name, 'QuantomBot Statistik-Kanal').catch((e) => console.warn('[Counter]', e.message));
  }
}

function startTimer(client) {
  // Discord erlaubt 2 Umbenennungen pro Kanal in 10 Minuten
  const run = () => { for (const g of client.guilds.cache.values()) updateGuild(g).catch(() => {}); };
  setTimeout(run, 15000).unref();
  setInterval(run, 10 * 60 * 1000).unref();
}

module.exports = { startTimer, updateGuild, TYPES };
