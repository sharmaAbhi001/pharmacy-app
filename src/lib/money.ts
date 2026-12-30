// All money in the app is a whole number of paise. Only these functions deal with rupees.
export function formatMoney(paise: number) {
  const rupees = (Math.abs(paise) / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${paise < 0 ? "-" : ""}Rs ${rupees}`;
}

// For form fields and files: "92.80"
export const moneyInput = (paise: number) => (paise / 100).toFixed(2);

export function parseMoney(text: string): number | null {
  const value = text.trim().replace(/^(rs\.?|₹)\s*/i, "").replaceAll(",", "");
  const match = value.match(/^(\d{1,8})(?:\.(\d{1,2})0*)?$/);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}
