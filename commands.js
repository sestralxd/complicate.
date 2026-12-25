const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType, MessageFlags, ChannelType } = require('discord.js');
const store = require('../store');
const env = require('../env');
const { baseEmbed, getTextChannel } = require('../util');
const warns = require('./warns');
const levels = require('./levels');
const polls = require('./polls');
const reminders = require('./reminders');
const birthdays = require('./birthdays');
const games = require('./games');
const counting = require('./counting');

const ephemeral = { flags: MessageFlags.Ephemeral };

const DEFINITIONS = [
  new SlashCommandBuilder()
    .setName('clear')
    .setDescription('Loescht Nachrichten in diesem Kanal')
    .addIntegerOption((o) => o.setName('anzahl').setDescription('Anzahl der Nachrichten (1-100)').setRequired(true).setMinValue(1).setMaxValue(100))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kickt ein Mitglied')
    .addUserOption((o) => o.setName('nutzer').setDescription('Mitglied').setRequired(true))
    .addStringOption((o) => o.setName('grund').setDescription('Grund').setMaxLength(400))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),
  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Bannt ein Mitglied')
    .addUserOption((o) => o.setName('nutzer').setDescription('Mitglied').setRequired(true))
    .addStringOption((o) => o.setName('grund').setDescription('Grund').setMaxLength(400))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),
  new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Schaltet ein Mitglied zeitweise stumm')
    .addUserOption((o) => o.setName('nutzer').setDescription('Mitglied').setRequired(true))
    .addIntegerOption((o) => o.setName('minuten').setDescription('Dauer in Minuten').setRequired(true).setMinValue(1).setMaxValue(40320))
    .addStringOption((o) => o.setName('grund').setDescription('Grund').setMaxLength(400))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
  new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('Hebt einen Timeout auf')
    .addUserOption((o) => o.setName('nutzer').setDescription('Mitglied').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
  new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Zeigt Informationen zu einem Nutzer')
    .addUserOption((o) => o.setName('nutzer').setDescription('Nutzer')),
  new SlashCommandBuilder().setName('serverinfo').setDescription('Zeigt Informationen zum Server'),
  new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Verwarnt ein Mitglied')
    .addUserOption((o) => o.setName('nutzer').setDescription('Mitglied').setRequired(true))
    .addStringOption((o) => o.setName('grund').setDescription('Grund').setRequired(true).setMaxLength(400))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
  new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('Zeigt die Verwarnungen eines Mitglieds')
    .addUserOption((o) => o.setName('nutzer').setDescription('Mitglied').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
  new SlashCommandBuilder()
    .setName('clearwarns')
    .setDescription('Loescht alle Verwarnungen eines Mitglieds')
    .addUserOption((o) => o.setName('nutzer').setDescription('Mitglied').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
  new SlashCommandBuilder()
    .setName('rank')
    .setDescription('Zeigt Level und XP')
    .addUserOption((o) => o.setName('nutzer').setDescription('Nutzer')),
  new SlashCommandBuilder().setName('leaderboard').setDescription('Zeigt die Level-Rangliste'),
  new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Erstellt eine Umfrage')
    .addStringOption((o) => o.setName('frage').setDescription('Die Frage').setRequired(true).setMaxLength(300))
    .addStringOption((o) => o.setName('antworten').setDescription('Antworten, getrennt mit ; (2 bis 10)').setRequired(true).setMaxLength(600))
    .addIntegerOption((o) => o.setName('stunden').setDescription('Laufzeit in Stunden (Standard 24)').setMinValue(1).setMaxValue(768))
    .addBooleanOption((o) => o.setName('mehrfach').setDescription('Mehrere Antworten erlauben'))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder()
    .setName('remind')
    .setDescription('Erinnerungen')
    .addSubcommand((s) => s.setName('neu').setDescription('Neue Erinnerung')
      .addIntegerOption((o) => o.setName('minuten').setDescription('In wie vielen Minuten').setRequired(true).setMinValue(1).setMaxValue(525600))
      .addStringOption((o) => o.setName('text').setDescription('Woran erinnert werden soll').setRequired(true).setMaxLength(500)))
    .addSubcommand((s) => s.setName('liste').setDescription('Deine offenen Erinnerungen'))
    .addSubcommand((s) => s.setName('loeschen').setDescription('Erinnerung loeschen').addStringOption((o) => o.setName('id').setDescription('ID aus /remind liste').setRequired(true).setMaxLength(12))),
  new SlashCommandBuilder()
    .setName('birthday')
    .setDescription('Geburtstage')
    .addSubcommand((s) => s.setName('setzen').setDescription('Deinen Geburtstag eintragen')
      .addIntegerOption((o) => o.setName('tag').setDescription('Tag').setRequired(true).setMinValue(1).setMaxValue(31))
      .addIntegerOption((o) => o.setName('monat').setDescription('Monat').setRequired(true).setMinValue(1).setMaxValue(12)))
    .addSubcommand((s) => s.setName('entfernen').setDescription('Deinen Geburtstag entfernen'))
    .addSubcommand((s) => s.setName('liste').setDescription('Die naechsten Geburtstage')),
  ...games.DEFINITIONS,
  ...counting.DEFINITIONS,
].map((c) => c.setContexts(InteractionContextType.Guild).toJSON());

async function register(client) {
  try {
    await client.application.commands.set(DEFINITIONS);
    console.log(`[Befehle] ${DEFINITIONS.length} Slash-Befehle registriert`);
  } catch (err) {
    console.error('[Befehle] Registrierung fehlgeschlagen:', err.message);
  }
}

const ts = (ms) => `<t:${Math.floor(ms / 1000)}:D>`;

function canModerate(executor, target) {
  if (!target) return 'Dieser Nutzer ist nicht auf dem Server.';
  if (target.id === executor.id) return 'Das kannst du nicht bei dir selbst machen.';
  if (target.id === target.guild.ownerId) return 'Der Server-Owner kann nicht moderiert werden.';
  if (executor.id !== executor.guild.ownerId && executor.roles.highest.position <= target.roles.highest.position) {
    return 'Dieses Mitglied hat eine gleich hohe oder hoehere Rolle als du.';
  }
  return null;
}

async function modLog(guild, title, fields) {
  const channel = getTextChannel(guild, store.get(guild.id).security.logChannelId);
  if (!channel) return;
  const embed = baseEmbed(env.COLOR).setTitle(title).addFields(fields).setFooter({ text: 'QuantomBot Moderation' });
  await channel.send({ embeds: [embed] }).catch(() => {});
}

async function handle(interaction) {
  if (!interaction.isChatInputCommand() || !interaction.inGuild()) return false;
  const name = interaction.commandName;
  const { guild, member } = interaction;
  const cfg = store.get(guild.id).commands;

  if (cfg[name] === false) {
    await interaction.reply({ content: 'Dieser Befehl ist auf diesem Server deaktiviert.', ...ephemeral });
    return true;
  }

  const reason = interaction.options.getString('grund') || 'Kein Grund angegeben';
  const done = (text) => interaction.reply({ embeds: [baseEmbed(env.COLOR).setDescription(text)], ...ephemeral });
  const fail = (text) => interaction.reply({ embeds: [baseEmbed(env.COLOR_DANGER).setDescription(text)], ...ephemeral });

  switch (name) {
    case 'clear': {
      const amount = interaction.options.getInteger('anzahl', true);
      const deleted = await interaction.channel.bulkDelete(amount, true).catch(() => null);
      if (!deleted) return fail('Nachrichten konnten nicht geloescht werden.'), true;
      await done(`${deleted.size} Nachricht(en) geloescht. Nachrichten aelter als 14 Tage koennen nicht geloescht werden.`);
      return true;
    }
    case 'kick':
    case 'ban':
    case 'timeout':
    case 'untimeout': {
      const user = interaction.options.getUser('nutzer', true);
      const target = await guild.members.fetch(user.id).catch(() => null);

      if (name === 'ban' && !target) {
        await guild.members.ban(user.id, { reason: `${reason} (von ${interaction.user.tag})` }).then(
          () => done(`${user.tag} wurde gebannt.`),
          () => fail('Bann fehlgeschlagen.')
        );
        return true;
      }

      const problem = canModerate(member, target);
      if (problem) return fail(problem), true;

      try {
        if (name === 'kick') {
          if (!target.kickable) return fail('Ich kann dieses Mitglied nicht kicken. Ist meine Rolle hoch genug?'), true;
          await target.kick(`${reason} (von ${interaction.user.tag})`);
          await done(`${user.tag} wurde gekickt.`);
        } else if (name === 'ban') {
          if (!target.bannable) return fail('Ich kann dieses Mitglied nicht bannen. Ist meine Rolle hoch genug?'), true;
          await target.ban({ reason: `${reason} (von ${interaction.user.tag})` });
          await done(`${user.tag} wurde gebannt.`);
        } else if (name === 'timeout') {
          if (!target.moderatable) return fail('Ich kann diesem Mitglied keinen Timeout geben. Ist meine Rolle hoch genug?'), true;
          const minutes = interaction.options.getInteger('minuten', true);
          await target.timeout(minutes * 60000, `${reason} (von ${interaction.user.tag})`);
          await done(`${user.tag} hat einen Timeout fuer ${minutes} Minute(n).`);
        } else {
          if (!target.moderatable) return fail('Ich kann den Timeout nicht aufheben.'), true;
          await target.timeout(null);
          await done(`Der Timeout von ${user.tag} wurde aufgehoben.`);
        }
      } catch (err) {
        return fail('Aktion fehlgeschlagen: ' + err.message), true;
      }

      const labels = { kick: 'Kick', ban: 'Bann', timeout: 'Timeout', untimeout: 'Timeout aufgehoben' };
      await modLog(guild, `Moderation: ${labels[name]}`, [
        { name: 'Nutzer', value: `${user.tag} (${user.id})`, inline: true },
        { name: 'Moderator', value: `${interaction.user.tag}`, inline: true },
        { name: 'Grund', value: reason },
      ]);
      return true;
    }
    case 'userinfo': {
      const user = interaction.options.getUser('nutzer') || interaction.user;
      const target = await guild.members.fetch(user.id).catch(() => null);
      const embed = baseEmbed(env.COLOR)
        .setTitle(user.tag)
        .setThumbnail(user.displayAvatarURL({ size: 256 }))
        .addFields(
          { name: 'ID', value: user.id, inline: true },
          { name: 'Account erstellt', value: ts(user.createdTimestamp), inline: true },
          { name: 'Beigetreten', value: target ? ts(target.joinedTimestamp) : '-', inline: true },
          {
            name: 'Rollen',
            value: target ? target.roles.cache.filter((r) => r.id !== guild.id).map((r) => `<@&${r.id}>`).slice(0, 20).join(' ') || 'Keine' : '-',
          }
        );
      await interaction.reply({ embeds: [embed] });
      return true;
    }
    case 'serverinfo': {
      const text = guild.channels.cache.filter((c) => c.type === ChannelType.GuildText).size;
      const voice = guild.channels.cache.filter((c) => c.type === ChannelType.GuildVoice).size;
      const embed = baseEmbed(env.COLOR)
        .setTitle(guild.name)
        .setThumbnail(guild.iconURL({ size: 256 }))
        .addFields(
          { name: 'Owner', value: `<@${guild.ownerId}>`, inline: true },
          { name: 'Mitglieder', value: String(guild.memberCount), inline: true },
          { name: 'Erstellt', value: ts(guild.createdTimestamp), inline: true },
          { name: 'Kanaele', value: `${text} Text, ${voice} Sprache`, inline: true },
          { name: 'Rollen', value: String(guild.roles.cache.size - 1), inline: true },
          { name: 'Boosts', value: String(guild.premiumSubscriptionCount || 0), inline: true }
        );
      await interaction.reply({ embeds: [embed] });
      return true;
    }
    case 'warn': {
      const user = interaction.options.getUser('nutzer', true);
      const target = await guild.members.fetch(user.id).catch(() => null);
      const problem = canModerate(member, target);
      if (problem) return fail(problem), true;
      if (user.bot) return fail('Bots koennen nicht verwarnt werden.'), true;
      const result = await warns.add(guild, target, interaction.user, interaction.options.getString('grund', true));
      await interaction.reply({
        embeds: [baseEmbed(env.COLOR_DANGER).setDescription(`${user.tag} wurde verwarnt. Verwarnungen: ${result.count}.` + (result.punishment ? ` Automatische Strafe: ${result.punishment}.` : ''))],
      });
      return true;
    }
    case 'warnings': {
      const user = interaction.options.getUser('nutzer', true);
      const list = warns.list(guild.id, user.id);
      const embed = baseEmbed(env.COLOR).setTitle(`Verwarnungen von ${user.tag}`.slice(0, 256));
      embed.setDescription(
        list.length
          ? list.slice(-15).map((w, i) => `${i + 1}. ${w.reason} - von ${w.modTag || 'Unbekannt'}, ${ts(w.at)}`).join('\n').slice(0, 4000)
          : 'Keine Verwarnungen.'
      );
      await interaction.reply({ embeds: [embed], ...ephemeral });
      return true;
    }
    case 'clearwarns': {
      const user = interaction.options.getUser('nutzer', true);
      warns.clear(guild.id, user.id);
      await done(`Alle Verwarnungen von ${user.tag} wurden geloescht.`);
      return true;
    }
    case 'rank': {
      const user = interaction.options.getUser('nutzer') || interaction.user;
      const r = levels.rankOf(guild, user.id);
      if (!r) return fail(`${user.username} hat noch keine XP gesammelt.`), true;
      const filled = Math.round((r.current / r.needed) * 20);
      const bar = '#'.repeat(filled) + '-'.repeat(20 - filled);
      const embed = baseEmbed(env.COLOR)
        .setTitle(user.username)
        .setThumbnail(user.displayAvatarURL({ size: 128 }))
        .addFields(
          { name: 'Level', value: String(r.level), inline: true },
          { name: 'Rang', value: `${r.rank} von ${r.total}`, inline: true },
          { name: 'Nachrichten', value: String(r.messages), inline: true },
          { name: 'Fortschritt', value: `\`[${bar}]\` ${r.current} / ${r.needed} XP` }
        );
      await interaction.reply({ embeds: [embed] });
      return true;
    }
    case 'leaderboard': {
      const top = levels.leaderboard(guild, 10);
      const embed = baseEmbed(env.COLOR).setTitle(`Rangliste - ${guild.name}`.slice(0, 256));
      embed.setDescription(top.length ? top.map((e) => `${e.rank}. <@${e.userId}> - Level ${e.level} (${e.xp} XP)`).join('\n') : 'Noch keine Eintraege.');
      await interaction.reply({ embeds: [embed], allowedMentions: { parse: [] } });
      return true;
    }
    case 'poll': {
      try {
        const poll = polls.build({ question: interaction.options.getString('frage'), answers: interaction.options.getString('antworten').split(';'), hours: interaction.options.getInteger('stunden') || 24, multi: interaction.options.getBoolean('mehrfach') });
        await interaction.reply({ poll });
      } catch (err) {
        await fail(err.message);
      }
      return true;
    }
    case 'remind': {
      const sub = interaction.options.getSubcommand();
      if (sub === 'neu') {
        try {
          const r = reminders.add(guild.id, member.id, interaction.channelId, interaction.options.getInteger('minuten'), interaction.options.getString('text'));
          await done(`Ich erinnere dich <t:${Math.floor(r.at / 1000)}:R>. ID: \`${r.id}\``);
        } catch (err) {
          await fail(err.message);
        }
      } else if (sub === 'liste') {
        const list = reminders.listFor(guild.id, member.id);
        await done(list.length ? list.map((r) => `\`${r.id}\` <t:${Math.floor(r.at / 1000)}:R> - ${r.text.slice(0, 80)}`).join('\n') : 'Keine offenen Erinnerungen.');
      } else {
        await (reminders.remove(guild.id, interaction.options.getString('id'), member.id) ? done('Erinnerung geloescht.') : fail('Keine Erinnerung mit dieser ID.'));
      }
      return true;
    }
    case 'birthday': {
      const sub = interaction.options.getSubcommand();
      if (sub === 'setzen') {
        try {
          const d = interaction.options.getInteger('tag'), m = interaction.options.getInteger('monat');
          birthdays.set(guild.id, member.id, d, m);
          await done(`Gespeichert: ${d}. ${birthdays.MONTHS[m - 1]}.`);
        } catch (err) {
          await fail(err.message);
        }
      } else if (sub === 'entfernen') {
        birthdays.remove(guild.id, member.id);
        await done('Dein Geburtstag wurde entfernt.');
      } else {
        const list = birthdays.upcoming(guild.id, 10);
        const embed = baseEmbed(env.COLOR).setTitle('Naechste Geburtstage').setDescription(list.length ? list.map((b) => `<@${b.userId}> - ${b.label}${b.inDays === 0 ? ' (heute)' : ` (in ${b.inDays} Tagen)`}`).join('\n') : 'Noch keine Geburtstage eingetragen.');
        await interaction.reply({ embeds: [embed], allowedMentions: { parse: [] } });
      }
      return true;
    }
  }
  return false;
}

module.exports = { register, handle };
