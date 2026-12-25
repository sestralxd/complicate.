// Erinnerungen: /remind minuten text
const store = require('../store');
const { baseEmbed, getTextChannel } = require('../util');
const { COLOR } = require('../env');

function add(guildId, userId, channelId, minutes, text) {
  const data = store.get(guildId);
  const mine = data.reminderData.filter((r) => r.userId === userId);
  if (mine.length >= Math.max(1, data.reminders.maxPerUser)) throw new Error(`Du hast schon ${mine.length} offene Erinnerungen.`);
  const r = { id: Math.random().toString(36).slice(2, 8), userId, channelId, text: String(text).slice(0, 500), at: Date.now() + minutes * 60000, created: Date.now() };
  data.reminderData.push(r);
  store.save();
  return r;
}
function listFor(guildId, userId) {
  return store.get(guildId).reminderData.filter((r) => !userId || r.userId === userId).sort((a, b) => a.at - b.at);
}
function remove(guildId, id, userId) {
  const data = store.get(guildId);
  const before = data.reminderData.length;
  data.reminderData = data.reminderData.filter((r) => !(r.id === id && (!userId || r.userId === userId)));
  store.save();
  return before !== data.reminderData.length;
}

function startTimer(client) {
  setInterval(async () => {
    const now = Date.now();
    for (const guild of client.guilds.cache.values()) {
      const data = store.get(guild.id);
      const due = data.reminderData.filter((r) => r.at <= now);
      if (!due.length) continue;
      data.reminderData = data.reminderData.filter((r) => r.at > now);
      store.save();
      for (const r of due) {
        const embed = baseEmbed(COLOR).setTitle('Erinnerung').setDescription(r.text).setFooter({ text: 'Gesetzt' }).setTimestamp(r.created);
        const ch = getTextChannel(guild, r.channelId);
        const sent = ch ? await ch.send({ content: `<@${r.userId}>`, embeds: [embed], allowedMentions: { users: [r.userId] } }).catch(() => null) : null;
        if (!sent) {
          const user = await client.users.fetch(r.userId).catch(() => null);
          if (user) await user.send({ embeds: [embed] }).catch(() => {});
        }
      }
    }
  }, 20000).unref();
}

module.exports = { add, listFor, remove, startTimer };
