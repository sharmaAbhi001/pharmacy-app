// Finds medicines the way people type them: with a spelling mistake, without a
// space, in Hindi letters, or by a well-known brand the shop does not keep.
export type Name = { id: string; brand: string; salt: string; text: string };
// exact: every word is in the name. close: the spelling is similar. salt: another brand of the same salt.
export type Found = { ids: string[]; how: "exact" | "close" | "salt"; salt: string };

const LIMIT = 500;
const NOISE = new Set(["mg", "ml", "mcg", "gm", "tab", "tabs", "tablet", "tablets", "cap", "caps", "capsule", "capsules", "strip", "medicine", "dawa", "goli"]);

// The salts printed on well-known brands, used only to suggest what the shop does keep.
const BRANDS: [string, ...string[]][] = [
  ["paracetamol", "dolo", "crocin", "calpol", "pacimol", "metacin"],
  ["ibuprofen", "brufen"],
  ["ibuprofen+paracetamol", "combiflam"],
  ["aspirin", "disprin", "ecosprin"],
  ["azithromycin", "azithral", "azee"],
  ["amoxicillin", "novamox", "mox"],
  ["amoxicillin+clavulan", "augmentin", "clavam"],
  ["cetirizine", "cetzine", "okacet", "alerid"],
  ["fexofenadine", "allegra"],
  ["pantoprazole", "pantocid", "pantop", "pan"],
  ["omeprazole", "omez"],
  ["ranitidine", "rantac", "zinetac", "aciloc"],
  ["metformin", "glycomet"],
  ["amlodipine", "amlong", "amlokind", "stamlo"],
  ["telmisartan", "telma", "telmikind"],
  ["atorvastatin", "atorva", "storvas"],
  ["diclofenac", "voveran", "volini"],
  ["aceclofenac", "zerodol"],
  ["ondansetron", "ondem", "emeset"],
  ["salbutamol", "asthalin"],
  ["povidone", "betadine"],
  ["rehydration", "electral"],
  ["thyroxine", "thyronorm", "eltroxin"],
  ["metronidazole", "flagyl", "metrogyl"],
  ["ciprofloxacin", "ciplox", "cifran"],
  ["cefixime", "zifi"],
  ["clotrimazole", "candid"],
];

const HINDI: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "ch", ज: "j", झ: "jh", ञ: "n", ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "f", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h",
  अ: "a", आ: "a", इ: "i", ई: "i", उ: "u", ऊ: "u", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऑ: "o", ऍ: "e", ऋ: "ri",
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e", "ृ": "ri", "ं": "n", "ँ": "n", "्": "", "़": "",
};
const isConsonant = (letter: string | undefined) => letter !== undefined && letter >= "क" && letter <= "ह";

function fromHindi(text: string) {
  const letters = [...text.normalize("NFD")];
  return letters
    .map((letter, i) => {
      if (letter >= "०" && letter <= "९") return String(letter.charCodeAt(0) - 0x966);
      // A letter with no vowel sign before another letter is read with an "a".
      const next = letters[i + 1] === "़" ? letters[i + 2] : letters[i + 1];
      return (HINDI[letter] ?? letter) + (isConsonant(letter) && isConsonant(next) ? "a" : "");
    })
    .join("");
}

// "Paracetamol650" becomes paracetamol and 650.
export function wordsOf(text: string): string[] {
  return fromHindi(text.toLowerCase())
    .replace(/([a-z])(?=\d)|(\d)(?=[a-z])/g, "$& ")
    .split(/[^a-z0-9.%]+/)
    .map((word) => word.replace(/^\.+|\.+$/g, ""))
    .filter(Boolean);
}

const isNumber = (word: string) => /^\d/.test(word);

// How a word sounds, without its vowels: parasitamol and paracetamol are both prstml.
function soundOf(word: string) {
  return word
    .replace(/ph/g, "f").replace(/x/g, "ks").replace(/ch/g, "c").replace(/c(?=[eiy])/g, "s").replace(/[cq]/g, "k").replace(/z/g, "j").replace(/w/g, "v")
    .replace(/[aeiouyh]/g, "")
    .replace(/(.)\1+/g, "$1");
}

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

// 0 is the same word. null is a different one.
function closeness(typed: string, word: string): number | null {
  if (word.startsWith(typed)) return 0;
  if (typed.length < 4) return null;
  const sound = soundOf(typed);
  const other = soundOf(word);
  if (sound[0] !== other[0]) return null;
  if ((sound.length > 3 && other.startsWith(sound)) || (sound.length === 3 && other === sound)) return 1;
  const most = typed.length > 7 ? 2 : 1;
  let best = most + 1;
  for (let length = typed.length - most; length <= typed.length + most; length++) best = Math.min(best, distance(typed, word.slice(0, length)));
  return best <= most ? best : null;
}

const partsOf = (salt: string) => salt.toLowerCase().split(/\s*(?:\+|,|\/|&|\band\b)\s*/).filter((part) => /[a-z]{3}/.test(part));

function knownSalt(words: string[]): string | null {
  for (const word of words) {
    const hit = BRANDS.find(([, ...brands]) =>
      brands.some((b) => b === word || (word.length > 4 && distance(b, word) < 2) || (soundOf(b).length > 2 && soundOf(b) === soundOf(word))),
    );
    if (hit) return hit[0];
  }
  return null;
}

const byScore = (scored: [string, number, string][]) =>
  scored.sort((a, b) => a[1] - b[1] || a[2].localeCompare(b[2])).slice(0, LIMIT).map(([id]) => id);

export function findNames(typed: string, names: Name[]): Found {
  const nothing: Found = { ids: [], how: "exact", salt: "" };
  const all = wordsOf(typed.slice(0, 100));
  if (!all.length) return nothing;
  const useful = all.filter((w) => !NOISE.has(w));
  const words = useful.length ? useful : all;
  const joined = words.join("");
  const list = names.map((n) => ({ ...n, brandWords: wordsOf(n.brand), words: wordsOf(n.text) }));

  const exact: [string, number, string][] = [];
  for (const n of list) {
    const whole = n.words.join(" ");
    let score = 0;
    for (const word of words) {
      const inBrand = n.brandWords.some((w) => w.startsWith(word));
      if (n.words.includes(word)) score += inBrand ? 0 : 1;
      else if (n.words.some((w) => w.startsWith(word))) score += inBrand ? 1 : 2;
      else if (!isNumber(word) && word.length > 2 && whole.includes(word)) score += 4;
      else score = Infinity;
    }
    if (score === Infinity && joined.length > 3 && !isNumber(joined) && n.words.join("").includes(joined)) score = 5;
    if (n.brandWords.join("").startsWith(joined)) score -= 3;
    if (score < Infinity) exact.push([n.id, score, n.brand]);
  }
  if (exact.length) return { ids: byScore(exact), how: "exact", salt: "" };

  const letters = words.filter((w) => !isNumber(w));
  const numbers = words.filter(isNumber);
  if (!letters.length) return nothing;
  // Another strength is still worth showing, but after the one that was asked for.
  const strength = (n: { words: string[] }) => (numbers.every((x) => n.words.includes(x)) ? 0 : 3);

  const close: [string, number, string][] = [];
  for (const n of list) {
    const each = letters.map((typedWord) => {
      // A word of the brand itself counts for more than one in the salt.
      const found = n.words
        .map((w) => ({ off: closeness(typedWord, w), extra: n.brandWords.includes(w) ? 0 : 1 }))
        .flatMap(({ off, extra }) => (off === null ? [] : [off + extra]));
      return found.length ? Math.min(...found) : null;
    });
    if (each.every((d) => d !== null)) close.push([n.id, each.reduce((a, b) => a + b, 0) + strength(n), n.brand]);
  }
  if (close.length) return { ids: byScore(close), how: "close", salt: "" };

  const salt = knownSalt(letters);
  if (!salt) return nothing;
  const wanted = salt.split("+");
  const same: [string, number, string][] = [];
  for (const n of list) {
    const parts = partsOf(n.salt);
    if (parts.length === wanted.length && wanted.every((w) => parts.some((p) => p.includes(w)))) same.push([n.id, strength(n), n.brand]);
  }
  return same.length ? { ids: byScore(same), how: "salt", salt: salt.split("+").map((s) => s[0].toUpperCase() + s.slice(1)).join(" + ") } : nothing;
}
