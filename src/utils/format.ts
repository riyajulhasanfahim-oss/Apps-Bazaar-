export function formatTaka(amount: number, showDecimals = true): string {
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(Math.abs(amount));

  return `৳${formatted}`;
}

export function formatSignedTaka(amount: number, isCredit: boolean): string {
  const prefix = isCredit ? '+ ' : '- ';
  return `${prefix}${formatTaka(amount)}`;
}

export function isValidBDPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s-]/g, '');
  return /^01[3-9]\d{8}$/.test(cleaned);
}

export function isValidMobileWalletAccount(
  method: 'bKash' | 'Nagad' | 'Rocket',
  account: string
): boolean {
  const cleaned = account.replace(/[\s-]/g, '');
  if (method === 'Rocket') {
    return /^01[3-9]\d{8,9}$/.test(cleaned);
  }
  return /^01[3-9]\d{8}$/.test(cleaned);
}

export function createIdempotencyKey(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'req';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  return `${safePrefix}_${rand}`;
}

export function exportToCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escapeCell = (val: string | number) => {
    const str = String(val).replace(/"/g, '""');
    return /[",\n]/.test(str) ? `"${str}"` : str;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
