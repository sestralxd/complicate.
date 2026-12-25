const store = require('../store');

async function handleJoin(member) {
  const cfg = store.get(member.guild.id).autorole;
  if (!cfg.enabled) return;

  const ids = member.user.bot ? cfg.botRoles : cfg.roles;
  const me = member.guild.members.me;
  if (!me || !ids.length) return;

  const roles = ids
    .map((id) => member.guild.roles.cache.get(id))
    .filter((r) => r && !r.managed && r.id !== member.guild.id && r.position < me.roles.highest.position);

  if (!roles.length) return;

  const run = () =>
    member.roles
      .add(roles, 'QuantomBot Auto-Rolle')
      .catch((e) => console.warn(`[AutoRole] Rollen konnten nicht vergeben werden: ${e.message}`));

  if (cfg.delaySeconds > 0) setTimeout(run, cfg.delaySeconds * 1000);
  else await run();
}

module.exports = { handleJoin };
