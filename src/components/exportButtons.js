import ICONS from '../lib/icons.js';

export function renderExportButtons() {
  var btnCls = 'btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-[4px] text-xs font-mono font-medium bg-[#1e2023] border border-[#222730] hover:bg-[#282a2d] hover:border-[#3d4a3d] text-[#e2e2e6] transition cursor-pointer';
  return `<div class="stagger-section fade-in-delay-7 flex flex-wrap gap-3 justify-center mb-10">
    <button onclick="doExport('md')" class="${btnCls}">${ICONS.markdown} Markdown</button>
    <button onclick="doExport('html')" class="${btnCls}">${ICONS.globe} HTML</button>
    <button onclick="doExport('json')" class="${btnCls}">${ICONS.json} JSON</button>
    <button onclick="doExport('csv')" class="${btnCls}">${ICONS.csv} CSV</button>
    </div>`;
}
