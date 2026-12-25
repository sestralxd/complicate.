// Geburtstage: /birthday setzen, Gratulation zur eingestellten Stunde, optional Geburtstags-Rolle fuer einen Tag
const store = require('../store');
const { baseEmbed, getTextChannel } = require('../util');
const { COLOR } = require('../env');

const MONTHS = ['Januar', 'Februar', 'Maerz', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function set(guildId, userId, day, month) {
  if (!(month >= 1 && month <= 12) || !(day >= 1 && day <= DAYS[month - 1])) throw new Error('Dieses Datum gibt es nicht.');
  const data = store.get(guildId);
  data.birthdayData[userId] = { d: day, m: month, last: (data.birthdayData[userId] || {}).last || '' };
  store.save();
}
function remove(guildId, userId) {
  delete store.get(guildId).birthdayData[userId];
  store.save();
}
function label(b) {
  return `${b.d}. ${MONTHS[b.m - 1]}`;
}
function upcoming(guildId, limit = 50) {
  const now = new Date();
  const y = now.getFullYear();
  const startToday = new Date(y, now.getMonth(), now.getDate()).getTime();
  return Object.entries(store.get(guildId).birthdayData)
    .map(([userId, b]) => {
      let next = new Date(y, b.m - 1, b.d).getTime();
      if (next < startToday) next = new Date(y + 1, b.m - 1, b.d).getTime();
      return { userId, day: b.d, month: b.m, label: label(b), inDays: Math.round((next - startToday) / 86400000) };
    })
    .sort((a, b) => a.inDays - b.inDays)
    .slice(0, limit);
}

async function check(guild) {
  const data = store.get(guild.id);
  const cfg = data.birthdays;
  if (!cfg.enabled) return;
  const now = new Date();
  const key = store.dayKey(now);
  const d = now.getDate(), m = now.getMonth() + 1;
  const isLeapFallback = d === 28 && m === 2 && new Date(now.getFullYear(), 1, 29).getMonth() !== 1;
  for (const [userId, b] of Object.entries(data.birthdayData)) {
    const isToday = (b.d === d && b.m === m) || (isLeapFallback && b.d === 29 && b.m === 2);
    const member = guild.members.cache.get(userId);
    if (cfg.roleId && member && !isToday && member.roles.cache.has(cfg.roleId)) await member.roles.remove(cfg.roleId, 'Geburtstag vorbei').catch(() => {});
    if (!isToday || b.last === key || now.getHours() < Math.min(23, cfg.hour)) continue;
    b.last = key;
    store.save();
    const m2 = member || (await guild.members.fetch(userId).catch(() => null));
    if (!m2) continue;
    const ch = getTextChannel(guild, cfg.channelId);
    const text = String(cfg.message).replaceAll('{user}', `<@${userId}>`).replaceAll('{username}', m2.user.username).replaceAll('{server}', guild.name);
    if (ch) await ch.send({ content: `<@${userId}>`, embeds: [baseEmbed(COLOR).setTitle('Geburtstag').setDescription(text.slice(0, 4000)).setThumbnail(m2.user.displayAvatarURL({ size: 128 }))] }).catch(() => {});
    if (cfg.roleId) await m2.roles.add(cfg.roleId, 'Geburtstag').catch(() => {});
  }
}

function startTimer(client) {
  const run = () => { for (const g of client.guilds.cache.values()) check(g).catch((e) => console.warn('[Geburtstag]', e.message)); };
  setTimeout(run, 20000).unref();
  setInterval(run, 5 * 60 * 1000).unref();
}

module.exports = { set, remove, upcoming, label, startTimer, MONTHS };
