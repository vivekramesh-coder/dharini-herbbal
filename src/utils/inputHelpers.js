// Small input helpers shared by forms

// Makes only the first letter (ignoring leading spaces) uppercase: "geetha" -> "Geetha"
export const capitalizeFirstLetter = (value) =>
  typeof value === 'string'
    ? value.replace(/^(\s*)(\S)/, (match, spaces, firstChar) => spaces + firstChar.toUpperCase())
    : value;

// Keeps digits only and limits the length: digitsOnly("99655abc660011", 10) -> "9965566001"
export const digitsOnly = (value, maxLength) => {
  const digits = String(value ?? '').replace(/\D/g, '');
  return typeof maxLength === 'number' ? digits.slice(0, maxLength) : digits;
};

// Indian mobile number must be 10 digits starting with 6, 7, 8, or 9
export const isValidIndianMobile = (value) => {
  const clean = digitsOnly(value);
  const last10 = clean.length >= 10 ? clean.slice(-10) : clean;
  return /^[6-9]\d{9}$/.test(last10);
};
