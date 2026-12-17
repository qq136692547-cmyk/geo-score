/**
 * GeoScore Auth Client
 * Handles Google OAuth + Email verification code login.
 * Auto-injected into all pages via Layout.astro.
 */

const API_BASE = 'https://api.geoscore.help';

  var IS_ZH = (document.documentElement.lang || 'en').toLowerCase().indexOf('zh') === 0;
  function t(en, zh) { return IS_ZH ? zh : en; }

(function() {
  // Google Identity Services script
  const gisScript = document.createElement('script');
  gisScript.src = 'https://accounts.google.com/gsi/client';
  gisScript.async = true;
  gisScript.defer = true;
  gisScript.onload = () => {
    renderGoogleButton();
  };
  gisScript.onerror = () => {
    console.warn('Google Identity Services script failed to load (blocked by network/firewall)');
  };
  document.head.appendChild(gisScript);

  // State
  let currentUser = null;
  const authListeners = [];

  function authSource() {
    return typeof window.geoSource === 'function' ? window.geoSource() : 'other';
  }

  function trackSignIn(method, state) {
    if (typeof window.geoTrack === 'function') {
      window.geoTrack('sign_in', { method, state, source_type: authSource() });
    }
  }

  function notifyAuth() {
    authListeners.forEach(function(fn) { try { fn(currentUser); } catch (e) {} });
  }

  // Init on DOM ready
  document.addEventListener('DOMContentLoaded', initAuth);

  // Fetch with timeout (15s) to allow cross-border Worker connections
  async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timeoutId);
      return resp;
    } catch (e) {
      clearTimeout(timeoutId);
      throw e;
    }
  }

  // JSON API wrapper for Pro features: attaches Bearer token, parses JSON,
  // clears the session on 401. Pass { raw: true } to get the Response itself.
  async function api(path, options) {
    options = options || {};
    var token = localStorage.getItem('geoscore_token');
    var headers = Object.assign({}, options.headers || {});
    if (token) headers['Authorization'] = 'Bearer ' + token;
    var body = options.body;
    if (body !== undefined && typeof body !== 'string') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    var resp = await fetchWithTimeout(API_BASE + path, Object.assign({}, options, { headers: headers, body: body }), options.timeoutMs || 15000);
    if (resp.status === 401) {
      localStorage.removeItem('geoscore_token');
      currentUser = null;
      updateUI();
      notifyAuth();
    }
    if (options.raw) return resp;
    var data = null;
    try { data = await resp.json(); } catch (e) {}
    return { ok: resp.ok, status: resp.status, data: data };
  }

  async function initAuth() {
    const token = localStorage.getItem('geoscore_token');
    if (token) {
      try {
        const resp = await fetchWithTimeout(`${API_BASE}/auth/me`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (resp.ok) {
          const data = await resp.json();
          currentUser = data.user;
          updateUI();
        } else {
          localStorage.removeItem('geoscore_token');
          updateUI();
        }
      } catch (e) {
        // Network error (Worker unreachable), keep token for later retry
        updateUI();
      }
    }
    setupLoginModal();
    updateUI();
    notifyAuth();
  }

  function setupLoginModal() {
    // Create modal element
    const modal = document.createElement('div');
    modal.id = 'auth-modal';
    modal.className = 'fixed inset-0 z-50 hidden items-center justify-center bg-[#0c0e11]/85';
    modal.innerHTML = `
      <div class="bg-[#1e2023] border border-[#3d4a3d] rounded-[8px] p-6 sm:p-8 max-w-sm w-full mx-4 relative">
        <button id="auth-close" type="button" aria-label="${t('Close', '关闭')}" class="absolute top-4 right-4 text-[#a1a1aa] hover:text-[#e2e2e6] p-1 rounded-[4px] border border-transparent hover:border-[#222730] transition-colors cursor-pointer">
          <svg class="w-4 h-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true">
            <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
          </svg>
        </button>
        <h2 class="text-[20px] font-semibold text-[#e2e2e6] text-center mb-1.5">${t('Sign in to GeoScore', '登录 GeoScore')}</h2>
        <p class="text-[13px] text-[#a1a1aa] text-center mb-6">${t('Access your dashboard and subscription', '访问你的控制台和订阅')}</p>

        <!-- Google Login -->
        <div id="g-btn-container" class="mb-4">
          <button id="google-login-btn" type="button" class="btn-tactile w-full flex items-center justify-center gap-3 py-2.5 px-3 rounded-[4px] bg-[#1a1c1f] border border-[#222730] hover:border-[#3d4a3d] hover:bg-[#282a2d] text-[#e2e2e6] text-[13px] font-medium cursor-pointer">
            <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
            ${t('Continue with Google', '使用 Google 继续')}
          </button>
        </div>

        <div class="flex items-center gap-3 my-4">
          <div class="flex-1 h-px bg-[#222730]"></div>
          <span class="font-mono text-[11px] text-[#869585]">${t('or', '或')}</span>
          <div class="flex-1 h-px bg-[#222730]"></div>
        </div>

        <!-- Email Login -->
        <form id="email-login-form" class="space-y-3">
          <input type="email" id="auth-email" placeholder="${t('Email address', '邮箱地址')}" required
            class="w-full px-3 py-2.5 rounded-[4px] bg-[#0c0e11] border border-[#222730] text-[13px] text-[#e2e2e6] placeholder-[#869585] focus:border-[#22c55e] focus:outline-none" />
          <div id="code-row" class="hidden">
            <input type="text" id="auth-code" placeholder="${t('6-digit code', '6 位验证码')}" maxlength="6"
              class="w-full px-3 py-2.5 rounded-[4px] bg-[#0c0e11] border border-[#222730] font-mono text-[13px] text-[#e2e2e6] placeholder-[#869585] focus:border-[#22c55e] focus:outline-none tracking-widest text-center tabular-nums" />
          </div>
          <button type="button" id="send-code-btn" class="btn-tactile w-full py-2.5 rounded-[4px] text-[13px] font-semibold bg-[#22c55e] hover:bg-[#4be277] text-[#003915] cursor-pointer">
            ${t('Send Verification Code', '发送验证码')}
          </button>
          <button type="submit" id="verify-btn" class="btn-tactile hidden w-full py-2.5 rounded-[4px] text-[13px] font-semibold bg-[#22c55e] hover:bg-[#4be277] text-[#003915] cursor-pointer">
            ${t('Verify & Sign In', '验证并登录')}
          </button>
        </form>

        <p id="auth-error" class="text-[13px] text-[#ffb4ab] text-center mt-3 hidden"></p>
        <p id="auth-info" class="text-[13px] text-[#bccbb9] text-center mt-3 hidden"></p>

        <p class="text-[12px] text-[#869585] text-center mt-4">${t('By signing in, you agree to our ', '登录即表示你同意我们的 ')}<a href="${t('/terms/', '/zh/terms/')}" class="text-[#a1a1aa] underline hover:text-[#e2e2e6]">${t('Terms', '服务条款')}</a> ${t('and', '和')} <a href="${t('/privacy/', '/zh/privacy/')}" class="text-[#a1a1aa] underline hover:text-[#e2e2e6]">${t('Privacy Policy', '隐私政策')}</a>.</p>
      </div>
    `;
    document.body.appendChild(modal);

    // Close button
    modal.querySelector('#auth-close').addEventListener('click', closeAuthModal);

    // Click outside to close
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeAuthModal();
    });

    // Google login
    modal.querySelector('#google-login-btn').addEventListener('click', triggerGoogleLogin);

    // Email login flow
    const sendBtn = modal.querySelector('#send-code-btn');
    const verifyBtn = modal.querySelector('#verify-btn');
    const codeRow = modal.querySelector('#code-row');
    const form = modal.querySelector('#email-login-form');
    const errorEl = modal.querySelector('#auth-error');
    const infoEl = modal.querySelector('#auth-info');

    sendBtn.addEventListener('click', async () => {
      const email = modal.querySelector('#auth-email').value.trim();
      if (!email) { showError(t('Please enter your email', '请输入邮箱地址')); return; }
      sendBtn.disabled = true;
      sendBtn.textContent = t('Sending...', '发送中...');
      hideError();
      try {
        const resp = await fetchWithTimeout(`${API_BASE}/auth/send-code`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        const data = await resp.json();
        if (resp.ok) {
          codeRow.classList.remove('hidden');
          verifyBtn.classList.remove('hidden');
          sendBtn.classList.add('hidden');
          showInfo(t('Code sent! Check your inbox (and spam folder).', '验证码已发送！请检查收件箱（以及垃圾邮件文件夹）。'));
        } else {
          showError(data.error || t('Failed to send code', '发送验证码失败'));
          sendBtn.disabled = false;
          sendBtn.textContent = t('Send Verification Code', '发送验证码');
        }
      } catch (e) {
        showError(t('Network error. Please check your connection and try again.', '网络错误，请检查网络连接后重试。'));
        sendBtn.disabled = false;
        sendBtn.textContent = t('Send Verification Code', '发送验证码');
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = modal.querySelector('#auth-email').value.trim();
      const code = modal.querySelector('#auth-code').value.trim();
      if (!email || !code) { showError(t('Enter email and code', '请输入邮箱和验证码')); return; }
      verifyBtn.disabled = true;
      verifyBtn.textContent = t('Verifying...', '验证中...');
      hideError();
      try {
        const resp = await fetchWithTimeout(`${API_BASE}/auth/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, code })
        });
        const data = await resp.json();
        if (resp.ok && data.token) {
          localStorage.setItem('geoscore_token', data.token);
          currentUser = data.user;
          trackSignIn('email', 'completed');
          closeAuthModal();
          updateUI();
          location.reload();
        } else {
          showError(data.error || t('Verification failed', '验证失败'));
          verifyBtn.disabled = false;
          verifyBtn.textContent = t('Verify & Sign In', '验证并登录');
        }
      } catch (e) {
        showError(t('Network error. Please check your connection and try again.', '网络错误，请检查网络连接后重试。'));
        verifyBtn.disabled = false;
        verifyBtn.textContent = t('Verify & Sign In', '验证并登录');
      }
    });

    function showError(msg) { errorEl.textContent = msg; errorEl.classList.remove('hidden'); }
    function hideError() { errorEl.classList.add('hidden'); }
    function showInfo(msg) { infoEl.textContent = msg; infoEl.classList.remove('hidden'); }
  }

  function renderGoogleButton() {
    if (window.google && window.google.accounts && window.google.accounts.id) {
      try {
        google.accounts.id.initialize({
          client_id: '154080569698-1e94rhuipkvgboc6fqfp94fndkodmtea.apps.googleusercontent.com',
          callback: handleGoogleCallback,
          auto_select: false,
          cancel_on_tap_outside: true
        });
        const container = document.getElementById('g-btn-container');
        if (container) {
          container.innerHTML = '';
          google.accounts.id.renderButton(container, {
            theme: 'outline',
            size: 'large',
            type: 'standard',
            text: 'continue_with',
            shape: 'rectangular',
            width: 320,
            logo_alignment: 'left'
          });
        }
      } catch (e) {
        console.warn('Google renderButton error:', e);
      }
    }
  }

  function triggerGoogleLogin() {
    const errorEl = document.querySelector('#auth-error');
    if (!window.google || !window.google.accounts || !window.google.accounts.id) {
      if (errorEl) {
        errorEl.textContent = t(
          'Unable to connect to Google (network blocked). Please enable a VPN/proxy and reload, or use features directly without signing in.',
          '无法连接 Google 登录服务（国内网络可能被拦截）。请开启科学上网/VPN后刷新页面重试，或直接免登录使用核心功能。'
        );
        errorEl.classList.remove('hidden');
      }
      return;
    }
    renderGoogleButton();
    const gBtn = document.querySelector('#g-btn-container div[role="button"]');
    if (gBtn) {
      gBtn.click();
    } else {
      google.accounts.id.prompt((notification) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          if (errorEl) {
            errorEl.textContent = t(
              'Google login prompt suppressed. Please check your browser popup settings.',
              'Google 登录弹窗被浏览器拦截，请检查浏览器的弹窗权限设置。'
            );
            errorEl.classList.remove('hidden');
          }
        }
      });
    }
  }

  async function handleGoogleCallback(response) {
    const errorEl = document.querySelector('#auth-error');
    const infoEl = document.querySelector('#auth-info');
    if (infoEl) { infoEl.textContent = t('Signing in with Google...', '正在使用 Google 登录...'); infoEl.classList.remove('hidden'); }
    if (errorEl) { errorEl.classList.add('hidden'); }
    try {
      const resp = await fetchWithTimeout(`${API_BASE}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: response.credential })
      });
      const data = await resp.json();
      if (resp.ok && data.token) {
        localStorage.setItem('geoscore_token', data.token);
        currentUser = data.user;
        trackSignIn('google', 'completed');
        closeAuthModal();
        updateUI();
        location.reload();
      } else {
        if (errorEl) { errorEl.textContent = data.error || t('Google login failed', 'Google 登录失败'); errorEl.classList.remove('hidden'); }
        if (infoEl) { infoEl.classList.add('hidden'); }
      }
    } catch (e) {
      if (errorEl) {
        errorEl.textContent = t(
          'Network error connecting to backend. If using a VPN in China, please switch to Global Mode.',
          '网络错误：无法连接后端服务。若在境内，请将科学上网/代理软件切换为「全局模式 (Global)」后重试。'
        );
        errorEl.classList.remove('hidden');
      }
      if (infoEl) { infoEl.classList.add('hidden'); }
    }
  }

  function openAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      renderGoogleButton();
    }
  }

  function closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  function logout() {
    localStorage.removeItem('geoscore_token');
    currentUser = null;
    location.reload();
  }

  function updateUI() {
    const navAuth = document.getElementById('nav-auth');
    if (!navAuth) return;

    if (currentUser) {
      const initial = (currentUser.name || currentUser.email)[0].toUpperCase();
      const isPro = !!currentUser.plan && currentUser.plan !== 'free';
      const planLabel = currentUser.plan !== 'free' 
        ? `<span class="px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold bg-[#175428] border border-[#3d4a3d] text-[#4be277]">${currentUser.plan.toUpperCase()}</span>` 
        : '';
      // Escape user data to prevent XSS
      const safeName = escapeHtml(currentUser.name || currentUser.email.split('@')[0]);
      const safeEmail = escapeHtml(currentUser.email);
      const safeAvatar = currentUser.avatar ? escapeHtml(currentUser.avatar) : '';
      navAuth.innerHTML = `
        <div class="relative" id="user-menu-wrapper">
          <button id="user-menu-btn" type="button" class="flex items-center gap-2 text-[13px] text-[#a1a1aa] hover:text-[#e2e2e6] transition-colors cursor-pointer">
            ${safeAvatar
              ? `<img src="${safeAvatar}" class="w-7 h-7 rounded-full border border-[#222730]" alt="avatar" />`
              : `<div class="w-7 h-7 rounded-full bg-[#175428] border border-[#3d4a3d] text-[#4be277] flex items-center justify-center font-mono text-xs font-bold">${escapeHtml(initial)}</div>`
            }
            <span class="hidden sm:inline">${safeName}</span>
            ${planLabel}
          </button>
          <div id="user-dropdown" class="hidden absolute right-0 mt-2 w-48 bg-[#1e2023] border border-[#3d4a3d] rounded-[8px] p-1.5 z-50">
            <div class="px-3 py-2 border-b border-[#222730] font-mono text-[11px] text-[#a1a1aa] truncate">
              ${safeEmail}
            </div>
            ${isPro
              ? `<a href="${t('/#pro-monitor-root', '/zh/#pro-monitor-root')}" class="block px-3 py-2 text-[13px] text-[#e2e2e6] hover:bg-[#282a2d] rounded-[4px] transition-colors">${t('Pro dashboard', 'Pro 控制台')}</a>
                 <a href="https://app.gumroad.com/library" target="_blank" rel="noopener noreferrer" class="block px-3 py-2 text-[13px] text-[#e2e2e6] hover:bg-[#282a2d] rounded-[4px] transition-colors">${t('Manage Billing', '管理订阅')}</a>`
              : `<a href="${t('/pricing/', '/zh/pricing/')}" class="block px-3 py-2 text-[13px] text-[#e2e2e6] hover:bg-[#282a2d] rounded-[4px] transition-colors">${t('Upgrade Plan', '升级方案')}</a>`}
            <button id="logout-btn" type="button" class="w-full text-left px-3 py-2 text-[13px] text-[#ffb4ab] hover:bg-[#282a2d] rounded-[4px] transition-colors cursor-pointer">${t('Sign Out', '退出登录')}</button>
          </div>
        </div>
      `;

      // Dropdown toggle
      const btn = document.getElementById('user-menu-btn');
      const dropdown = document.getElementById('user-dropdown');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdown.classList.toggle('hidden');
      });
      document.addEventListener('click', () => dropdown.classList.add('hidden'));
      document.getElementById('logout-btn').addEventListener('click', logout);
    } else {
      navAuth.innerHTML = `<button id="login-btn" type="button" class="btn-tactile text-[13px] font-medium text-[#e2e2e6] px-3 py-1.5 rounded-[4px] bg-[#1a1c1f] border border-[#222730] hover:border-[#3d4a3d] hover:bg-[#282a2d] cursor-pointer">${t('Sign In', '登录')}</button>`;
      document.getElementById('login-btn').addEventListener('click', openAuthModal);
    }
  }

  async function refreshUser() {
    const token = localStorage.getItem('geoscore_token');
    if (!token) {
      currentUser = null;
      updateUI();
      notifyAuth();
      return null;
    }
    try {
      const resp = await fetchWithTimeout(`${API_BASE}/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (resp.ok) {
        const data = await resp.json();
        currentUser = data.user;
      } else if (resp.status === 401) {
        localStorage.removeItem('geoscore_token');
        currentUser = null;
      }
      updateUI();
      notifyAuth();
      return currentUser;
    } catch (e) {
      return currentUser;
    }
  }

  // Expose for inline buttons
  window.geoscoreAuth = { openAuthModal, logout, getCurrentUser: () => currentUser, refreshUser, api, onAuthChange: (fn) => { authListeners.push(fn); fn(currentUser); } };

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
})();
