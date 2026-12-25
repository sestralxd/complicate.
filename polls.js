// Umfragen mit den eingebauten Discord-Umfragen
const { getTextChannel } = require('../util');

function build(input) {
  const question = String(input.question || '').trim().slice(0, 300);
  if (!question) throw new Error('Bitte eine Frage angeben.');
  const answers = (Array.isArray(input.answers) ? input.answers : String(input.answers || '').split(/\n|;/))
    .map((a) => String(a).trim().slice(0, 55)).filter(Boolean).slice(0, 10);
  if (answers.length < 2) throw new Error('Mindestens zwei Antworten angeben.');
  const hours = Math.max(1, Math.min(768, Math.floor(Number(input.hours) || 24)));
  return { question: { text: question }, answers: answers.map((text) => ({ text })), duration: hours, allowMultiselect: !!input.multi };
}

async function send(guild, input) {
  const ch = getTextChannel(guild, input.channelId);
  if (!ch) throw new Error('Bitte einen Kanal auswaehlen.');
  const poll = build(input);
  const msg = await ch.send({ poll });
  return { id: msg.id, url: msg.url };
}

module.exports = { build, send };
