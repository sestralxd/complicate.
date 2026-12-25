// Auto-Moderation: Wortfilter, Grossbuchstaben und Zeichen-Wiederholung
const { PermissionFlagsBits } = require('discord.js');
const store = require('../store');
const security = require('./security');
const warns = require('./warns');

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/0/g, 'o').replace(/@/g, 'a').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/[5$]/g, 's').replace(/7/g, 't');
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findWord(content, words, whole) {
  const text = normalize(content);
  for (const raw of words) {
    const w = normalize(raw).trim();
    if (!w) continue;
    if (whole ? new RegExp(`(^|[^a-z0-9])${escapeRe(w)}($|[^a-z0-9])`).test(text) : text.includes(w)) return raw;
  }
  return null;
}

function capsRatio(content) {
  const letters = content.replace(/<a?:\w+:\d+>|<@[!&]?\d+>|https?:\/\/\S+/g, '').match(/\p{L}/gu) || [];
  if (!letters.length) return { len: 0, ratio: 0 };
  const upper = letters.filter((c) => c !== c.toLowerCase()).length;
  return { len: letters.length, ratio: (upper / letters.length) * 100 };
}

async function handleMessage(message) {
  if (!message.guild || !message.author || message.author.bot || message.system || message.webhookId) return false;
  const data = store.get(message.guild.id);
  const cfg = data.automod;
  if (!cfg.enabled) return false;
  const member = message.member;
  if (!member) return false;
  if (security.isExempt(member, data.security) || member.permissions.has(PermissionFlagsBits.ManageMessages)) return false;
  if (cfg.ignoredChannels.includes(message.channelId)) return false;
  if (cfg.ignoredRoles.some((id) => member.roles.cache.has(id))) return false;

  const content = message.content || '';
  let reason = null;
  const hit = cfg.words.length ? findWord(content, cfg.words, cfg.wholeWords) : null;
  if (hit) reason = 'Gesperrtes Wort';
  if (!reason && cfg.caps.enabled) {
    const c = capsRatio(content);
    if (c.len >= Math.max(1, cfg.caps.minLength) && c.ratio >= Math.min(100, cfg.caps.percent)) reason = 'Zu viele Grossbuchstaben';
  }
  if (!reason && cfg.repeat.enabled) {
    const max = Math.max(3, cfg.repeat.maxRepeat);
    if (new RegExp(`(.)\\1{${max},}`, 'su').test(content)) reason = 'Zeichen-Wiederholung';
  }
  if (!reason) return false;

  await message.delete().catch(() => {});
  const action = ['delete', 'warn', 'timeout'].includes(cfg.action) ? cfg.action : 'delete';
  let extra = '';
  if (action === 'timeout' && member.moderatable && cfg.timeoutMinutes > 0) {
    await member.timeout(Math.min(cfg.timeoutMinutes, 40320) * 60000, `Auto-Moderation: ${reason}`).catch(() => {});
    extra = `Timeout ${cfg.timeoutMinutes} Minuten`;
  } else if (action === 'warn') {
    const me = message.guild.members.me;
    const res = await warns.add(message.guild, member, me ? me.user : message.client.user, `Auto-Moderation: ${reason}`).catch(() => null);
    extra = 'Verwarnung' + (res ? ` (${res})` : '');
  }
  if (cfg.notify) {
    message.channel
      .send({ content: `<@${member.id}> deine Nachricht wurde entfernt: ${reason}.`, allowedMentions: { users: [member.id] } })
      .then((m) => setTimeout(() => m.delete().catch(() => {}), 6000))
      .catch(() => {});
  }
  await security.log(message.guild, 'Auto-Moderation', [
    { name: 'Nutzer', value: `<@${member.id}> (${member.user.tag})`, inline: true },
    { name: 'Kanal', value: `<#${message.channelId}>`, inline: true },
    { name: 'Grund', value: reason + (hit ? ` (${hit})` : ''), inline: true },
    { name: 'Massnahme', value: extra || 'Nachricht geloescht' },
    { name: 'Nachricht', value: content.slice(0, 900) || '-' },
  ]);
  return true;
}

module.exports = { handleMessage, findWord, capsRatio };
