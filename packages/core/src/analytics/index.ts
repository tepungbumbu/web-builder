/**
 * @file Analytics integration (spec 7.5): Google Analytics 4 snippet, automatic
 * page-view tracking, and declarative custom-event tracking via `data-ga-event`
 * attributes. Emitted as static script for published pages.
 */

/** Analytics configuration for a site/page. */
export interface AnalyticsConfig {
  /** GA4 measurement id, e.g. `G-XXXXXXX`. */
  ga4MeasurementId?: string;
}

/** Sanitize a measurement id to the safe `G-…` character set. */
function safeId(id: string): string {
  return id.replace(/[^A-Za-z0-9_-]/g, '');
}

/**
 * The GA4 script tags (async loader + config). Includes automatic page-view
 * tracking (GA4's default) and a small delegated listener for custom events
 * declared as `data-ga-event="name"` (with optional `data-ga-params` JSON).
 *
 * @returns Script HTML, or an empty string when no measurement id is set.
 */
export function ga4Snippet(config: AnalyticsConfig): string {
  const id = config.ga4MeasurementId ? safeId(config.ga4MeasurementId) : '';
  if (!id) return '';
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
<script>
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('js',new Date());gtag('config','${id}');
document.addEventListener('click',function(e){
  var t=e.target instanceof Element?e.target.closest('[data-ga-event]'):null;
  if(!t)return;
  var name=t.getAttribute('data-ga-event');
  var params={};try{params=JSON.parse(t.getAttribute('data-ga-params')||'{}');}catch(_){}
  gtag('event',name,params);
});
</script>`;
}

/**
 * Build the attributes for declarative custom-event tracking on an element.
 *
 * @param event - Event name.
 * @param params - Optional event parameters.
 */
export function trackingAttributes(event: string, params?: Record<string, unknown>): Record<string, string> {
  const attrs: Record<string, string> = { 'data-ga-event': event };
  if (params) attrs['data-ga-params'] = JSON.stringify(params);
  return attrs;
}
