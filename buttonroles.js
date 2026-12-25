const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const store = require('../store');
const { COLOR } = require('../env');
const { baseEmbed, getTextChannel } = require('../util');

const ephemeral = { flags: MessageFlags.Ephemeral };

function buildRows(guild, roleIds) {
  const roles = roleIds.map((id) => guild.roles.cache.get(id)).filter(Boolean).slice(0, 25);
  const rows = [];
  for (let i = 0; i < roles.length; i += 5) {
    rows.push(
      new ActionRowBuilder().addComponents(
        roles.slice(i, i + 5).map((r) => new ButtonBuilder().setCustomId(`qr:${r.id}`).setLabel(r.name.slice(0, 80)).setStyle(ButtonStyle.Secondary))
      )
    );
  }
  return rows;
}

async function sendPanel(guild, panelId) {
  const cfg = store.get(guild.id).buttonroles;
  const panel = cfg.panels.find((p) => p.id === panelId);
  if (!panel) throw new Error('Panel nicht gefunden. Bitte zuerst speichern.');
  const channel = getTextChannel(guild, panel.channelId);
  if (!channel) throw new Error('Bitte fuer dieses Panel einen Kanal auswaehlen und speichern.');
  const rows = buildRows(guild, panel.roles);
  if (!rows.length) throw new Error('Bitte mindestens eine Rolle auswaehlen und speichern.');

  const embed = baseEmbed(COLOR)
    .setTitle((panel.title || 'Rollen').slice(0, 256))
    .setDescription((panel.description || 'Klicke auf einen Button, um die Rolle zu erhalten oder zu entfernen.').slice(0, 4000));

  // Vorhandene Panel-Nachricht aktualisieren, sonst neu senden
  if (panel.messageId) {
    const old = await channel.messages.fetch(panel.messageId).catch(() => null);
    if (old && old.author.id === guild.client.user.id) {
      await old.edit({ embeds: [embed], components: rows });
      return 'aktualisiert';
    }
  }
  const msg = await channel.send({ embeds: [embed], components: rows });
  panel.messageId = msg.id;
  store.save();
  return 'gesendet';
}

async function handleInteraction(interaction) {
  if (!interaction.isButton() || !interaction.inGuild() || !interaction.customId.startsWith('qr:')) return false;
  const roleId = interaction.customId.slice(3);
  const { guild, member } = interaction;
  const cfg = store.get(guild.id).buttonroles;

  // Nur Rollen, die in einem Panel freigegeben sind
  if (!cfg.panels.some((p) => p.roles.includes(roleId))) {
    await interaction.reply({ content: 'Diese Rolle ist nicht mehr verfuegbar.', ...ephemeral });
    return true;
  }
  const role = guild.roles.cache.get(roleId);
  if (!role || role.managed || role.position >= guild.members.me.roles.highest.position) {
    await interaction.reply({ content: 'Diese Rolle kann ich nicht vergeben. Bitte melde dich beim Team.', ...ephemeral });
    return true;
  }

  if (member.roles.cache.has(roleId)) {
    await member.roles.remove(role, 'QuantomBot Button-Rollen');
    await interaction.reply({ content: `Die Rolle ${role.name} wurde entfernt.`, ...ephemeral });
  } else {
    await member.roles.add(role, 'QuantomBot Button-Rollen');
    await interaction.reply({ content: `Du hast jetzt die Rolle ${role.name}.`, ...ephemeral });
  }
  return true;
}

module.exports = { sendPanel, handleInteraction };
