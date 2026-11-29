import { BMI_CATEGORIES, SHOWCASE_SCREENS } from '../config/site';

const prefersReducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function initHeaderAndNav(): void {
  const header = document.getElementById('site-header');
  const toggleBtn = document.getElementById('mobile-menu-toggle') as HTMLButtonElement | null;
  const drawer = document.getElementById('mobile-drawer');

  const syncScrollHeader = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 20);
  };

  syncScrollHeader();
  window.addEventListener('scroll', syncScrollHeader, { passive: true });

  if (toggleBtn && drawer) {
    const closeDrawer = () => {
      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      toggleBtn.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    };

    const openDrawer = () => {
      drawer.classList.add('is-open');
      drawer.setAttribute('aria-hidden', 'false');
      toggleBtn.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
      const firstClose = drawer.querySelector<HTMLElement>('.mobile-drawer__close');
      firstClose?.focus();
    };

    toggleBtn.addEventListener('click', () => {
      if (drawer.classList.contains('is-open')) {
        closeDrawer();
      } else {
        openDrawer();
      }
    });

    drawer.querySelectorAll('[data-close-drawer]').forEach((el) => {
      el.addEventListener('click', closeDrawer);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
        closeDrawer();
        toggleBtn.focus();
      }
    });
  }
}

function initScrollReveals(): void {
  const revealNodes = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
  if (revealNodes.length === 0) return;

  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    revealNodes.forEach((node) => node.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '80px 0px -4% 0px', threshold: 0.01 }
  );

  revealNodes.forEach((node) => observer.observe(node));
}

function initSubtlePointerMotion(): void {
  if (prefersReducedMotion()) return;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!canHover) return;

  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((el) => {
    el.addEventListener('mousemove', (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      const rotateY = (x * 5).toFixed(2);
      const rotateX = (-y * 5).toFixed(2);
      el.style.transform = `perspective(1200px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    });

    el.addEventListener('mouseleave', () => {
      el.style.transform = '';
    });
  });

  document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((btn) => {
    btn.addEventListener('mousemove', (e: MouseEvent) => {
      const rect = btn.getBoundingClientRect();
      const dx = (e.clientX - rect.left - rect.width / 2) * 0.14;
      const dy = (e.clientY - rect.top - rect.height / 2) * 0.14;
      btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy - 2).toFixed(1)}px, 0)`;
    });

    btn.addEventListener('mouseleave', () => {
      btn.style.transform = '';
    });
  });
}

function initTabGroup(tabSelector: string, panelAttr: string, onActivate?: (key: string) => void): void {
  const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>(tabSelector));
  if (tabs.length === 0) return;

  const panels = Array.from(document.querySelectorAll<HTMLElement>(`[${panelAttr}]`));
  const tabAttr = tabSelector.replace(/[\[\]]/g, '');

  const activate = (key: string) => {
    tabs.forEach((tab) => {
      const selected = tab.getAttribute(tabAttr) === key;
      tab.classList.toggle('is-active', selected);
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
    });

    panels.forEach((panel) => {
      const match = panel.getAttribute(panelAttr) === key;
      panel.classList.toggle('is-active', match);
      panel.hidden = !match;
    });

    onActivate?.(key);
  };

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => {
      const key = tab.getAttribute(tabAttr);
      if (key) activate(key);
    });

    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        const next = tabs[(idx + 1) % tabs.length];
        next.focus();
        const key = next.getAttribute(tabAttr);
        if (key) activate(key);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
        prev.focus();
        const key = prev.getAttribute(tabAttr);
        if (key) activate(key);
      }
    });
  });
}

function initBmiCalculator(): void {
  const heightInput = document.getElementById('bmi-height-input') as HTMLInputElement | null;
  const heightRange = document.getElementById('bmi-height-range') as HTMLInputElement | null;
  const weightInput = document.getElementById('bmi-weight-input') as HTMLInputElement | null;
  const weightRange = document.getElementById('bmi-weight-range') as HTMLInputElement | null;
  const feetInput = document.getElementById('bmi-feet-input') as HTMLInputElement | null;
  const inchesInput = document.getElementById('bmi-inches-input') as HTMLInputElement | null;
  const lbsInput = document.getElementById('bmi-lbs-input') as HTMLInputElement | null;
  const metricPanel = document.getElementById('bmi-metric-panel');
  const imperialPanel = document.getElementById('bmi-imperial-panel');
  const unitButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-bmi-unit]'));
  const resetBtn = document.getElementById('bmi-reset-btn') as HTMLButtonElement | null;

  const valueEl = document.getElementById('bmi-value');
  const pillEl = document.getElementById('bmi-category-pill');
  const summaryEl = document.getElementById('bmi-summary');
  const healthyRangeEl = document.getElementById('bmi-healthy-range');
  const markerEl = document.getElementById('bmi-scale-marker');
  const errorEl = document.getElementById('bmi-error');
  const categoryRows = Array.from(document.querySelectorAll<HTMLElement>('[data-bmi-row]'));

  if (!heightInput || !heightRange || !weightInput || !weightRange || !valueEl || !pillEl || !summaryEl || !markerEl) {
    return;
  }

  let unitMode: 'metric' | 'imperial' = 'metric';

  const getScalePercent = (bmi: number): number => {
    const clamped = Math.max(15, Math.min(35, bmi));
    if (clamped < 18.5) return ((clamped - 15) / 3.5) * 18;
    if (clamped < 25) return 18 + ((clamped - 18.5) / 6.5) * 32;
    if (clamped < 30) return 50 + ((clamped - 25) / 5) * 25;
    return 75 + ((clamped - 30) / 5) * 25;
  };

  const renderBmi = (hCm: number, wKg: number) => {
    if (Number.isNaN(hCm) || Number.isNaN(wKg) || hCm < 50 || hCm > 300 || wKg < 20 || wKg > 500) {
      if (errorEl) {
        errorEl.textContent =
          unitMode === 'metric'
            ? 'Enter a valid height (50–300 cm) and weight (20–500 kg).'
            : 'Enter a valid height (3 ft 0 in – 8 ft 11 in) and weight (45–1100 lbs).';
        errorEl.hidden = false;
      }
      return;
    }

    if (errorEl) errorEl.hidden = true;

    const hM = hCm / 100;
    const rawBmi = wKg / (hM * hM);
    const roundedBmi = Math.round(rawBmi * 10) / 10;

    const category =
      BMI_CATEGORIES.find((cat) => roundedBmi >= cat.min && roundedBmi <= cat.max) || BMI_CATEGORIES[3];

    valueEl.textContent = roundedBmi.toFixed(1);
    pillEl.textContent = category.label;
    pillEl.setAttribute('data-category', category.key);
    summaryEl.textContent = category.summary;

    const minKg = 18.5 * hM * hM;
    const maxKg = 24.9 * hM * hM;
    if (healthyRangeEl) {
      if (unitMode === 'metric') {
        healthyRangeEl.textContent = `${minKg.toFixed(1)} – ${maxKg.toFixed(1)} kg`;
      } else {
        const minLbs = Math.round(minKg * 2.20462);
        const maxLbs = Math.round(maxKg * 2.20462);
        healthyRangeEl.textContent = `${minLbs} – ${maxLbs} lbs`;
      }
    }

    const percent = Math.max(2, Math.min(98, getScalePercent(roundedBmi)));
    markerEl.style.setProperty('--marker-x', `${percent.toFixed(1)}%`);

    categoryRows.forEach((row) => {
      row.classList.toggle('is-active', row.dataset.bmiRow === category.key);
    });
  };

  const calculateCurrent = () => {
    if (unitMode === 'metric') {
      renderBmi(parseFloat(heightInput.value), parseFloat(weightInput.value));
    } else if (feetInput && inchesInput && lbsInput) {
      const ft = parseFloat(feetInput.value);
      const inch = parseFloat(inchesInput.value);
      const lbs = parseFloat(lbsInput.value);
      const totalInches = ft * 12 + inch;
      renderBmi(totalInches * 2.54, lbs * 0.45359237);
    }
  };

  const syncMetricPair = (numEl: HTMLInputElement, rangeEl: HTMLInputElement, min: number, max: number) => {
    rangeEl.addEventListener('input', () => {
      numEl.value = rangeEl.value;
      calculateCurrent();
    });

    numEl.addEventListener('input', () => {
      const val = parseFloat(numEl.value);
      if (!Number.isNaN(val)) {
        rangeEl.value = String(Math.max(min, Math.min(max, val)));
      }
      calculateCurrent();
    });
  };

  syncMetricPair(heightInput, heightRange, 120, 230);
  syncMetricPair(weightInput, weightRange, 35, 180);

  [feetInput, inchesInput, lbsInput].forEach((input) => {
    input?.addEventListener('input', calculateCurrent);
  });

  unitButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextUnit = btn.dataset.bmiUnit === 'imperial' ? 'imperial' : 'metric';
      if (nextUnit === unitMode) return;
      unitMode = nextUnit;

      unitButtons.forEach((b) => {
        const active = b.dataset.bmiUnit === unitMode;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      if (metricPanel && imperialPanel) {
        metricPanel.hidden = unitMode !== 'metric';
        imperialPanel.hidden = unitMode !== 'imperial';
      }

      if (unitMode === 'imperial' && feetInput && inchesInput && lbsInput) {
        const hCm = parseFloat(heightInput.value) || 175;
        const wKg = parseFloat(weightInput.value) || 70;
        const totalIn = Math.round(hCm / 2.54);
        feetInput.value = String(Math.floor(totalIn / 12));
        inchesInput.value = String(totalIn % 12);
        lbsInput.value = String(Math.round(wKg * 2.20462));
      } else if (feetInput && inchesInput && lbsInput) {
        const totalIn = (parseFloat(feetInput.value) || 5) * 12 + (parseFloat(inchesInput.value) || 9);
        const hCm = Math.round(totalIn * 2.54);
        const wKg = Math.round((parseFloat(lbsInput.value) || 154) * 0.45359237 * 2) / 2;
        heightInput.value = String(hCm);
        heightRange.value = String(Math.max(120, Math.min(230, hCm)));
        weightInput.value = String(wKg);
        weightRange.value = String(Math.max(35, Math.min(180, wKg)));
      }

      calculateCurrent();
    });
  });

  resetBtn?.addEventListener('click', () => {
    heightInput.value = '175';
    heightRange.value = '175';
    weightInput.value = '70';
    weightRange.value = '70';
    if (feetInput) feetInput.value = '5';
    if (inchesInput) inchesInput.value = '9';
    if (lbsInput) lbsInput.value = '154';
    calculateCurrent();
  });

  calculateCurrent();
}

function initFaqAccordion(): void {
  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-faq-trigger]'));
  const filterButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-faq-filter]'));
  const faqItems = Array.from(document.querySelectorAll<HTMLElement>('[data-faq-category]'));

  triggers.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      if (!item) return;

      const isOpen = item.classList.contains('is-open');
      triggers.forEach((otherBtn) => {
        otherBtn.closest('.faq-item')?.classList.remove('is-open');
        otherBtn.setAttribute('aria-expanded', 'false');
      });

      if (!isOpen) {
        item.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });

    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        triggers[(idx + 1) % triggers.length].focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        triggers[(idx - 1 + triggers.length) % triggers.length].focus();
      }
    });
  });

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const selectedCat = btn.dataset.faqFilter || 'All';
      filterButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      faqItems.forEach((item) => {
        const matches = selectedCat === 'All' || item.dataset.faqCategory === selectedCat;
        item.hidden = !matches;
      });
    });
  });
}

function initStoreModal(): void {
  const modal = document.getElementById('store-modal');
  const platformLabel = document.getElementById('store-modal-platform');
  const titleEl = document.getElementById('store-modal-title');
  const bodyEl = document.getElementById('store-modal-body');

  if (!modal) return;

  let lastTrigger: HTMLElement | null = null;

  const openModal = (kind: string, trigger: HTMLElement) => {
    lastTrigger = trigger;

    if (platformLabel && titleEl && bodyEl) {
      if (kind === 'ios') {
        platformLabel.textContent = 'Apple App Store · iPhone';
        titleEl.textContent = 'FitMate on the App Store';
        bodyEl.textContent =
          'The direct Apple App Store link goes live here once published. Downloading and using FitMate is always free for gym members.';
      } else if (kind === 'android') {
        platformLabel.textContent = 'Google Play · Android';
        titleEl.textContent = 'FitMate on Google Play';
        bodyEl.textContent =
          'The direct Google Play link goes live here once published. Downloading and using FitMate is always free for gym members.';
      } else if (kind === 'gym-subscribe') {
        platformLabel.textContent = 'Gym Owner Subscription';
        titleEl.textContent = 'Web Checkout Coming Soon';
        bodyEl.textContent =
          'Self-serve web subscription checkout is planned for an upcoming update. Gym owners currently sign up and select the monthly gym plan directly inside the FitMate mobile app.';
      } else {
        platformLabel.textContent = 'Official Channels';
        titleEl.textContent = 'FitMate Official Channels';
        bodyEl.textContent =
          'Official FitMate social links will be activated here once public profiles are published.';
      }
    }

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    const closeBtn = modal.querySelector<HTMLElement>('.store-modal__close');
    closeBtn?.focus();
  };

  const closeModal = () => {
    modal.hidden = true;
    document.body.style.overflow = '';
    lastTrigger?.focus();
  };

  document.querySelectorAll<HTMLElement>('[data-store-modal-trigger]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      openModal(trigger.dataset.storeModalTrigger || 'ios', trigger);
    });
  });

  modal.querySelectorAll('[data-close-store-modal]').forEach((el) => {
    el.addEventListener('click', closeModal);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) {
      closeModal();
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initHeaderAndNav();
  initScrollReveals();
  initSubtlePointerMotion();
  initTabGroup('[data-how-tab]', 'data-how-panel');
  initTabGroup('[data-showcase-tab]', 'data-showcase-panel', (screenId) => {
    const captionEl = document.getElementById('showcase-caption');
    const screen = SHOWCASE_SCREENS.find((s) => s.id === screenId);
    if (captionEl && screen) {
      captionEl.textContent = screen.caption;
    }
  });
  initBmiCalculator();
  initFaqAccordion();
  initStoreModal();
});
