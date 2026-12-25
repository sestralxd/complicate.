const store = require('../store');
const { COLOR_DANGER } = require('../env');
const { baseEmbed, getTextChannel } = require('../util');

function list(guildId, userId) {
  return store.get(guildId).warnData[userId] || [];
}

async function log(guild, title, fields) {
  const channel = getTextChannel(guild, store.get(guild.id).security.logChannelId);
  if (channel) await channel.send({ embeds: [baseEmbed(COLOR_DANGER).setTitle(title).addFields(fields).setFooter({ text: 'QuantomBot Warns' })] }).catch(() => {});
}

// Gibt die automatische Strafe als Text zurueck (oder null)
async function add(guild, member, moderator, reason) {
  const data = store.get(guild.id);
  const cfg = data.warns;
  const warns = data.warnData[member.id] || [];
  const warn = { id: Math.random().toString(36).slice(2, 8), reason: reason.slice(0, 400), modId: moderator.id, modTag: moderator.tag, at: Date.now() };
  warns.push(warn);
  data.warnData[member.id] = warns;
  store.bump(guild.id, 'warnings');

  const count = warns.length;

  if (cfg.dmUser) {
    await member
      .send({ embeds: [baseEmbed(COLOR_DANGER).setTitle(`Verwarnung auf ${guild.name}`.slice(0, 256)).addFields({ name: 'Grund', value: warn.reason }, { name: 'Verwarnungen', value: String(count) })] })
      .catch(() => {});
  }

  let punishment = null;
  try {
    if (cfg.banAt > 0 && count >= cfg.banAt && member.bannable) {
      await member.ban({ reason: `Automatisch: ${count} Verwarnungen` });
      punishment = 'Gebannt';
    } else if (cfg.kickAt > 0 && count >= cfg.kickAt && member.kickable) {
      await member.kick(`Automatisch: ${count} Verwarnungen`);
      punishment = 'Gekickt';
    } else if (cfg.timeoutAt > 0 && count >= cfg.timeoutAt && member.moderatable) {
      await member.timeout(Math.max(1, cfg.timeoutMinutes) * 60000, `Automatisch: ${count} Verwarnungen`);
      punishment = `Timeout ${cfg.timeoutMinutes} Min.`;
    }
  } catch (err) {
    console.warn('[Warns] Automatische Strafe fehlgeschlagen:', err.message);
  }

  await log(guild, 'Verwarnung', [
    { name: 'Nutzer', value: `${member.user.tag} (${member.id})`, inline: true },
    { name: 'Moderator', value: moderator.tag, inline: true },
    { name: 'Anzahl', value: String(count), inline: true },
    { name: 'Grund', value: warn.reason },
    ...(punishment ? [{ name: 'Automatische Strafe', value: punishment }] : []),
  ]);

  return { count, punishment };
}

function remove(guildId, userId, warnId) {
  const data = store.get(guildId);
  const warns = data.warnData[userId] || [];
  data.warnData[userId] = warns.filter((w) => w.id !== warnId);
  if (!data.warnData[userId].length) delete data.warnData[userId];
  store.save();
}

function clear(guildId, userId) {
  delete store.get(guildId).warnData[userId];
  store.save();
}

function overview(guild) {
  const data = store.get(guild.id).warnData;
  return Object.entries(data)
    .map(([userId, warns]) => {
      const member = guild.members.cache.get(userId);
      return {
        userId,
        name: member ? member.displayName : `Unbekannt (${userId})`,
        avatar: member ? member.displayAvatarURL({ size: 64 }) : null,
        warns: [...warns].sort((a, b) => b.at - a.at),
      };
    })
    .sort((a, b) => b.warns.length - a.warns.length);
}

module.exports = { list, add, remove, clear, overview };
