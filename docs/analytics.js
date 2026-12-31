(() => {
  'use strict';

  const measurementId = 'G-6NQ0DYZ6CC';
  const preferenceKey = 'dg-portfolio-analytics-v1';
  const prefix = 'dg_pr';
  const projectSlugs = new Set([
    'police-search', 'air-cloud', 'ai-report', 'diplomatic-search', 'lifechange',
    'sso', 'investor-relations', 'jpop', 'issue-analysis', 'report-editor',
    'ai-callbot', 'telecom',
  ]);
  let preference;
  let initialized = false;
  let previousLocation = '';
  let entryCampaignSent = false;
  let scheduled = false;
  let panel;
  let settings;
  try { preference = localStorage.getItem(preferenceKey); } catch { /* Storage disabled. */ }

  // Only known organizations/platforms or anonymous company codes may be sent to GA4.
  // Arbitrary URL parameters, names, emails and other identifiers are never passed through.
  const campaignSources = new Set([
    'daangn', 'toss', 'tossplace', 'tossbank', 'tosspayments', 'naver', 'naverwebtoon',
    'kakao', 'daum', 'kakaopay', 'kakaomobility', 'kakaobank', 'kurly', 'oliveyoung',
    'ohouse', 'musinsa', 'baemin', 'coupang', 'yogiyo', 'socar', 'ridi',
    'myrealtrip', 'yeogi', 'nol', 'yanolja', 'ringle', 'postype', 'ajungdang',
    'backpackr', 'tumblbug', 'idus', 'makestar', 'whitecube', 'channelio',
    'healingpaper', 'gangnamunni', 'cdri', 'cj-enm', 'mnetplus', 'wisely',
    'remember', 'wanted', 'saramin', 'jobkorea', 'linkedin', 'zighang',
    'qa'
  ]);

  function readEntryCampaign() {
    const params = new URLSearchParams(location.search);
    const source = params.get('utm_source');
    const medium = params.get('utm_medium');
    const name = params.get('utm_campaign');
    if (params.getAll('utm_source').length !== 1 ||
        params.getAll('utm_medium').length !== 1 ||
        params.getAll('utm_campaign').length !== 1) return {};
    if (!source || (!campaignSources.has(source) && !/^company-[0-9]{3,6}$/.test(source))) return {};
    if (medium !== 'application' || name !== 'pr_portfolio') return {};
    return { campaign_source: source, campaign_medium: medium, campaign_name: name };
  }

  // Capture once before any SPA navigation; keep canonical URLs for page reports.
  const entryCampaign = readEntryCampaign();

  function analyticsRoute() {
    const base = location.origin + '/portfolio/';
    const path = location.pathname.replace(/(?:\/index\.html|\.html|\/)$/, '');
    const parts = location.hash.slice(1).split('/');
    if (parts[0] === 'project' && projectSlugs.has(parts[1])) {
      return { url: base + 'project#project/' + parts[1], title: 'Project: ' + parts[1], project: parts[1] };
    }
    if (location.hash === '#highlights') return { url: base + 'project#highlights', title: 'Highlights' };
    const name = /\/(about|history)$/.exec(path)?.[1] || 'project';
    return { url: base + name, title: name === 'project' ? 'Selected Works' : name };
  }

  // Only the referrer's site is needed for aggregate acquisition reporting.
  function referrerOrigin() {
    try { return document.referrer ? new URL(document.referrer).origin + '/' : ''; }
    catch { return ''; }
  }

  function trackPage() {
    scheduled = false;
    if (preference === 'rejected' || !initialized) return;
    const route = analyticsRoute();
    if (route.url === previousLocation) return;
    window.gtag('set', { page_location: route.url, page_title: route.title });
    window.gtag('event', 'page_view', {
      page_location: route.url,
      page_title: route.title,
      page_referrer: previousLocation || referrerOrigin(),
      ...(!entryCampaignSent ? entryCampaign : {}),
    });
    entryCampaignSent = true;
    if (route.project) window.gtag('event', 'project_view', { project_id: route.project });
    previousLocation = route.url;
  }

  function schedulePage() {
    if (scheduled || preference === 'rejected') return;
    scheduled = true;
    requestAnimationFrame(trackPage);
  }

  function enableAnalytics() {
    window['ga-disable-' + measurementId] = false;
    if (!initialized) {
      initialized = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      const route = analyticsRoute();
      window.gtag('consent', 'default', {
        analytics_storage: 'denied', ad_storage: 'denied',
        ad_user_data: 'denied', ad_personalization: 'denied',
      });
      // Default to restricted measurement outside Korea; no advertising storage in any region.
      window.gtag('consent', 'default', { analytics_storage: 'granted', region: ['KR'] });
      if (preference === 'accepted') window.gtag('consent', 'update', { analytics_storage: 'granted' });
      window.gtag('set', 'ads_data_redaction', true);
      window.gtag('js', new Date());
      window.gtag('config', measurementId, {
        send_page_view: false, allow_google_signals: false,
        allow_ad_personalization_signals: false,
        cookie_prefix: prefix, cookie_path: '/portfolio', cookie_domain: 'none', cookie_expires: 7776000,
        page_location: route.url, page_title: route.title, page_referrer: referrerOrigin(),
        ...entryCampaign,
      });
      const tag = document.createElement('script');
      tag.async = true;
      tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
      document.head.appendChild(tag);
    } else {
      window.gtag('consent', 'update', { analytics_storage: 'granted' });
    }
    trackPage();
  }

  function disableAnalytics() {
    window['ga-disable-' + measurementId] = true;
    if (initialized) window.gtag('consent', 'update', { analytics_storage: 'denied' });
    previousLocation = '';
    // Delete only this portfolio's analytics cookies, not other GitHub Pages sites' cookies.
    document.cookie.split(';').forEach(cookie => {
      const name = cookie.trim().split('=')[0];
      if (name.startsWith(prefix + '_')) document.cookie = name + '=; Max-Age=0; path=/portfolio; SameSite=Lax';
    });
  }

  function selectPreference(value) {
    preference = value;
    try { localStorage.setItem(preferenceKey, value); } catch { /* Session choice still works. */ }
    if (value === 'accepted') enableAnalytics(); else disableAnalytics();
    panel.hidden = true;
    settings.hidden = false;
    settings.focus({ preventScroll: true });
  }

  // The application uses history.pushState/replaceState for project detail overlays.
  for (const method of ['pushState', 'replaceState']) {
    const original = history[method];
    history[method] = function (...args) {
      const result = original.apply(this, args);
      schedulePage();
      return result;
    };
  }
  window.addEventListener('hashchange', schedulePage);
  window.addEventListener('popstate', schedulePage);
  window.addEventListener('pageshow', schedulePage);
  if (preference !== 'rejected') enableAnalytics();

  function renderPreference() {
    const style = document.createElement('style');
    style.textContent = `
      #dg-analytics-control{font:13px/1.5 Pretendard,system-ui,sans-serif;color:#18202d}
      #dg-analytics-control *{box-sizing:border-box}
      #dg-analytics-control [hidden]{display:none!important}
      #dg-analytics-control .dg-analytics-panel{position:fixed;z-index:2147483000;bottom:16px;left:16px;max-width:435px;width:calc(100% - 32px);padding:15px;background:#fff;border:1px solid #d9e0ea;border-radius:12px;box-shadow:0 8px 28px #14213d20}
      #dg-analytics-control p{margin:7px 0 12px;font-size:13px;line-height:1.55;color:#435067}
      #dg-analytics-control strong{font-size:14px;color:#172030}
      #dg-analytics-control a{color:#1846b7;text-decoration:underline;text-underline-offset:2px}
      #dg-analytics-control .dg-analytics-actions{display:flex;gap:8px;flex-wrap:wrap}
      #dg-analytics-control button{font:inherit;cursor:pointer;min-height:36px;border:1px solid #c5cedb;border-radius:7px;background:#fff;color:#29374a;padding:6px 12px}
      #dg-analytics-control .dg-analytics-settings{position:fixed;z-index:2147482999;bottom:10px;left:10px;min-height:28px;padding:4px 8px;background:#ffffffed;color:#566173;font-size:11px}
      #dg-analytics-control button:focus-visible,#dg-analytics-control a:focus-visible{outline:2px solid #2755cb;outline-offset:2px}
    `;
    document.head.appendChild(style);
    const control = document.createElement('div');
    control.id = 'dg-analytics-control';
    control.innerHTML = `<section class="dg-analytics-panel" aria-label="방문 통계 설정"><strong>방문 통계 안내</strong><p>이 사이트는 Google Analytics로 조회한 프로젝트, 이용 시간, 기기·유입 사이트 등 방문 통계를 측정합니다. 국내 방문의 통계용 쿠키는 기본 활성화되며 다른 지역은 기본적으로 쿠키를 사용하지 않습니다. 광고 추적은 사용하지 않으며 아래에서 측정을 허용하거나 거부할 수 있습니다. <a href="https://policies.google.com/technologies/partner-sites?hl=ko" target="_blank" rel="noopener noreferrer">Google 데이터 처리 안내</a></p><div class="dg-analytics-actions"><button type="button" data-choice="accepted">통계 쿠키 허용</button><button type="button" data-choice="rejected">통계 수집 거부</button></div></section><button type="button" class="dg-analytics-settings">방문 통계 설정</button>`;
    panel = control.querySelector('.dg-analytics-panel');
    settings = control.querySelector('.dg-analytics-settings');
    panel.hidden = true;
    settings.hidden = false;
    control.querySelectorAll('[data-choice]').forEach(button => {
      button.addEventListener('click', () => selectPreference(button.dataset.choice));
    });
    settings.addEventListener('click', () => {
      panel.hidden = false;
      settings.hidden = true;
      panel.querySelector('button').focus({ preventScroll: true });
    });
    document.body.appendChild(control);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderPreference, { once: true });
  } else renderPreference();
})();
