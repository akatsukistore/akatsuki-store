export function extractDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function normalizeIdentifier(value: string): string {
  return value.trim().toLowerCase();
}

const PHONE_MATCH_SUFFIX_LENGTH = 9;

export function isOrderBanned(
  accountIdentifier: string,
  phone: string,
  bannedList: readonly string[],
): boolean {
  const normalizedAccount = normalizeIdentifier(accountIdentifier);
  const normalizedPhone = normalizeIdentifier(phone);
  const accountDigits = extractDigits(accountIdentifier);
  const phoneDigits = extractDigits(phone);
  const phoneSuffix =
    phoneDigits.length >= PHONE_MATCH_SUFFIX_LENGTH
      ? phoneDigits.slice(-PHONE_MATCH_SUFFIX_LENGTH)
      : "";

  for (const rawEntry of bannedList) {
    const normalizedEntry = normalizeIdentifier(rawEntry);
    if (normalizedEntry.length === 0) {
      continue;
    }

    if (
      (normalizedAccount.length > 0 && normalizedEntry === normalizedAccount) ||
      (normalizedPhone.length > 0 && normalizedEntry === normalizedPhone)
    ) {
      return true;
    }

    const entryDigits = extractDigits(rawEntry);
    if (entryDigits.length === 0) {
      continue;
    }

    if (
      (accountDigits.length > 0 && entryDigits === accountDigits) ||
      (phoneDigits.length > 0 && entryDigits === phoneDigits)
    ) {
      return true;
    }

    if (
      phoneSuffix.length === PHONE_MATCH_SUFFIX_LENGTH &&
      entryDigits.length >= PHONE_MATCH_SUFFIX_LENGTH &&
      entryDigits.slice(-PHONE_MATCH_SUFFIX_LENGTH) === phoneSuffix
    ) {
      return true;
    }
  }

  return false;
}
