// Aktivitaets-Check: postet regelmaessig "@everyone still active?" und reagiert mit gruenem Haken.
const store = require('../store');
const { getTextChannel } = require('../util');

const CHECK = '✅'; // gruener Haken

function data(guildId) {
  const d = store.get(guildId);
  if (!d.activityCheckData || typeof d.activityCheckData !== 'object') d.activityCheckData = {};
  return d.activityCheckData;
}

// Wie viele haben beim letzten Check reagiert?
async function lastResult(guild, info) {
  if (!info.lastMessageId || !info.lastChannelId) return null;
  const ch = guild.channels.cache.get(info.lastChannelId);
  if (!ch) return null;
  const msg = await ch.messages.fetch(info.lastMessageId).catch(() => null);
  if (!msg) return null;
  const r = msg.reactions.cache.get(CHECK);
  if (!r) return 0;
  const users = await r.users.fetch().catch(() => null);
  return users ? users.filter((u) => !u.bot).size : Math.max(0, r.count - 1);
}

async function send(guild, manual = false) {
  const cfg = store.get(guild.id).activitycheck;
  const channel = getTextChannel(guild, cfg.channelId);
  if (!channel) {
    if (manual) throw new Error('Bitte zuerst einen Kanal für den Aktivitäts-Check auswählen und speichern.');
    return;
  }
  const info = data(guild.id);
  const prev = await lastResult(guild, info);
  let content = String(cfg.message || '@everyone still active?').slice(0, 1800);
  if (prev !== null) content += `\n-# Beim letzten Check haben ${prev} reagiert.`;
  const msg = await channel.send({ content, allowedMentions: { parse: cfg.pingEveryone ? ['everyone'] : [] } });
  await msg.react(CHECK).catch((e) => console.warn('[Aktivitaets-Check] Reaktion fehlgeschlagen:', e.message));
  info.lastSent = Date.now();
  info.lastMessageId = msg.id;
  info.lastChannelId = channel.id;
  store.save();
  console.log(`[Aktivitaets-Check] ${guild.name}: gesendet in #${channel.name}`);
  return { channelId: channel.id };
}

function startTimer(client) {
  const tick = () => {
    for (const guild of client.guilds.cache.values()) {
      const cfg = store.get(guild.id).activitycheck;
      if (!cfg.enabled || !cfg.channelId) continue;
      const every = Math.max(1, Math.min(24 * 14, Number(cfg.intervalHours) || 24)) * 3600 * 1000;
      const info = data(guild.id);
      if (!info.lastSent || Date.now() - info.lastSent >= every) send(guild).catch((e) => console.warn('[Aktivitaets-Check]', e.message));
    }
  };
  setTimeout(tick, 20000).unref();
  setInterval(tick, 60 * 1000).unref();
}

module.exports = { send, startTimer };
