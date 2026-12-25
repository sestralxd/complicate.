// Minispiele: /tictactoe, /ssp (Schere, Stein, Papier), /coinflip
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  SlashCommandBuilder,
  TextDisplayBuilder,
} = require('discord.js');
const { COLOR, COLOR_DANGER, COLOR_SUCCESS } = require('../env');

const V2 = MessageFlags.IsComponentsV2;
const EPH = V2 | MessageFlags.Ephemeral;
const GREY = 0x3f3f46;
const TIMEOUT = 5 * 60 * 1000;
const text = (t) => new TextDisplayBuilder().setContent(String(t).slice(0, 3900));
const sep = () => new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small);
const say = (content, color = COLOR) => ({ flags: EPH, components: [new ContainerBuilder().setAccentColor(color).addTextDisplayComponents(text(content))] });

const DEFINITIONS = [
  new SlashCommandBuilder()
    .setName('tictactoe')
    .setDescription('Tic Tac Toe gegen jemanden oder gegen den Bot')
    .addUserOption((o) => o.setName('gegner').setDescription('Gegen wen? Leer lassen = gegen den Bot')),
  new SlashCommandBuilder()
    .setName('ssp')
    .setDescription('Schere, Stein, Papier gegen jemanden oder gegen den Bot')
    .addUserOption((o) => o.setName('gegner').setDescription('Gegen wen? Leer lassen = gegen den Bot')),
  new SlashCommandBuilder().setName('coinflip').setDescription('Wirft eine Münze: Kopf oder Zahl'),
];

const games = new Map(); // id -> Spielstand
let seq = 0;
const newId = () => (++seq).toString(36) + Date.now().toString(36).slice(-4);

function expireLater(id) {
  const g = games.get(id);
  if (!g) return;
  clearTimeout(g.timer);
  g.timer = setTimeout(async () => {
    const cur = games.get(id);
    if (!cur) return;
    games.delete(id);
    cur.over = 'timeout';
    if (cur.message) {
      const view = cur.type === 'ttt' ? tttView(id, cur) : sspView(id, cur);
      await cur.message.edit({ flags: V2, components: [view] }).catch(() => {});
    }
  }, TIMEOUT);
  g.timer.unref && g.timer.unref();
}

// ---------------- Tic Tac Toe ----------------

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

function winner(b) {
  for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return { mark: b[a], line: [a, c, d] };
  return b.every(Boolean) ? { mark: 'draw', line: [] } : null;
}

// Bot: gewinnt wenn moeglich, blockt, sonst Mitte/Ecke/Rest - mit etwas Zufall, damit man gewinnen kann
function botMove(b, me, them) {
  const free = b.map((v, i) => (v ? null : i)).filter((i) => i !== null);
  const tryFor = (mark) => {
    for (const i of free) {
      const copy = b.slice();
      copy[i] = mark;
      const w = winner(copy);
      if (w && w.mark === mark) return i;
    }
    return null;
  };
  const win = tryFor(me);
  if (win !== null) return win;
  const block = tryFor(them);
  if (block !== null && Math.random() < 0.85) return block;
  if (!b[4] && Math.random() < 0.7) return 4;
  const corners = [0, 2, 6, 8].filter((i) => !b[i]);
  if (corners.length && Math.random() < 0.6) return corners[Math.floor(Math.random() * corners.length)];
  return free[Math.floor(Math.random() * free.length)];
}

function tttView(id, g) {
  const w = winner(g.board);
  const name = (uid) => (uid === 'bot' ? 'QuantomBot' : `<@${uid}>`);
  let status;
  let color = COLOR;
  if (g.over === 'timeout') {
    status = 'Spiel abgebrochen, 5 Minuten lang kein Zug.';
    color = GREY;
  } else if (g.over === 'forfeit') {
    status = `${name(g.forfeitBy)} hat aufgegeben. ${name(g.forfeitBy === g.x ? g.o : g.x)} gewinnt.`;
    color = GREY;
  } else if (w && w.mark === 'draw') {
    status = 'Unentschieden.';
    color = GREY;
  } else if (w) {
    status = `**${name(w.mark === 'X' ? g.x : g.o)} gewinnt.**`;
    color = COLOR_SUCCESS;
  } else {
    status = `Am Zug: ${name(g.turn === 'X' ? g.x : g.o)}  \`${g.turn}\``;
  }
  const done = !!(w || g.over);

  const box = new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(text(`-# Minispiel\n## Tic Tac Toe\n${name(g.x)} \`X\`  gegen  ${name(g.o)} \`O\``))
    .addSeparatorComponents(sep());

  for (let r = 0; r < 3; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 3; c++) {
      const i = r * 3 + c;
      const v = g.board[i];
      const inLine = w && w.line.includes(i);
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`gm:ttt:${id}:${i}`)
          .setLabel(v || '​')
          .setStyle(inLine ? ButtonStyle.Success : v === 'X' ? ButtonStyle.Primary : v === 'O' ? ButtonStyle.Danger : ButtonStyle.Secondary)
          .setDisabled(done || !!v)
      );
    }
    box.addActionRowComponents(row);
  }

  box.addSeparatorComponents(sep()).addTextDisplayComponents(text(status));
  if (!done) {
    box.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`gm:tttff:${id}`).setLabel('Aufgeben').setStyle(ButtonStyle.Secondary)
      )
    );
  }
  return box;
}

// ctx: { userId, opp (User|null), botId, send(payload) -> Promise<Message>, fail(text) }
async function startTtt(ctx) {
  const opp = ctx.opp;
  if (opp && opp.id === ctx.userId) return ctx.fail('Du kannst nicht gegen dich selbst spielen.');
  const vsBot = !opp || opp.id === ctx.botId;
  if (opp && opp.bot && !vsBot) return ctx.fail('Gegen andere Bots geht das nicht.');

  const id = newId();
  // Wer anfaengt, wird ausgelost
  const players = [ctx.userId, vsBot ? 'bot' : opp.id];
  if (Math.random() < 0.5) players.reverse();
  const g = { type: 'ttt', board: Array(9).fill(null), x: players[0], o: players[1], turn: 'X', vsBot, message: null };
  games.set(id, g);
  if (g.x === 'bot') {
    g.board[botMove(g.board, 'X', 'O')] = 'X';
    g.turn = 'O';
  }
  g.message = await ctx.send({ flags: V2, components: [tttView(id, g)], allowedMentions: { users: vsBot ? [] : [opp.id] } });
  expireLater(id);
}

async function tttClick(interaction, id, cell) {
  const g = games.get(id);
  if (!g) return interaction.reply(say('Dieses Spiel ist schon vorbei.', GREY));
  const current = g.turn === 'X' ? g.x : g.o;
  if (![g.x, g.o].includes(interaction.user.id)) return interaction.reply(say('Du spielst bei diesem Spiel nicht mit.', COLOR_DANGER));
  if (current !== interaction.user.id) return interaction.reply(say('Du bist gerade nicht am Zug.', COLOR_DANGER));
  if (g.board[cell]) return interaction.reply(say('Das Feld ist schon belegt.', COLOR_DANGER));

  g.message = interaction.message;
  g.board[cell] = g.turn;
  g.turn = g.turn === 'X' ? 'O' : 'X';

  if (!winner(g.board) && g.vsBot) {
    const botMark = g.x === 'bot' ? 'X' : 'O';
    g.board[botMove(g.board, botMark, botMark === 'X' ? 'O' : 'X')] = botMark;
    g.turn = botMark === 'X' ? 'O' : 'X';
  }
  if (winner(g.board)) {
    clearTimeout(g.timer);
    games.delete(id);
  } else expireLater(id);
  await interaction.update({ flags: V2, components: [tttView(id, g)] });
}

async function tttForfeit(interaction, id) {
  const g = games.get(id);
  if (!g) return interaction.reply(say('Dieses Spiel ist schon vorbei.', GREY));
  if (![g.x, g.o].includes(interaction.user.id)) return interaction.reply(say('Du spielst bei diesem Spiel nicht mit.', COLOR_DANGER));
  clearTimeout(g.timer);
  games.delete(id);
  g.over = 'forfeit';
  g.forfeitBy = interaction.user.id;
  await interaction.update({ flags: V2, components: [tttView(id, g)] });
}

// ---------------- Schere, Stein, Papier ----------------

const SSP = { schere: 'Schere', stein: 'Stein', papier: 'Papier' };
const BEATS = { schere: 'papier', stein: 'schere', papier: 'stein' };

function sspView(id, g) {
  const name = (uid) => (uid === 'bot' ? 'QuantomBot' : `<@${uid}>`);
  const [a, b] = g.players;
  const box = new ContainerBuilder().setAccentColor(COLOR);
  box.addTextDisplayComponents(text(`-# Minispiel\n## Schere, Stein, Papier\n${name(a)}  gegen  ${name(b)}`)).addSeparatorComponents(sep());

  const picked = (uid) => (g.picks[uid] ? 'hat gewählt' : 'wählt noch');
  if (g.over === 'timeout') {
    box.setAccentColor(GREY).addTextDisplayComponents(text('Spiel abgebrochen, 5 Minuten lang keine Wahl.'));
    return box;
  }
  if (g.picks[a] && g.picks[b]) {
    const pa = g.picks[a];
    const pb = g.picks[b];
    let result;
    if (pa === pb) {
      result = 'Unentschieden.';
      box.setAccentColor(GREY);
    } else {
      result = `**${name(BEATS[pa] === pb ? a : b)} gewinnt.**`;
      box.setAccentColor(COLOR_SUCCESS);
    }
    box.addTextDisplayComponents(text(`${name(a)}  \`${SSP[pa]}\`\n${name(b)}  \`${SSP[pb]}\`\n\n${result}`));
    box.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`gm:sspagain:${id}`).setLabel('Nochmal').setStyle(ButtonStyle.Secondary)
      )
    );
    return box;
  }
  box.addTextDisplayComponents(text(`${name(a)}  ${picked(a)}\n${name(b)}  ${picked(b)}\n\n-# Deine Wahl sieht der andere erst am Ende.`));
  box.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      ...Object.keys(SSP).map((k) => new ButtonBuilder().setCustomId(`gm:ssp:${id}:${k}`).setLabel(SSP[k]).setStyle(ButtonStyle.Primary))
    )
  );
  return box;
}

function newSsp(a, b) {
  const g = { type: 'ssp', players: [a, b], picks: {}, message: null };
  if (b === 'bot') g.picks.bot = Object.keys(SSP)[Math.floor(Math.random() * 3)];
  return g;
}

async function startSsp(ctx) {
  const opp = ctx.opp;
  if (opp && opp.id === ctx.userId) return ctx.fail('Du kannst nicht gegen dich selbst spielen.');
  const vsBot = !opp || opp.id === ctx.botId;
  if (opp && opp.bot && !vsBot) return ctx.fail('Gegen andere Bots geht das nicht.');

  const id = newId();
  const g = newSsp(ctx.userId, vsBot ? 'bot' : opp.id);
  games.set(id, g);
  g.message = await ctx.send({ flags: V2, components: [sspView(id, g)], allowedMentions: { users: vsBot ? [] : [opp.id] } });
  expireLater(id);
}

async function sspPick(interaction, id, pick) {
  const g = games.get(id);
  if (!g) return interaction.reply(say('Dieses Spiel ist schon vorbei.', GREY));
  if (!g.players.includes(interaction.user.id)) return interaction.reply(say('Du spielst bei diesem Spiel nicht mit.', COLOR_DANGER));
  if (g.picks[interaction.user.id]) return interaction.reply(say(`Du hast schon gewählt: \`${SSP[g.picks[interaction.user.id]]}\``, GREY));
  g.picks[interaction.user.id] = pick;
  g.message = interaction.message;
  const done = g.players.every((p) => g.picks[p]);
  if (done) {
    clearTimeout(g.timer);
    games.delete(id);
    games.set(`done:${id}`, { players: g.players });
    setTimeout(() => games.delete(`done:${id}`), TIMEOUT).unref();
  }
  await interaction.update({ flags: V2, components: [sspView(id, g)] });
  if (!done) await interaction.followUp(say(`Du hast \`${SSP[pick]}\` gewählt. Warte auf den anderen.`)).catch(() => {});
}

async function sspAgain(interaction, id) {
  const old = games.get(`done:${id}`);
  if (!old) return interaction.reply(say('Starte eine neue Runde mit /ssp.', GREY));
  if (!old.players.includes(interaction.user.id)) return interaction.reply(say('Du hast bei diesem Spiel nicht mitgespielt.', COLOR_DANGER));
  games.delete(`done:${id}`);
  const nid = newId();
  const g = newSsp(old.players[0], old.players[1]);
  games.set(nid, g);
  await interaction.update({ flags: V2, components: [sspView(nid, g)] });
  g.message = interaction.message;
  expireLater(nid);
}

// ---------------- Muenzwurf ----------------

function coinCard(userId) {
  const side = Math.random() < 0.5 ? 'Kopf' : 'Zahl';
  const box = new ContainerBuilder()
    .setAccentColor(COLOR)
    .addTextDisplayComponents(text(`-# Münzwurf von <@${userId}>\n## ${side}`));
  return { flags: V2, components: [box], allowedMentions: { parse: [] } };
}

function interactionCtx(interaction) {
  return {
    userId: interaction.user.id,
    opp: interaction.options.getUser('gegner'),
    botId: interaction.client.user.id,
    send: (payload) => interaction.reply({ ...payload, withResponse: true }).then((r) => (r.resource ? r.resource.message : null)),
    fail: (t) => interaction.reply(say(t, COLOR_DANGER)),
  };
}

// ---------------- Router ----------------

async function handleInteraction(interaction) {
  if (!interaction.inGuild()) return false;
  if (interaction.isChatInputCommand()) {
    const n = interaction.commandName;
    if (n === 'tictactoe') return startTtt(interactionCtx(interaction)).then(() => true);
    if (n === 'ssp') return startSsp(interactionCtx(interaction)).then(() => true);
    if (n === 'coinflip') return interaction.reply(coinCard(interaction.user.id)).then(() => true);
    return false;
  }
  if (!interaction.isButton() || !interaction.customId.startsWith('gm:')) return false;
  const [, kind, id, arg] = interaction.customId.split(':');
  if (kind === 'ttt') await tttClick(interaction, id, Number(arg));
  else if (kind === 'tttff') await tttForfeit(interaction, id);
  else if (kind === 'ssp' && SSP[arg]) await sspPick(interaction, id, arg);
  else if (kind === 'sspagain') await sspAgain(interaction, id);
  return true;
}

module.exports = { DEFINITIONS, handleInteraction, startTtt, startSsp, coinCard };
