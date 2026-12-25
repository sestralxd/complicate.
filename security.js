const { PermissionFlagsBits } = require('discord.js');
const store = require('../store');
const { OWNER_IDS, COLOR_DANGER } = require('../env');
const { baseEmbed, getTextChannel } = require('../util');

// Erkennt normale Links, www-Adressen, Discord-Einladungen und nackte Domains
const TLDS = 'com|net|org|de|at|ch|eu|io|gg|xyz|me|co|tv|ru|uk|us|info|biz|app|dev|link|shop|site|online|store|tk|ml|ga|cf|gq|ly|to|cc|fun|club|live|pro|top|icu|vip|gift|gifts|click|nl|fr|it|es|pl|tr|cn|in|be|cz|sh|ai|so|ws|lol|page|bio|lnk';
const LINK_RE = new RegExp(
  '(?:https?:\\/\\/|www\\.)[^\\s<>]+' +
    '|(?:discord(?:app)?\\.(?:gg|com\\/invite|me)|dsc\\.gg|discord\\.io)\\/[^\\s<>]+' +
    `|\\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\\.[a-z0-9-]+)*\\.(?:${TLDS})\\b(?:\\/[^\\s<>]*)?`,
  'gi'
);

const spamTracker = new Map();
const joinTracker = new Map();
const raidNotice = new Map();

function extractLinks(text) {
  return String(text || '').match(LINK_RE) || [];
}

function hostOf(value) {
  return String(value)
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split(/[/?#:\s]/)[0];
}

function isAllowedLink(link, allowedDomains) {
  const host = hostOf(link);
  return allowedDomains.some((entry) => {
    const domain = hostOf(entry);
    return domain && (host === domain || host.endsWith('.' + domain));
  });
}

function isExempt(member, cfg) {
  if (!member) return false;
  if (OWNER_IDS.includes(member.id)) return true;
  if (member.guild.ownerId === member.id) return true;
  return cfg.founderRoles.some((id) => member.roles.cache.has(id));
}

async function log(guild, title, fields, color = COLOR_DANGER) {
  store.bump(guild.id, 'securityActions');
  const cfg = store.get(guild.id).security;
  const channel = getTextChannel(guild, cfg.logChannelId);
  if (!channel) return;
  const embed = baseEmbed(color)
    .setTitle(title)
    .addFields(fields.map((f) => ({ name: f.name, value: String(f.value || '-').slice(0, 1024), inline: !!f.inline })))
    .setFooter({ text: 'QuantomBot Security' });
  await channel.send({ embeds: [embed] }).catch(() => {});
}

function warn(channel, user, text) {
  channel
    .send({ content: `<@${user.id}> ${text}`, allowedMentions: { users: [user.id] } })
    .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 6000))
    .catch(() => {});
}

async function timeout(member, minutes, reason) {
  if (!member || minutes <= 0 || !member.moderatable) return false;
  return member
    .timeout(Math.min(minutes, 40320) * 60 * 1000, reason)
    .then(() => true)
    .catch(() => false);
}

async function handleMessage(message, isEdit = false) {
  if (!message.guild || !message.author || message.author.bot || message.system || message.webhookId) return false;

  const cfg = store.get(message.guild.id).security;
  const member = message.member || (await message.guild.members.fetch(message.author.id).catch(() => null));
  if (isExempt(member, cfg)) return false;

  const content = message.content || '';
  const user = message.author;

  // Anti-Link
  if (cfg.antiLink.enabled) {
    const links = extractLinks(content).filter((l) => !isAllowedLink(l, cfg.antiLink.allowedDomains));
    if (links.length) {
      await message.delete().catch(() => {});
      const timedOut = await timeout(member, cfg.antiLink.timeoutMinutes, 'Anti-Link: Link gesendet');
      if (cfg.antiLink.warn) warn(message.channel, user, 'Links sind auf diesem Server nicht erlaubt.');
      await log(message.guild, 'Link entfernt', [
        { name: 'Nutzer', value: `${user.tag} (${user.id})`, inline: true },
        { name: 'Kanal', value: `<#${message.channel.id}>`, inline: true },
        { name: 'Massnahme', value: timedOut ? `Geloescht, Timeout ${cfg.antiLink.timeoutMinutes} Min.` : 'Geloescht', inline: true },
        { name: 'Inhalt', value: '```' + content.replace(/`/g, "'").slice(0, 900) + '```' },
      ]);
      return true;
    }
  }

  // Anti-Mention
  if (cfg.antiMention.enabled) {
    const mentions = message.mentions.users.size + message.mentions.roles.size + (message.mentions.everyone ? 1 : 0);
    if (mentions >= Math.max(1, cfg.antiMention.maxMentions)) {
      await message.delete().catch(() => {});
      const timedOut = await timeout(member, cfg.antiMention.timeoutMinutes, 'Anti-Mention: Massen-Erwaehnung');
      warn(message.channel, user, 'Bitte erwaehne nicht so viele Nutzer oder Rollen auf einmal.');
      await log(message.guild, 'Massen-Erwaehnung', [
        { name: 'Nutzer', value: `${user.tag} (${user.id})`, inline: true },
        { name: 'Kanal', value: `<#${message.channel.id}>`, inline: true },
        { name: 'Erwaehnungen', value: String(mentions), inline: true },
        { name: 'Massnahme', value: timedOut ? `Geloescht, Timeout ${cfg.antiMention.timeoutMinutes} Min.` : 'Geloescht' },
      ]);
      return true;
    }
  }

  // Anti-Spam (nur neue Nachrichten zaehlen)
  if (cfg.antiSpam.enabled && !isEdit) {
    const key = `${message.guild.id}:${user.id}`;
    const now = Date.now();
    const windowMs = Math.max(1, cfg.antiSpam.intervalSeconds) * 1000;
    const entries = (spamTracker.get(key) || []).filter((e) => now - e.t < windowMs);
    entries.push({ t: now, id: message.id, channel: message.channel });
    spamTracker.set(key, entries);

    if (entries.length >= Math.max(2, cfg.antiSpam.maxMessages)) {
      spamTracker.delete(key);
      const byChannel = new Map();
      for (const e of entries) {
        if (!byChannel.has(e.channel.id)) byChannel.set(e.channel.id, { channel: e.channel, ids: [] });
        byChannel.get(e.channel.id).ids.push(e.id);
      }
      for (const { channel, ids } of byChannel.values()) {
        if (channel.bulkDelete) await channel.bulkDelete(ids, true).catch(() => {});
      }
      const timedOut = await timeout(member, cfg.antiSpam.timeoutMinutes, 'Anti-Spam: zu viele Nachrichten');
      warn(message.channel, user, 'Bitte spamme nicht.');
      await log(message.guild, 'Spam erkannt', [
        { name: 'Nutzer', value: `${user.tag} (${user.id})`, inline: true },
        { name: 'Kanal', value: `<#${message.channel.id}>`, inline: true },
        { name: 'Nachrichten', value: `${entries.length} in ${cfg.antiSpam.intervalSeconds} Sek.`, inline: true },
        { name: 'Massnahme', value: timedOut ? `Geloescht, Timeout ${cfg.antiSpam.timeoutMinutes} Min.` : 'Geloescht' },
      ]);
      return true;
    }
  }

  return false;
}

async function punish(member, action, reason) {
  const me = member.guild.members.me;
  try {
    if (action === 'ban' && me.permissions.has(PermissionFlagsBits.BanMembers) && member.bannable) {
      await member.ban({ reason });
      return 'Gebannt';
    }
    if (action === 'timeout' && member.moderatable) {
      await member.timeout(60 * 60 * 1000, reason);
      return 'Timeout 60 Min.';
    }
    if (member.kickable) {
      await member.kick(reason);
      return 'Gekickt';
    }
  } catch (err) {
    console.warn('[Security] Massnahme fehlgeschlagen:', err.message);
  }
  return 'Keine Berechtigung';
}

// Gibt true zurueck, wenn das Mitglied entfernt wurde
async function handleJoin(member) {
  if (member.user.bot) return false;
  const cfg = store.get(member.guild.id).security;
  if (isExempt(member, cfg)) return false;

  if (cfg.accountAge.enabled) {
    const ageDays = (Date.now() - member.user.createdTimestamp) / 86400000;
    if (ageDays < cfg.accountAge.minDays) {
      const result = await punish(member, cfg.accountAge.action, `Account juenger als ${cfg.accountAge.minDays} Tage`);
      await log(member.guild, 'Neuer Account blockiert', [
        { name: 'Nutzer', value: `${member.user.tag} (${member.id})`, inline: true },
        { name: 'Account-Alter', value: `${ageDays.toFixed(1)} Tage`, inline: true },
        { name: 'Massnahme', value: result, inline: true },
      ]);
      return result !== 'Keine Berechtigung' && result !== 'Timeout 60 Min.';
    }
  }

  if (cfg.antiRaid.enabled) {
    const gid = member.guild.id;
    const now = Date.now();
    const windowMs = Math.max(1, cfg.antiRaid.intervalSeconds) * 1000;
    const joins = (joinTracker.get(gid) || []).filter((t) => now - t < windowMs);
    joins.push(now);
    joinTracker.set(gid, joins);

    if (joins.length > Math.max(2, cfg.antiRaid.joinThreshold)) {
      const result = await punish(member, cfg.antiRaid.action, 'Anti-Raid: zu viele Beitritte');
      const last = raidNotice.get(gid) || 0;
      if (now - last > 60000) {
        raidNotice.set(gid, now);
        await log(member.guild, 'Raid erkannt', [
          { name: 'Beitritte', value: `${joins.length} in ${cfg.antiRaid.intervalSeconds} Sek.`, inline: true },
          { name: 'Massnahme', value: `${result} (neue Mitglieder waehrend des Raids)`, inline: true },
        ]);
      } else {
        store.bump(gid, 'securityActions');
      }
      return result !== 'Keine Berechtigung' && result !== 'Timeout 60 Min.';
    }
  }

  return false;
}

// Speicher regelmaessig aufraeumen
setInterval(() => {
  const now = Date.now();
  for (const [key, entries] of spamTracker) if (!entries.length || now - entries[entries.length - 1].t > 60000) spamTracker.delete(key);
  for (const [key, joins] of joinTracker) if (!joins.length || now - joins[joins.length - 1] > 600000) joinTracker.delete(key);
}, 60000).unref();

module.exports = { handleMessage, handleJoin, extractLinks, isAllowedLink, isExempt, log };
