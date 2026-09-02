import type {
  AvailabilityDay,
  BookingSettings,
  Service,
  ServiceAddon,
} from '@/lib/database.types';

/**
 * The quote engine. Pure, dependency-free (types erase at build time) so the
 * arithmetic that decides what a customer is charged is directly testable.
 *
 * The server recomputes this from database rows at booking time and ignores
 * whatever the browser claims the total was — the client copy exists only to
 * show a live breakdown.
 *
 * Every amount is an integer in the currency's minor unit.
 */

export type QuoteLine = {
  id: string;
  name: string;
  unitPriceMinor: number;
  quantity: number;
  totalMinor: number;
};

export type Quote = {
  services: QuoteLine[];
  addons: QuoteLine[];
  subtotalMinor: number;
  premiumFeeMinor: number;
  totalMinor: number;
  depositRequiredMinor: number;
  balanceMinor: number;
  isPremium: boolean;
  currency: string;
};

export type Selection = {
  /** service id -> quantity (absent or <1 means not selected) */
  services: Record<string, number>;
  addons: Record<string, number>;
};

function lineFor(
  id: string,
  name: string,
  unitPriceMinor: number,
  quantity: number,
): QuoteLine {
  return { id, name, unitPriceMinor, quantity, totalMinor: unitPriceMinor * quantity };
}

/**
 * Builds a full quote. `day` is optional: with no date chosen yet the quote
 * still shows service totals, just without any premium surcharge.
 */
export function buildQuote(input: {
  selection: Selection;
  services: Service[];
  addons: ServiceAddon[];
  settings: BookingSettings;
  day?: { iso: string; isPremium: boolean; override?: AvailabilityDay | null } | null;
}): Quote {
  const { selection, services, addons, settings, day } = input;

  const serviceLines: QuoteLine[] = [];
  for (const service of services) {
    const qty = selection.services[service.id] ?? 0;
    // Inactive services cannot be bought, even if a stale client sends the id.
    if (qty > 0 && service.is_active) {
      serviceLines.push(lineFor(service.id, service.name, service.price_minor, qty));
    }
  }

  const addonLines: QuoteLine[] = [];
  for (const addon of addons) {
    const qty = selection.addons[addon.id] ?? 0;
    if (qty <= 0 || !addon.is_active) continue;
    // A service-scoped add-on only applies when that service is selected.
    if (addon.service_id && !(selection.services[addon.service_id] > 0)) continue;
    addonLines.push(lineFor(addon.id, addon.name, addon.price_minor, qty));
  }

  const subtotalMinor =
    serviceLines.reduce((sum, l) => sum + l.totalMinor, 0) +
    addonLines.reduce((sum, l) => sum + l.totalMinor, 0);

  const isPremium = Boolean(day?.isPremium);

  let premiumFeeMinor = 0;
  if (isPremium) {
    const override = day?.override?.premium_fee_minor;
    premiumFeeMinor =
      override !== null && override !== undefined
        ? override
        : settings.premium_fee_mode === 'percent'
          ? Math.round((subtotalMinor * settings.premium_fee_value) / 100)
          : settings.premium_fee_value;
  }

  const totalMinor = subtotalMinor + premiumFeeMinor;

  // A deposit is only meaningful on a non-zero total, and never exceeds it.
  const depositRequiredMinor =
    totalMinor === 0
      ? 0
      : Math.min(totalMinor, Math.round((totalMinor * settings.deposit_percent) / 100));

  return {
    services: serviceLines,
    addons: addonLines,
    subtotalMinor,
    premiumFeeMinor,
    totalMinor,
    depositRequiredMinor,
    balanceMinor: totalMinor - depositRequiredMinor,
    isPremium,
    currency: settings.currency,
  };
}

/** What the customer pays now, given their choice at checkout. */
export function amountDueNow(quote: Quote, choice: 'full' | 'deposit'): number {
  return choice === 'deposit' ? quote.depositRequiredMinor : quote.totalMinor;
}
