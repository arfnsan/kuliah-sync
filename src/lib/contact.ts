export interface ParsedContact {
  label: string;
  href: string | null;
  kind: 'wa' | 'tele' | 'other';
}

/** Mengubah teks kontak seperti "WA: +62 822-5412-2154" atau "Tele: +6281351250727" menjadi tautan yang bisa diklik */
export function parseContactLink(raw: string): ParsedContact {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();
  const digits = trimmed.replace(/[^\d]/g, '');

  let normalizedDigits = digits;
  if (normalizedDigits.startsWith('0')) {
    normalizedDigits = `62${normalizedDigits.slice(1)}`;
  }

  if (lower.includes('tele') || lower.includes('t.me')) {
    if (normalizedDigits.length >= 8) {
      return {
        label: trimmed,
        href: `https://t.me/+${normalizedDigits}`,
        kind: 'tele',
      };
    }
    return { label: trimmed, href: null, kind: 'tele' };
  }

  if (lower.includes('wa') || normalizedDigits.length >= 9) {
    return {
      label: trimmed,
      href: normalizedDigits.length >= 8 ? `https://wa.me/${normalizedDigits}` : null,
      kind: 'wa',
    };
  }

  return { label: trimmed, href: null, kind: 'other' };
}
