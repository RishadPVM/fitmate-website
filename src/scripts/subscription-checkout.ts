import {
  ApiClientError,
  type AppLinksDTO,
  type CheckoutGymSummary,
  type CheckoutSessionPayload,
  type RecordOutcomePayload,
  type SubscriptionPlanDTO,
  type VerifyCheckoutPayload,
  createCheckoutOrder,
  formatDateTime,
  formatMoney,
  getEffectivePlanPrice,
  loadRazorpayCheckoutScript,
  recordCheckoutOutcome,
  resolveCheckoutToken,
  verifyCheckoutPayment,
} from './subscription-api';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (response: Record<string, unknown>) => void) => void;
    };
  }
}

type PaymentState =
  | 'INITIAL'
  | 'LOADING'
  | 'READY'
  | 'CHECKOUT_INITIATING'
  | 'PAYMENT_PROCESSING'
  | 'PAYMENT_CANCELLED'
  | 'PAYMENT_FAILED'
  | 'PAYMENT_PENDING'
  | 'VERIFYING_PAYMENT'
  | 'PAYMENT_SUCCESS'
  | 'VERIFICATION_FAILED'
  | 'SESSION_EXPIRED'
  | 'NETWORK_ERROR';

type SubscriptionState =
  | 'NO_ACTIVE_SUBSCRIPTION'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'PENDING_ACTIVATION'
  | 'RENEWAL_PENDING'
  | 'SUSPENDED'
  | 'UNKNOWN';

type StatusTone = 'neutral' | 'info' | 'warning' | 'error' | 'success';

interface CheckoutStore {
  token: string;
  paymentState: PaymentState;
  subscriptionState: SubscriptionState;
  session: CheckoutSessionPayload | null;
  selectedPlanId: string | null;
  retryEligible: boolean;
  isOnline: boolean;
  banner: {
    title: string;
    message: string;
    tone: StatusTone;
    spinner: boolean;
  } | null;
  receipt: {
    planName: string;
    amountText: string;
    subscriptionStatusLabel: string;
    expiryDate: string;
    remainingValidity: string;
    reference: string;
    isActive: boolean;
  } | null;
}

function byId<T extends HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, value: string): void {
  const el = byId(id);
  if (el) el.textContent = value;
}

function setHidden(id: string, hidden: boolean): void {
  const el = byId(id);
  if (el) el.hidden = hidden;
}

function mapBackendSubscriptionState(
  rawStatus: string | null | undefined,
  hasPreviousExpiry = false
): SubscriptionState {
  const normalized = String(rawStatus || '').trim().toUpperCase();
  switch (normalized) {
    case 'ACTIVE':
      return 'ACTIVE';
    case 'EXPIRED':
      return 'EXPIRED';
    case 'PENDING_PAYMENT':
      return hasPreviousExpiry ? 'RENEWAL_PENDING' : 'PENDING_ACTIVATION';
    case 'SUSPENDED':
      return 'SUSPENDED';
    case 'NOT_SELECTED':
    case 'CANCELLED':
    case 'PAYMENT_FAILED':
      return 'NO_ACTIVE_SUBSCRIPTION';
    default:
      return 'UNKNOWN';
  }
}

function formatSubscriptionLabel(subState: SubscriptionState): { label: string; tone: StatusTone } {
  switch (subState) {
    case 'ACTIVE':
      return { label: 'Active', tone: 'success' };
    case 'EXPIRED':
      return { label: 'Expired', tone: 'error' };
    case 'PENDING_ACTIVATION':
      return { label: 'Pending Activation', tone: 'warning' };
    case 'RENEWAL_PENDING':
      return { label: 'Renewal Pending', tone: 'warning' };
    case 'SUSPENDED':
      return { label: 'Suspended', tone: 'error' };
    case 'NO_ACTIVE_SUBSCRIPTION':
      return { label: 'No Active Subscription', tone: 'neutral' };
    case 'UNKNOWN':
    default:
      return { label: 'Unknown', tone: 'warning' };
  }
}

function formatPaymentLabel(payState: PaymentState): { label: string; tone: StatusTone } {
  switch (payState) {
    case 'READY':
      return { label: 'Ready', tone: 'info' };
    case 'LOADING':
      return { label: 'Loading', tone: 'info' };
    case 'CHECKOUT_INITIATING':
    case 'PAYMENT_PROCESSING':
      return { label: 'Processing', tone: 'info' };
    case 'VERIFYING_PAYMENT':
      return { label: 'Verifying', tone: 'info' };
    case 'PAYMENT_PENDING':
      return { label: 'Pending', tone: 'warning' };
    case 'PAYMENT_CANCELLED':
      return { label: 'Cancelled', tone: 'warning' };
    case 'PAYMENT_FAILED':
      return { label: 'Failed', tone: 'error' };
    case 'VERIFICATION_FAILED':
      return { label: 'Verification Failed', tone: 'error' };
    case 'PAYMENT_SUCCESS':
      return { label: 'Verified', tone: 'success' };
    case 'SESSION_EXPIRED':
      return { label: 'Session Expired', tone: 'error' };
    case 'NETWORK_ERROR':
      return { label: 'Network Error', tone: 'error' };
    case 'INITIAL':
    default:
      return { label: '—', tone: 'neutral' };
  }
}

function isSessionExpiredByTime(expiresAt: string | null | undefined): boolean {
  if (!expiresAt) return true;
  const ts = Date.parse(expiresAt);
  if (Number.isNaN(ts)) return true;
  return ts <= Date.now();
}

function getSelectedPlan(store: CheckoutStore): SubscriptionPlanDTO | null {
  if (!store.session || !Array.isArray(store.session.plans)) return null;
  return (
    store.session.plans.find((p) => p.id === store.selectedPlanId) ||
    store.session.selectedPlan ||
    store.session.plans[0] ||
    null
  );
}

function computePayEligibility(store: CheckoutStore): {
  eligible: boolean;
  buttonLabel: string;
  blockReason: string | null;
} {
  if (!store.isOnline) {
    return { eligible: false, buttonLabel: 'Pay with Razorpay', blockReason: 'Internet connection is offline.' };
  }
  if (!store.token || !store.session) {
    return { eligible: false, buttonLabel: 'Pay with Razorpay', blockReason: 'Valid checkout session required.' };
  }
  if (isSessionExpiredByTime(store.session.expiresAt)) {
    return { eligible: false, buttonLabel: 'Pay with Razorpay', blockReason: 'Checkout session has expired.' };
  }
  if (store.subscriptionState === 'ACTIVE') {
    return { eligible: false, buttonLabel: 'Pay with Razorpay', blockReason: 'Subscription is already active.' };
  }
  if (store.subscriptionState === 'SUSPENDED') {
    return { eligible: false, buttonLabel: 'Pay with Razorpay', blockReason: 'Gym account is suspended.' };
  }

  const blockedStates: PaymentState[] = [
    'INITIAL',
    'LOADING',
    'CHECKOUT_INITIATING',
    'PAYMENT_PROCESSING',
    'PAYMENT_PENDING',
    'VERIFYING_PAYMENT',
    'PAYMENT_SUCCESS',
    'SESSION_EXPIRED',
    'NETWORK_ERROR',
  ];
  if (blockedStates.includes(store.paymentState)) {
    const labelMap: Partial<Record<PaymentState, string>> = {
      LOADING: 'Loading...',
      CHECKOUT_INITIATING: 'Preparing Checkout...',
      PAYMENT_PROCESSING: 'Complete Payment in Razorpay...',
      VERIFYING_PAYMENT: 'Verifying Payment...',
      PAYMENT_PENDING: 'Pending Verification...',
    };
    return {
      eligible: false,
      buttonLabel: labelMap[store.paymentState] || 'Pay with Razorpay',
      blockReason: null,
    };
  }

  if (!store.retryEligible || store.session.eligibility?.canPay === false) {
    return {
      eligible: false,
      buttonLabel: 'Pay with Razorpay',
      blockReason: store.session.eligibility?.reason || 'Payment retry is not currently permitted.',
    };
  }

  const gym = store.session.gym;
  if (!gym || !gym.gymName?.trim() || !gym.email?.trim()) {
    return { eligible: false, buttonLabel: 'Pay with Razorpay', blockReason: 'Incomplete gym information.' };
  }

  if (!store.session.gatewayConfigured || !store.session.razorpayKeyId?.trim()) {
    return { eligible: false, buttonLabel: 'Pay with Razorpay', blockReason: 'Payment gateway is unavailable.' };
  }

  const plan = getSelectedPlan(store);
  if (!plan || !plan.id?.trim() || !['MONTHLY', 'YEARLY'].includes(plan.planType)) {
    return { eligible: false, buttonLabel: 'Pay with Razorpay', blockReason: 'Valid subscription plan required.' };
  }

  const durationValid = (Number(plan.durationInMonths) || Number(plan.duration) || 0) > 0;
  if (!durationValid) {
    return { eligible: false, buttonLabel: 'Pay with Razorpay', blockReason: 'Invalid plan duration.' };
  }

  const amount = getEffectivePlanPrice(plan);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { eligible: false, buttonLabel: 'Pay with Razorpay', blockReason: 'Invalid subscription amount.' };
  }

  const currency = String(plan.currency || '').trim().toUpperCase();
  if (currency.length !== 3) {
    return { eligible: false, buttonLabel: 'Pay with Razorpay', blockReason: 'Invalid currency.' };
  }

  return { eligible: true, buttonLabel: 'Pay with Razorpay', blockReason: null };
}

function buildDeepLinkCallbackUrl(
  appLinks: AppLinksDTO | undefined,
  query: Record<string, string | undefined>
): string {
  const search = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v && v.trim()) search.set(k, v.trim());
  });
  const qs = search.toString();
  const baseDeep = (appLinks?.deepLinkCallbackUrl || 'fitmate://subscription/callback').trim();
  const deepSep = baseDeep.includes('?') ? '&' : '?';
  return qs ? `${baseDeep}${deepSep}${qs}` : baseDeep;
}

function computeValidityText(plan: SubscriptionPlanDTO): string {
  if (plan.planType === 'YEARLY') {
    return `${plan.durationLabel || '1 Year'} (${plan.durationInMonths || 12} months from activation)`;
  }
  return `${plan.durationLabel || '1 Month'} (${plan.durationInMonths || 1} month from activation)`;
}

function renderGymSection(gym: CheckoutGymSummary | null): void {
  if (!gym) return;
  setText('gym-name-val', gym.gymName || 'FitMate Gym');

  const metaParts = [gym.ownerName, gym.gymCode].filter(
    (part) => typeof part === 'string' && part.trim().length > 0
  );
  setText('gym-meta-val', metaParts.length > 0 ? metaParts.join(' · ') : gym.email);

  const locationParts = [gym.address, gym.city, gym.state, gym.country].filter(
    (part) => typeof part === 'string' && part.trim().length > 0
  );
  const locEl = byId('gym-location-val');
  if (locEl) {
    locEl.textContent = locationParts.join(', ');
    locEl.hidden = locationParts.length === 0;
  }

  const contactParts = [gym.email, gym.phone].filter(
    (part) => typeof part === 'string' && part.trim().length > 0
  );
  const contactEl = byId('gym-contact-val');
  if (contactEl) {
    contactEl.textContent = contactParts.join(' · ');
    contactEl.hidden = contactParts.length === 0;
  }
}

function initCheckout(): void {
  if (!byId('checkout-card')) return;

  const params = new URLSearchParams(window.location.search);
  const token = (params.get('token') || '').trim();

  const store: CheckoutStore = {
    token,
    paymentState: 'INITIAL',
    subscriptionState: 'UNKNOWN',
    session: null,
    selectedPlanId: null,
    retryEligible: false,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
    banner: null,
    receipt: null,
  };

  let pendingPollTimer: number | null = null;
  let pendingAttempts = 0;

  const stopPendingPoll = () => {
    if (pendingPollTimer !== null) {
      window.clearTimeout(pendingPollTimer);
      pendingPollTimer = null;
    }
  };

  const renderUI = () => {
    // 1. Status Strip
    const showStatusStrip = store.paymentState !== 'INITIAL';
    setHidden('co-status-strip', !showStatusStrip);
    if (showStatusStrip) {
      const subBadge = formatSubscriptionLabel(store.subscriptionState);
      const payBadge = formatPaymentLabel(store.paymentState);
      const subEl = byId('sub-status-val');
      const payEl = byId('pay-status-val');
      if (subEl) {
        subEl.textContent = subBadge.label;
        subEl.className = `co-status-pill is-${subBadge.tone}`;
      }
      if (payEl) {
        payEl.textContent = payBadge.label;
        payEl.className = `co-status-pill is-${payBadge.tone}`;
      }
    }

    // 2. Inline State Banner
    const bannerEl = byId('co-state-banner');
    if (bannerEl) {
      if (store.banner) {
        bannerEl.className = `co-state-banner is-${store.banner.tone}`;
        bannerEl.hidden = false;
        setText('co-state-title', store.banner.title);
        setText('co-state-message', store.banner.message);
        setHidden('co-spinner', !store.banner.spinner);
      } else {
        bannerEl.hidden = true;
        setHidden('co-spinner', true);
      }
    }

    // 3. Receipt Section (ONLY when verified ACTIVE / PAYMENT_SUCCESS)
    const showReceipt = Boolean(store.receipt);
    setHidden('co-receipt-list', !showReceipt);
    if (store.receipt) {
      setText('success-plan-name', store.receipt.planName);
      setText('success-amount-paid', store.receipt.amountText);
      const statusEl = byId('success-status');
      if (statusEl) {
        statusEl.textContent = store.receipt.subscriptionStatusLabel;
        statusEl.className = store.receipt.isActive ? 'co-text-lime' : '';
      }
      setText('success-expiry-date', store.receipt.expiryDate);
      setText('success-validity', store.receipt.remainingValidity);
      setText('success-reference', store.receipt.reference);
    }

    // 4. Plan Section + Billing Switcher
    const plan = getSelectedPlan(store);
    const hidePlanAndPay =
      store.paymentState === 'PAYMENT_SUCCESS' ||
      store.paymentState === 'SESSION_EXPIRED' ||
      store.subscriptionState === 'ACTIVE' ||
      store.subscriptionState === 'SUSPENDED' ||
      !store.session ||
      !plan;

    setHidden('co-plan-section', hidePlanAndPay);
    setHidden('co-pay-section', hidePlanAndPay);

    if (!hidePlanAndPay && store.session && plan) {
      const switchContainer = byId('plan-switch-group');
      const canSwitch =
        store.session.allowPlanSwitch &&
        store.session.plans.length > 1 &&
        store.paymentState !== 'PAYMENT_PENDING' &&
        store.paymentState !== 'CHECKOUT_INITIATING' &&
        store.paymentState !== 'PAYMENT_PROCESSING' &&
        store.paymentState !== 'VERIFYING_PAYMENT';

      if (switchContainer) {
        switchContainer.hidden = !store.session.allowPlanSwitch || store.session.plans.length <= 1;
        switchContainer.replaceChildren();
        if (!switchContainer.hidden) {
          store.session.plans.forEach((item) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            const active = item.id === plan.id;
            btn.className = `co-switch-btn ${active ? 'is-active' : ''}`;
            btn.setAttribute('role', 'tab');
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
            btn.disabled = !canSwitch;
            btn.textContent = item.planType === 'YEARLY' ? 'Yearly' : 'Monthly';
            btn.addEventListener('click', () => {
              if (!canSwitch || store.selectedPlanId === item.id) return;
              store.selectedPlanId = item.id;
              if (store.paymentState === 'PAYMENT_CANCELLED' || store.paymentState === 'PAYMENT_FAILED') {
                store.paymentState = 'READY';
                store.banner = null;
              }
              renderUI();
            });
            switchContainer.appendChild(btn);
          });
        }
      }

      const effective = getEffectivePlanPrice(plan);
      const currency = String(plan.currency || 'INR').toUpperCase();
      const hasDiscount =
        plan.discountedPrice != null && plan.discountedPrice > 0 && plan.discountedPrice < plan.price;

      setText('plan-name-val', plan.name);
      setText('plan-cycle-val', plan.planType === 'YEARLY' ? 'Yearly Billing' : 'Monthly Billing');
      setText('plan-price-val', formatMoney(effective, currency));
      setText('plan-currency-val', currency);
      setText('plan-validity-val', `Duration: ${computeValidityText(plan)}`);
      setHidden('plan-popular-badge', !plan.isPopular);
      setHidden('plan-original-wrap', !hasDiscount);

      if (hasDiscount) {
        setText('plan-original-price', formatMoney(plan.price, currency));
        setText('plan-savings-badge', `Save ${formatMoney(plan.price - effective, currency)}`);
      }

      const featuresList = byId('plan-features-list');
      if (featuresList) {
        featuresList.replaceChildren();
        (plan.features || []).slice(0, 4).forEach((feat) => {
          const li = document.createElement('li');
          li.className = 'co-feature-item';
          const dot = document.createElement('span');
          dot.className = 'co-feature-dot';
          dot.setAttribute('aria-hidden', 'true');
          dot.textContent = '✓';
          const label = document.createElement('span');
          label.textContent = feat;
          li.appendChild(dot);
          li.appendChild(label);
          featuresList.appendChild(li);
        });
      }
    }

    // 5. Pay Button Eligibility
    const eligibility = computePayEligibility(store);
    const payBtn = byId<HTMLButtonElement>('pay-now-btn');
    if (payBtn) {
      payBtn.disabled = !eligibility.eligible;
      payBtn.textContent = eligibility.buttonLabel;
    }
  };

  const applyVerifiedSuccess = (result: VerifyCheckoutPayload) => {
    stopPendingPoll();
    if (!result.hasActiveSubscription || result.subscriptionStatus !== 'ACTIVE') {
      store.paymentState = 'VERIFICATION_FAILED';
      store.subscriptionState = mapBackendSubscriptionState(result.subscriptionStatus);
      store.retryEligible = false;
      store.receipt = null;
      store.banner = {
        title: 'Verification Incomplete',
        message: 'Payment was not confirmed as active. Refresh status before retrying.',
        tone: 'warning',
        spinner: false,
      };
      renderUI();
      return;
    }

    store.paymentState = 'PAYMENT_SUCCESS';
    store.subscriptionState = 'ACTIVE';
    store.retryEligible = false;

    const amountVal = result.latestPayment?.amount;
    const currencyVal = result.latestPayment?.currency || 'INR';
    store.receipt = {
      planName: result.planName || 'Gym Subscription',
      amountText: amountVal != null ? `${formatMoney(amountVal, currencyVal)} ${currencyVal}` : 'Verified',
      subscriptionStatusLabel: 'Active',
      expiryDate: formatDateTime(result.expiryDate),
      remainingValidity: result.remainingValidity?.label || 'Active',
      reference:
        result.latestPayment?.gatewayPaymentId ||
        result.latestPayment?.transactionReference ||
        result.subscriptionId,
      isActive: true,
    };

    store.banner = {
      title: 'Payment Successful',
      message: 'Your subscription is active. Redirecting to the FitMate app...',
      tone: 'success',
      spinner: false,
    };
    renderUI();

    const deepLinkUrl = buildDeepLinkCallbackUrl(result.appLinks, {
      status: 'success',
      subscriptionId: result.subscriptionId,
      orderId: result.latestPayment?.gatewayOrderId,
      paymentId: result.latestPayment?.gatewayPaymentId,
    });
    window.setTimeout(() => {
      window.location.href = deepLinkUrl;
    }, 900);
  };

  const applyActiveConflictFromData = (data: Record<string, unknown> | undefined, fallbackMessage: string) => {
    stopPendingPoll();
    const gymRaw = data?.gym as CheckoutGymSummary | undefined;
    if (gymRaw) renderGymSection(gymRaw);

    const subStatus = String(data?.subscriptionStatus || '').toUpperCase();
    const isActuallyActive = subStatus === 'ACTIVE' || data?.hasActiveSubscription === true;
    if (!isActuallyActive) {
      store.paymentState = 'SESSION_EXPIRED';
      store.subscriptionState = mapBackendSubscriptionState(subStatus);
      store.retryEligible = false;
      store.receipt = null;
      store.banner = {
        title: 'Checkout Session Used',
        message: 'This checkout link has already been used. Start a fresh checkout from the FitMate app.',
        tone: 'warning',
        spinner: false,
      };
      renderUI();
      return;
    }

    store.paymentState = 'PAYMENT_SUCCESS';
    store.subscriptionState = 'ACTIVE';
    store.retryEligible = false;

    const latestPayment = data?.latestPayment as Record<string, unknown> | undefined;
    const amt = typeof latestPayment?.amount === 'number' ? latestPayment.amount : null;
    const cur = typeof latestPayment?.currency === 'string' ? latestPayment.currency : 'INR';
    const validity = data?.remainingValidity as { label?: string } | undefined;

    store.receipt = {
      planName: typeof data?.planName === 'string' ? data.planName : 'Active Plan',
      amountText: amt != null ? `${formatMoney(amt, cur)} ${cur}` : 'Verified',
      subscriptionStatusLabel: 'Active',
      expiryDate: formatDateTime(typeof data?.expiryDate === 'string' ? data.expiryDate : null),
      remainingValidity: validity?.label || 'Active',
      reference:
        (typeof latestPayment?.gatewayPaymentId === 'string' && latestPayment.gatewayPaymentId) ||
        (typeof latestPayment?.transactionReference === 'string' && latestPayment.transactionReference) ||
        'Verified',
      isActive: true,
    };

    store.banner = {
      title: 'Subscription Already Active',
      message: fallbackMessage,
      tone: 'success',
      spinner: false,
    };
    renderUI();

    const appLinks = data?.appLinks as AppLinksDTO | undefined;
    if (appLinks) {
      const deepLinkUrl = buildDeepLinkCallbackUrl(appLinks, { status: 'success' });
      window.setTimeout(() => {
        window.location.href = deepLinkUrl;
      }, 1200);
    }
  };

  const applyOutcomeResponse = (
    res: RecordOutcomePayload,
    fallbackTitle: string,
    fallbackMessage: string,
    tone: StatusTone
  ) => {
    store.subscriptionState = mapBackendSubscriptionState(
      res.subscriptionStatus,
      Boolean(res.expiryDate)
    );
    store.retryEligible = Boolean(res.retryEligible);

    if (res.alreadyActive && res.hasActiveSubscription) {
      applyActiveConflictFromData(
        res as unknown as Record<string, unknown>,
        'Your gym already has an active subscription.'
      );
      return;
    }

    store.receipt = null;
    store.banner = {
      title: fallbackTitle,
      message: fallbackMessage,
      tone,
      spinner: false,
    };
    renderUI();
  };

  const schedulePendingReconciliation = () => {
    stopPendingPoll();
    const backoffMs = [3000, 5000, 8000, 10000];
    if (pendingAttempts >= backoffMs.length) {
      store.paymentState = 'PAYMENT_PENDING';
      store.retryEligible = false;
      store.banner = {
        title: 'Payment Confirmation Pending',
        message:
          'We have not received final confirmation from Razorpay yet. Reopen this checkout from the FitMate app once your bank updates the transaction.',
        tone: 'warning',
        spinner: false,
      };
      renderUI();
      return;
    }

    const delay = backoffMs[pendingAttempts];
    pendingAttempts += 1;

    store.paymentState = 'PAYMENT_PENDING';
    store.retryEligible = false;
    store.banner = {
      title: 'Payment Pending',
      message: 'Checking transaction status with FitMate servers automatically...',
      tone: 'info',
      spinner: true,
    };
    renderUI();

    pendingPollTimer = window.setTimeout(async () => {
      try {
        const refreshed = await resolveCheckoutToken(token);
        store.session = refreshed;
        renderGymSection(refreshed.gym);
        const latestPayStatus = String(refreshed.pendingPayment?.paymentStatus || '').toUpperCase();
        store.subscriptionState = mapBackendSubscriptionState(refreshed.gym.subscriptionStatus);

        if (latestPayStatus === 'FAILED') {
          store.paymentState = 'PAYMENT_FAILED';
          store.retryEligible = refreshed.eligibility?.canPay !== false;
          store.banner = {
            title: 'Payment Failed',
            message: refreshed.pendingPayment?.failureReason || 'The payment attempt failed. You may retry with Razorpay.',
            tone: 'error',
            spinner: false,
          };
          renderUI();
          return;
        }

        if (latestPayStatus === 'CANCELLED') {
          store.paymentState = 'PAYMENT_CANCELLED';
          store.retryEligible = refreshed.eligibility?.canPay !== false;
          store.banner = {
            title: 'Payment Cancelled',
            message: 'The previous payment attempt was cancelled. You may retry when ready.',
            tone: 'warning',
            spinner: false,
          };
          renderUI();
          return;
        }

        schedulePendingReconciliation();
      } catch (err) {
        if (err instanceof ApiClientError) {
          if (err.code === 'SUBSCRIPTION_ALREADY_ACTIVE' || err.code === 'CHECKOUT_TOKEN_USED') {
            applyActiveConflictFromData(
              err.data,
              'Your payment was confirmed and your subscription is now active.'
            );
            return;
          }
          if (err.code === 'CHECKOUT_TOKEN_EXPIRED' || err.code === 'CHECKOUT_TOKEN_REVOKED') {
            store.paymentState = 'SESSION_EXPIRED';
            store.retryEligible = false;
            store.banner = {
              title: 'Session Expired',
              message: 'Checkout session expired while checking status. Reopen checkout from the FitMate app.',
              tone: 'warning',
              spinner: false,
            };
            renderUI();
            return;
          }
        }
        store.paymentState = 'NETWORK_ERROR';
        store.retryEligible = false;
        store.banner = {
          title: 'Network Error',
          message: err instanceof Error ? err.message : 'Unable to reach FitMate servers.',
          tone: 'error',
          spinner: false,
        };
        renderUI();
      }
    }, delay);
  };

  const handlePayClick = async () => {
    const eligibility = computePayEligibility(store);
    if (!eligibility.eligible || !store.session) return;

    const plan = getSelectedPlan(store);
    if (!plan) return;

    stopPendingPoll();
    store.paymentState = 'CHECKOUT_INITIATING';
    store.banner = {
      title: 'Preparing Checkout',
      message: 'Validating plan and creating secure Razorpay order...',
      tone: 'info',
      spinner: true,
    };
    renderUI();

    try {
      const order = await createCheckoutOrder(token, plan.id);
      if (!order.orderId || !order.razorpayKeyId || !Number.isFinite(order.amountPaise) || order.amountPaise <= 0) {
        throw new Error('Server returned incomplete payment order details.');
      }

      await loadRazorpayCheckoutScript();
      if (!window.Razorpay) {
        throw new Error('Razorpay Checkout SDK failed to initialize.');
      }

      let modalSettled = false;

      const rzp = new window.Razorpay({
        key: order.razorpayKeyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'FitMate',
        description: `${order.plan.name} · ${order.plan.durationLabel}`,
        order_id: order.orderId,
        prefill: {
          name: order.gym.ownerName,
          email: order.gym.email,
          contact: order.gym.phone || '',
        },
        notes: {
          receipt: order.receipt,
          planType: order.plan.planType,
        },
        theme: {
          color: '#A3C0FF',
          backdrop_color: 'rgba(14, 14, 17, 0.88)',
        },
        modal: {
          ondismiss: async () => {
            if (modalSettled) return;
            modalSettled = true;
            store.paymentState = 'PAYMENT_CANCELLED';
            store.banner = {
              title: 'Recording Cancellation...',
              message: 'Confirming subscription status with FitMate servers...',
              tone: 'warning',
              spinner: true,
            };
            renderUI();

            try {
              const outcome = await recordCheckoutOutcome(
                token,
                'cancelled',
                'Checkout closed before completion'
              );
              applyOutcomeResponse(
                outcome,
                'Payment Cancelled',
                'Payment was cancelled before completion. Your subscription has not been activated.',
                'warning'
              );
            } catch (err) {
              if (err instanceof ApiClientError && (err.code === 'SUBSCRIPTION_ALREADY_ACTIVE' || err.code === 'CHECKOUT_TOKEN_USED')) {
                applyActiveConflictFromData(err.data, 'Your gym already has an active subscription.');
                return;
              }
              store.subscriptionState = 'UNKNOWN';
              store.retryEligible = false;
              store.banner = {
                title: 'Payment Cancelled',
                message: 'Payment was cancelled, and we could not confirm server status. Refresh from the FitMate app before retrying.',
                tone: 'warning',
                spinner: false,
              };
              renderUI();
            }
          },
        },
        handler: async (rzpResponse: Record<string, unknown>) => {
          modalSettled = true;
          store.paymentState = 'VERIFYING_PAYMENT';
          store.banner = {
            title: 'Verifying Payment...',
            message: 'Validating payment signature and confirming with Razorpay...',
            tone: 'info',
            spinner: true,
          };
          renderUI();

          try {
            const verified = await verifyCheckoutPayment(token, {
              razorpay_order_id: String(rzpResponse.razorpay_order_id || ''),
              razorpay_payment_id: String(rzpResponse.razorpay_payment_id || ''),
              razorpay_signature: String(rzpResponse.razorpay_signature || ''),
            });
            applyVerifiedSuccess(verified);
          } catch (verifyErr) {
            if (verifyErr instanceof ApiClientError) {
              if (verifyErr.code === 'SUBSCRIPTION_ALREADY_ACTIVE') {
                applyActiveConflictFromData(
                  verifyErr.data,
                  'Your gym subscription is active.'
                );
                return;
              }
              if (
                verifyErr.code === 'RAZORPAY_FETCH_FAILED' ||
                verifyErr.code === 'REQUEST_TIMEOUT' ||
                verifyErr.code === 'NETWORK_ERROR' ||
                verifyErr.statusCode >= 500
              ) {
                pendingAttempts = 0;
                schedulePendingReconciliation();
                return;
              }
              if (verifyErr.code === 'CHECKOUT_TOKEN_EXPIRED' || verifyErr.code === 'CHECKOUT_TOKEN_REVOKED') {
                store.paymentState = 'SESSION_EXPIRED';
                store.retryEligible = false;
                store.banner = {
                  title: 'Session Expired',
                  message: 'Your checkout session expired. Reopen checkout from the FitMate app to verify status.',
                  tone: 'warning',
                  spinner: false,
                };
                renderUI();
                return;
              }
            }

            store.paymentState = 'VERIFICATION_FAILED';
            store.retryEligible = false;
            store.banner = {
              title: 'Verification Failed',
              message:
                verifyErr instanceof Error
                  ? verifyErr.message
                  : 'Payment signature could not be verified.',
              tone: 'error',
              spinner: false,
            };
            renderUI();
          }
        },
      });

      rzp.on('payment.failed', async (failureResp: Record<string, unknown>) => {
        modalSettled = true;
        const errObj =
          failureResp.error && typeof failureResp.error === 'object'
            ? (failureResp.error as Record<string, unknown>)
            : null;
        const reason = errObj?.description
          ? String(errObj.description)
          : 'Payment could not be completed.';

        store.paymentState = 'PAYMENT_FAILED';
        store.banner = {
          title: 'Payment Failed',
          message: 'Recording payment outcome with FitMate servers...',
          tone: 'error',
          spinner: true,
        };
        renderUI();

        try {
          const outcome = await recordCheckoutOutcome(token, 'failed', reason);
          applyOutcomeResponse(outcome, 'Payment Failed', reason, 'error');
        } catch {
          store.subscriptionState = 'UNKNOWN';
          store.retryEligible = false;
          store.banner = {
            title: 'Payment Failed',
            message: `${reason} Refresh from the FitMate app before retrying.`,
            tone: 'error',
            spinner: false,
          };
          renderUI();
        }
      });

      store.paymentState = 'PAYMENT_PROCESSING';
      store.banner = {
        title: 'Payment Processing',
        message: 'Complete your payment inside the Razorpay window.',
        tone: 'info',
        spinner: true,
      };
      renderUI();
      rzp.open();
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === 'SUBSCRIPTION_ALREADY_ACTIVE' || err.code === 'CHECKOUT_TOKEN_USED') {
          applyActiveConflictFromData(err.data, 'Your gym already has an active subscription.');
          return;
        }
        if (err.code === 'CHECKOUT_TOKEN_EXPIRED' || err.code === 'CHECKOUT_TOKEN_REVOKED') {
          store.paymentState = 'SESSION_EXPIRED';
          store.retryEligible = false;
          store.banner = {
            title: 'Session Expired',
            message: 'This checkout link has expired. Reopen checkout from the FitMate app.',
            tone: 'warning',
            spinner: false,
          };
          renderUI();
          return;
        }
        if (err.code === 'NETWORK_ERROR' || err.code === 'REQUEST_TIMEOUT') {
          store.paymentState = 'NETWORK_ERROR';
          store.retryEligible = false;
          store.banner = {
            title: 'Network Error',
            message: err.message,
            tone: 'error',
            spinner: false,
          };
          renderUI();
          return;
        }
      }

      store.paymentState = 'PAYMENT_FAILED';
      store.retryEligible = true;
      store.banner = {
        title: 'Unable to Start Payment',
        message: err instanceof Error ? err.message : 'Unable to start Razorpay checkout.',
        tone: 'error',
        spinner: false,
      };
      renderUI();
    }
  };

  const loadCheckoutSession = async () => {
    if (!token) {
      store.paymentState = 'SESSION_EXPIRED';
      store.subscriptionState = 'UNKNOWN';
      store.retryEligible = false;
      setText('gym-name-val', 'FitMate Subscription');
      setText('gym-meta-val', 'Checkout link missing');
      store.banner = {
        title: 'Invalid Checkout Link',
        message: 'Please open checkout from the FitMate mobile app.',
        tone: 'error',
        spinner: false,
      };
      renderUI();
      return;
    }

    store.paymentState = 'LOADING';
    store.banner = {
      title: 'Loading Checkout',
      message: 'Validating your checkout session and plan details...',
      tone: 'info',
      spinner: true,
    };
    renderUI();

    try {
      const data = await resolveCheckoutToken(token);
      store.session = data;
      store.selectedPlanId = data.selectedPlan?.id || data.plans[0]?.id || null;
      renderGymSection(data.gym);

      store.subscriptionState = mapBackendSubscriptionState(
        data.gym.subscriptionStatus,
        Boolean(data.currentSubscription?.endDate)
      );

      if (store.subscriptionState === 'SUSPENDED') {
        store.paymentState = 'SESSION_EXPIRED';
        store.retryEligible = false;
        store.banner = {
          title: 'Account Suspended',
          message: 'This gym account is currently suspended or restricted. Please contact support.',
          tone: 'error',
          spinner: false,
        };
        renderUI();
        return;
      }

      if (isSessionExpiredByTime(data.expiresAt)) {
        store.paymentState = 'SESSION_EXPIRED';
        store.retryEligible = false;
        store.banner = {
          title: 'Session Expired',
          message: 'This checkout link has expired. Reopen checkout from the FitMate app.',
          tone: 'warning',
          spinner: false,
        };
        renderUI();
        return;
      }

      const latestPayStatus = String(data.pendingPayment?.paymentStatus || '').toUpperCase();
      store.retryEligible = data.eligibility?.canPay !== false;

      if (latestPayStatus === 'CANCELLED') {
        store.paymentState = 'PAYMENT_CANCELLED';
        store.banner = {
          title: 'Previous Payment Cancelled',
          message: 'Your last payment attempt was cancelled. Tap Pay with Razorpay when ready.',
          tone: 'warning',
          spinner: false,
        };
      } else if (latestPayStatus === 'FAILED') {
        store.paymentState = 'PAYMENT_FAILED';
        store.banner = {
          title: 'Previous Payment Failed',
          message: data.pendingPayment?.failureReason || 'Your last payment attempt failed. You can retry with Razorpay.',
          tone: 'error',
          spinner: false,
        };
      } else {
        store.paymentState = 'READY';
        store.banner = null;
      }

      const postCheck = computePayEligibility(store);
      if (!postCheck.eligible && postCheck.blockReason && store.paymentState === 'READY') {
        store.banner = {
          title: 'Payment Unavailable',
          message: postCheck.blockReason,
          tone: 'error',
          spinner: false,
        };
      }

      renderUI();
    } catch (err) {
      store.session = null;
      store.retryEligible = false;

      if (err instanceof ApiClientError) {
        if (err.code === 'SUBSCRIPTION_ALREADY_ACTIVE' || err.code === 'CHECKOUT_TOKEN_USED') {
          setText('gym-name-val', 'FitMate Subscription');
          setText('gym-meta-val', 'Verified session');
          applyActiveConflictFromData(err.data, 'This gym already has an active FitMate subscription.');
          return;
        }
        if (err.code === 'CHECKOUT_TOKEN_EXPIRED' || err.code === 'CHECKOUT_TOKEN_REVOKED') {
          store.paymentState = 'SESSION_EXPIRED';
          store.subscriptionState = 'UNKNOWN';
          setText('gym-name-val', 'Session Expired');
          setText('gym-meta-val', 'Checkout link expired');
          store.banner = {
            title: 'Session Expired',
            message: 'This checkout link has expired. Reopen checkout from the FitMate mobile app.',
            tone: 'warning',
            spinner: false,
          };
          renderUI();
          return;
        }
        if (err.code === 'NETWORK_ERROR' || err.code === 'REQUEST_TIMEOUT') {
          store.paymentState = 'NETWORK_ERROR';
          store.subscriptionState = 'UNKNOWN';
          setText('gym-name-val', 'Connection Error');
          setText('gym-meta-val', 'Unable to reach FitMate servers');
          store.banner = {
            title: 'Network Error',
            message: err.message,
            tone: 'error',
            spinner: false,
          };
          renderUI();
          return;
        }
        store.paymentState = 'SESSION_EXPIRED';
        store.subscriptionState = 'UNKNOWN';
        setText('gym-name-val', 'Checkout Unavailable');
        setText('gym-meta-val', 'Invalid checkout link');
        store.banner = {
          title: 'Invalid Checkout Session',
          message: err.message,
          tone: 'error',
          spinner: false,
        };
        renderUI();
        return;
      }

      store.paymentState = 'NETWORK_ERROR';
      store.subscriptionState = 'UNKNOWN';
      setText('gym-name-val', 'Connection Error');
      setText('gym-meta-val', 'Unable to verify checkout session');
      store.banner = {
        title: 'Connection Error',
        message: 'Could not reach FitMate servers. Check your internet connection.',
        tone: 'error',
        spinner: false,
      };
      renderUI();
    }
  };

  window.addEventListener('offline', () => {
    store.isOnline = false;
    if (store.paymentState !== 'PAYMENT_SUCCESS') {
      store.banner = {
        title: 'Connection Lost',
        message: 'You are offline. Payment is disabled until internet connectivity returns.',
        tone: 'error',
        spinner: false,
      };
      renderUI();
    }
  });

  window.addEventListener('online', () => {
    store.isOnline = true;
    if (!store.session || store.paymentState === 'NETWORK_ERROR') {
      loadCheckoutSession();
    } else {
      if (store.paymentState === 'READY') store.banner = null;
      renderUI();
    }
  });

  byId<HTMLButtonElement>('pay-now-btn')?.addEventListener('click', handlePayClick);
  loadCheckoutSession();
}

document.addEventListener('DOMContentLoaded', initCheckout);
