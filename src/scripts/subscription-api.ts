export interface SubscriptionPlanDTO {
  id: string;
  planType: 'MONTHLY' | 'YEARLY';
  name: string;
  billingType: string;
  duration: number;
  durationUnit: string;
  durationLabel: string;
  durationInMonths: number;
  price: number;
  discountedPrice?: number;
  currency: string;
  description: string;
  features: string[];
  isPopular: boolean;
}

export interface CheckoutGymSummary {
  gymName: string;
  ownerName: string;
  email: string;
  phone?: string | null;
  gymCode: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  subscriptionStatus: string;
}

export interface AppLinksDTO {
  universalLoginUrl: string;
  deepLinkLoginUrl: string;
  universalCallbackUrl?: string;
  deepLinkCallbackUrl?: string;
}

export interface CheckoutEligibilityDTO {
  canPay: boolean;
  hasPendingAttempt?: boolean;
  reason?: string | null;
}

export interface CheckoutSessionPayload {
  expiresAt: string;
  allowPlanSwitch: boolean;
  razorpayKeyId: string | null;
  gatewayConfigured: boolean;
  eligibility?: CheckoutEligibilityDTO;
  gym: CheckoutGymSummary;
  selectedPlan: SubscriptionPlanDTO | null;
  plans: SubscriptionPlanDTO[];
  currentSubscription?: {
    id: string;
    status: string;
    planType?: string;
    startDate?: string | null;
    endDate?: string | null;
    amount?: number;
    currency?: string;
  } | null;
  pendingPayment?: {
    id?: string;
    paymentStatus?: string;
    gatewayOrderId?: string | null;
    gatewayPaymentId?: string | null;
    transactionReference?: string;
    amount?: number;
    currency?: string;
    failureReason?: string | null;
  } | null;
  appLinks: AppLinksDTO;
}

export interface RecordOutcomePayload {
  alreadyActive: boolean;
  retryEligible: boolean;
  outcome?: string;
  planName?: string | null;
  subscriptionStatus: string;
  hasActiveSubscription: boolean;
  startDate?: string | null;
  expiryDate?: string | null;
  remainingValidity?: {
    days: number | null;
    hours: number | null;
    isExpired: boolean;
    label: string;
  } | null;
  latestPayment?: {
    paymentStatus?: string;
    transactionReference?: string;
    gatewayOrderId?: string;
    gatewayPaymentId?: string;
    amount?: number;
    currency?: string;
    failureReason?: string | null;
  } | null;
  appLinks?: AppLinksDTO;
}

export interface CheckoutOrderPayload {
  razorpayKeyId: string;
  orderId: string;
  amount: number;
  amountPaise: number;
  currency: string;
  receipt: string;
  transactionReference: string;
  subscriptionId: string;
  paymentId: string;
  reusedOrder: boolean;
  gym: {
    gymName: string;
    ownerName: string;
    email: string;
    phone?: string | null;
  };
  plan: SubscriptionPlanDTO;
  appLinks: AppLinksDTO;
}

export interface VerifyCheckoutPayload {
  alreadyProcessed: boolean;
  gymId: string;
  subscriptionId: string;
  planName: string;
  subscriptionStatus: string;
  hasActiveSubscription: boolean;
  startDate: string;
  expiryDate: string;
  remainingValidity: {
    days: number | null;
    hours: number | null;
    isExpired: boolean;
    label: string;
  };
  paymentStatus: string;
  latestPayment?: {
    transactionReference?: string;
    gatewayOrderId?: string;
    gatewayPaymentId?: string;
    amount?: number;
    currency?: string;
  };
  appLinks: AppLinksDTO;
}

export interface WebCheckoutLoginResponse {
  alreadyActive: boolean;
  checkoutUrl?: string;
  token?: string;
  expiresAt?: string;
  gymName?: string;
  ownerName?: string;
  email?: string;
  planName?: string;
  expiryDate?: string;
  remainingValidity?: { label: string };
  appLinks?: AppLinksDTO;
}

export class ApiClientError extends Error {
  statusCode: number;
  code?: string;
  data?: Record<string, unknown>;

  constructor(message: string, statusCode: number, code?: string, data?: Record<string, unknown>) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.data = data;
  }
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.PUBLIC_API_BASE_URL;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    const { hostname, protocol } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return `${protocol}//${hostname}:5000/api/v1`;
    }
  }
  return 'https://fitmateapi.infobluera.com/api/v1';
}

export function formatMoney(amount: number, currency = 'INR'): string {
  const code = (currency || 'INR').toUpperCase();
  try {
    return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${code} ${amount}`;
  }
}

export function getEffectivePlanPrice(plan: SubscriptionPlanDTO): number {
  return plan.discountedPrice != null && plan.discountedPrice > 0 ? plan.discountedPrice : plan.price;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

async function postJson<T>(path: string, body: Record<string, unknown>, timeoutMs = 15000): Promise<T> {
  const controller = new AbortController();
  const timer = typeof window !== 'undefined'
    ? window.setTimeout(() => controller.abort(), timeoutMs)
    : null;

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError('Request timed out. Please check your connection and try again.', 408, 'REQUEST_TIMEOUT');
    }
    throw new ApiClientError('Network connection unavailable. Please check your internet and retry.', 0, 'NETWORK_ERROR');
  } finally {
    if (timer !== null) {
      window.clearTimeout(timer);
    }
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    const message = payload?.message || `Request failed (${response.status})`;
    const data = payload?.data && typeof payload.data === 'object' ? (payload.data as Record<string, unknown>) : undefined;
    const code = typeof data?.code === 'string' ? data.code : undefined;
    throw new ApiClientError(message, response.status, code, data);
  }

  if (!payload || typeof payload.data !== 'object' || payload.data === null) {
    throw new ApiClientError('Invalid server response format.', 502, 'INVALID_API_RESPONSE');
  }

  return payload.data as T;
}

export function webCheckoutLogin(emailOrPhone: string, password: string): Promise<WebCheckoutLoginResponse> {
  return postJson<WebCheckoutLoginResponse>('/gym-subscriptions/web-checkout-login', {
    emailOrPhone,
    password,
  });
}

export function resolveCheckoutToken(token: string): Promise<CheckoutSessionPayload> {
  return postJson<CheckoutSessionPayload>('/gym-subscriptions/checkout/resolve', { token });
}

export function createCheckoutOrder(token: string, planId: string): Promise<CheckoutOrderPayload> {
  return postJson<CheckoutOrderPayload>('/gym-subscriptions/checkout/order', { token, planId });
}

export function verifyCheckoutPayment(
  token: string,
  proof: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }
): Promise<VerifyCheckoutPayload> {
  return postJson<VerifyCheckoutPayload>('/gym-subscriptions/checkout/verify', {
    token,
    ...proof,
  });
}

export function recordCheckoutOutcome(
  token: string,
  outcome: 'cancelled' | 'failed',
  reason?: string
): Promise<RecordOutcomePayload> {
  return postJson<RecordOutcomePayload>('/gym-subscriptions/checkout/record-outcome', {
    token,
    outcome,
    ...(reason ? { reason } : {}),
  });
}

let razorpayLoadPromise: Promise<void> | null = null;

export function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Checkout is only supported in a browser.'));
  }
  if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
    return Promise.resolve();
  }
  if (razorpayLoadPromise) {
    return razorpayLoadPromise;
  }

  razorpayLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay Checkout.')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      razorpayLoadPromise = null;
      reject(new Error('Unable to load Razorpay Checkout. Please check your internet connection.'));
    };
    document.head.appendChild(script);
  });

  return razorpayLoadPromise;
}
