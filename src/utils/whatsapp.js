// wa.me wants the number in international form: 01012345678 -> 201012345678
export function whatsappLink(phone, text) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  const number = digits.startsWith("0") ? `2${digits}` : digits;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
