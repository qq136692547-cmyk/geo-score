/**
 * GeoScore Pro cloud audit history
 * - openSiteHistory(auth, siteId, host): fetch and render cloud audits for a
 *   monitored site (score trend + rows with status and PDF download)
 * - downloadAuditPdf(auth, auditId): fetch the PDF via Bearer auth and download
 * - saveAuditToCloud(auth, result, btn): save the current audit to the cloud
 */
import { showToast } from '../scripts/toast.js';
import ICONS from '../lib/icons.js';

var IS_ZH = (document.documentElement.lang || 'en').toLowerCase().indexOf('zh') === 0;
function t(en, zh) { return IS_ZH ? zh : en; }

// Bands match scoring.js (86/68/36), keeping Excellent vs Good distinct.
function scoreClass(score) {
  if (score >= 86) return 'text-[#4be277]';
  if (score >= 68) return 'text-[#96d59d]';
  if (score >= 36) return 'text-[#f59e0b]';
  return 'text-[#ef4444]';
}

function fmtDate(sec) {
  var d = new Date(sec * 1000);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function escapeHtml(str) {
  var div = document.createElement('div');
  div.textContent = str == null ? '' : String(str);
  return div.innerHTML;
}

export async function openSiteHistory(auth, siteId, host) {
  var root = document.getElementById('pro-audit-history');
  if (!root) return;
  root.classList.remove('hidden');
  root.innerHTML = '<div class="bg-[#1e2023] border border-[#222730] rounded-[8px] p-5 text-[#a1a1aa] text-sm font-mono">' + t('Loading history...', '正在加载历史...') + '</div>';
  var res;
  try {
    res = await auth.api('/api/audits?site_id=' + encodeURIComponent(siteId) + '&limit=30');
  } catch (e) {
    root.innerHTML = '<div class="bg-[#1e2023] border border-[#ef4444]/30 rounded-[8px] p-5 text-[#ef4444] text-sm">' + t('Failed to load history.', '历史记录加载失败。') + '</div>';
    return;
  }
  if (!res.ok) {
    root.innerHTML = '<div class="bg-[#1e2023] border border-[#ef4444]/30 rounded-[8px] p-5 text-[#ef4444] text-sm">' + t('Failed to load history.', '历史记录加载失败。') + '</div>';
    return;
  }
  var audits = (res.data && res.data.audits) || [];
  var okAudits = audits.filter(function(a) { return a.status === 'ok'; });

  var parts = [];
  parts.push('<div class="bg-[#1e2023] border border-[#222730] rounded-[8px] p-5">');
  parts.push('<div class="flex items-center justify-between mb-1">');
  parts.push('<h3 class="font-semibold text-sm text-[#e2e2e6]">' + t('Cloud history', '云端历史') + ' &mdash; <span class="font-mono text-[#96d59d]">' + escapeHtml(host || '') + '</span></h3>');
  parts.push('<button id="audit-history-close" aria-label="' + t('Close', '关闭') + '" class="btn-tactile p-1 rounded-[4px] bg-[#0c0e11] border border-[#222730] hover:border-[#3d4a3d] text-[#a1a1aa] hover:text-[#e2e2e6] transition cursor-pointer">' + ICONS.close + '</button>');
  parts.push('</div>');
  parts.push('<p class="text-xs text-[#a1a1aa] mb-4">' + t('Weekly automated audits, kept for 30 days.', '每周自动审计，保留 30 天。') + '</p>');
  if (audits.length === 0) {
    parts.push('<p class="text-sm text-[#a1a1aa] py-2">' + t('No audits yet. The first scheduled audit runs on Monday.', '暂无审计记录。首次定时审计将在周一运行。') + '</p>');
  } else {
    if (okAudits.length >= 2) {
      parts.push('<div class="mb-4 p-3 rounded-[8px] bg-[#0c0e11] border border-[#222730]"><canvas id="cloud-trend-canvas"></canvas></div>');
    }
    parts.push('<div class="space-y-1.5">' + audits.map(function(a) {
      var statusCell = a.status === 'ok'
        ? '<span class="font-mono font-bold tabular-nums text-sm ' + scoreClass(a.score) + '">' + a.score + '</span>'
        : '<span class="px-1.5 py-0.5 rounded-[2px] bg-[#ef4444]/15 text-[#ef4444] font-mono text-[11px]">' + t('failed', '失败') + '</span>';
      var pdfBtn = a.status === 'ok'
        ? '<button class="btn-tactile px-2 py-0.5 rounded-[4px] text-xs font-mono bg-[#0c0e11] border border-[#222730] hover:border-[#3d4a3d] text-[#96d59d] hover:text-[#4be277] transition cursor-pointer" data-pdf="' + a.id + '">' + t('PDF', 'PDF') + '</button>'
        : '';
      return '<div class="surface-interactive flex items-center gap-3 py-2 px-3 bg-[#1a1c1f] border border-[#222730] hover:border-[#3d4a3d] rounded-[4px]">' +
        '<span class="text-xs font-mono tabular-nums text-[#a1a1aa] w-24 shrink-0">' + fmtDate(a.created_at) + '</span>' +
        '<span class="flex-1 text-[#d4d4d8] text-xs sm:text-sm font-mono truncate">' + escapeHtml(a.host || a.url || '') + '</span>' +
        statusCell + pdfBtn +
        '</div>';
    }).join('') + '</div>');
  }
  parts.push('</div>');
  root.innerHTML = parts.join('');

  var closeBtn = document.getElementById('audit-history-close');
  if (closeBtn) closeBtn.addEventListener('click', function() { root.classList.add('hidden'); });
  root.querySelectorAll('[data-pdf]').forEach(function(btn) {
    btn.addEventListener('click', function() { downloadAuditPdf(auth, btn.getAttribute('data-pdf')); });
  });
  if (okAudits.length >= 2) {
    initCloudTrend(okAudits);
  }
}

async function initCloudTrend(audits) {
  var canvas = document.getElementById('cloud-trend-canvas');
  if (!canvas) return;
  var mod = await import('chart.js');
  var Chart = mod.Chart;
  Chart.register(...mod.registerables);
  var reversed = audits.slice().reverse();
  new Chart(canvas, {
    type: 'line',
    data: {
      labels: reversed.map(function(a) { return fmtDate(a.created_at); }),
      datasets: [{
        label: 'Score',
        data: reversed.map(function(a) { return a.score; }),
        borderColor: '#4be277',
        backgroundColor: 'rgba(34, 197, 94, 0.12)',
        fill: true,
        tension: 0.3,
        pointBackgroundColor: reversed.map(function(a) {
          return a.score >= 86 ? '#4be277' : a.score >= 68 ? '#96d59d' : a.score >= 36 ? '#f59e0b' : '#ef4444';
        }),
        pointRadius: 4,
        pointBorderColor: '#111317',
        pointBorderWidth: 1.5,
        borderWidth: 2,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      scales: {
        x: { ticks: { color: '#a1a1aa', font: { size: 10, family: "'JetBrains Mono', ui-monospace, monospace" } }, grid: { color: '#222730' } },
        y: { min: 0, max: 100, ticks: { color: '#a1a1aa', font: { size: 10, family: "'JetBrains Mono', ui-monospace, monospace" }, stepSize: 20 }, grid: { color: '#222730' } }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0c0e11',
          titleColor: '#e2e2e6',
          bodyColor: '#e2e2e6',
          borderColor: '#3d4a3d',
          borderWidth: 1,
          padding: 10,
          displayColors: false,
          callbacks: { label: function(ctx) { return 'Score: ' + ctx.parsed.y + '/100'; } }
        }
      }
    }
  });
}

export async function downloadAuditPdf(auth, auditId) {
  var resp;
  try {
    resp = await auth.api('/api/audits/' + encodeURIComponent(auditId) + '/pdf', { raw: true });
  } catch (e) {
    showToast(t('Network error while exporting PDF.', '导出 PDF 时网络错误。'), 'error');
    return;
  }
  if (!resp.ok) {
    showToast(t('Failed to export PDF.', 'PDF 导出失败。'), 'error');
    return;
  }
  var blob = await resp.blob();
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'geo-audit-' + auditId + '.pdf';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

export async function saveAuditToCloud(auth, result, btn) {
  if (!result || !result.url || !btn) return;
  btn.disabled = true;
  var original = btn.textContent;
  btn.textContent = t('Saving...', '保存中...');
  try {
    var res = await auth.api('/api/audits', { method: 'POST', body: { url: result.url, result: result } });
    btn.textContent = res.ok ? t('Saved to cloud', '已保存到云端') : ((res.data && res.data.error) || t('Save failed', '保存失败'));
  } catch (e) {
    btn.textContent = t('Network error', '网络错误');
  }
  setTimeout(function() { btn.textContent = original; btn.disabled = false; }, 2500);
}
