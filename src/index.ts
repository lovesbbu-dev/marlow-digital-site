import { AGENCY_CONFIG, buildMailtoUrl } from './config';
import {
  AFFILIATE_PICKS,
  GUMROAD_PRODUCTS,
  MEDIA,
  PORTFOLIO_STUDIES,
  PROCESS_STEPS,
  REVIEW_CRITERIA,
  SERVICES,
  type PortfolioCategory,
  type PortfolioStudy,
  type ServiceId,
} from './data';
import { initAuthUi } from './authUi';
import { submitInquiryToFirestore } from './firebaseAuth';
import { isFirebaseConfigured } from './firebase';
import { initPlatform } from './platform';
import { addInquiry, getSettings } from './store';

interface LocalReview {
  id: string;
  name: string;
  company: string;
  service: string;
  quote: string;
  createdAt: string;
}

const REVIEWS_STORAGE_KEY = 'marlow_digital_feedback_previews_v1';
let lastFocusedElement: HTMLElement | null = null;

function isValidLocalReview(value: unknown): value is LocalReview {
  if (!value || typeof value !== 'object') return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.name === 'string' &&
    typeof r.company === 'string' &&
    typeof r.service === 'string' &&
    typeof r.quote === 'string' &&
    typeof r.createdAt === 'string'
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getGraphicSvg(type: 'marketing' | 'social'): string {
  if (type === 'marketing') {
    return `
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Structured campaign acquisition architecture diagram">
        <rect x="20" y="24" width="360" height="252" rx="10" fill="#0b100d" stroke="rgba(232,240,235,0.12)" />
        <line x1="20" y1="68" x2="380" y2="68" stroke="rgba(232,240,235,0.08)" />
        <circle cx="42" cy="46" r="4" fill="#10b981" fill-opacity="0.7" />
        <circle cx="58" cy="46" r="4" fill="rgba(232,240,235,0.22)" />
        <text x="78" y="50" fill="#829689" font-family="JetBrains Mono, monospace" font-size="11">Acquisition Architecture</text>

        <rect x="44" y="96" width="90" height="50" rx="6" fill="#111613" stroke="rgba(232,240,235,0.16)" />
        <text x="89" y="118" text-anchor="middle" fill="#f2f6f3" font-family="DM Sans, sans-serif" font-size="12" font-weight="600">Search</text>
        <text x="89" y="134" text-anchor="middle" fill="#829689" font-family="DM Sans, sans-serif" font-size="10">High intent</text>

        <rect x="44" y="162" width="90" height="50" rx="6" fill="#111613" stroke="rgba(232,240,235,0.16)" />
        <text x="89" y="184" text-anchor="middle" fill="#f2f6f3" font-family="DM Sans, sans-serif" font-size="12" font-weight="600">Paid Social</text>
        <text x="89" y="200" text-anchor="middle" fill="#829689" font-family="DM Sans, sans-serif" font-size="10">Discovery</text>

        <rect x="164" y="128" width="92" height="54" rx="6" fill="#122119" stroke="#10b981" stroke-opacity="0.7" />
        <text x="210" y="152" text-anchor="middle" fill="#f2f6f3" font-family="DM Sans, sans-serif" font-size="12" font-weight="600">Landing Page</text>
        <text x="210" y="168" text-anchor="middle" fill="#34d399" font-family="DM Sans, sans-serif" font-size="10">Clear offer</text>

        <rect x="286" y="128" width="72" height="54" rx="6" fill="#111613" stroke="rgba(232,240,235,0.16)" />
        <text x="322" y="152" text-anchor="middle" fill="#f2f6f3" font-family="DM Sans, sans-serif" font-size="12" font-weight="600">Inquiry</text>
        <text x="322" y="168" text-anchor="middle" fill="#829689" font-family="DM Sans, sans-serif" font-size="10">UTM tracked</text>

        <path d="M134 121 H149 V148 H164" stroke="#10b981" stroke-width="1.5" stroke-opacity="0.8" />
        <path d="M134 187 H149 V162 H164" stroke="rgba(232,240,235,0.3)" stroke-width="1.5" />
        <path d="M256 155 H286" stroke="#10b981" stroke-width="1.5" />

        <line x1="44" y1="238" x2="358" y2="238" stroke="rgba(232,240,235,0.08)" />
        <text x="44" y="256" fill="#829689" font-family="JetBrains Mono, monospace" font-size="10">01 Research   ·   02 Creative   ·   03 Attribution</text>
      </svg>
    `;
  }

  return `
    <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Editorial social media publishing cadence grid">
      <rect x="20" y="24" width="360" height="252" rx="10" fill="#0b100d" stroke="rgba(232,240,235,0.12)" />
      <text x="44" y="54" fill="#829689" font-family="JetBrains Mono, monospace" font-size="11">Monthly Editorial Cadence</text>

      <rect x="44" y="76" width="96" height="82" rx="6" fill="#122119" stroke="#10b981" stroke-opacity="0.65" />
      <text x="58" y="100" fill="#34d399" font-family="JetBrains Mono, monospace" font-size="10">Mon</text>
      <text x="58" y="122" fill="#f2f6f3" font-family="DM Sans, sans-serif" font-size="12" font-weight="600">Carousel</text>
      <text x="58" y="139" fill="#b0c0b6" font-family="DM Sans, sans-serif" font-size="10">Educational</text>

      <rect x="152" y="76" width="96" height="82" rx="6" fill="#111613" stroke="rgba(232,240,235,0.14)" />
      <text x="166" y="100" fill="#829689" font-family="JetBrains Mono, monospace" font-size="10">Wed</text>
      <text x="166" y="122" fill="#f2f6f3" font-family="DM Sans, sans-serif" font-size="12" font-weight="600">Short Reel</text>
      <text x="166" y="139" fill="#829689" font-family="DM Sans, sans-serif" font-size="10">Process cut</text>

      <rect x="260" y="76" width="96" height="82" rx="6" fill="#111613" stroke="rgba(232,240,235,0.14)" />
      <text x="274" y="100" fill="#829689" font-family="JetBrains Mono, monospace" font-size="10">Fri</text>
      <text x="274" y="122" fill="#f2f6f3" font-family="DM Sans, sans-serif" font-size="12" font-weight="600">Note Post</text>
      <text x="274" y="139" fill="#829689" font-family="DM Sans, sans-serif" font-size="10">Perspective</text>

      <rect x="44" y="172" width="150" height="78" rx="6" fill="#111613" stroke="rgba(232,240,235,0.14)" />
      <text x="58" y="196" fill="#829689" font-family="JetBrains Mono, monospace" font-size="10">Pillar Asset</text>
      <text x="58" y="218" fill="#f2f6f3" font-family="DM Sans, sans-serif" font-size="12" font-weight="600">LinkedIn · Instagram</text>
      <text x="58" y="234" fill="#829689" font-family="DM Sans, sans-serif" font-size="10">Adapted native copy</text>

      <rect x="206" y="172" width="150" height="78" rx="6" fill="#111613" stroke="rgba(232,240,235,0.14)" />
      <text x="220" y="196" fill="#34d399" font-family="JetBrains Mono, monospace" font-size="10">Review Loop</text>
      <text x="220" y="218" fill="#f2f6f3" font-family="DM Sans, sans-serif" font-size="12" font-weight="600">Monthly Summary</text>
      <text x="220" y="234" fill="#829689" font-family="DM Sans, sans-serif" font-size="10">Plain-language insights</text>
    </svg>
  `;
}

function wireConfigLinks(): void {
  const s = getSettings();
  const brand = s.brandName || AGENCY_CONFIG.brandName;
  const email = s.email || AGENCY_CONFIG.email;
  const waDigits = (s.whatsappNumber || AGENCY_CONFIG.whatsappNumber).replace(/\D/g, '');
  const waDisplay = s.whatsappDisplay || AGENCY_CONFIG.whatsappDisplay;

  const defaultWaUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    `Hello ${brand}, I would like to discuss a digital project.`
  )}`;
  const defaultMailUrl = `mailto:${email}?subject=${encodeURIComponent(
    `Project inquiry — ${brand}`
  )}&body=${encodeURIComponent('Hello,\n\nI would like to discuss a project with your team.\n\nBest regards,')}`;

  document.querySelectorAll<HTMLElement>('[data-brand-text]').forEach((el) => {
    el.textContent = brand;
  });

  const heroImg = document.getElementById('hero-image') as HTMLImageElement | null;
  if (heroImg) {
    heroImg.src = MEDIA.heroStudio;
    heroImg.addEventListener('error', () => {
      heroImg.style.display = 'none';
    });
  }

  const aboutImg = document.getElementById('about-image') as HTMLImageElement | null;
  if (aboutImg) {
    aboutImg.src = MEDIA.aboutWorkspace;
    aboutImg.addEventListener('error', () => {
      aboutImg.style.display = 'none';
    });
  }

  const waIds = ['drawer-whatsapp-link', 'contact-whatsapp-btn', 'footer-whatsapp-link', 'floating-whatsapp'];
  waIds.forEach((id) => {
    const el = document.getElementById(id) as HTMLAnchorElement | null;
    if (el) el.href = defaultWaUrl;
  });

  const displayWa = document.getElementById('display-whatsapp');
  if (displayWa) displayWa.textContent = waDisplay;

  const emailLink = document.getElementById('contact-email-link') as HTMLAnchorElement | null;
  if (emailLink) {
    emailLink.href = defaultMailUrl;
    emailLink.textContent = email;
  }

  const footerEmail = document.getElementById('footer-email-link') as HTMLAnchorElement | null;
  if (footerEmail) {
    footerEmail.href = defaultMailUrl;
    footerEmail.textContent = email;
  }

  const regions = document.getElementById('contact-regions');
  if (regions) regions.textContent = s.serviceRegions || AGENCY_CONFIG.serviceRegions;

  const response = document.getElementById('contact-response');
  if (response) response.textContent = s.responseExpectation || AGENCY_CONFIG.responseExpectation;

  const yearEl = document.getElementById('current-year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
}

function renderServices(): void {
  const grid = document.getElementById('services-grid');
  if (!grid) return;

  grid.innerHTML = SERVICES.map((service) => {
    const deliverables = service.deliverables.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
    return `
      <article class="service-card${service.featured ? ' featured' : ''} reveal" data-service-card="${service.id}">
        <div class="service-top">
          <div class="service-icon">${service.iconSvg}</div>
          <span class="service-index">${service.index}</span>
        </div>
        <h3 class="service-title">${escapeHtml(service.title)}</h3>
        <p class="service-summary">${escapeHtml(service.summary)}</p>
        <ul class="service-deliverables">${deliverables}</ul>
        <div class="service-footer">
          <button type="button" class="btn-inline" data-inquire-service="${service.id}">
            Discuss this service
            <span aria-hidden="true">&rarr;</span>
          </button>
        </div>
      </article>
    `;
  }).join('');
}

function populateServiceSelects(): void {
  const contactSelect = document.getElementById('contact-service') as HTMLSelectElement | null;
  if (contactSelect) {
    const options = SERVICES.map(
      (s) => `<option value="${s.id}">${escapeHtml(s.title)}</option>`
    ).join('');
    contactSelect.insertAdjacentHTML(
      'beforeend',
      `${options}<option value="multiple">Multiple Services / Full Retainer</option>`
    );
  }

  const reviewSelect = document.getElementById('review-service') as HTMLSelectElement | null;
  if (reviewSelect) {
    reviewSelect.innerHTML = SERVICES.map(
      (s) => `<option value="${escapeHtml(s.title)}">${escapeHtml(s.title)}</option>`
    ).join('');
  }
}

function renderPortfolio(filter: PortfolioCategory): void {
  const grid = document.getElementById('portfolio-grid');
  if (!grid) return;

  const items =
    filter === 'all'
      ? PORTFOLIO_STUDIES
      : PORTFOLIO_STUDIES.filter((item) => item.category === filter);

  grid.innerHTML = items
    .map((study) => {
      const mediaHtml = study.image
        ? `<img src="${study.image}" alt="${escapeHtml(study.imageAlt)}" class="portfolio-img" loading="lazy" decoding="async" referrerpolicy="no-referrer" />`
        : `<div class="graphic-canvas">${getGraphicSvg(study.graphicType ?? 'marketing')}</div>`;

      return `
        <button type="button" class="portfolio-card" data-open-study="${study.id}" aria-label="View details for ${escapeHtml(study.title)}">
          <div class="portfolio-media">${mediaHtml}</div>
          <div class="portfolio-body">
            <div class="portfolio-meta">
              <span>${escapeHtml(study.discipline)}</span>
              <span aria-hidden="true">·</span>
              <span>Concept Study</span>
            </div>
            <h3 class="portfolio-title">${escapeHtml(study.title)}</h3>
            <p class="portfolio-summary">${escapeHtml(study.summary)}</p>
            <span class="portfolio-action">View scope details <span aria-hidden="true">&rarr;</span></span>
          </div>
        </button>
      `;
    })
    .join('');

  grid.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
    img.addEventListener('error', () => {
      const parent = img.parentElement;
      if (parent) {
        parent.innerHTML = `<div class="graphic-canvas">${getGraphicSvg('marketing')}</div>`;
      }
    });
  });
}

function renderProducts(): void {
  const grid = document.getElementById('products-grid');
  if (!grid) return;

  const productCards = GUMROAD_PRODUCTS.map((item) => {
    const mediaHtml = item.imageUrl
      ? `
        <div class="gumroad-media">
          <img
            src="${escapeHtml(item.imageUrl)}"
            alt="${escapeHtml(item.imageAlt ?? item.name)}"
            loading="lazy"
            referrerpolicy="no-referrer"
          />
        </div>
      `
      : '';

    const variantClass = item.imageUrl
      ? 'gumroad-card gumroad-card-featured reveal'
      : 'gumroad-card gumroad-card-typographic reveal';

    return `
      <article class="${variantClass}">
        ${mediaHtml}
        <div class="gumroad-body">
          <div class="gumroad-top">
            <span class="gumroad-index">${escapeHtml(item.index)}</span>
            <span class="gumroad-price">${escapeHtml(item.price)}</span>
          </div>
          <h3 class="gumroad-title">${escapeHtml(item.name)}</h3>
          <p class="gumroad-desc">${escapeHtml(item.description)}</p>
          <div class="gumroad-footer">
            <a
              href="${escapeHtml(item.url)}"
              class="btn btn-primary"
              target="_blank"
              rel="noopener noreferrer"
            >
              Buy on Gumroad
              <span aria-hidden="true">&rarr;</span>
            </a>
          </div>
        </div>
      </article>
    `;
  }).join('');

  const affiliateCards = AFFILIATE_PICKS.map(
    (pick) => `
      <article class="gumroad-card gumroad-card-affiliate reveal">
        <div class="gumroad-affiliate-content">
          <span class="gumroad-affiliate-label">${escapeHtml(pick.label)}</span>
          <h3 class="gumroad-title">${escapeHtml(pick.name)}</h3>
          <p class="gumroad-desc">${escapeHtml(pick.description)}</p>
        </div>
        <div class="gumroad-affiliate-action">
          <p class="gumroad-price-note">${escapeHtml(pick.priceText)}</p>
          <a
            href="${escapeHtml(pick.url)}"
            class="btn btn-outline"
            target="_blank"
            rel="noopener noreferrer"
          >
            ${escapeHtml(pick.ctaLabel)}
            <span aria-hidden="true">&rarr;</span>
          </a>
        </div>
      </article>
    `
  ).join('');

  grid.innerHTML = productCards + affiliateCards;
}

function renderProcess(): void {
  const grid = document.getElementById('process-grid');
  if (!grid) return;

  grid.innerHTML = PROCESS_STEPS.map(
    (step) => `
      <div class="process-step">
        <span class="process-index">${step.index}</span>
        <h4 class="process-step-title">${escapeHtml(step.title)}</h4>
        <p class="process-step-desc">${escapeHtml(step.description)}</p>
      </div>
    `
  ).join('');
}

function renderReviewCriteria(): void {
  const grid = document.getElementById('reviews-grid');
  if (!grid) return;

  grid.innerHTML = REVIEW_CRITERIA.map(
    (item) => `
      <article class="review-card reveal">
        <span class="review-card-status">Open for verified review</span>
        <h3 class="review-card-title">${escapeHtml(item.title)}</h3>
        <p class="review-card-desc">${escapeHtml(item.description)}</p>
        <p class="review-card-foot">Published only with client permission</p>
      </article>
    `
  ).join('');
}

function loadLocalReviews(): LocalReview[] {
  try {
    const raw = window.localStorage.getItem(REVIEWS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidLocalReview) : [];
  } catch {
    return [];
  }
}

function saveLocalReviews(reviews: LocalReview[]): void {
  try {
    window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(reviews));
  } catch {
    // Storage quota or privacy mode fallback: silently ignore
  }
}

function renderLocalReviews(): void {
  const container = document.getElementById('local-reviews-container');
  const list = document.getElementById('local-reviews-list');
  if (!container || !list) return;

  const reviews = loadLocalReviews();
  if (reviews.length === 0) {
    container.hidden = true;
    list.innerHTML = '';
    return;
  }

  container.hidden = false;
  list.innerHTML = reviews
    .map(
      (r) => `
        <article class="submitted-review">
          <blockquote>&ldquo;${escapeHtml(r.quote)}&rdquo;</blockquote>
          <div class="submitted-review-meta">
            <div class="submitted-review-author">
              <strong>${escapeHtml(r.name)}</strong>
              <span>${escapeHtml(r.company)} · ${escapeHtml(r.service)}</span>
            </div>
            <button type="button" class="btn-inline" data-delete-review="${escapeHtml(r.id)}">Remove</button>
          </div>
        </article>
      `
    )
    .join('');
}

function openStudyModal(study: PortfolioStudy): void {
  const modal = document.getElementById('study-modal');
  const content = document.getElementById('study-modal-content');
  if (!modal || !content) return;

  const mediaHtml = study.image
    ? `<div class="study-modal-media"><img src="${study.image}" alt="${escapeHtml(study.imageAlt)}" referrerpolicy="no-referrer" /></div>`
    : `<div class="study-modal-media"><div class="graphic-canvas">${getGraphicSvg(study.graphicType ?? 'marketing')}</div></div>`;

  const waUrl = `https://wa.me/${(getSettings().whatsappNumber || AGENCY_CONFIG.whatsappNumber).replace(/\D/g, '')}?text=${encodeURIComponent(
    `Hello ${getSettings().brandName || AGENCY_CONFIG.brandName}, I am interested in a project similar to "${study.title}" (${study.discipline}).`
  )}`;

  content.innerHTML = `
    <p class="section-kicker">${escapeHtml(study.discipline)} · ${escapeHtml(study.studyNote)}</p>
    <h3 id="study-modal-title" class="modal-title">${escapeHtml(study.title)}</h3>
    <p class="modal-lead">${escapeHtml(study.summary)}</p>
    ${mediaHtml}
    <div class="study-modal-grid">
      <div class="study-modal-block">
        <h4>Typical Challenge</h4>
        <p>${escapeHtml(study.challenge)}</p>
      </div>
      <div class="study-modal-block">
        <h4>Our Approach</h4>
        <p>${escapeHtml(study.approach)}</p>
      </div>
      <div class="study-modal-block">
        <h4>Deliverables</h4>
        <ul class="study-modal-list">
          ${study.deliverables.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
        </ul>
      </div>
      <div class="study-modal-block">
        <h4>Common Tools</h4>
        <p>${escapeHtml(study.tools.join(' · '))}</p>
      </div>
    </div>
    <div class="study-modal-actions">
      <button type="button" class="btn btn-primary" data-modal-inquire="${study.serviceId}">
        Inquire About This Service
      </button>
      <a href="${waUrl}" class="btn btn-outline" target="_blank" rel="noopener noreferrer">
        Discuss on WhatsApp
      </a>
    </div>
  `;

  lastFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  modal.hidden = false;
  document.body.classList.add('modal-open');
  const closeBtn = modal.querySelector<HTMLButtonElement>('.modal-close');
  closeBtn?.focus();
}

function closeModal(modalId: string): void {
  const modal = document.getElementById(modalId);
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  if (
    document.getElementById('study-modal')?.hidden !== false &&
    document.getElementById('review-modal')?.hidden !== false
  ) {
    document.body.classList.remove('modal-open');
    lastFocusedElement?.focus({ preventScroll: true });
    lastFocusedElement = null;
  }
}

function jumpToContactWithService(serviceId?: ServiceId | 'multiple'): void {
  const contactSection = document.getElementById('contact');
  const form = document.getElementById('contact-form') as HTMLFormElement | null;
  const success = document.getElementById('form-success');
  if (form && success && !success.hidden) {
    success.hidden = true;
    form.hidden = false;
  }

  if (serviceId) {
    const select = document.getElementById('contact-service') as HTMLSelectElement | null;
    if (select) select.value = serviceId;
  }

  contactSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  window.setTimeout(() => {
    const nameInput = document.getElementById('contact-name') as HTMLInputElement | null;
    nameInput?.focus({ preventScroll: true });
  }, 420);
}

function initHeaderAndDrawer(): void {
  const header = document.getElementById('site-header');
  const toggle = document.getElementById('mobile-menu-toggle');
  const drawer = document.getElementById('mobile-drawer');

  const updateHeaderState = () => {
    header?.classList.toggle('scrolled', window.scrollY > 36);
  };
  updateHeaderState();
  window.addEventListener('scroll', updateHeaderState, { passive: true });

  const setDrawerOpen = (open: boolean) => {
    if (!toggle || !drawer) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    drawer.setAttribute('aria-hidden', String(!open));
    drawer.classList.toggle('open', open);
    document.body.classList.toggle('modal-open', open);
  };

  toggle?.addEventListener('click', () => {
    const isExpanded = toggle.getAttribute('aria-expanded') === 'true';
    setDrawerOpen(!isExpanded);
  });

  drawer?.querySelectorAll('[data-close-drawer]').forEach((el) => {
    el.addEventListener('click', () => setDrawerOpen(false));
  });

  // Prevent scroll lock remaining stuck if resized from mobile to desktop while drawer is open
  window.addEventListener('resize', () => {
    if (window.innerWidth >= 960 && toggle?.getAttribute('aria-expanded') === 'true') {
      setDrawerOpen(false);
    }
  });

  // Active nav highlight via IntersectionObserver
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.desktop-nav .nav-link'));
  const sections = navLinks
    .map((link) => {
      const id = link.getAttribute('href')?.replace('#', '');
      return id ? document.getElementById(id) : null;
    })
    .filter((s): s is HTMLElement => Boolean(s));

  if ('IntersectionObserver' in window && sections.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          navLinks.forEach((link) => {
            link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
          });
        });
      },
      { rootMargin: '-38% 0px -54% 0px' }
    );
    sections.forEach((section) => observer.observe(section));
  }
}

function initContactForm(): void {
  const form = document.getElementById('contact-form') as HTMLFormElement | null;
  const successPanel = document.getElementById('form-success');
  const summaryEl = document.getElementById('success-summary');
  const sendEmailEl = document.getElementById('send-via-email') as HTMLAnchorElement | null;
  const sendWaEl = document.getElementById('send-via-whatsapp') as HTMLAnchorElement | null;
  const resetBtn = document.getElementById('reset-contact-form');
  const copyEmailBtn = document.getElementById('copy-email-btn');

  copyEmailBtn?.addEventListener('click', async () => {
    const original = 'Copy';
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(AGENCY_CONFIG.email);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const temp = document.createElement('textarea');
        temp.value = AGENCY_CONFIG.email;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        copied = document.execCommand('copy');
        document.body.removeChild(temp);
      } catch {
        copied = false;
      }
    }

    copyEmailBtn.textContent = copied ? 'Copied' : 'Use link';
    window.setTimeout(() => {
      copyEmailBtn.textContent = original;
    }, 2000);
  });

  if (!form || !successPanel || !summaryEl || !sendEmailEl || !sendWaEl) return;

  const setFieldError = (inputId: string, errorId: string, message: string) => {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errorId);
    if (input) input.classList.toggle('invalid', Boolean(message));
    if (err) err.textContent = message;
  };

  // Clear inline validation errors as soon as the user updates a field
  [
    ['contact-name', 'error-name'],
    ['contact-email', 'error-email'],
    ['contact-service', 'error-service'],
    ['contact-message', 'error-message'],
  ].forEach(([inputId, errId]) => {
    const field = document.getElementById(inputId);
    field?.addEventListener('input', () => setFieldError(inputId, errId, ''));
    field?.addEventListener('change', () => setFieldError(inputId, errId, ''));
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const nameInput = document.getElementById('contact-name') as HTMLInputElement;
    const emailInput = document.getElementById('contact-email') as HTMLInputElement;
    const serviceInput = document.getElementById('contact-service') as HTMLSelectElement;
    const timelineInput = document.getElementById('contact-timeline') as HTMLSelectElement;
    const messageInput = document.getElementById('contact-message') as HTMLTextAreaElement;

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const serviceVal = serviceInput.value;
    const timeline = timelineInput.value || 'Flexible';
    const message = messageInput.value.trim();

    let valid = true;

    if (name.length < 2) {
      setFieldError('contact-name', 'error-name', 'Please enter your name.');
      valid = false;
    } else {
      setFieldError('contact-name', 'error-name', '');
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email)) {
      setFieldError('contact-email', 'error-email', 'Please enter a valid email address.');
      valid = false;
    } else {
      setFieldError('contact-email', 'error-email', '');
    }

    if (!serviceVal) {
      setFieldError('contact-service', 'error-service', 'Please select a service.');
      valid = false;
    } else {
      setFieldError('contact-service', 'error-service', '');
    }

    if (message.length < 10) {
      setFieldError(
        'contact-message',
        'error-message',
        'Please share at least a short sentence about your project.'
      );
      valid = false;
    } else {
      setFieldError('contact-message', 'error-message', '');
    }

    if (!valid) return;

    const serviceLabel =
      serviceVal === 'multiple'
        ? 'Multiple Services / Full Retainer'
        : SERVICES.find((s) => s.id === serviceVal)?.title ?? serviceVal;

    const formattedBody = [
      `Name: ${name}`,
      `Email: ${email}`,
      `Service: ${serviceLabel}`,
      `Timeline: ${timeline}`,
      '',
      'Project Overview:',
      message,
    ].join('\n');

    const s = getSettings();
    const waDigits = (s.whatsappNumber || AGENCY_CONFIG.whatsappNumber).replace(/\D/g, '');
    const emailTo = s.email || AGENCY_CONFIG.email;
    const brand = s.brandName || AGENCY_CONFIG.brandName;

    // Save inquiry directly into the Owner Console inbox (local backup)
    addInquiry({
      name,
      email,
      service: serviceLabel,
      timeline,
      message,
    });

    // When Firebase is configured, persist directly to Firestore for admin management
    let firestoreNote = 'Saved to your local Workspace Inbox';
    if (isFirebaseConfigured) {
      submitInquiryToFirestore({ name, email, service: serviceLabel, timeline, message })
        .then((res) => {
          if (res.saved) {
            summaryEl.textContent = `Submitted to Firestore and prepared for ${name} regarding ${serviceLabel} (${timeline}). You can also send directly via email or WhatsApp below.`;
          } else if (res.error) {
            summaryEl.textContent = `Saved locally on this device (cloud inbox unavailable right now). Prepared for ${name} regarding ${serviceLabel} (${timeline}). Choose email or WhatsApp below.`;
          }
        })
        .catch(() => {
          summaryEl.textContent = `Saved locally on this device (cloud inbox unavailable right now). Prepared for ${name} regarding ${serviceLabel} (${timeline}). Choose email or WhatsApp below.`;
        });
      firestoreNote = 'Submitting to Firestore';
    }

    sendEmailEl.href = `mailto:${emailTo}?subject=${encodeURIComponent(
      `Project Inquiry: ${serviceLabel} — ${name}`
    )}&body=${encodeURIComponent(formattedBody)}`;
    sendWaEl.href = `https://wa.me/${waDigits}?text=${encodeURIComponent(
      `Hello ${brand},\n\n${formattedBody}`
    )}`;

    summaryEl.textContent = `${firestoreNote} and prepared for ${name} regarding ${serviceLabel} (${timeline}). Choose email or WhatsApp below to send your brief directly.`;

    form.hidden = true;
    successPanel.hidden = false;
    successPanel.focus({ preventScroll: true });
  });

  resetBtn?.addEventListener('click', () => {
    successPanel.hidden = true;
    form.hidden = false;
    const nameInput = document.getElementById('contact-name') as HTMLInputElement | null;
    nameInput?.focus({ preventScroll: true });
  });
}

function initReviewModal(): void {
  const openBtn = document.getElementById('open-review-modal');
  const modal = document.getElementById('review-modal');
  const form = document.getElementById('review-form') as HTMLFormElement | null;
  const emailSend = document.getElementById('review-email-send') as HTMLAnchorElement | null;

  openBtn?.addEventListener('click', () => {
    if (!modal) return;
    lastFocusedElement = openBtn;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    const nameInput = document.getElementById('review-name') as HTMLInputElement | null;
    nameInput?.focus();
  });

  const updateEmailHref = () => {
    if (!emailSend) return;
    const name = (document.getElementById('review-name') as HTMLInputElement)?.value.trim();
    const company = (document.getElementById('review-company') as HTMLInputElement)?.value.trim();
    const service = (document.getElementById('review-service') as HTMLSelectElement)?.value;
    const quote = (document.getElementById('review-quote') as HTMLTextAreaElement)?.value.trim();
    emailSend.href = buildMailtoUrl(
      `Client Feedback — ${name || 'Marlow Digital Client'}`,
      `Name: ${name}\nRole & Company: ${company}\nService: ${service}\n\nFeedback:\n${quote}`
    );
  };

  form?.addEventListener('input', updateEmailHref);
  updateEmailHref();

  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const nameEl = document.getElementById('review-name') as HTMLInputElement;
    const companyEl = document.getElementById('review-company') as HTMLInputElement;
    const serviceEl = document.getElementById('review-service') as HTMLSelectElement;
    const quoteEl = document.getElementById('review-quote') as HTMLTextAreaElement;

    const name = nameEl.value.trim();
    const company = companyEl.value.trim();
    const service = serviceEl.value;
    const quote = quoteEl.value.trim();

    let ok = true;
    const setErr = (id: string, errId: string, msg: string) => {
      document.getElementById(id)?.classList.toggle('invalid', Boolean(msg));
      const err = document.getElementById(errId);
      if (err) err.textContent = msg;
    };

    if (name.length < 2) {
      setErr('review-name', 'error-review-name', 'Please enter your name.');
      ok = false;
    } else {
      setErr('review-name', 'error-review-name', '');
    }

    if (company.length < 2) {
      setErr('review-company', 'error-review-company', 'Please add your role or company.');
      ok = false;
    } else {
      setErr('review-company', 'error-review-company', '');
    }

    if (quote.length < 15) {
      setErr('review-quote', 'error-review-quote', 'Please write a brief feedback note (15+ characters).');
      ok = false;
    } else {
      setErr('review-quote', 'error-review-quote', '');
    }

    if (!ok) return;

    const existing = loadLocalReviews();
    existing.unshift({
      id: `rev-${Date.now()}`,
      name,
      company,
      service,
      quote,
      createdAt: new Date().toISOString(),
    });
    saveLocalReviews(existing);
    renderLocalReviews();
    form.reset();
    updateEmailHref();
    closeModal('review-modal');
    document.getElementById('local-reviews-container')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

function safeMatchMedia(query: string): boolean {
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
  } catch {
    return false;
  }
}

function initScrollReveals(): void {
  const prefersReduced = safeMatchMedia('(prefers-reduced-motion: reduce)');
  if (prefersReduced || typeof IntersectionObserver === 'undefined') return;

  document.documentElement.classList.add('js-reveal');
  const elements = document.querySelectorAll<HTMLElement>('.reveal');

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
  );

  elements.forEach((el) => observer.observe(el));

  // Failsafe so no element ever remains hidden on fast jumps
  window.setTimeout(() => {
    elements.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 120) {
        el.classList.add('is-visible');
      }
    });
  }, 600);
}

function initGlobalListeners(): void {
  // Filter tabs
  const filterButtons = document.querySelectorAll<HTMLButtonElement>('.filter-btn');
  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = (btn.dataset.filter ?? 'all') as PortfolioCategory;
      filterButtons.forEach((other) => {
        const active = other === btn;
        other.classList.toggle('active', active);
        other.setAttribute('aria-selected', String(active));
      });
      renderPortfolio(filter);
    });
  });

  // Delegated click handlers
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const inquireBtn = target.closest<HTMLElement>('[data-inquire-service]');
    if (inquireBtn) {
      jumpToContactWithService(inquireBtn.dataset.inquireService as ServiceId);
      return;
    }

    const selectServiceLink = target.closest<HTMLElement>('[data-select-service]');
    if (selectServiceLink) {
      event.preventDefault();
      jumpToContactWithService(selectServiceLink.dataset.selectService as ServiceId);
      return;
    }

    const focusContact = target.closest<HTMLElement>('[data-focus-contact]');
    if (focusContact) {
      event.preventDefault();
      jumpToContactWithService();
      return;
    }

    const openStudyBtn = target.closest<HTMLElement>('[data-open-study]');
    if (openStudyBtn) {
      const study = PORTFOLIO_STUDIES.find((s) => s.id === openStudyBtn.dataset.openStudy);
      if (study) openStudyModal(study);
      return;
    }

    const modalInquireBtn = target.closest<HTMLElement>('[data-modal-inquire]');
    if (modalInquireBtn) {
      const serviceId = modalInquireBtn.dataset.modalInquire as ServiceId;
      closeModal('study-modal');
      jumpToContactWithService(serviceId);
      return;
    }

    const deleteReviewBtn = target.closest<HTMLElement>('[data-delete-review]');
    if (deleteReviewBtn) {
      const id = deleteReviewBtn.dataset.deleteReview;
      const next = loadLocalReviews().filter((r) => r.id !== id);
      saveLocalReviews(next);
      renderLocalReviews();
      return;
    }

    if (target.closest('[data-close-study]')) {
      closeModal('study-modal');
    } else if (target.closest('[data-close-review]')) {
      closeModal('review-modal');
    }
  });

  // Escape key closes active modal or mobile drawer
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    closeModal('study-modal');
    closeModal('review-modal');

    const toggle = document.getElementById('mobile-menu-toggle');
    const drawer = document.getElementById('mobile-drawer');
    if (toggle?.getAttribute('aria-expanded') === 'true') {
      toggle.setAttribute('aria-expanded', 'false');
      drawer?.setAttribute('aria-hidden', 'true');
      drawer?.classList.remove('open');
      document.body.classList.remove('modal-open');
    }
  });
}

function dismissLoader(): void {
  const loader = document.getElementById('app-loader');
  if (!loader) return;
  window.setTimeout(() => {
    loader.classList.add('done');
    window.setTimeout(() => loader.remove(), 420);
  }, 260);
}

function initSubtle3DTilt(): void {
  const finePointer = safeMatchMedia('(hover: hover) and (pointer: fine)');
  const reduced = safeMatchMedia('(prefers-reduced-motion: reduce)');
  if (!finePointer || reduced) return;

  document.addEventListener('pointermove', (event) => {
    const target = event.target as HTMLElement | null;
    const card = target?.closest<HTMLElement>('.service-card, .portfolio-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `perspective(900px) rotateX(${(-y * 3.5).toFixed(2)}deg) rotateY(${(x * 3.5).toFixed(2)}deg) translateY(-2px)`;
  });

  document.addEventListener(
    'pointerleave',
    (event) => {
      const el = event.target as HTMLElement | null;
      if (el?.matches?.('.service-card, .portfolio-card')) {
        el.style.transform = '';
      }
    },
    true
  );
}

function showRuntimeErrorBanner(message: string): void {
  dismissLoader();
  const existing = document.getElementById('runtime-error-banner');
  if (existing) return;

  const banner = document.createElement('div');
  banner.id = 'runtime-error-banner';
  banner.className = 'runtime-error-banner';
  banner.setAttribute('role', 'alert');

  const textWrap = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = 'Part of the page ran into an error';
  const desc = document.createElement('p');
  desc.textContent = message;
  textWrap.appendChild(title);
  textWrap.appendChild(desc);

  const actions = document.createElement('div');
  actions.className = 'runtime-error-actions';

  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.className = 'btn btn-primary btn-xs';
  reloadBtn.textContent = 'Reload';
  reloadBtn.addEventListener('click', () => window.location.reload());

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-outline btn-xs';
  closeBtn.textContent = 'Dismiss';
  closeBtn.addEventListener('click', () => banner.remove());

  actions.appendChild(reloadBtn);
  actions.appendChild(closeBtn);
  banner.appendChild(textWrap);
  banner.appendChild(actions);
  document.body.appendChild(banner);
}

function isIgnorableNoise(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('websocket') ||
    lower.includes('resizeobserver loop') ||
    lower.includes('script error.')
  );
}

function installErrorBoundary(): void {
  window.addEventListener('error', (event) => {
    const msg = event.message || '';
    if (!msg || isIgnorableNoise(msg)) return;
    console.error('[Runtime Error]', event.error ?? msg);
    showRuntimeErrorBanner('Some interactive features may be unavailable right now. You can reload the page or continue browsing.');
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg = reason instanceof Error ? reason.message : String(reason ?? '');
    if (!msg || isIgnorableNoise(msg)) return;
    console.error('[Unhandled Rejection]', reason);
    showRuntimeErrorBanner('A background action could not finish. Please check your connection or reload the page.');
  });
}

function safeRun(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    console.error(`[Startup: ${label}]`, err);
    showRuntimeErrorBanner(`The "${label}" section could not initialize cleanly. The rest of the website remains available.`);
  }
}

installErrorBoundary();

document.addEventListener('DOMContentLoaded', () => {
  try {
    safeRun('Brand & Links', wireConfigLinks);
    safeRun('Services', renderServices);
    safeRun('Service Selectors', populateServiceSelects);
    safeRun('Portfolio', () => renderPortfolio('all'));
    safeRun('Products', renderProducts);
    safeRun('Process', renderProcess);
    safeRun('Reviews', renderReviewCriteria);
    safeRun('Local Reviews', renderLocalReviews);
    safeRun('Navigation', initHeaderAndDrawer);
    safeRun('Contact Form', initContactForm);
    safeRun('Feedback Modal', initReviewModal);
    safeRun('Interactions', initGlobalListeners);
    safeRun('Workspace', () => initPlatform(wireConfigLinks));
    safeRun('Account', initAuthUi);
    safeRun('Animations', initScrollReveals);
    safeRun('Card Tilt', initSubtle3DTilt);
  } finally {
    dismissLoader();
  }
});
