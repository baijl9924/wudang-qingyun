/**
 * Wudang Epilogue — 1px Architectural Hairline Travel Index (5-Volume Accordion) & Footer Metadata Renderer
 */

import { escapeHtml, sanitizeExternalUrl } from './dom-security';
import type { RoutesData } from './types';

export function formatAltUnit(text: string): string {
  return text.replace(/(\d+)\s*m\b/g, '$1M');
}

function renderDotList(items: readonly string[]): string {
  const clean = items.map((s) => s.trim()).filter(Boolean);
  if (!clean.length) return '';
  return `<span class="epi-dot-list"><span class="epi-dot-list-inner">${clean
    .map((item) => `<span class="epi-dot-item">${escapeHtml(item)}</span>`)
    .join('')}</span></span>`;
}

function formatExternalArrow(label: string, external?: boolean): string {
  if (!external) return '';
  return label.endsWith('）') ? '↗' : ' ↗';
}

function wrapShortProperNouns(text: string): string {
  return escapeHtml(text).replace(
    /([「《][^」》]{2,9}[」》])/g,
    '<span class="epi-nowrap">$1</span>',
  );
}

export function renderTravelAccordion(container: HTMLElement | null, data: RoutesData): void {
  if (!container) return;
  const rows: string[] = [];

  // 01 & 02: Classic Climbing Routes
  (data.routes ?? []).forEach((rt, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const stopsHtml = (rt.stops ?? [])
      .map(
        (st, sIdx) => `
        <li class="epi-stop-row">
          <span class="epi-stop-m"><em class="epi-stop-order">${String(st.order ?? sIdx + 1).padStart(2, '0')}</em>${st.altitudeM}M</span>
          <div>
            <strong>${escapeHtml(st.name)}</strong>
            <small class="sans">${renderDotList([st.transport, st.duration])}</small>
            <p class="sans">${wrapShortProperNouns(st.tip)}</p>
          </div>
        </li>
      `,
      )
      .join('');

    rows.push(`
        <details class="epi-acc-item" data-route-id="${escapeHtml(rt.id)}">
          <summary>
            <span class="epi-acc-num">${num}</span>
            <span class="epi-acc-title">${escapeHtml(rt.name)}</span>
            <span class="epi-acc-summary">${renderDotList([formatAltUnit(rt.elevationGain), rt.duration])}</span>
            <span class="epi-acc-plus" aria-hidden="true"></span>
          </summary>
          <div class="epi-acc-body">
            <p class="epi-acc-lead sans">${escapeHtml(rt.tagline)}</p>
            <div class="epi-acc-facts sans">
              <span><b>参考时长</b>${escapeHtml(rt.duration)}</span>
              <span><b>适配旅人</b>${escapeHtml(rt.difficulty)}</span>
              <span><b>核心亮点</b>${escapeHtml((rt.highlights ?? []).join(' / '))}</span>
            </div>
            <ol class="epi-stops-grid">${stopsHtml}</ol>
          </div>
        </details>
      `);
  });

  // 03: Mountain-to-Valley Ecosystem (《武当一梦》、太极之夜、康养、神武峡)
  if (data.ecosystemCards && data.ecosystemCards.length) {
    const ecoHtml = data.ecosystemCards
      .map(
        (ec) => `
        <div class="epi-col-block">
          <div class="epi-col-kicker sans">${escapeHtml(ec.kicker)}</div>
          <h4>${escapeHtml(ec.title)}</h4>
          <p class="sans">${escapeHtml(ec.summary)}</p>
          <div class="epi-col-tags sans">${renderDotList(ec.highlights ?? [])}</div>
        </div>
      `,
      )
      .join('');

    rows.push(`
        <details class="epi-acc-item">
          <summary>
            <span class="epi-acc-num">03</span>
            <span class="epi-acc-title">山上访古 · 山下夜游</span>
            <span class="epi-acc-summary">${renderDotList(['《武当一梦》', '太极之夜', '太极康养', '神武峡走廊'])}</span>
            <span class="epi-acc-plus" aria-hidden="true"></span>
          </summary>
          <div class="epi-acc-body">
            <p class="epi-acc-lead sans">白日沿明代古道登高访殿，入夜于山脚剧场与太极街区漫行，让一座山的气息从白昼延入夜色。</p>
            <div class="epi-cols-grid">${ecoHtml}</div>
          </div>
        </details>
      `);
  }

  // 04: Tickets, High-Speed Rail, Seasons & Official Booking
  if (data.practicalCards && data.practicalCards.length) {
    const pracHtml = data.practicalCards
      .map((card) => {
        const itemsHtml = (card.items ?? [])
          .map(
            (it) => `
          <li>
            <strong>${escapeHtml(it.label)}</strong>
            <span>${wrapShortProperNouns(it.detail)}</span>
          </li>
        `,
          )
          .join('');
        const linksHtml = card.links?.length
          ? `<nav class="epi-col-links sans" aria-label="${escapeHtml(card.title)}">${card.links
              .map(
                (lk) =>
                  `<a href="${escapeHtml(sanitizeExternalUrl(lk.href))}"${lk.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(lk.label)}${formatExternalArrow(lk.label, lk.external)}</a>`,
              )
              .join('')}</nav>`
          : '';
        return `
          <div class="epi-col-block">
            <div class="epi-col-kicker sans">${escapeHtml(card.kicker)}</div>
            <h4>${escapeHtml(card.title)}</h4>
            <p class="sans">${escapeHtml(card.summary)}</p>
            <ul class="epi-col-list sans">${itemsHtml}</ul>
            ${linksHtml}
          </div>
        `;
      })
      .join('');

    rows.push(`
        <details class="epi-acc-item">
          <summary>
            <span class="epi-acc-num">04</span>
            <span class="epi-acc-title">交通票务 · 四时预约</span>
            <span class="epi-acc-summary">${renderDotList(['高铁与 301 路直达', '景区联票', '四时赏景贴士'])}</span>
            <span class="epi-acc-plus" aria-hidden="true"></span>
          </summary>
          <div class="epi-acc-body">
            <p class="epi-acc-lead sans">出行前请通过武当山官方文旅平台核验实时天气、金顶索道运行状态与实名分时预约名额。</p>
            <div class="epi-cols-grid">${pracHtml}</div>
          </div>
        </details>
      `);
  }

  // 05: Wudang Five Realms, Museum IP System & Global Cultural Resonance
  if (data.ipSpectrum && data.ipSpectrum.length) {
    const ipHtml = data.ipSpectrum
      .map(
        (sp) => `
        <div class="epi-col-block">
          <div class="epi-col-kicker sans">${escapeHtml(sp.kicker)}</div>
          <h4>${escapeHtml(sp.title)}</h4>
          <p class="sans">${escapeHtml(sp.summary)}</p>
          <div class="epi-col-tags sans">${renderDotList(sp.highlights ?? [])}</div>
        </div>
      `,
      )
      .join('');

    rows.push(`
        <details class="epi-acc-item">
          <summary>
            <span class="epi-acc-num">05</span>
            <span class="epi-acc-title">武当五境 · 文脉回响</span>
            <span class="epi-acc-summary">${renderDotList(['张三丰太极', '玄武龟蛇', '武当小飞鼠', '武当博物馆', '跨文化当代回响'])}</span>
            <span class="epi-acc-plus" aria-hidden="true"></span>
          </summary>
          <div class="epi-acc-body">
            <p class="epi-acc-lead sans">自明代敕建古观与玄武图腾，到武当博物馆藏品、南岩红白鼯鼠，再到跨越国界的武侠与太极回响。</p>
            <div class="epi-cols-grid">${ipHtml}</div>
          </div>
        </details>
      `);
  }

  container.innerHTML = rows.join('');
}

export function renderFooterMeta(
  els: {
    readonly provBriefEl: HTMLElement | null;
    readonly provDrawerEl: HTMLElement | null;
    readonly finOfficialEl: HTMLElement | null;
  },
  data: RoutesData,
): void {
  if (els.provBriefEl && data.provenance?.declaration) {
    els.provBriefEl.innerHTML = wrapShortProperNouns(data.provenance.declaration);
  }
  if (els.provDrawerEl && data.provenance?.layers?.length) {
    els.provDrawerEl.innerHTML = data.provenance.layers
      .map(
        (ly) => `
        <div class="epi-prov-line">
          <div><strong>${escapeHtml(ly.layer)}</strong><em>${escapeHtml(ly.aiStatus)}</em></div>
          <span>${escapeHtml(ly.source)}</span>
        </div>
      `,
      )
      .join('');
  }
  if (els.finOfficialEl && data.practicalCards?.length) {
    const officialCard = data.practicalCards.find((c) => c.id === 'official');
    if (officialCard?.links?.length) {
      els.finOfficialEl.innerHTML = officialCard.links
        .map(
          (lk) =>
            `<a href="${escapeHtml(sanitizeExternalUrl(lk.href))}"${lk.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(lk.label)}${formatExternalArrow(lk.label, lk.external)}</a>`,
        )
        .join('');
    }
  }
}
