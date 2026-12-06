var IS_ZH = (document.documentElement.lang || 'en').toLowerCase().indexOf('zh') === 0;
function t(en, zh) { return IS_ZH ? zh : en; }

var DIM_LABELS_ZH = { aiCrawlability: "AI 可爬取性", aiGuidance: "AI 引导", structuredData: "结构化数据", metaSocial: "Meta 与社交", contentQuality: "内容质量", eeat: "E-E-A-T", brandEntity: "品牌与实体", citationReadiness: "引用就绪度", discoveryEndpoints: "发现端点", agentFriendliness: "Agent 友好度", freshness: "内容新鲜度" };
var DIM_LABELS = { aiCrawlability: "AI Crawlability", aiGuidance: "AI Guidance", structuredData: "Structured Data", metaSocial: "Meta & Social", contentQuality: "Content Quality", eeat: "E-E-A-T", brandEntity: "Brand & Entity", citationReadiness: "Citation Readiness", discoveryEndpoints: "Discovery", agentFriendliness: "Agent Friendly", freshness: "Freshness" };

export function renderComparisonPanel(selected) {
  if (!selected || selected.length < 2) return "";
  var dimKeys = Object.keys(DIM_LABELS);
  return '<div class="stagger-section fade-in-delay-5 bg-[#1e2023] border border-[#222730] rounded-[8px] p-6 mb-8">' +
    '<h2 class="text-lg font-semibold text-[#e2e2e6] mb-4">' + t('Multi-Site Comparison', '多站点对比') + '</h2>' +
    '<div class="overflow-x-auto"><table class="w-full text-sm">' +
    '<thead><tr class="border-b border-[#222730]"><th class="pb-2.5 pr-3 text-left text-xs font-mono uppercase tracking-wider text-[#a1a1aa] font-medium">' + t('Dimension', '维度') + '</th>' +
    selected.map(function(s) {
      return '<th class="pb-2.5 pr-3 text-left font-mono text-xs ' + lc(s.level) + '">' + s.url + '<br/><span class="text-sm font-bold tabular-nums">' + s.score + '</span></th>';
    }).join("") +
    '</tr></thead><tbody>' +
    dimKeys.map(function(k, rowIdx) {
      return '<tr class="border-b border-[#222730]/70">' +
        '<td class="py-2.5 pr-3 text-[#d4d4d8] text-xs">' + (IS_ZH ? (DIM_LABELS_ZH[k] || k) : DIM_LABELS[k]) + '</td>' +
        selected.map(function(s) {
          var pct = s.dimensions && s.dimensions[k] != null ? s.dimensions[k] : 0;
          var bc = pct >= 80 ? "bg-geo-400" : pct >= 50 ? "bg-warn-500" : "bg-danger-500";
          return '<td class="py-2.5 pr-3"><div class="flex items-center gap-2">' +
            '<div class="w-16 h-1.5 rounded-[2px] bg-[#0c0e11] overflow-hidden">' +
              '<div class="h-full rounded-[2px] bar-animate ' + bc + '" style="width:' + pct + '%;--stagger-i:' + Math.min(rowIdx, 10) + '"></div>' +
            '</div>' +
            '<span class="text-xs font-mono tabular-nums text-[#a1a1aa]">' + pct + '%</span>' +
          '</div></td>';
        }).join("") +
        '</tr>';
    }).join("") +
    '</tbody></table></div></div>';
}

function lc(l) {
  return l === "Excellent" ? "text-[#4be277]" : l === "Good" ? "text-[#96d59d]" : l === "Basic" ? "text-[#f59e0b]" : "text-[#ef4444]";
}
