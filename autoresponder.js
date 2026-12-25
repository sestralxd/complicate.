// Auto-Antworten: reagiert auf Ausloeser-Woerter mit einer festen Antwort
const store = require('../store');
const { baseEmbed, parseColor } = require('../util');
const { COLOR } = require('../env');

const cooldown = new Map();

function matches(content, r) {
  const text = content.toLowerCase().trim();
  const trig = String(r.trigger || '').toLowerCase().trim();
  if (!trig) return false;
  if (r.match === 'exact') return text === trig;
  if (r.match === 'startsWith') return text.startsWith(trig);
  return text.includes(trig);
}

function fill(text, message) {
  return String(text)
    .replaceAll('{user}', `<@${message.author.id}>`)
    .replaceAll('{username}', message.author.username)
    .replaceAll('{server}', message.guild.name)
    .replaceAll('{channel}', `<#${message.channelId}>`)
    .replaceAll('{memberCount}', String(message.guild.memberCount));
}

async function handleMessage(message) {
  if (!message.guild || !message.author || message.author.bot || message.webhookId) return false;
  const cfg = store.get(message.guild.id).autoresponder;
  if (!cfg.enabled || !cfg.responses.length || !message.content) return false;
  const r = cfg.responses.find((x) => matches(message.content, x));
  if (!r || !r.response) return false;
  const key = message.channelId + ':' + r.trigger;
  const now = Date.now();
  if ((cooldown.get(key) || 0) > now) return false;
  cooldown.set(key, now + Math.max(0, cfg.cooldownSeconds) * 1000);
  if (cooldown.size > 2000) for (const [k, v] of cooldown) if (v < now) cooldown.delete(k);
  const text = fill(r.response, message).slice(0, 2000);
  const payload = r.useEmbed ? { embeds: [baseEmbed(parseColor(null, COLOR)).setDescription(text)] } : { content: text };
  payload.allowedMentions = { users: [message.author.id] };
  if (r.reply) await message.reply(payload).catch(() => {});
  else await message.channel.send(payload).catch(() => {});
  return true;
}

module.exports = { handleMessage, matches };
