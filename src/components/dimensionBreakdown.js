import ICONS from '../lib/icons.js';

var IS_ZH = (document.documentElement.lang || 'en').toLowerCase().indexOf('zh') === 0;
function t(en, zh) { return IS_ZH ? zh : en; }

const LABELS_ZH = { aiCrawlability: "AI 可爬取性", aiGuidance: "AI 引导", structuredData: "结构化数据", metaSocial: "Meta 与社交", contentQuality: "内容质量", eeat: "E-E-A-T", brandEntity: "品牌与实体", citationReadiness: "引用就绪度", discoveryEndpoints: "发现端点", agentFriendliness: "Agent 友好度", freshness: "内容新鲜度" };

const LABELS = { aiCrawlability: "AI Crawlability", aiGuidance: "AI Guidance", structuredData: "Structured Data", metaSocial: "Meta & Social", contentQuality: "Content Quality", eeat: "E-E-A-T", brandEntity: "Brand & Entity", citationReadiness: "Citation Readiness", discoveryEndpoints: "Discovery", agentFriendliness: "Agent Friendly", freshness: "Freshness" };

export function renderDimensionBreakdown(dimensions) {
  const dimKeys = Object.keys(dimensions);
  return '<div class="stagger-section fade-in-delay-3 bg-[#1e2023] border border-[#222730] rounded-[8px] p-6 mb-8">' +
    '<div class="flex items-center justify-between pb-4 mb-5 border-b border-[#222730]">' +
      '<h2 class="text-lg font-semibold text-[#e2e2e6]">' + t('Dimension Breakdown', '维度分解') + '</h2>' +
      '<span class="text-[11px] font-mono uppercase tracking-wider text-[#a1a1aa]">' + t('WEIGHTED MATRIX', '权重矩阵') + '</span>' +
    '</div>' +
    '<div class="space-y-3">' +
    dimKeys.map(function(k, idx) {
      var d = dimensions[k];
      var label = IS_ZH ? (LABELS_ZH[k] || k) : (LABELS[k] || k);
      var pct = d.percentage || 0;
      var barColor = pct >= 80 ? 'bg-geo-400' : pct >= 50 ? 'bg-warn-500' : 'bg-danger-500';
      var pctTextColor = pct >= 80 ? 'text-[#4be277]' : pct >= 50 ? 'text-[#f59e0b]' : 'text-[#ef4444]';
      var checkCount = (d.passed || 0) + "/" + (d.total || d.checks || 0);
      var rawItems = d.items || d.checks || [];
      var items = rawItems.map(function(item) {
        var pass = item.pass !== undefined ? item.pass : item.passed;
        var icon = pass ? ICONS.check : ICONS.cross;
        var iconCls = pass ? 'text-[#4be277]' : 'text-[#ef4444]';
        return '<div class="flex items-start gap-2 py-1 text-sm"><span class="flex-shrink-0 mt-0.5 ' + iconCls + '">' + icon + '</span><span class="text-[#d4d4d8]">' + item.label + '</span></div>';
      }).join("");
      return '<div class="surface-interactive bg-[#1a1c1f] border border-[#222730] hover:border-[#3d4a3d] rounded-[8px] p-4">' +
        '<div class="flex justify-between items-center gap-2 mb-2">' +
          '<span class="text-sm font-medium text-[#e2e2e6]">' + label + '</span>' +
          '<span class="text-xs font-mono tabular-nums ' + pctTextColor + '">' + t('completion', '完成度') + ' ' + pct + '% &middot; ' + checkCount + '</span>' +
        '</div>' +
        '<div class="w-full h-1.5 rounded-[2px] bg-[#0c0e11] overflow-hidden"><div class="h-full rounded-[2px] bar-animate ' + barColor + '" style="width:' + pct + '%;--stagger-i:' + Math.min(idx, 10) + '"></div></div>' +
        (items ? '<div class="mt-3 pt-2.5 border-t border-[#222730]/70 space-y-0.5">' + items + '</div>' : '') +
      '</div>';
    }).join("") +
    '</div></div>';
}
