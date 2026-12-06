var IS_ZH = (document.documentElement.lang || 'en').toLowerCase().indexOf('zh') === 0;
function t(en, zh) { return IS_ZH ? zh : en; }

export function renderFixesPanel(recommendations) {
  var html = '<div class="stagger-section fade-in-delay-6 bg-[#1e2023] border border-[#222730] rounded-[8px] p-6 mb-8">' +
    '<h2 class="text-lg font-semibold text-[#e2e2e6] mb-5">' + t('Prioritized Fixes', '优先修复建议') + '</h2>';
  if (recommendations && recommendations.length > 0) {
    html += '<div class="space-y-3">' +
      recommendations.slice(0, 15).map(function(rec, i) {
        var priCls = rec.priority === "high" ? "border-l-[#ef4444]" : (rec.priority === "medium" ? "border-l-[#f59e0b]" : "border-l-[#869585]");
        var badgeCls = rec.priority === "high"
          ? "bg-[#ef4444]/15 text-[#ffb4ab] border border-[#ef4444]/30"
          : (rec.priority === "medium" ? "bg-[#f59e0b]/15 text-[#f59e0b] border border-[#f59e0b]/30" : "bg-[#0c0e11] text-[#a1a1aa] border border-[#222730]");
        var priLabel = rec.priority === "high" ? t("high", "高") : (rec.priority === "medium" ? t("medium", "中") : t("low", "低"));
        return '<div class="surface-interactive flex items-start gap-3 text-sm p-4 rounded-[8px] bg-[#1a1c1f] border border-[#222730] hover:border-[#3d4a3d] border-l-2 ' + priCls + '">' +
          '<span class="mt-0.5 flex-shrink-0 w-6 h-6 rounded-[4px] flex items-center justify-center text-xs font-mono font-semibold tabular-nums bg-[#0c0e11] border border-[#222730] text-[#a1a1aa]">' + (i + 1) + '</span>' +
          '<div class="flex-1 min-w-0">' +
            '<div class="text-[#e2e2e6] font-medium">' + rec.issue + '</div>' +
            '<div class="text-[#a1a1aa] mt-1">' + rec.fix + '</div>' +
            '<div class="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-mono">' +
              '<span class="px-1.5 py-0.5 rounded-[2px] uppercase ' + badgeCls + '">' + priLabel + '</span>' +
              '<span class="text-[#869585]">' + rec.dimension + '</span>' +
            '</div>' +
          '</div></div>';
      }).join("") +
      '</div>';
  } else { html += '<p class="text-[#a1a1aa] text-sm">' + t('No issues found!', '未发现问题！') + '</p>'; }
  html += '</div>';
  return html;
}
