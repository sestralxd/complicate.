// Server-Logs: Nachrichten, Mitglieder, Rollen, Kanaele, Banns, Sprachkanaele
const { Events, AuditLogEvent } = require('discord.js');
const store = require('../store');
const { COLOR, COLOR_DANGER, COLOR_SUCCESS } = require('../env');
const { baseEmbed, getTextChannel } = require('../util');

const GREY = 0x71717a;
const clip = (text, n = 1000) => {
  const t = String(text || '').replace(/`/g, "'");
  return t ? (t.length > n ? t.slice(0, n) + ' ...' : t) : '-';
};

async function send(guild, key, embed) {
  if (!guild) return;
  const cfg = store.get(guild.id).logs;
  if (!cfg[key]) return;
  const channel = getTextChannel(guild, cfg.channelId);
  if (!channel) return;
  await channel.send({ embeds: [embed.setFooter({ text: 'QuantomBot Logs' })] }).catch(() => {});
}

function register(client) {
  client.on(Events.MessageDelete, (message) => {
    if (!message.guild || message.partial || !message.author || message.author.bot) return;
    const embed = baseEmbed(COLOR_DANGER)
      .setTitle('Nachricht geloescht')
      .addFields(
        { name: 'Autor', value: `${message.author.tag} (${message.author.id})`, inline: true },
        { name: 'Kanal', value: `<#${message.channel.id}>`, inline: true },
        { name: 'Inhalt', value: clip(message.content) }
      );
    if (message.attachments.size) embed.addFields({ name: 'Anhaenge', value: clip(message.attachments.map((a) => a.name).join(', '), 500) });
    send(message.guild, 'messageDelete', embed);
  });

  client.on(Events.MessageBulkDelete, (messages, channel) => {
    send(channel.guild, 'messageDelete', baseEmbed(COLOR_DANGER).setTitle('Mehrere Nachrichten geloescht').addFields(
      { name: 'Kanal', value: `<#${channel.id}>`, inline: true },
      { name: 'Anzahl', value: String(messages.size), inline: true }
    ));
  });

  client.on(Events.MessageUpdate, (oldMsg, newMsg) => {
    if (!newMsg.guild || oldMsg.partial || !newMsg.author || newMsg.author.bot || oldMsg.content === newMsg.content) return;
    send(newMsg.guild, 'messageEdit', baseEmbed(COLOR).setTitle('Nachricht bearbeitet').setURL(newMsg.url).addFields(
      { name: 'Autor', value: `${newMsg.author.tag} (${newMsg.author.id})`, inline: true },
      { name: 'Kanal', value: `<#${newMsg.channel.id}>`, inline: true },
      { name: 'Vorher', value: clip(oldMsg.content, 500) },
      { name: 'Nachher', value: clip(newMsg.content, 500) }
    ));
  });

  client.on(Events.GuildMemberAdd, (member) => {
    const age = Math.floor((Date.now() - member.user.createdTimestamp) / 86400000);
    send(member.guild, 'memberJoin', baseEmbed(COLOR_SUCCESS).setTitle('Mitglied beigetreten').setThumbnail(member.user.displayAvatarURL()).addFields(
      { name: 'Nutzer', value: `${member.user.tag} (${member.id})`, inline: true },
      { name: 'Account-Alter', value: `${age} Tage`, inline: true },
      { name: 'Mitglieder', value: String(member.guild.memberCount), inline: true }
    ));
  });

  client.on(Events.GuildMemberRemove, (member) => {
    const roles = member.roles ? member.roles.cache.filter((r) => r.id !== member.guild.id).map((r) => r.name).join(', ') : '';
    send(member.guild, 'memberLeave', baseEmbed(GREY).setTitle('Mitglied hat den Server verlassen').addFields(
      { name: 'Nutzer', value: `${member.user ? member.user.tag : 'Unbekannt'} (${member.id})`, inline: true },
      { name: 'Rollen', value: clip(roles, 500) }
    ));
  });

  client.on(Events.GuildMemberUpdate, (oldM, newM) => {
    if (oldM.partial) return;
    const added = newM.roles.cache.filter((r) => !oldM.roles.cache.has(r.id));
    const removed = oldM.roles.cache.filter((r) => !newM.roles.cache.has(r.id));
    if (added.size || removed.size) {
      const embed = baseEmbed(COLOR).setTitle('Rollen geaendert').addFields({ name: 'Nutzer', value: `${newM.user.tag} (${newM.id})` });
      if (added.size) embed.addFields({ name: 'Hinzugefuegt', value: added.map((r) => `<@&${r.id}>`).join(' '), inline: true });
      if (removed.size) embed.addFields({ name: 'Entfernt', value: removed.map((r) => `<@&${r.id}>`).join(' '), inline: true });
      send(newM.guild, 'memberRoles', embed);
    }
    if (oldM.nickname !== newM.nickname) {
      send(newM.guild, 'nicknames', baseEmbed(COLOR).setTitle('Nickname geaendert').addFields(
        { name: 'Nutzer', value: `${newM.user.tag} (${newM.id})` },
        { name: 'Vorher', value: clip(oldM.nickname || oldM.user.username, 100), inline: true },
        { name: 'Nachher', value: clip(newM.nickname || newM.user.username, 100), inline: true }
      ));
    }
  });

  client.on(Events.ChannelCreate, (ch) => {
    if (!ch.guild) return;
    send(ch.guild, 'channels', baseEmbed(COLOR_SUCCESS).setTitle('Kanal erstellt').addFields({ name: 'Kanal', value: `${ch.name} (<#${ch.id}>)` }));
  });
  client.on(Events.ChannelDelete, (ch) => {
    if (!ch.guild) return;
    send(ch.guild, 'channels', baseEmbed(COLOR_DANGER).setTitle('Kanal geloescht').addFields({ name: 'Kanal', value: ch.name }));
  });
  client.on(Events.ChannelUpdate, (oldCh, newCh) => {
    if (!newCh.guild || oldCh.name === newCh.name) return;
    send(newCh.guild, 'channels', baseEmbed(COLOR).setTitle('Kanal umbenannt').addFields(
      { name: 'Vorher', value: oldCh.name, inline: true },
      { name: 'Nachher', value: `${newCh.name} (<#${newCh.id}>)`, inline: true }
    ));
  });

  client.on(Events.GuildRoleCreate, (role) => {
    send(role.guild, 'roles', baseEmbed(COLOR_SUCCESS).setTitle('Rolle erstellt').addFields({ name: 'Rolle', value: `${role.name} (${role.id})` }));
  });
  client.on(Events.GuildRoleDelete, (role) => {
    send(role.guild, 'roles', baseEmbed(COLOR_DANGER).setTitle('Rolle geloescht').addFields({ name: 'Rolle', value: `${role.name} (${role.id})` }));
  });
  client.on(Events.GuildRoleUpdate, (oldR, newR) => {
    const changes = [];
    if (oldR.name !== newR.name) changes.push(`Name: ${oldR.name} -> ${newR.name}`);
    if (oldR.hexColor !== newR.hexColor) changes.push(`Farbe: ${oldR.hexColor} -> ${newR.hexColor}`);
    if (oldR.permissions.bitfield !== newR.permissions.bitfield) changes.push('Berechtigungen geaendert');
    if (!changes.length) return;
    send(newR.guild, 'roles', baseEmbed(COLOR).setTitle('Rolle geaendert').addFields(
      { name: 'Rolle', value: `<@&${newR.id}>` },
      { name: 'Aenderungen', value: changes.join('\n') }
    ));
  });

  client.on(Events.GuildBanAdd, async (ban) => {
    let by = '-';
    let reason = ban.reason || '-';
    const logs = await ban.guild.fetchAuditLogs({ type: AuditLogEvent.MemberBanAdd, limit: 3 }).catch(() => null);
    const entry = logs && logs.entries.find((e) => e.target && e.target.id === ban.user.id);
    if (entry) {
      by = entry.executor ? entry.executor.tag : '-';
      reason = entry.reason || reason;
    }
    send(ban.guild, 'bans', baseEmbed(COLOR_DANGER).setTitle('Nutzer gebannt').addFields(
      { name: 'Nutzer', value: `${ban.user.tag} (${ban.user.id})`, inline: true },
      { name: 'Von', value: by, inline: true },
      { name: 'Grund', value: clip(reason, 500) }
    ));
  });
  client.on(Events.GuildBanRemove, (ban) => {
    send(ban.guild, 'bans', baseEmbed(COLOR_SUCCESS).setTitle('Bann aufgehoben').addFields({ name: 'Nutzer', value: `${ban.user.tag} (${ban.user.id})` }));
  });

  client.on(Events.VoiceStateUpdate, (oldS, newS) => {
    if (oldS.channelId === newS.channelId || !newS.member || newS.member.user.bot) return;
    const user = `${newS.member.user.tag} (${newS.id})`;
    let embed;
    if (!oldS.channelId) embed = baseEmbed(COLOR_SUCCESS).setTitle('Sprachkanal betreten').addFields({ name: 'Nutzer', value: user }, { name: 'Kanal', value: `<#${newS.channelId}>` });
    else if (!newS.channelId) embed = baseEmbed(GREY).setTitle('Sprachkanal verlassen').addFields({ name: 'Nutzer', value: user }, { name: 'Kanal', value: `<#${oldS.channelId}>` });
    else embed = baseEmbed(COLOR).setTitle('Sprachkanal gewechselt').addFields({ name: 'Nutzer', value: user }, { name: 'Von', value: `<#${oldS.channelId}>`, inline: true }, { name: 'Nach', value: `<#${newS.channelId}>`, inline: true });
    send(newS.guild, 'voice', embed);
  });
}

module.exports = { register };
