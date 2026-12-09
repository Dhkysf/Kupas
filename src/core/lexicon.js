(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  const reviewVerdict = Object.freeze([
    "kesimpulan",
    "verdict",
    "conclusion",
    "final thoughts",
    "should you buy",
    "worth it",
    "layak beli",
    "rekomendasi"
  ]);

  const reviewCons = Object.freeze([
    "minus",
    "kekurangan",
    "cons",
    "sayangnya",
    "kurang",
    "jelek",
    "kecewa",
    "mengecewakan",
    "overprice",
    "overpriced"
  ]);

  const reviewPros = Object.freeze([
    "kelebihan",
    "plus",
    "pros",
    "bagus",
    "mantap"
  ]);

  const reviewKeywords = Object.freeze([...reviewVerdict, ...reviewCons, ...reviewPros]);

  Kupas.LEXICON = Object.freeze({
    urlMarkers: Object.freeze([".com/", ".link/", "s.shopee", "tokopedia", "invol.co", "linktr.ee"]),
    promoWords: Object.freeze([
      "voucher",
      "code",
      "kode",
      "claim",
      "checkout",
      "diskon",
      "discount",
      "promo",
      "beli di",
      "belinya",
      "link di bawah",
      "link dibawah",
      "affiliate",
      "pembelian",
      "official store",
      "belanja",
      "support channel",
      "saweria",
      "trakteer",
      "nyawer",
      "member",
      "copyright",
      "do not own",
      "sub_confirmation"
    ]),
    socialWords: Object.freeze([
      "subscribe",
      "follow",
      "instagram",
      "twitter",
      "tiktok",
      "facebook",
      "social media",
      "business email",
      "music:",
      "musik:",
      "thank you"
    ]),
    units: Object.freeze([
      "gr",
      "g",
      "gram",
      "kg",
      "ons",
      "ml",
      "l",
      "liter",
      "sdm",
      "sdt",
      "sendok",
      "gelas",
      "cangkir",
      "butir",
      "buah",
      "biji",
      "siung",
      "ruas",
      "lembar",
      "batang",
      "ekor",
      "potong",
      "bungkus",
      "saset",
      "sachet",
      "secukupnya",
      "sejumput",
      "cup",
      "cups",
      "tbsp",
      "tsp",
      "oz",
      "lb",
      "pinch",
      "clove",
      "cloves",
      "piece",
      "pieces",
      "slice",
      "slices",
      "to taste"
    ]),
    cookingVerbs: Object.freeze([
      "masukkan",
      "aduk",
      "goreng",
      "panggang",
      "kukus",
      "rebus",
      "tumis",
      "add",
      "mix",
      "bake",
      "fry",
      "boil"
    ]),
    recipeStepHeaders: Object.freeze([
      "cara membuat",
      "cara memasak",
      "cara bikin",
      "langkah",
      "instructions",
      "method",
      "directions",
      "steps"
    ]),
    ingredientHeaders: Object.freeze([
      "resep",
      "resepnya",
      "bahan",
      "bahan-bahan",
      "bumbu",
      "bumbu halus",
      "sambal",
      "saus",
      "ingredients",
      "for the"
    ]),
    reviewVerdict,
    reviewCons,
    reviewPros,
    reviewKeywords,
    nonRankedChapters: Object.freeze([
      "intro",
      "pendahuluan",
      "bonus",
      "honorable mentions",
      "sebutan terhormat",
      "outro",
      "kesimpulan"
    ]),
    listTitleWords: Object.freeze([
      "top",
      "best",
      "terbaik",
      "rekomendasi",
      "ranking",
      "tier list",
      "daftar"
    ])
  });

  function escapeRe(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  Kupas.compileWordList = function compileWordList(phrases, options) {
    if (!Array.isArray(phrases) || phrases.length === 0) return /(?!)/;
    const nya = Boolean(options && options.indonesianNya);
    const parts = [];
    for (const raw of phrases) {
      if (typeof raw !== "string") continue;
      const p = raw.trim();
      if (!p) continue;
      let body = escapeRe(p).replace(/\s+/g, "\\s+").replace(/:$/, "\\s*:");
      if (/^[\p{L}\p{N}_]/u.test(p)) body = `(?<![\\p{L}\\p{N}_])${body}`;
      if (/[\p{L}\p{N}_]$/u.test(p)) {
        body = nya ? `${body}(?:-?nya)?(?![\\p{L}\\p{N}_])` : `${body}(?![\\p{L}\\p{N}_])`;
      }
      parts.push(body);
    }
    return parts.length > 0 ? new RegExp(parts.join("|"), "iu") : /(?!)/;
  };
})();
