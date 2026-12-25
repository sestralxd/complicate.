(function () {
  var API = (window.QUANTOM_CONFIG.API_URL || '').replace(/\/+$/, '');
  var loginUrl = API + '/auth/login';
  var hasSession = !!localStorage.getItem('qb_token');

  var loginBtn = document.getElementById('login-btn');
  var navLogin = document.getElementById('nav-login');
  var inviteBtn = document.getElementById('invite-btn');

  if (hasSession) {
    loginBtn.textContent = 'Zum Dashboard';
    loginBtn.href = 'dashboard.html';
    navLogin.textContent = 'Dashboard';
    navLogin.href = 'dashboard.html';
  } else {
    loginBtn.href = loginUrl;
    navLogin.href = loginUrl;
  }

  var errors = {
    denied: 'Die Anmeldung wurde abgebrochen.',
    state: 'Die Anmeldung ist abgelaufen. Bitte versuche es erneut.',
    oauth: 'Die Anmeldung bei Discord ist fehlgeschlagen. Pruefe CLIENT_SECRET und die Redirect-URL.',
    session: 'Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.',
  };
  var code = new URLSearchParams(location.search).get('error');
  if (code && errors[code]) {
    var box = document.getElementById('error');
    box.textContent = errors[code];
    box.classList.remove('hidden');
  }

  var dot = document.getElementById('status-dot');
  var text = document.getElementById('status-text');

  fetch(API + '/api/public')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      inviteBtn.href = data.inviteUrl;
      if (data.online) {
        dot.className = 'dot on';
        text.textContent = 'Online auf ' + data.guildCount + (data.guildCount === 1 ? ' Server' : ' Servern');
      } else {
        dot.className = 'dot off';
        text.textContent = 'Bot startet ...';
      }
    })
    .catch(function () {
      dot.className = 'dot off';
      text.textContent = 'Bot-API nicht erreichbar';
      inviteBtn.classList.add('hidden');
    });
})();
