/**
 * GeoScore Pro monitoring panel
 * Renders monitored sites into #pro-sites-list and wires the add form
 * (#pro-add-form). Delegates delete / history actions. Requires the
 * window.geoscoreAuth.api() wrapper (see auth.js).
 */
import { openSiteHistory } from './auditHistory.js';
import { openVisibility } from './visibilityPanel.js';
import { showToast } from '../scripts/toast.js';

var IS_ZH = (document.documentElement.lang || 'en').toLowerCase().indexOf('zh') === 0;
function t(en, zh) { return IS_ZH ? zh : en; }

var MAX_SITES = 5;

function getPlanMaxSites(auth) {
  var user = auth && auth.getCurrentUser ? auth.getCurrentUser() : null;
  var plan = user && user.plan;
  if (plan === 'agency') return 50;
  if (plan === 'studio') return 15;
  return MAX_SITES;
}

// Bands match scoring.js (86/68/36), keeping Excellent vs Good visually distinct.
function scoreClass(score) {
  if (score >= 86) return 'text-[#4be277]';
  if (score >= 68) return 'text-[#96d59d]';
  if (score >= 36) return 'text-[#f59e0b]';
  return 'text-[#ef4444]';
}

function fmtDate(sec) {
  if (!sec) return t('Never', '从未');
  var d = new Date(sec * 1000);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function escapeHtml(str) {
  var div = document.createElement('div');
  div.textContent = str == null ? '' : String(str);
  return div.innerHTML;
}

export function initSitesPanel(auth) {
  var form = document.getElementById('pro-add-form');
  var input = document.getElementById('pro-site-input');
  var list = document.getElementById('pro-sites-list');
  var count = document.getElementById('pro-monitor-count');
  if (!form || !list) return;

  form.addEventListener('submit', async function(e) {
    e.preventDefault();
    var raw = (input.value || '').trim();
    if (!raw) return;
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      var res = await auth.api('/api/sites', { method: 'POST', body: { url: raw } });
      if (res.ok) {
        input.value = '';
        await refreshSites(auth, list, count);
      } else {
        showToast((res.data && res.data.error) ? res.data.error : t('Failed to add domain.', '添加域名失败。'), 'error');
      }
    } catch (err) {
      showToast(t('Network error while adding the domain.', '添加域名时网络错误。'), 'error');
    }
    btn.disabled = false;
  });

  list.addEventListener('click', function(e) {
    var del = e.target.closest('[data-delete]');
    if (del) {
      var id = del.getAttribute('data-delete');
      del.disabled = true;
      auth.api('/api/sites?id=' + encodeURIComponent(id), { method: 'DELETE' })
        .then(function() { return refreshSites(auth, list, count); })
        .catch(function() { del.disabled = false; showToast(t('Failed to delete the domain.', '删除域名失败。'), 'error'); });
      return;
    }
    var vis = e.target.closest('[data-visibility]');
    if (vis) {
      openVisibility(auth, { id: vis.getAttribute('data-visibility'), host: vis.getAttribute('data-host'), url: vis.getAttribute('data-url') });
      return;
    }
    var hist = e.target.closest('[data-history]');
    if (hist) {
      openSiteHistory(auth, hist.getAttribute('data-history'), hist.getAttribute('data-host'));
    }
  });

  refreshSites(auth, list, count);
}

async function refreshSites(auth, list, count) {
  list.innerHTML = '<div class="text-[#a1a1aa] text-xs font-mono py-2">' + t('Loading...', '加载中...') + '</div>';
  var res;
  try {
    res = await auth.api('/api/sites');
  } catch (e) {
    list.innerHTML = '<div class="text-[#ef4444] text-xs font-mono py-2">' + t('Failed to load monitored domains.', '监控域名加载失败。') + '</div>';
    return;
  }
  if (!res.ok) { list.innerHTML = ''; return; }
  var sites = (res.data && res.data.sites) || [];
  var maxSites = (res.data && res.data.max_sites) || getPlanMaxSites(auth);
  if (count) count.textContent = sites.length + '/' + maxSites + ' ' + t('domains', '个域名');
  if (sites.length === 0) {
    list.innerHTML = '<div class="text-[#a1a1aa] text-xs py-2">' + t('No monitored domains yet. Add your first domain above.', '还没有监控域名，请在上面添加第一个域名。') + '</div>';
    return;
  }
  list.innerHTML = '<div class="space-y-1.5">' + sites.map(function(s) {
    var scoreCell = s.last_score != null
      ? '<span class="font-mono font-bold tabular-nums text-sm ' + scoreClass(s.last_score) + '">' + s.last_score + '</span>'
      : '<span class="font-mono text-[#869585]">&mdash;</span>';
    var statusCell = s.consecutive_failures >= 3
      ? '<span class="px-1.5 py-0.5 rounded-[2px] bg-[#ef4444]/15 text-[#ef4444] font-mono text-[11px]">' + t('failed', '失败') + '</span>'
      : '<span class="text-xs font-mono tabular-nums text-[#a1a1aa]">' + fmtDate(s.last_audit_at) + '</span>';
    var actionCls = 'btn-tactile px-2 py-0.5 rounded-[4px] text-xs font-mono bg-[#0c0e11] border border-[#222730] hover:border-[#3d4a3d] transition cursor-pointer';
    return '<div class="surface-interactive flex items-center gap-3 py-2 px-3 bg-[#1a1c1f] border border-[#222730] hover:border-[#3d4a3d] rounded-[4px]">' +
      '<span class="flex-1 text-[#e2e2e6] text-xs sm:text-sm font-mono truncate">' + escapeHtml(s.host) + '</span>' +
      scoreCell +
      statusCell +
      '<button class="' + actionCls + ' text-[#96d59d] hover:text-[#4be277]" data-visibility="' + s.id + '" data-host="' + escapeHtml(s.host) + '" data-url="' + escapeHtml(s.url) + '">AI</button>' +
      '<button class="' + actionCls + ' text-[#96d59d] hover:text-[#4be277]" data-history="' + s.id + '" data-host="' + escapeHtml(s.host) + '">' + t('History', '历史') + '</button>' +
      '<button class="' + actionCls + ' text-[#ffb4ab] hover:text-[#ef4444]" data-delete="' + s.id + '">' + t('Remove', '移除') + '</button>' +
      '</div>';
  }).join('') + '</div>';
}
