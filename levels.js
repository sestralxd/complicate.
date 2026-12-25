const store = require('../store');
const { COLOR } = require('../env');
const { baseEmbed, getTextChannel } = require('../util');

const cooldowns = new Map();

// XP, die man fuer den Schritt von Level n auf n+1 braucht
const xpForLevel = (level) => 5 * level * level + 50 * level + 100;

function progress(totalXp) {
  let level = 0;
  let rest = totalXp;
  while (rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level += 1;
  }
  return { level, current: rest, needed: xpForLevel(level) };
}

function fill(text, member, level) {
  return String(text || '')
    .replaceAll('{user}', `<@${member.id}>`)
    .replaceAll('{username}', member.user.username)
    .replaceAll('{level}', String(level))
    .replaceAll('{server}', member.guild.name);
}

async function applyRoles(member, cfg, level) {
  const me = member.guild.members.me;
  const valid = cfg.levelRoles
    .filter((r) => r.roleId && r.level <= level)
    .map((r) => ({ ...r, role: member.guild.roles.cache.get(r.roleId) }))
    .filter((r) => r.role && !r.role.managed && r.role.position < me.roles.highest.position)
    .sort((a, b) => b.level - a.level);
  if (!valid.length) return;

  const keep = cfg.stackRoles ? valid : [valid[0]];
  const add = keep.map((r) => r.role).filter((r) => !member.roles.cache.has(r.id));
  if (add.length) await member.roles.add(add, 'QuantomBot Level-Rolle').catch(() => {});

  if (!cfg.stackRoles) {
    const remove = valid.slice(1).map((r) => r.role).filter((r) => member.roles.cache.has(r.id));
    if (remove.length) await member.roles.remove(remove, 'QuantomBot Level-Rolle').catch(() => {});
  }
}

async function handleMessage(message) {
  if (!message.guild || message.author.bot || message.system || message.webhookId) return;
  const data = store.get(message.guild.id);
  const cfg = data.levels;
  if (!cfg.enabled) return;
  if (cfg.ignoredChannels.includes(message.channel.id)) return;
  const member = message.member;
  if (!member || cfg.ignoredRoles.some((id) => member.roles.cache.has(id))) return;

  const key = `${message.guild.id}:${member.id}`;
  const now = Date.now();
  if (now - (cooldowns.get(key) || 0) < cfg.cooldownSeconds * 1000) return;
  cooldowns.set(key, now);

  const entry = data.levelData[member.id] || { xp: 0, level: 0, messages: 0 };
  const min = Math.min(cfg.xpMin, cfg.xpMax);
  const max = Math.max(cfg.xpMin, cfg.xpMax);
  entry.xp += min + Math.floor(Math.random() * (max - min + 1));
  entry.messages += 1;
  const { level } = progress(entry.xp);
  const leveledUp = level > entry.level;
  entry.level = level;
  data.levelData[member.id] = entry;
  store.save();

  if (!leveledUp) return;
  await applyRoles(member, cfg, level);

  if (cfg.announce) {
    const channel = getTextChannel(message.guild, cfg.announceChannelId) || message.channel;
    const embed = baseEmbed(COLOR).setDescription(fill(cfg.message, member, level).slice(0, 4000));
    await channel.send({ embeds: [embed] }).catch(() => {});
  }
}

function leaderboard(guild, limit = 50) {
  const data = store.get(guild.id).levelData;
  return Object.entries(data)
    .map(([userId, e]) => ({ userId, ...e, ...progress(e.xp) }))
    .sort((a, b) => b.xp - a.xp)
    .slice(0, limit)
    .map((e, i) => {
      const member = guild.members.cache.get(e.userId);
      return {
        rank: i + 1,
        userId: e.userId,
        name: member ? member.displayName : `Unbekannt (${e.userId})`,
        avatar: member ? member.displayAvatarURL({ size: 64 }) : null,
        xp: e.xp,
        level: e.level,
        messages: e.messages,
        current: e.current,
        needed: e.needed,
      };
    });
}

function rankOf(guild, userId) {
  const data = store.get(guild.id).levelData;
  const entry = data[userId];
  if (!entry) return null;
  const sorted = Object.entries(data).sort((a, b) => b[1].xp - a[1].xp);
  return { ...entry, ...progress(entry.xp), rank: sorted.findIndex(([id]) => id === userId) + 1, total: sorted.length };
}

function reset(guildId, userId) {
  const data = store.get(guildId);
  if (userId) delete data.levelData[userId];
  else data.levelData = {};
  store.save();
}

module.exports = { handleMessage, leaderboard, rankOf, reset, progress };
