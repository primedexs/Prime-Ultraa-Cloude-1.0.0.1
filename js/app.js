(() => {
  const pages = [...document.querySelectorAll('.page-section')];
  const navLinks = [...document.querySelectorAll('[data-page]')];
  const breadcrumb = document.getElementById('breadcrumbCurrent');
  const toast = document.getElementById('toastMessage');
  let toastTimer;

  function notify(message, type = 'success') {
    toast.textContent = message;
    toast.className = `toast-message show ${type === 'error' ? 'error' : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.className = 'toast-message', 2100);
  }
  function showPage(page) {
    const target = document.getElementById(`page-${page}`);
    if (!target) return;
    pages.forEach(item => item.classList.toggle('active', item === target));
    document.querySelectorAll('.nav-link').forEach(link => link.classList.toggle('active', link.dataset.page === page));
    breadcrumb.textContent = page.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('profileDropdown').classList.add('hidden');
    window.location.hash = page;
  }
  navLinks.forEach(link => link.addEventListener('click', event => {
    const page = link.dataset.page;
    if (!page) return;
    event.preventDefault();
    showPage(page);
  }));
  const initial = location.hash.replace('#', '');
  if (initial && document.getElementById(`page-${initial}`)) showPage(initial);

  document.getElementById('mobileMenu').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
  document.getElementById('profileMenu').addEventListener('click', () => document.getElementById('profileDropdown').classList.toggle('hidden'));
  document.getElementById('logoutButton').addEventListener('click', e => { e.preventDefault(); notify('Demo sign-out action'); document.getElementById('profileDropdown').classList.add('hidden'); });

  document.querySelectorAll('.tab-button').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('.tab-button').forEach(item => item.classList.toggle('active', item === button));
    document.querySelectorAll('.tab-content').forEach(item => item.classList.toggle('active', item.id === `tab-${button.dataset.tab}`));
  }));

  document.addEventListener('click', async event => {
    const actionButton = event.target.closest('[data-action]');
    if (!actionButton) return;
    const action = actionButton.dataset.action;
    if (action === 'refresh') notify('Dashboard data refreshed');
    if (action === 'generate-qr') notify('Demo QR preview generated');
    if (action === 'generate-pairing') {
      const phone = document.getElementById('phoneNumber').value.trim();
      if (!/^\d{9,15}$/.test(phone)) return notify('Enter a valid phone number with country code', 'error');
      document.getElementById('pairingResult').classList.remove('hidden');
      notify('Demo pairing code generated');
    }
    if (action === 'copy-base-url') await copyText('https://api.primeultraa.cloud/v1', 'Base URL copied');
    if (action === 'copy-endpoint') await copyText(actionButton.dataset.endpoint, 'Endpoint copied');
    if (action === 'device-options') notify('Device management options are in demo mode');
    if (action === 'select-plan') notify(`${actionButton.dataset.plan} plan selected in demo mode`);
    if (action === 'create-key') notify('API key creation is a demo action');
    if (action === 'save-settings') notify('Settings saved in this demo session');
  });
  async function copyText(value, successMessage) {
    try {
      await navigator.clipboard.writeText(value);
      notify(successMessage);
    } catch {
      notify(value);
    }
  }
  document.querySelectorAll('.switch input').forEach(input => input.addEventListener('change', () => {
    const card = input.closest('.plugin-card');
    card.querySelector('small').textContent = input.checked ? 'ENABLED' : 'AVAILABLE';
    notify(`${card.querySelector('h3').textContent} ${input.checked ? 'enabled' : 'disabled'} in demo mode`);
  }));
  const search = document.getElementById('endpointSearch');
  if (search) search.addEventListener('input', () => {
    const term = search.value.toLowerCase();
    document.querySelectorAll('.endpoint-item').forEach(item => item.style.display = item.textContent.toLowerCase().includes(term) ? 'flex' : 'none');
  });
})();
