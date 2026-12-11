import { PAYMENT_PROVIDERS } from '../../constants/payment.constants.js';
import { DummyPaymentProvider } from './dummy-payment.provider.js';

const dummyProviderInstance = new DummyPaymentProvider();

/**
 * Payment provider resolver decoupling booking/payment orchestration from concrete provider implementations.
 * Extend here when Razorpay is integrated in a later phase.
 *
 * @param {string} [providerName=PAYMENT_PROVIDERS.DUMMY]
 */
export function getPaymentProvider(providerName = PAYMENT_PROVIDERS.DUMMY) {
  if (providerName === PAYMENT_PROVIDERS.DUMMY) {
    return dummyProviderInstance;
  }

  const error = new Error(`Unsupported payment provider: ${providerName}`);
  error.statusCode = 400;
  throw error;
}

export default getPaymentProvider;
