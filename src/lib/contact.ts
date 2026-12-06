export interface ParsedContact {
  label: string;
  href: string | null;
}

/** Mengubah teks kontak seperti "WA: +62 822-5412-2154" atau "Tele: +6281351250727" menjadi tautan yang bisa diklik */
export function parseContactLink(raw: string): ParsedContact {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();
  const digits = trimmed.replace(/[^\d]/g, '');

  const normalizedDigits = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  if (normalizedDigits.length < 8) {
    return { label: trimmed, href: null };
  }

  if (lower.includes('tele') || lower.includes('t.me')) {
    return { label: trimmed, href: `https://t.me/+${normalizedDigits}` };
  }

  if (lower.includes('wa') || normalizedDigits.length >= 9) {
    return { label: trimmed, href: `https://wa.me/${normalizedDigits}` };
  }

  return { label: trimmed, href: null };
}
