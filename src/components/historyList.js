var IS_ZH = (document.documentElement.lang || 'en').toLowerCase().indexOf('zh') === 0;
function t(en, zh) { return IS_ZH ? zh : en; }

const LEVEL_CLR = {
  Excellent: "text-[#4be277]",
  Good: "text-[#96d59d]",
  Basic: "text-[#f59e0b]",
  Critical: "text-[#ef4444]"
};

export function renderHistoryList(history) {
  if (!history || history.length === 0) return "";
  return '<div class="bg-[#1e2023] border border-[#222730] rounded-[8px] p-4 text-sm">' +
    '<div class="text-[#a1a1aa] mb-2.5 text-[11px] font-mono uppercase tracking-wider font-semibold">' + t('Recent Audits', '最近审计') + '</div>' +
    '<div class="space-y-1">' +
    history.slice(0, 5).map(function(e) {
      var levelCls = LEVEL_CLR[e.level] || "text-[#a1a1aa]";
      var safeUrl = e.url.replace(/"/g, "&quot;");
      return '<div class="surface-interactive flex justify-between items-center py-2 px-3 bg-[#1a1c1f] border border-[#222730] hover:border-[#3d4a3d] rounded-[4px] cursor-pointer" data-url="' + safeUrl + '">' +
        '<span class="text-[#d4d4d8] text-xs sm:text-sm font-mono truncate mr-3">' + safeUrl + '</span>' +
        '<span class="font-mono font-bold tabular-nums text-sm ' + levelCls + '">' + e.score + '</span>' +
      '</div>';
    }).join("") +
    '</div></div>';
}
