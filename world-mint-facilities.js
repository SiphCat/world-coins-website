/**
 * Per-template mint marks and i18n template keys for coin + mint views.
 * Loaded before app.js; formatMintFacilityFromTemplate() in app.js resolves strings.
 */
window.WORLD_MINT_BY_TEMPLATE = {
  eur: {
    marks: ["A", "D", "F", "G", "J", "M", "S"],
    mintNameTpl: "mintTplEur",
  },
  gbp: {
    marks: ["M", "S", "P", "B", "L"],
    mintNameTpl: "mintTplGbp",
  },
  cook_islands: {
    marks: ["M", "S", "W"],
    mintNameByMark: { M: "mintTplCookM", S: "mintTplCookS", W: "mintTplCookW" },
  },
  cfa: {
    marks: ["M", "S", "B", "D"],
    mintNameTpl: "mintTplCfa",
  },
  east_carib: {
    marks: ["M", "S", "B"],
    mintNameTpl: "mintTplEastCarib",
  },
  usd_style: {
    marks: ["P", "D", "S", "M", "W"],
    mintNameTpl: "mintTplUsdStyle",
  },
  latam: {
    marks: ["Mo", "C", "G", "M", "S", "L"],
    mintNameTpl: "mintTplLatam",
  },
  universal: {
    marks: ["M", "S", "A", "B", "P", "D"],
    mintNameTpl: "mintTplUniversal",
  },
  nordic: {
    marks: ["M", "S", "K", "H"],
    mintNameTpl: "mintTplNordic",
  },
  chf: {
    marks: ["M", "S", "B", "H"],
    mintNameTpl: "mintTplChf",
  },
  asia: {
    marks: ["M", "S", "T", "H", "B", "O"],
    mintNameTpl: "mintTplAsia",
  },
  mena: {
    marks: ["M", "S", "R", "H", "D"],
    mintNameTpl: "mintTplMena",
  },
  pacific: {
    marks: ["M", "S", "R", "H"],
    mintNameTpl: "mintTplPacific",
  },
  rub: {
    marks: ["M", "S", "L", "Y", "E"],
    mintNameTpl: "mintTplRub",
  },
  nzd: {
    marks: ["M", "S", "R"],
    mintNameTpl: "mintTplNzd",
  },
};
