/**
 * GeoScore toast notifications
 * Non-blocking replacement for the browser alert dialog.
 * showToast(message, type) where type is 'info' | 'success' | 'warn' | 'error'.
 * Flat Obsidian Telemetry surface (#1e2023 + 1px #222730 + 2px semantic left accent).
 */

var CONTAINER_ID = 'geoscore-toast-container';

var DURATIONS = { info: 5000, success: 5000, warn: 6000, error: 8000 };

var ACCENTS = {
  info: '#96d59d',
  success: '#4be277',
  warn: '#f59e0b',
  error: '#ef4444'
};

var TOAST_SVGS = {
  info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
  success: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
  warn: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  error: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
};

function getContainer() {
  var host = document.getElementById(CONTAINER_ID);
  if (host) return host;
  host = document.createElement('div');
  host.id = CONTAINER_ID;
  host.setAttribute('role', 'status');
  host.setAttribute('aria-live', 'polite');
  host.style.position = 'fixed';
  host.style.right = '1rem';
  host.style.bottom = '1rem';
  host.style.zIndex = '9999';
  host.style.display = 'flex';
  host.style.flexDirection = 'column';
  host.style.gap = '0.5rem';
  host.style.maxWidth = 'min(22rem, calc(100vw - 2rem))';
  host.style.pointerEvents = 'none';
  document.body.appendChild(host);
  return host;
}

export function showToast(message, type) {
  var kind = (type === 'success' || type === 'error' || type === 'warn') ? type : 'info';
  var host = getContainer();

  var el = document.createElement('div');
  el.className = 'slide-up';
  el.style.backgroundColor = '#1e2023';
  el.style.border = '1px solid #222730';
  el.style.borderLeft = '2px solid ' + ACCENTS[kind];
  el.style.borderRadius = '8px';
  el.style.padding = '0.75rem 1rem';
  el.style.display = 'flex';
  el.style.alignItems = 'flex-start';
  el.style.gap = '0.625rem';
  el.style.fontSize = '0.875rem';
  el.style.lineHeight = '1.4';
  el.style.color = '#e2e2e6';
  el.style.pointerEvents = 'auto';

  var mark = document.createElement('span');
  mark.innerHTML = TOAST_SVGS[kind];
  mark.style.color = ACCENTS[kind];
  mark.style.flexShrink = '0';
  mark.style.marginTop = '1px';
  mark.style.display = 'inline-flex';
  el.appendChild(mark);
  el.appendChild(document.createTextNode(String(message == null ? '' : message)));

  host.appendChild(el);

  setTimeout(function() {
    el.style.transition = 'opacity 200ms cubic-bezier(0.4, 0, 0.2, 1), transform 200ms cubic-bezier(0.4, 0, 0.2, 1)';
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(function() {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 200);
  }, DURATIONS[kind]);
}
