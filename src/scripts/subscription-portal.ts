import {
  formatDateTime,
  webCheckoutLogin,
} from './subscription-api';

function initPortal(): void {
  const form = document.getElementById('gym-checkout-login-form') as HTMLFormElement | null;
  if (!form) return;

  const identifierInput = document.getElementById('portal-email') as HTMLInputElement | null;
  const passwordInput = document.getElementById('portal-password') as HTMLInputElement | null;
  const submitBtn = document.getElementById('portal-submit-btn') as HTMLButtonElement | null;
  const errorBox = document.getElementById('portal-error-box');
  const activeCard = document.getElementById('portal-active-card');
  const activeGymName = document.getElementById('portal-active-gym');
  const activePlanName = document.getElementById('portal-active-plan');
  const activeExpiry = document.getElementById('portal-active-expiry');
  const activeAppBtn = document.getElementById('portal-open-app-btn') as HTMLAnchorElement | null;

  const showError = (msg: string) => {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.hidden = false;
  };

  const clearError = () => {
    if (!errorBox) return;
    errorBox.textContent = '';
    errorBox.hidden = true;
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearError();

    const identifier = (identifierInput?.value || '').trim();
    const password = passwordInput?.value || '';

    if (!identifier || !password) {
      showError('Please enter your registered gym email or phone number and password.');
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Verifying Account...';
    }

    try {
      const result = await webCheckoutLogin(identifier, password);
      if (result.alreadyActive) {
        form.hidden = true;
        if (activeCard) activeCard.hidden = false;
        if (activeGymName) activeGymName.textContent = result.gymName || 'Your Gym';
        if (activePlanName) activePlanName.textContent = result.planName || 'Active Plan';
        if (activeExpiry) activeExpiry.textContent = formatDateTime(result.expiryDate);
        if (activeAppBtn && result.appLinks?.deepLinkLoginUrl) {
          activeAppBtn.href = `${result.appLinks.deepLinkLoginUrl}?role=gymOwner`;
        }
        return;
      }

      if (!result.token) {
        throw new Error('Could not initialize secure checkout session.');
      }

      window.location.href = `/subscription/checkout/?token=${encodeURIComponent(result.token)}`;
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Sign in failed. Please check your credentials.');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Continue to Secure Checkout';
      }
    }
  });
}

document.addEventListener('DOMContentLoaded', initPortal);
