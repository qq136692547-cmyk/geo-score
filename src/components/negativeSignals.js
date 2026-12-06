import ICONS from '../lib/icons.js';

var IS_ZH = (document.documentElement.lang || 'en').toLowerCase().indexOf('zh') === 0;
function t(en, zh) { return IS_ZH ? zh : en; }

export function renderNegativeSignals(signals) {
  if (!signals || !signals.checks || signals.checks.length === 0) return "";
  var found = signals.checks.filter(function(s) { return !s.passed; }).length;
  return '<div class="stagger-section fade-in-delay-4 bg-[#1e2023] border border-[#ef4444]/30 rounded-[8px] p-6 mb-8">' +
    '<h2 class="flex items-center gap-2 text-lg font-semibold mb-4 text-[#ef4444] tabular-nums">' +
      '<span class="flex-shrink-0">' + ICONS.alert + '</span>' +
      '<span>' + t('Negative Signals (' + found + ' found)', '负面信号（发现 ' + found + ' 个）') + '</span>' +
    '</h2>' +
    '<div class="space-y-2">' +
    signals.checks.map(function(s) {
      var icon = s.passed ? ICONS.check : ICONS.cross;
      var cls = s.passed ? 'text-[#4be277]' : 'text-[#ef4444]';
      return '<div class="flex items-start gap-2.5 px-3 py-2 rounded-[4px] bg-[#1a1c1f] border border-[#222730] text-sm">' +
        '<span class="flex-shrink-0 mt-0.5 ' + cls + '">' + icon + '</span>' +
        '<span class="text-[#d4d4d8]">' + s.label + '</span>' +
      '</div>';
    }).join("") +
    '</div></div>';
}
