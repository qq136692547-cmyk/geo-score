var IS_ZH = (document.documentElement.lang || 'en').toLowerCase().indexOf('zh') === 0;
function t(en, zh) { return IS_ZH ? zh : en; }

const LEVEL_ZH = { Excellent: "优秀", Good: "良好", Basic: "基础", Critical: "较差" };

const STROKE_CLR = {
  Excellent: "#4be277",
  Good: "#96d59d",
  Basic: "#f59e0b",
  Critical: "#ef4444"
};

const BADGE_CLS = {
  Excellent: "bg-[#22c55e] text-[#003915] border border-[#4be277]/40",
  Good: "bg-[#1a1c1f] text-[#96d59d] border border-[#3d4a3d]",
  Basic: "bg-[#f59e0b]/15 text-[#f59e0b] border border-[#f59e0b]/40",
  Critical: "bg-[#ef4444]/15 text-[#ef4444] border border-[#ef4444]/40"
};

const RING_CIRCUMFERENCE = 263.89;

export function renderScoreHeader(r) {
  var score = Math.max(0, Math.min(100, Number(r.score) || 0));
  var targetOffset = (RING_CIRCUMFERENCE * (1 - score / 100)).toFixed(2);
  var strokeColor = STROKE_CLR[r.level] || STROKE_CLR.Critical;
  var badgeClass = BADGE_CLS[r.level] || BADGE_CLS.Critical;
  var levelLabel = IS_ZH ? (LEVEL_ZH[r.level] || r.level) : r.level;

  return '<div class="stagger-section fade-in-delay-1 flex flex-col lg:flex-row items-center gap-6 lg:gap-8 mb-8 p-6 lg:p-8 bg-[#1e2023] border border-[#222730] rounded-[8px]">' +
    '<div class="relative w-28 h-28 flex-shrink-0 flex items-center justify-center">' +
      '<svg class="w-28 h-28 -rotate-90" viewBox="0 0 100 100">' +
        '<circle cx="50" cy="50" r="42" fill="none" stroke="#282a2d" stroke-width="7"/>' +
        '<circle cx="50" cy="50" r="42" fill="none" stroke="' + strokeColor + '" stroke-width="7" stroke-linecap="butt" stroke-dasharray="263.89" stroke-dashoffset="263.89" data-target-offset="' + targetOffset + '" class="score-ring"/>' +
      '</svg>' +
      '<div class="absolute inset-0 flex flex-col items-center justify-center">' +
        '<span data-score-counter="' + score + '" class="text-3xl font-bold font-mono tabular-nums text-[#e2e2e6] leading-none">' + score + '</span>' +
        '<span class="text-[11px] font-mono tabular-nums text-[#a1a1aa] mt-1">/ 100</span>' +
      '</div>' +
    '</div>' +
    '<div class="flex-1 text-center lg:text-left min-w-0">' +
      '<h1 class="text-xl sm:text-2xl font-semibold text-[#e2e2e6] tracking-tight mb-2">' + t('GEO Audit Report', 'GEO 审计报告') + '</h1>' +
      '<a href="' + r.url + '" target="_blank" rel="noopener" class="inline-block px-2.5 py-1 rounded-[4px] bg-[#0c0e11] border border-[#222730] hover:border-[#3d4a3d] text-[#96d59d] hover:text-[#4be277] text-xs font-mono break-all transition-colors">' + r.url + '</a>' +
      '<div class="mt-3 flex flex-wrap gap-2 justify-center lg:justify-start">' +
        '<span class="px-2 py-0.5 rounded-[2px] text-[11px] font-mono font-semibold uppercase tracking-wider ' + badgeClass + '">' + levelLabel + '</span>' +
        '<span class="px-2 py-0.5 rounded-[2px] text-[11px] font-mono tabular-nums bg-[#0c0e11] border border-[#222730] text-[#a1a1aa]">' + r.timestamp + '</span>' +
      '</div>' +
      '<p class="mt-3 text-sm text-[#a1a1aa] leading-relaxed">' + r.summary + '</p>' +
    '</div>' +
  '</div>';
}
