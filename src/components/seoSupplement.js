import ICONS from '../lib/icons.js';

var IS_ZH = (document.documentElement.lang || 'en').toLowerCase().indexOf('zh') === 0;
function t(en, zh) { return IS_ZH ? zh : en; }

export function renderSeoSupplement(s) {
  if (!s) return "";
  var checks = [
    { label: t("HTTPS", "HTTPS"), ok: s.https },
    { label: t("Title Tag", "标题标签"), ok: s.hasTitle },
    { label: t("Meta Description", "Meta 描述"), ok: s.hasMetaDesc },
    { label: t("Responsive Viewport", "响应式视口"), ok: s.responsive }
  ];
  return '<div class="stagger-section fade-in-delay-5 bg-[#1e2023] border border-[#222730] rounded-[8px] p-6 mb-8">' +
    '<h2 class="text-lg font-semibold text-[#e2e2e6] mb-4">' + t('SEO Supplement <span class="text-xs font-mono text-[#a1a1aa] font-normal">(informational)</span>', 'SEO 补充 <span class="text-xs font-mono text-[#a1a1aa] font-normal">（仅供参考）</span>') + '</h2>' +
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-3">' +
    checks.map(function(c) {
      var icon = c.ok ? ICONS.check : ICONS.cross;
      var cls = c.ok ? 'text-[#4be277]' : 'text-[#ef4444]';
      return '<div class="surface-interactive bg-[#1a1c1f] border border-[#222730] hover:border-[#3d4a3d] rounded-[8px] p-4 text-center">' +
        '<div class="flex justify-center mb-1.5 ' + cls + '">' + icon + '</div>' +
        '<div class="text-xs font-mono text-[#a1a1aa]">' + c.label + '</div>' +
      '</div>';
    }).join("") +
    '</div></div>';
}
