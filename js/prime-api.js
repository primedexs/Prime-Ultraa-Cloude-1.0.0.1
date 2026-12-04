/* Demo dashboard data interactions: docs, plugins, plans, billing, keys and logs. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
  const toast = (m, error = false) => window.PrimeToast ? window.PrimeToast(m, error) : alert(m);
  const copy = async value => { try { await navigator.clipboard.writeText(value); toast('Berhasil disalin ke clipboard.'); } catch { const t = document.createElement('textarea'); t.value = value; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); toast('Berhasil disalin ke clipboard.'); } };
  const endpoints = [
    ['GET','/api/v1/user/profile','Retrieve profile and subscription details.','User'], ['GET','/api/v1/bot/status','Get connection state for all bot sessions.','WhatsApp Bot'], ['POST','/api/v1/bot/connect','Initialize a bot connection.','WhatsApp Bot'], ['POST','/api/v1/bot/pairing','Request a pairing code for a device.','WhatsApp Bot'], ['POST','/api/v1/bot/send-message','Send a text message to a WhatsApp contact.','WhatsApp Bot'], ['GET','/api/v1/plugins','List plugins available to this workspace.','Plugins'], ['POST','/api/v1/plugins/{id}/toggle','Enable or disable a plugin.','Plugins'], ['GET','/api/v1/usage','Get request and quota usage.','Usage'], ['GET','/api/v1/transactions','List billing transactions.','Billing'], ['GET','/api/v1/logs','Retrieve recent API activity.','Logs']
  ];
  const plugins = [
    ['Auto Reply','Reply to common messages automatically.','Message automation','MessageSquare'], ['Welcome Message','Greet new contacts with a custom message.','Engagement','Send'], ['Anti-Spam Guard','Detect repeated messages and spam patterns.','Protection','Shield'], ['Group Manager','Automate group rules and moderation.','Group tools','Users'], ['Scheduled Messages','Schedule messages for later delivery.','Productivity','Clock'], ['Media Saver','Organize incoming media in your workspace.','Media','Image'], ['Keyword Router','Route messages using keyword rules.','Automation','GitBranch'], ['AI Assistant','Draft helpful replies for incoming chats.','AI tools','Sparkles'], ['Contact Labels','Organize contacts with custom labels.','Organization','Tags'], ['Webhook Bridge','Forward selected events to a webhook.','Developer','Webhook'], ['Quiet Hours','Pause automated replies on a schedule.','Productivity','Moon'], ['Quick Replies','Save reusable message templates.','Productivity','Zap'], ['Link Preview','Add previews to supported links.','Message tools','Link'], ['Order Alerts','Create alerts for incoming order keywords.','Business','Bell'], ['Analytics','View activity summaries for your sessions.','Insights','Chart']
  ];
  const plans = [['Starter','Free','1 bot session','1,000 API requests / month','5 plugins'],['Pro','Rp30.000','5 bot sessions','50,000 API requests / month','15 plugins'],['Business','Rp99.000','20 bot sessions','250,000 API requests / month','All plugins']];
  const methodClass = m => m.toLowerCase();
  function renderEndpoints(filter = '') {
    const host = $('#endpointList'); if (!host) return;
    const list = endpoints.filter(x => x.join(' ').toLowerCase().includes(filter.toLowerCase()));
    host.innerHTML = list.length ? list.map(([method,path,description,group]) => `<article class="endpoint-item"><div class="endpoint-row"><span class="method ${methodClass(method)}">${method}</span><code>${path}</code><button class="icon-btn" type="button" data-copy="${path}" aria-label="Copy ${path}">Copy</button></div><p>${description}</p><small>${group} · Bearer token required</small></article>`).join('') : '<div class="panel"><p>No endpoints match your search.</p></div>';
  }
  function renderPlugins() {
    const host = $('#pluginGrid'); if (!host) return;
    const states = read('prime_plugins', {});
    host.innerHTML = plugins.map(([name,desc,category]) => { const enabled = states[name] ?? ['Auto Reply','Welcome Message','Anti-Spam Guard','Group Manager','Scheduled Messages','Media Saver','Keyword Router','AI Assistant'].includes(name); return `<article class="plugin-card panel"><div class="plugin-card-head"><span class="plugin-icon">✦</span><span class="pill ${enabled?'green':'blue'}">${enabled?'Enabled':'Available'}</span></div><small>${category}</small><h3>${name}</h3><p>${desc}</p><button class="btn ${enabled?'outline':'primary'}" type="button" data-plugin="${name}" aria-pressed="${enabled}">${enabled?'Disable':'Enable'}</button></article>`; }).join('');
    const count = Object.keys(plugins).filter(i => states[plugins[i][0]] ?? i < 8).length;
    const badge = $('#pluginCount'); if (badge) badge.textContent = `${count} enabled · 15 available`;
  }
  function renderPlans() {
    const host = $('#pricingGrid'); if (!host) return;
    const current = getCurrentPlan();
    host.innerHTML = plans.map(([name,price,sessions,quota,pluginCount]) => `<article class="pricing-card panel ${current===name?'featured':''}"><span class="pill ${current===name?'green':'blue'}">${current===name?'Current plan':'Monthly plan'}</span><h2>${name}</h2><div class="price">${price}<small>${name==='Starter'?'':' / month'}</small></div><ul><li>${sessions}</li><li>${quota}</li><li>${pluginCount}</li><li>Dashboard and API documentation</li></ul><button class="btn ${current===name?'outline':'primary'}" type="button" data-plan="${name}" ${current===name?'disabled':''}>${current===name?'Active plan':name==='Starter'?'Choose Starter':'Upgrade to '+name}</button></article>`).join('');
  }
  function getCurrentPlan() { return read('prime_plan', 'Pro'); }
  function renderKeys() {
    const host = $('#customKeys'); if (!host) return;
    const keys = read('prime_custom_keys', []);
    host.innerHTML = keys.length ? keys.map(k => `<article class="key-item panel"><div><strong>${k.name}</strong><small>Created ${new Date(k.created).toLocaleDateString()} · Last used: never</small></div><code>${k.value}</code><button class="btn outline" data-copy="${k.value}" type="button">Copy</button><button class="btn outline" data-revoke="${k.id}" type="button">Revoke</button></article>`).join('') : '<div class="panel"><p>No custom keys yet. Generate a key for a local demo integration.</p></div>';
  }
  function appendLog(path, method = 'POST', status = '200', latency = 34) {
    const rows = read('prime_logs', []); rows.unshift({ time: new Date().toLocaleString(), path, method, status, latency }); write('prime_logs', rows.slice(0, 100)); renderLogs();
  }
  function renderLogs() {
    const tbody = $('.page#page-logs tbody'); if (!tbody) return;
    const rows = read('prime_logs', []); if (!rows.length) return;
    tbody.innerHTML = rows.slice(0, 20).map(r => `<tr><td>${r.time}</td><td><code>${r.path}</code></td><td>${r.method}</td><td>${r.status}</td><td>${r.latency} ms</td></tr>`).join('');
  }
  function init() {
    renderEndpoints(); renderPlugins(); renderPlans(); renderKeys(); renderLogs();
    $('#endpointSearch')?.addEventListener('input', e => renderEndpoints(e.target.value));
    document.addEventListener('click', event => {
      const cp = event.target.closest('[data-copy]'); if (cp) { event.preventDefault(); copy(cp.dataset.copy); }
      const plugin = event.target.closest('[data-plugin]'); if (plugin) { const states = read('prime_plugins', {}); states[plugin.dataset.plugin] = !(states[plugin.dataset.plugin] ?? ['Auto Reply','Welcome Message','Anti-Spam Guard','Group Manager','Scheduled Messages','Media Saver','Keyword Router','AI Assistant'].includes(plugin.dataset.plugin)); write('prime_plugins', states); renderPlugins(); toast(`${plugin.dataset.plugin} ${states[plugin.dataset.plugin]?'enabled':'disabled'} (demo).`); }
      const plan = event.target.closest('[data-plan]'); if (plan) { write('prime_plan', plan.dataset.plan); renderPlans(); toast(`Plan changed to ${plan.dataset.plan} in demo mode. No payment was taken.`); }
      const revoke = event.target.closest('[data-revoke]'); if (revoke && confirm('Revoke this demo API key?')) { write('prime_custom_keys', read('prime_custom_keys', []).filter(k => k.id !== revoke.dataset.revoke)); renderKeys(); toast('Demo API key revoked.'); }
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action === 'refresh') { appendLog('/api/v1/usage', 'GET', '200', 28); toast('Dashboard data refreshed (demo).'); }
      if (action === 'refresh-logs') { renderLogs(); toast('API logs refreshed.'); }
      if (event.target.closest('#copyPlatform')) copy($('#platformKey')?.textContent.trim() || '');
      if (event.target.closest('#generateKey')) { const keys = read('prime_custom_keys', []); const random = new Uint8Array(24); crypto.getRandomValues(random); const value = 'pu_demo_' + [...random].map(x => x.toString(16).padStart(2,'0')).join(''); keys.unshift({ id: crypto.randomUUID(), name: `Custom key ${keys.length+1}`, value, created: Date.now() }); if (!write('prime_custom_keys', keys)) { toast('Browser storage is full.', true); return; } renderKeys(); appendLog('/api/v1/keys', 'POST', '201', 19); toast('Demo API key generated. Keep it private.'); }
      if (event.target.closest('[data-export]')) { const csv = ['Time,Endpoint,Method,Status,Latency', ...read('prime_logs', []).map(r => [r.time,r.path,r.method,r.status,r.latency].map(v=>`"${String(v).replaceAll('"','""')}"`).join(','))].join('\n'); const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download='prime-api-logs.csv'; a.click(); URL.revokeObjectURL(a.href); }
    });
    $$('[data-copy]').forEach(b => { if (!b.type) b.type = 'button'; });
    $$('[data-action="refresh-logs"]').forEach(b => b.dataset.action = 'refresh-logs');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();
})();
