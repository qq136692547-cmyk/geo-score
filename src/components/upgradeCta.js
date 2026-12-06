var IS_ZH = (document.documentElement.lang || 'en').toLowerCase().indexOf('zh') === 0;
function t(en, zh) { return IS_ZH ? zh : en; }

function bucket(score) {
  if (score < 60) return 'low';
  if (score < 68) return 'mid';
  return 'high';
}

function priorityFixCount(r) {
  if (!r || !r.recommendations || !r.recommendations.length) return 0;
  return r.recommendations.filter(function(x) { return x.priority === 'high'; }).length;
}

var BTN_CLS = 'btn-tactile inline-block px-4 py-2.5 rounded-[4px] font-semibold text-sm bg-[#22c55e] hover:bg-[#4be277] text-[#003915] transition cursor-pointer';

function ctaShell(title, bodyHtml, btnHtml, isHighlighted) {
  var borderCls = isHighlighted ? 'border-[#3d4a3d]' : 'border-[#222730]';
  return '<div class="stagger-section bg-[#1e2023] border ' + borderCls + ' rounded-[8px] p-6 mb-8">' +
    '<h3 class="text-base font-semibold text-[#e2e2e6] mb-2">' + title + '</h3>' +
    '<div class="text-sm text-[#a1a1aa] leading-relaxed">' + bodyHtml + '</div>' +
    btnHtml +
    '</div>';
}

function renderPrimary(r, hasFixFiles) {
  var b = bucket(r.score);
  var pricingHref = IS_ZH ? '/zh/pricing/' : '/pricing/';

  if (b === 'low') {
    var n = priorityFixCount(r);
    var title = n > 0
      ? t('Your site has ' + n + ' priority ' + (n === 1 ? 'fix' : 'fixes') + ' this run', '你的站这次有 ' + n + ' 项优先修复项')
      : t('There are still items worth verifying', '仍有需要验证的项');
    // Only point at the fix files if they actually rendered. fixFilesPanel
    // returns nothing when the stored result has no `raw` payload, and then
    // "the free fix files above" would be a claim about a panel that is not on
    // the page.
    var freePath = hasFixFiles === false
      ? t('You can fix these yourself — the checks that failed and the exact items to change are listed above.', '这些你可以自己改——上面列了失败的检查和具体要改的项。')
      : t('You can fix these yourself with the free fix files above — that path costs nothing.', '这些你可以用上面的免费修复文件自己改，那条路不花钱。');
    var body = freePath + ' ' + t(
      'If you would rather not touch robots.txt, Product schema and llms.txt on a live store, we rebuild them from your actual catalog and re-audit after you deploy.',
      '如果你不想在正在营业的店上动 robots.txt、Product schema 和 llms.txt，我们按你的真实商品目录重做这些文件，并在你部署后重新审计。'
    );
    // The primary ask for a low scorer is the done-for-you service, not the
    // subscription. A site that just failed 20+ checks needs work performed, and
    // monitoring a broken baseline sells the wrong thing. Reversed 2026-11-01:
    // the Fix Pack used to be a quiet text link under a "track this site" button.
    var fixpackHref = IS_ZH ? '/zh/fixpack/' : '/fixpack/';
    var btn = '<a href="' + fixpackHref + '" data-cta-id="result_fixpack" data-cta-placement="primary" class="mt-4 ' + BTN_CLS + '">' + t('Get these fixed for me — $49, 48h →', '帮我改好这些——$49，48 小时 →') + '</a>';
    var compare = '<div class="mt-5 pt-5 border-t border-[#222730]"><div class="grid grid-cols-2 gap-3 text-sm">' +
        '<div class="rounded-[4px] bg-[#0c0e11] border border-[#222730] p-3"><div class="text-xs font-mono text-[#a1a1aa] mb-1">' + t('This run', '本次') + '</div><div class="font-mono font-bold tabular-nums text-[#e2e2e6]">' + r.score + ' · ' + (r.timestamp || '') + '</div></div>' +
        '<div class="rounded-[4px] bg-[#0c0e11] border border-[#222730] p-3"><div class="text-xs font-mono text-[#a1a1aa] mb-1">' + t('Next', '下次') + '</div><div class="text-[#a1a1aa]">' + t('To be re-checked', '待复查') + '</div></div>' +
      '</div>' +
      '<p class="mt-2 text-xs text-[#a1a1aa]">' + t('One check gives you a baseline; continuous monitoring tells you when that baseline changes.', '一次检测给你基线；持续监测告诉你基线何时变化。') + '</p>' +
      '<div class="mt-3"><a href="' + pricingHref + '" data-cta-id="result_monitor" data-cta-placement="primary-secondary" class="text-sm text-[#96d59d] hover:text-[#4be277] hover:underline">' + t('Or track this site weekly instead →', '或者改为每周跟踪这个站 →') + '</a></div></div>';
    return ctaShell(title, body, btn + compare, true);
  }

  if (b === 'mid') {
    var title2 = t(r.score + ' sits in the "workable basics, no clear edge" range', r.score + ' 分处在“基础能用、差异未拉开”的区间');
    var body2 = t(
      'When competing with peers, what matters more is whether an AI answer would actually mention your site. Pro includes a content-based AI visibility simulation — an estimate, not live engine traffic.',
      '和同行竞争时，更值得验证的是 AI 回答会不会提到你的站。Pro 提供基于网页内容的 AI 可见性模拟——是估算，不代表真实引擎流量。'
    );
    var btn2 = '<a href="' + pricingHref + '" data-cta-id="result_visibility" data-cta-placement="primary" class="mt-4 ' + BTN_CLS + '">' + t('See what Pro includes', '查看 Pro 包含什么') + '</a>';
    return ctaShell(title2, body2, btn2, true);
  }

  var title3 = t(r.score + ' means the basics have no obvious problems', r.score + ' 分说明基础没有明显问题');
  var body3 = t(
    'The score alone cannot prove an AI answer will mention your site. Pro includes a content-based AI visibility simulation — an estimate, not live engine traffic.',
    '分数本身不能证明 AI 会在回答里提到你的站。Pro 提供基于网页内容的 AI 可见性模拟——是估算，不代表真实引擎流量。'
  );
  var btn3 = '<a href="' + pricingHref + '" data-cta-id="result_visibility" data-cta-placement="primary" class="mt-4 ' + BTN_CLS + '">' + t('See what Pro includes', '查看 Pro 包含什么') + '</a>';
  return ctaShell(title3, body3, btn3, true);
}

function renderLead(r) {
  // For a low scorer the primary ask above is already "we do it for $49". Two
  // cards both offering to "help me fix it" split the same intent, and the free
  // one is the softer option, so it wins — against the money path. Reframe the
  // lead card as the fallback for people who are not ready to spend, so it
  // captures the email without competing with the paid offer.
  var isLow = r.score < 60;
  var prompt = isLow
    ? t('Not ready to spend $49? Leave your email — anan will tell you the first 3 things to fix, free.', '还不想花 $49？留下邮箱，anan 会免费告诉你先改哪 3 项。')
    : t('Got the files, but not sure how to put them on your site?', '文件拿到了，但不确定怎么放到网站上？');
  var toggleLabel = isLow
    ? t('Get the free 3-item review', '免费看先改哪 3 项')
    : t('Help me fix it', '我来帮你修');
  return '<div class="stagger-section bg-[#1e2023] border border-[#222730] rounded-[8px] p-6 mb-8">' +
    '<div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">' +
      '<div class="text-sm font-semibold text-[#e2e2e6]">' + prompt + '</div>' +
      '<button type="button" data-cta-id="result_lead" data-cta-action="lead-toggle" class="' + BTN_CLS + ' whitespace-nowrap">' + toggleLabel + '</button>' +
    '</div>' +
    '<div id="lead-entry-form" class="hidden mt-5 pt-5 border-t border-[#222730]">' +
      '<p class="text-sm text-[#a1a1aa] mb-3">' + t('Leave your email — anan will look at this run and tell you the first 3 things to fix.', '留下邮箱，anan 会看你的这次结果，告诉你先改哪 3 项。') + '</p>' +
      '<label class="block text-xs font-mono text-[#a1a1aa] mb-1" for="lead-email">' + t('Email', '邮箱') + '</label>' +
      '<input id="lead-email" type="email" autocomplete="email" placeholder="you@example.com" class="w-full px-3 py-2 mb-3 rounded-[4px] bg-[#0c0e11] border border-[#222730] text-sm font-mono text-[#e2e2e6] placeholder:text-[#869585] focus:border-[#4be277] outline-none" />' +
      '<label class="flex items-start gap-2 mb-3 text-xs text-[#a1a1aa] cursor-pointer">' +
        '<input id="lead-consent" type="checkbox" class="mt-0.5" />' +
        '<span>' + t('I agree that GeoScore may contact me at this email about this check.', '我同意 GeoScore 使用此邮箱就本次检测结果联系我。') + '</span>' +
      '</label>' +
      '<p class="text-xs text-[#869585] mb-3">' + t('We ask for your email only to reply about this check; no ads, no third parties. Operator: GeoScore Team · hello@geoscore.help', '需要邮箱是为了回复这次检测；不发广告，不提供给第三方。运营：GeoScore 团队 · hello@geoscore.help') + '</p>' +
      '<button type="button" data-cta-id="result_lead" data-cta-action="lead-submit" class="' + BTN_CLS + '">' + t('Send', '发送') + '</button>' +
      '<p id="lead-status" class="text-xs mt-3" role="status" aria-live="polite"></p>' +
    '</div>' +
    '</div>';
}

export function renderUpgradeCta(r, placement, hasFixFiles) {
  if (!r || typeof r.score !== 'number') return '';
  if (placement === 'primary') return renderPrimary(r, hasFixFiles);
  if (placement === 'lead') return renderLead(r);
  return '';
}
