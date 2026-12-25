const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags,
} = require('discord.js');
const store = require('../store');
const { COLOR } = require('../env');
const { baseEmbed, getTextChannel } = require('../util');

const ephemeral = { flags: MessageFlags.Ephemeral };
const captchas = new Map(); // `${guildId}:${userId}` -> { answer, expires }

async function sendPanel(guild) {
  const cfg = store.get(guild.id).verify;
  const channel = getTextChannel(guild, cfg.channelId);
  if (!channel) throw new Error('Bitte zuerst einen Verifizierungs-Kanal auswaehlen und speichern.');
  if (!guild.roles.cache.has(cfg.roleId)) throw new Error('Bitte zuerst eine Verifiziert-Rolle auswaehlen und speichern.');

  const embed = baseEmbed(COLOR)
    .setTitle((cfg.title || 'Verifizierung').slice(0, 256))
    .setDescription((cfg.description || 'Klicke auf den Button, um dich zu verifizieren.').slice(0, 4000))
    .setFooter({ text: `${guild.name} - QuantomBot` });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('qv:verify').setLabel((cfg.buttonLabel || 'Verifizieren').slice(0, 80)).setStyle(ButtonStyle.Success)
  );
  await channel.send({ embeds: [embed], components: [row] });
}

async function grant(interaction, cfg) {
  const { guild, member } = interaction;
  const role = guild.roles.cache.get(cfg.roleId);
  const me = guild.members.me;
  if (!role || role.position >= me.roles.highest.position) {
    return interaction.reply({ content: 'Die Verifizierung ist falsch eingerichtet. Bitte melde dich beim Team.', ...ephemeral });
  }
  await member.roles.add(role, 'QuantomBot Verifizierung');
  const remove = guild.roles.cache.get(cfg.removeRoleId);
  if (remove && member.roles.cache.has(remove.id) && remove.position < me.roles.highest.position) {
    await member.roles.remove(remove, 'QuantomBot Verifizierung').catch(() => {});
  }
  store.bump(guild.id, 'verified');
  return interaction.reply({ content: 'Du bist jetzt verifiziert. Viel Spass auf dem Server.', ...ephemeral });
}

async function handleInteraction(interaction) {
  if (!interaction.inGuild()) return false;
  const cfg = store.get(interaction.guild.id).verify;

  if (interaction.isButton() && interaction.customId === 'qv:verify') {
    if (!cfg.enabled) return interaction.reply({ content: 'Die Verifizierung ist derzeit deaktiviert.', ...ephemeral }), true;
    if (interaction.member.roles.cache.has(cfg.roleId)) {
      return interaction.reply({ content: 'Du bist bereits verifiziert.', ...ephemeral }), true;
    }
    if (!cfg.captcha) return grant(interaction, cfg), true;

    const a = 2 + Math.floor(Math.random() * 9);
    const b = 2 + Math.floor(Math.random() * 9);
    captchas.set(`${interaction.guild.id}:${interaction.user.id}`, { answer: a + b, expires: Date.now() + 5 * 60000 });
    const modal = new ModalBuilder()
      .setCustomId('qv:captcha')
      .setTitle('Verifizierung')
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId('answer').setLabel(`Wie viel ist ${a} + ${b}?`).setStyle(TextInputStyle.Short).setMaxLength(3).setRequired(true)
        )
      );
    await interaction.showModal(modal);
    return true;
  }

  if (interaction.isModalSubmit() && interaction.customId === 'qv:captcha') {
    const key = `${interaction.guild.id}:${interaction.user.id}`;
    const entry = captchas.get(key);
    captchas.delete(key);
    const given = parseInt(interaction.fields.getTextInputValue('answer'), 10);
    if (!entry || entry.expires < Date.now() || given !== entry.answer) {
      await interaction.reply({ content: 'Falsche Antwort. Klicke erneut auf den Button, um es nochmal zu versuchen.', ...ephemeral });
      return true;
    }
    await grant(interaction, cfg);
    return true;
  }
  return false;
}

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of captchas) if (v.expires < now) captchas.delete(k);
}, 60000).unref();

module.exports = { sendPanel, handleInteraction };
