/** Order-of-magnitude bases for modeled mintages (not official Mint figures). */
const MINTAGE_SCALE = {
  "half-cent": 180_000,
  cent: 18_000_000,
  "two-cent": 2_800_000,
  "three-cent-silver": 900_000,
  "three-cent-nickel": 1_400_000,
  "half-dime": 550_000,
  nickel: 28_000_000,
  dime: 42_000_000,
  "twenty-cent": 220_000,
  quarter: 45_000_000,
  "half-dollar": 18_000_000,
  dollar: 12_000_000,
  "gold-dollar": 220_000,
  "quarter-eagle": 95_000,
  "half-eagle": 140_000,
  eagle: 280_000,
  "double-eagle": 650_000,
  "trade-dollar": 520_000,
  "mexico-1-peso": 48_000_000,
  "germany-1-mark": 22_000_000,
  "australia-50-cents": 26_000_000,
  generic: 4_000_000,
};

function eraMultiplier(year) {
  if (year < 1) return 0.06;
  if (year < 1830) return 0.22;
  if (year < 1860) return 0.42;
  if (year < 1900) return 0.68;
  if (year < 1945) return 1;
  if (year < 1980) return 1.12;
  if (year < 2000) return 1.18;
  return 1.22;
}

function mintMultiplier(mintMark) {
  const m = {
    P: 1,
    D: 0.74,
    S: 0.38,
    O: 0.2,
    CC: 0.1,
    C: 0.16,
    W: 0.07,
    Mo: 0.58,
    A: 0.22,
    F: 0.2,
    G: 0.2,
    J: 0.2,
    M: 0.32,
    B: 0.42,
    L: 0.38,
    K: 0.4,
    H: 0.4,
    R: 0.43,
    Y: 0.4,
    E: 0.35,
    T: 0.41,
    Su: 0.42,
    Sa: 0.42,
    Pe: 0.41,
    Pi: 0.42,
    Sy: 0.42,
    He: 0.41,
    Ro: 0.42,
    Ib: 0.41,
    Al: 0.42,
    Me: 0.41,
    An: 0.42,
    Se: 0.41,
    Pa: 0.42,
    Ta: 0.41,
  };
  return m[mintMark] ?? 0.45;
}

function estimateMintage(year, mintMark, designName, denomId) {
  const base = MINTAGE_SCALE[denomId] ?? MINTAGE_SCALE.generic;
  const era = eraMultiplier(year);
  const mint = mintMultiplier(mintMark);
  const jitter = 0.72 + (hashText(`${year}|${mintMark}|${designName}|${denomId}`) % 9000) / 30000;
  let n = Math.round(base * era * mint * jitter);
  if (mintMark === "CC" && year >= 1879 && year <= 1893) n = Math.round(n * 0.42);
  if (denomId === "double-eagle" && year === 1933 && mintMark === "P") n = Math.min(n, 600_000);
  if (denomId === "gold-dollar" && year < 1854) n = Math.round(n * 0.55);
  if (denomId === "trade-dollar" && mintMark === "CC") n = Math.round(n * 0.65);
  return n.toLocaleString();
}

function getMintFullName(mark, nationId) {
  if (!mark || mark === "—" || mark === "-") return "—";
  const reg = getNationMintMarkRegistry();
  const named = reg[nationId]?.[mark];
  if (named) return named;
  const generic = {
    M: t("mintGenM"),
    S: t("mintGenS"),
    A: t("mintGenA"),
    B: t("mintGenB"),
    P: t("mintGenP"),
    D: t("mintGenD"),
    Mo: t("mintGenMo"),
    CC: t("mintGenCC"),
    O: t("mintGenO"),
    W: t("mintGenW"),
  };
  return generic[mark] || t("mintGenFallback", { m: mark });
}

function hashText(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) % 2147483647;
  }
  return hash;
}

function extractYears(text) {
  const matches = text.match(/\b(17|18|19|20)\d{2}\b/g);
  if (!matches) return [];
  return matches.map((year) => Number(year));
}

function applicableErrorsForRow(errors, year, mintMark, seed) {
  const byYear = errors.filter((error) => {
    const years = extractYears(error);
    if (!years.length) return true;
    return years.includes(year);
  });

  const mintScoped = byYear.filter((error) => {
    const markRegex = new RegExp(`(^|[^A-Z])${mintMark}([^A-Z]|$)`);
    if (!/[A-Z]{1,2}/.test(error)) return true;
    if (/(CC| D| S| O| P| W| C)\b/.test(error)) {
      return markRegex.test(error);
    }
    return true;
  });

  const candidates = mintScoped.length ? mintScoped : byYear;
  if (!candidates.length) return [];
  const errorCount = 1 + (seed % Math.min(candidates.length, 2));
  return candidates.slice(0, errorCount);
}

function isProofVariety(variety) {
  return /proof/i.test(variety);
}

function isAllowedMintForVariety(mintMark, year, variety) {
  if (typeof year === "number" && year < 1800) return true;
  const proof = isProofVariety(variety);

  // Lincoln proof cents through the mid-1960s were struck at Philadelphia (P).
  if (proof && mintMark === "P") {
    if (!Number.isFinite(year)) return true;
    return year <= 1967;
  }
  if (proof && mintMark === "D") return false;

  // S and W should not show modern business-strike rows.
  if (!proof && mintMark === "W") return false;
  if (!proof && mintMark === "S" && year >= 2000) return false;

  return true;
}

function mintMarksForEra(start, end, baseMintMarks, expandUsBranchMints = true) {
  const marks = new Set(baseMintMarks);
  if (!expandUsBranchMints) return [...marks];
  if (start <= 1838 && end >= 1838) marks.add("O");
  if (start <= 1854 && end >= 1854) marks.add("S");
  if (start <= 1870 && end >= 1870) marks.add("CC");
  if (start <= 1906 && end >= 1906) marks.add("D");
  if (start <= 1838 && end >= 1838) marks.add("C");
  return [...marks];
}

function buildCoinRows(start, end, mintMarks, designName, denomId, expandUsBranchMints = true) {
  const rows = [];
  const expandedMintMarks = mintMarksForEra(start, end, mintMarks, expandUsBranchMints);
  for (let year = start; year <= end; year += 1) {
    expandedMintMarks.forEach((mintMark) => {
      rows.push({
        date: String(year),
        mintMark,
        mintage: estimateMintage(year, mintMark, designName, denomId),
      });
    });
  }
  return rows;
}

/** Lincoln proof cents: annual totals from PROOF_PENNY_MINTAGE_ROWS (same source table as roll-hunt weights). */
function buildUsProofPennyCatalogCoinRows() {
  const proofRows = window.PROOF_PENNY_MINTAGE_ROWS;
  if (!Array.isArray(proofRows) || !proofRows.length) return [];
  return proofRows.map(([y, mint, n]) => ({
    date: String(y),
    mintMark: mint,
    mintage: typeof n === "number" ? n.toLocaleString("en-US") : String(n),
  }));
}

function lookupUsMintageCatalogRows(denomId, designName) {
  const rows = window.US_MINTAGE_CATALOG?.[`${denomId}|${designName}`];
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return rows.map((r) => ({
    date: String(r.date),
    mintMark: String(r.mintMark ?? "P"),
    mintage: String(r.mintage ?? "—"),
  }));
}

function design(
  name,
  yearsLabel,
  start,
  end,
  mintMarks,
  errors,
  varieties,
  composition = "Mixed alloys",
  denomId = "generic",
  expandUsBranchMints = true,
  coinRowsOverride = null,
) {
  const catalogRows = coinRowsOverride != null ? null : lookupUsMintageCatalogRows(denomId, name);
  const built =
    coinRowsOverride != null
      ? coinRowsOverride
      : catalogRows ?? buildCoinRows(start, end, mintMarks, name, denomId, expandUsBranchMints);
  return {
    name,
    years: yearsLabel,
    denomId,
    coinRows: built,
    errors,
    varieties,
    composition,
  };
}

let hydratedAncientsCache = null;

function allAncientHistoricCivilizationsRaw() {
  return [
    ...(window.ANCIENT_CIVILIZATIONS_RAW || []),
    ...(window.ANCIENT_CIVILIZATIONS_BULK || []),
    ...(window.HISTORIC_COIN_POLITIES_RAW || []),
    ...(window.HISTORIC_MODERN_POLITIES_RAW || []),
  ];
}

function mergeAncientI18nRaw(rawEntry) {
  const packs = window.WORLD_COINS_ANCIENT_I18N;
  if (!packs || !rawEntry) return rawEntry;
  const o = packs[state.lang]?.[rawEntry.id] ?? packs.en?.[rawEntry.id];
  if (!o) return rawEntry;
  const items = (rawEntry.items || []).map((it) => {
    const io = o.items?.[it.id];
    if (!io) return it;
    const mergedDesigns = (it.designs || []).map((d, di) => {
      const ido = Array.isArray(io.designs) ? io.designs[di] : null;
      if (!ido) return d;
      return {
        ...d,
        name: ido.name ?? d.name,
        years: ido.years ?? d.years,
        errors: ido.errors ?? d.errors,
        varieties: ido.varieties ?? d.varieties,
        composition: ido.composition ?? d.composition,
      };
    });
    return {
      ...it,
      name: io.name ?? it.name,
      researchFacts: io.researchFacts ?? it.researchFacts,
      designs: mergedDesigns,
    };
  });
  return { ...rawEntry, name: o.name ?? rawEntry.name, items };
}

function hydrateAncientCivilizations() {
  if (hydratedAncientsCache) return hydratedAncientsCache;
  const raw = allAncientHistoricCivilizationsRaw();
  if (!Array.isArray(raw) || !raw.length) {
    hydratedAncientsCache = [];
    return hydratedAncientsCache;
  }
  hydratedAncientsCache = raw.map((rawEntry) => {
    const n = mergeAncientI18nRaw(rawEntry);
    return {
      id: n.id,
      name: n.name,
      activeFrom: n.activeFrom,
      activeTo: n.activeTo,
      items: (n.items || []).map((it) => ({
        id: it.id,
        name: it.name,
        started: it.started,
        ended: it.ended,
        researchFacts: it.researchFacts,
        designs: (it.designs || []).map((d) =>
          design(
            d.name,
            d.years,
            d.start,
            d.end,
            d.mintMarks,
            d.errors || [],
            d.varieties || [],
            d.composition || "Silver; hammered",
            "generic",
            false,
          ),
        ),
      })),
    };
  });
  return hydratedAncientsCache;
}

function formatDetailTableYearLabel(dateStr) {
  const y = Number(dateStr);
  if (Number.isNaN(y)) return String(dateStr);
  if (y <= 0) return formatEraYear(y);
  return String(dateStr);
}

/** When a design lists only one variety option, the table shows a neutral label instead of repeating it on every row. */
function detailVarietyDisplayLabel(coinRow) {
  const raw = coinRow.variety;
  if (raw === "—" || raw === t("detailNoValidRowsFilter")) return String(raw);
  if ((coinRow._varietyChoiceCount ?? 0) > 1) return String(raw ?? "");
  return t("detailNoOtherVariety");
}

/** Best-effort calendar year for filtering detail rows (handles numeric dates and strings like "1909-S"). */
function extractPrimaryYearFromDetailDate(dateStr) {
  const n = Number(dateStr);
  if (!Number.isNaN(n)) return n;
  const m = String(dateStr).match(/\b(1[789]\d{2}|20\d{2})\b/);
  return m ? Number(m[1]) : NaN;
}

/** Position of this row’s design in the denomination’s design list (stable tie-break when years match). */
function designIndexForDenominationRow(row, item) {
  if (!item?.designs?.length || !row._designName) return 9999;
  const idx = item.designs.findIndex((d) => d.name === row._designName);
  return idx >= 0 ? idx : 9999;
}

/** Sort catalogue rows chronologically, then by mint / variety so the denomination table reads in year order. */
function compareDenominationDetailRows(a, b, item) {
  const ya = extractPrimaryYearFromDetailDate(a.date);
  const yb = extractPrimaryYearFromDetailDate(b.date);
  const aYear = Number.isFinite(ya);
  const bYear = Number.isFinite(yb);
  if (aYear && bYear && ya !== yb) return ya - yb;
  if (aYear && !bYear) return -1;
  if (!aYear && bYear) return 1;

  const dIdx = designIndexForDenominationRow(a, item) - designIndexForDenominationRow(b, item);
  if (dIdx !== 0) return dIdx;

  const mintCmp = String(a.mintMark ?? "").localeCompare(String(b.mintMark ?? ""), undefined, { numeric: true });
  if (mintCmp !== 0) return mintCmp;

  const varCmp = String(a.variety ?? "").localeCompare(String(b.variety ?? ""), undefined, { sensitivity: "base" });
  if (varCmp !== 0) return varCmp;

  const strikeA = a.strike ?? strikeFromVariety(a.variety);
  const strikeB = b.strike ?? strikeFromVariety(b.variety);
  const striCmp = String(strikeA).localeCompare(String(strikeB), undefined, { sensitivity: "base" });
  if (striCmp !== 0) return striCmp;

  return String(a.error ?? "").localeCompare(String(b.error ?? ""), undefined, { sensitivity: "base" });
}

/**
 * Parses the denomination search box: year spans like 1900-2000, 1936–1938, 1936 to 1938,
 * or a lone year; remaining text is keyword-matched against row fields.
 * @returns {{ yearMin: number | null, yearMax: number | null, keywords: string }}
 */
function parseDetailSearchQuery(raw) {
  const q = (raw || "").trim().toLowerCase();
  if (!q) return { yearMin: null, yearMax: null, keywords: "" };

  let yearMin = null;
  let yearMax = null;
  let keywordsPart = q;

  const rangeHyphen = q.match(/\b(1[789]\d{2}|20\d{2})\s*[-–—]\s*(1[789]\d{2}|20\d{2})\b/);
  const rangeTo = q.match(/\b(1[789]\d{2}|20\d{2})\s+to\s+(1[789]\d{2}|20\d{2})\b/);
  const rm = rangeHyphen || rangeTo;
  if (rm) {
    yearMin = Math.min(Number(rm[1]), Number(rm[2]));
    yearMax = Math.max(Number(rm[1]), Number(rm[2]));
    keywordsPart = q.replace(rm[0], " ").replace(/\s+/g, " ").trim();
  } else {
    const single = q.match(/^\s*(1[789]\d{2}|20\d{2})\s*$/);
    if (single) {
      yearMin = yearMax = Number(single[1]);
      keywordsPart = "";
    }
  }

  return { yearMin, yearMax, keywords: keywordsPart };
}

function detailSearchHaystack(row, designName, designYears, strikeLabel) {
  const parts = [
    designName,
    designYears,
    String(row.date ?? ""),
    String(row.mintMark ?? ""),
    String(row.mintFacility ?? ""),
    String(row.variety ?? ""),
    strikeLabel,
    String(row.error ?? ""),
    String(row.mintage ?? ""),
  ];
  return parts.join(" ").toLowerCase();
}

function rowMatchesDetailSearch(row, designName, designYears, parsed, strikeLabel) {
  const y = extractPrimaryYearFromDetailDate(row.date);
  if (parsed.yearMin != null && parsed.yearMax != null) {
    if (!Number.isFinite(y) || y < parsed.yearMin || y > parsed.yearMax) {
      return false;
    }
  }
  const kw = parsed.keywords.replace(/\s+/g, " ").trim();
  if (!kw) return true;
  const hay = detailSearchHaystack(row, designName, designYears, strikeLabel);
  const terms = kw.split(/\s+/).filter(Boolean);
  return terms.every((term) => hay.includes(term));
}

function filterDetailRowsByStrike(rows, mode) {
  if (mode === "all" || !mode) return rows;
  return rows.filter((r) => {
    const proof = isProofVariety(r.variety);
    if (mode === "proof") return proof;
    if (mode === "business") return !proof;
    return true;
  });
}

function filterDetailRowsByError(rows, mode, noErrorsLabel) {
  if (mode === "all" || !mode) return rows;
  return rows.filter((r) => {
    const noErr = r.error === noErrorsLabel;
    if (mode === "no_errors") return noErr;
    if (mode === "errors_only") return !noErr;
    return true;
  });
}

function filterDetailRowsBySearch(rows, query) {
  const parsed = parseDetailSearchQuery(query);
  const hasRange = parsed.yearMin != null && parsed.yearMax != null;
  const hasKw = parsed.keywords.replace(/\s+/g, " ").trim().length > 0;
  if (!hasRange && !hasKw) return rows;
  return rows.filter((r) => {
    const strikeLabel = r.strike ?? strikeFromVariety(r.variety);
    return rowMatchesDetailSearch(r, r._designName, r._designYears, parsed, strikeLabel);
  });
}

/** Expands one design into table rows (same rules as the denomination detail table). */
function buildDesignDetailExpandedRows(selected, nation, noErrorsLabel) {
  const coinRows = selected.coinRows || [{ date: selected.years, mintMark: "-", mintage: "n/a" }];
  const varieties = selected.varieties.length ? selected.varieties : [t("detailNoneListed")];
  /** Empty means “no error varieties”; do not substitute detailNoneListed or bogus “None listed” error rows appear (esp. proof-only designs). */
  const errors = selected.errors.length ? selected.errors : [];
  const expandedRows = [];

  coinRows.forEach((coinRow) => {
    const seed = hashText(`${selected.name}-${coinRow.date}-${coinRow.mintMark}`);
    const rowYear = Number(coinRow.date);
    const varietyCount = varieties.length > 1 ? (seed % 3 === 0 ? 2 : 1) : 1;
    const pickedVarieties = [];
    for (let i = 0; i < varietyCount; i += 1) {
      pickedVarieties.push(varieties[(seed + i) % varieties.length]);
    }

    const pickedErrors = applicableErrorsForRow(errors, rowYear, coinRow.mintMark, seed);

    pickedVarieties.forEach((variety) => {
      if (!isAllowedMintForVariety(coinRow.mintMark, rowYear, variety)) {
        return;
      }

      expandedRows.push({
        ...coinRow,
        variety,
        error: noErrorsLabel,
        strike: strikeFromVariety(variety),
        mintFacility: getMintFullName(coinRow.mintMark, nation.id),
      });
      pickedErrors.forEach((error) => {
        expandedRows.push({
          ...coinRow,
          variety,
          error,
          strike: strikeFromVariety(variety),
          mintFacility: getMintFullName(coinRow.mintMark, nation.id),
        });
      });
    });
  });

  if (!expandedRows.length) {
    expandedRows.push({
      date: "n/a",
      mintMark: "n/a",
      variety: t("detailNoValidRowsFilter"),
      error: noErrorsLabel,
      mintage: "n/a",
      strike: "—",
      mintFacility: "—",
    });
  }

  return expandedRows;
}

function isSyntheticCoinDetailRow(coinRow, dateDisp) {
  if (coinRow.variety === t("detailNoValidRowsFilter")) return true;
  if (dateDisp === "—" && String(coinRow.variety) === "—") return true;
  if (coinRow.error === t("detailNoRows")) return true;
  if (
    state.mintFilter !== "all" &&
    coinRow.error === t("detailNoRowsForMint", { m: state.mintFilter })
  ) {
    return true;
  }
  return false;
}

function buildCoinDetailModalParagraphs(coinRow, nation, item, dateDisp) {
  if (isSyntheticCoinDetailRow(coinRow, dateDisp)) {
    return [t("coinDescPlaceholder")];
  }

  const nationName = displayNationName(nation);
  const denomLabel = item.id === "national-circulation" ? t("circulatingItem") : item.name;
  const designName = coinRow._designName || "";
  const designYears = coinRow._designYears || "";
  const strikeLabel = coinRow.strike ?? strikeFromVariety(coinRow.variety);
  const mintFac = coinRow.mintFacility ?? getMintFullName(coinRow.mintMark, nation.id);
  const mark = String(coinRow.mintMark ?? "—");
  const varietyLabel = detailVarietyDisplayLabel(coinRow);
  const mintage = String(coinRow.mintage ?? "—");
  const comp = coinRow._compositionText ?? "Mixed alloys";
  const err = String(coinRow.error ?? "");
  const noErrorsLabel = t("detailNoErrors");

  const params = {
    country: nationName,
    denomination: denomLabel,
    design: designName,
    designYears,
    date: dateDisp,
    mintFacility: mintFac,
    mintMark: mark,
    variety: varietyLabel,
    strike: strikeLabel,
    mintage,
    composition: comp,
    error: err,
  };

  const out = [];
  if (state.type === "bills") {
    out.push(t("coinDescP1Bill", params));
  } else {
    out.push(t("coinDescP1Coin", params));
  }
  out.push(t("coinDescP2Strike", params));

  if (err === noErrorsLabel) {
    out.push(t("coinDescP3NoErr", params));
  } else {
    out.push(t("coinDescP3Err", params));
  }

  out.push(t("coinDescP4Meta", params));
  return out;
}

function nationMatchesMapSearch(nation, q) {
  const s = (q || "").trim().toLowerCase();
  if (!s) return true;
  const label = displayNationName(nation);
  const mintHay = getPrincipalMintCaption(nation.id).toLowerCase();
  const curHay = getTerritoryCurrencyDotLabel(nation.id).toLowerCase();
  const hay = `${nation.name} ${label} ${nation.id} ${mintHay} ${curHay}`;
  return hay.includes(s);
}

const LANG_OPTIONS = [
  { code: "en", label: "English" },
  { code: "fr", label: "French" },
  { code: "es", label: "Spanish" },
  { code: "zh", label: "Chinese" },
  { code: "sw", label: "Swahili" },
  { code: "nl", label: "Dutch" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "uk", label: "Ukrainian" },
  { code: "ru", label: "Russian" },
  { code: "sv", label: "Swedish" },
  { code: "fi", label: "Finnish" },
  { code: "no", label: "Norwegian" },
  { code: "da", label: "Danish" },
];

function readStoredLang() {
  try {
    const v = localStorage.getItem("worldCoinsLang");
    if (v && LANG_OPTIONS.some((o) => o.code === v)) return v;
  } catch (_) {
    /* ignore */
  }
  return "en";
}

/** New game / default cash for roll hunt (must be defined before `state`). */
const ROLL_STARTING_WALLET_CENTS = 50;

let state = {
  view: "home",
  type: null,
  nationId: null,
  itemId: null,
  year: 2026,
  /** When not "all", coin detail tables only show rows for this mint mark (coin-type nations only). */
  mintFilter: "all",
  /** Map view: filters the nation list; substring match on name or id. */
  mapNationQuery: "",
  /** When set with coins map, only nations whose catalogue lists this metal are shown. */
  coinMetalFilter: null,
  /** Games view: "rollhunt" | "quiz". */
  gamesTab: "rollhunt",
  /** Games roll hunt: null or active roll / summary state. */
  rollHunt: null,
  /** Roll-hunt cash in U.S. cents (persisted). Starts at 50¢. */
  rollWalletCents: ROLL_STARTING_WALLET_CENTS,
  /** Kept coins from rolls (persisted); entries include id, savedAt, and coin fields. */
  rollInventory: [],
  /** Curated highlights moved from inventory into the museum case (persisted). */
  rollMuseum: [],
  lang: readStoredLang(),
  /** Detail table: "all" | "business" | "proof" */
  detailStrikeFilter: "all",
  /** Detail table: "all" | "no_errors" | "errors_only" */
  detailErrorFilter: "all",
  /** Detail table: search text (keywords + optional year span). */
  detailSearchQuery: "",
};

/** Lazy-loaded HTML for ./us-coins-master-database.md (U.S. coins reference view only). */
let usMasterMdCache = { status: "idle", html: null };

/** Escape listener for denomination coin-detail modal (removed when modal closes or `render()` runs). */
let coinDetailModalEscHandler = null;

function teardownCoinDetailModalListeners() {
  if (coinDetailModalEscHandler) {
    document.removeEventListener("keydown", coinDetailModalEscHandler);
    coinDetailModalEscHandler = null;
  }
}

(function loadRollEconomy() {
  try {
    const w = localStorage.getItem("worldCoinsRollWallet");
    if (w !== null && w !== "") {
      const n = Number.parseInt(w, 10);
      if (!Number.isNaN(n)) state.rollWalletCents = Math.max(0, n);
    }
    const inv = localStorage.getItem("worldCoinsRollInventory");
    if (inv) {
      const parsed = JSON.parse(inv);
      if (Array.isArray(parsed)) state.rollInventory = parsed;
    }
    const museum = localStorage.getItem("worldCoinsRollMuseum");
    if (museum) {
      const parsed = JSON.parse(museum);
      if (Array.isArray(parsed)) state.rollMuseum = parsed;
    }
  } catch (_) {
    /* ignore */
  }
})();

function applyTemplateParams(str, params) {
  if (str == null || typeof str !== "string") return str;
  if (!params) return str;
  let out = str;
  for (const [k, v] of Object.entries(params)) {
    out = out.split(`{${k}}`).join(String(v));
  }
  return out;
}

function t(key, params) {
  const packs = window.WORLD_COINS_I18N;
  if (!packs || !packs.en) return key;
  let s = packs[state.lang]?.[key] ?? packs.en[key] ?? key;
  if (params && typeof s === "string") s = applyTemplateParams(s, params);
  return s;
}

function intlLocaleForLang(code) {
  if (code === "zh") return ["zh-Hans-CN"];
  if (code === "no") return ["nb-NO"];
  return [code];
}

function localizedGeoDisplayName(id, fallback) {
  const iso = window.WORLD_PLACE_REGION_CODE?.[id];
  if (!iso) return fallback;
  try {
    const loc = intlLocaleForLang(state.lang);
    const dn = new Intl.DisplayNames(loc, { type: "region" });
    return dn.of(iso) || fallback;
  } catch (_) {
    return fallback;
  }
}

function displayNationName(nation) {
  if (!nation) return "";
  const nid = String(nation.id || "");
  if (nid.startsWith("ancient-") || nid.startsWith("historic-")) {
    const named =
      window.WORLD_COINS_ANCIENT_I18N?.[state.lang]?.[nation.id]?.name ??
      window.WORLD_COINS_ANCIENT_I18N?.en?.[nation.id]?.name;
    if (named) return named;
  }
  return localizedGeoDisplayName(nation.id, nation.name);
}

function formatMintFacilityFromTemplate(templateKey, country, mark) {
  const tpl = window.WORLD_MINT_BY_TEMPLATE?.[templateKey] || window.WORLD_MINT_BY_TEMPLATE?.universal;
  if (!tpl) return `${country} (${mark})`;
  if (tpl.mintNameByMark) {
    const k = tpl.mintNameByMark[mark];
    return k ? t(k, { country }) : `${country} (${mark})`;
  }
  if (tpl.mintNameTpl) return t(tpl.mintNameTpl, { country, m: mark });
  return `${country} (${mark})`;
}

/** Negative years are BCE (e.g. -600 → "600 BC"). */
function formatEraYear(y) {
  if (typeof y !== "number" || Number.isNaN(y)) return String(y);
  if (y > 0) return String(y);
  if (y === 0) return t("eraYear1bce");
  return t("eraYearBce", { n: String(-y) });
}

function strikeFromVariety(variety) {
  if (/proof/i.test(variety)) return t("strikeProof");
  if (/DMPL|prooflike/i.test(variety)) return t("strikeProoflike");
  if (/silver|clad|wartime|bronze|zinc|tombac/i.test(variety)) return t("strikeCirculationAlloyNote");
  return t("strikeBusiness");
}

function usDesign(denomId, name, yearsLabel, start, end, mintMarks, errors, varieties, composition = "Mixed alloys") {
  return design(name, yearsLabel, start, end, mintMarks, errors, varieties, composition, denomId, true);
}

function usDesignCoinRows(
  denomId,
  name,
  yearsLabel,
  start,
  end,
  mintMarks,
  errors,
  varieties,
  composition,
  coinRowsOverride,
) {
  return design(name, yearsLabel, start, end, mintMarks, errors, varieties, composition, denomId, true, coinRowsOverride);
}

const US_DENOMINATIONS = [
  {
    id: "half-cent",
    name: "1/2 Cent (Half Cent)",
    started: 1793,
    ended: 1857,
    designs: [
      usDesign("half-cent", "Liberty Cap", "1793-1797", 1793, 1797, ["P"], ["Lettered edge variety"], ["With Pole", "No Pole"], "Pure copper"),
      usDesign("half-cent", "Draped Bust", "1800-1808", 1800, 1808, ["P"], ["1802 low mintage key date"], ["Wide date", "Close date"], "Pure copper"),
      usDesign("half-cent", "Classic Head", "1809-1836", 1809, 1836, ["P"], ["1831 repunched date examples"], ["Large 9", "Small 9"], "Pure copper"),
      usDesign("half-cent", "Braided Hair", "1840-1857", 1840, 1857, ["P"], ["1852 die cracks"], ["Original", "Restrike"], "Pure copper"),
    ],
  },
  {
    id: "cent",
    name: "Penny / Cent (1 Cent)",
    started: 1793,
    ended: 2026,
    designs: [
      usDesign("cent", "Large Cent Types", "1793-1857", 1793, 1857, ["P"], ["1794 starred reverse cases"], ["Chain", "Wreath", "Liberty Cap", "Braided Hair"], "Pure copper"),
      usDesign("cent", "Flying Eagle", "1856-1858", 1856, 1858, ["P"], ["1858/7 overdate attribution"], ["Large Letters", "Small Letters"], "88% copper, 12% nickel"),
      usDesign("cent", "Indian Head", "1859-1909", 1859, 1909, ["P"], ["1873 doubled LIBERTY"], ["Copper-nickel", "Bronze"], "Bronze / copper-nickel"),
      usDesign(
        "cent",
        "Lincoln Wheat",
        "1909-1958",
        1909,
        1958,
        ["P", "D", "S"],
        ["1922 no D", "1955 doubled die obverse"],
        ["VDB", "No VDB"],
        "95% copper",
      ),
      usDesignCoinRows(
        "cent",
        "Lincoln cent — proof (annual totals)",
        "1936-2025",
        1936,
        2025,
        ["P", "S"],
        [],
        ["Proof"],
        "Bronze / copper alloy through early 1980s; copper-plated zinc core proofs later",
        buildUsProofPennyCatalogCoinRows(),
      ),
      usDesign("cent", "Lincoln Memorial", "1959-2008", 1959, 2008, ["P", "D", "S"], ["1983 doubled die reverse"], ["Copper alloy", "Zinc alloy"], "Copper then copper-plated zinc"),
      usDesign("cent", "Lincoln Shield", "2010-2026", 2010, 2026, ["P", "D", "S"], ["2015 die chip examples"], ["Proof", "Business strike"], "Copper-plated zinc"),
    ],
  },
  {
    id: "two-cent",
    name: "2 Cent Piece",
    started: 1864,
    ended: 1873,
    designs: [
      usDesign("two-cent", "Large Motto", "1864-1873", 1864, 1873, ["P"], ["1864 small motto/large motto mixups"], ["Small Motto", "Large Motto"], "95% copper"),
    ],
  },
  {
    id: "three-cent-silver",
    name: "3 Cent Silver (Trime)",
    started: 1851,
    ended: 1873,
    designs: [
      usDesign("three-cent-silver", "Type 1", "1851-1853", 1851, 1853, ["P"], ["1852 weak strike examples"], ["Star outline strength"], "75% silver"),
      usDesign("three-cent-silver", "Type 2", "1854-1858", 1854, 1858, ["P"], ["1855 repunching"], ["Arrow and ray detail variants"], "75% silver"),
      usDesign("three-cent-silver", "Type 3", "1859-1873", 1859, 1873, ["P"], ["1863 doubled date"], ["Proof", "Business strike"], "75% silver"),
    ],
  },
  {
    id: "three-cent-nickel",
    name: "3 Cent Nickel",
    started: 1865,
    ended: 1889,
    designs: [
      usDesign("three-cent-nickel", "Liberty Head 3CN", "1865-1889", 1865, 1889, ["P"], ["1887/6 overdate attribution"], ["Proof only years", "Open/closed numerals"], "75% copper, 25% nickel"),
    ],
  },
  {
    id: "half-dime",
    name: "Half Dime (5 Cents Silver)",
    started: 1794,
    ended: 1873,
    designs: [
      usDesign("half-dime", "Flowing Hair", "1794-1795", 1794, 1795, ["P"], ["1795 die cracks"], ["Two leaves", "Three leaves"], "89.24% silver"),
      usDesign("half-dime", "Draped Bust", "1796-1805", 1796, 1805, ["P"], ["1802/1 overdate"], ["Small eagle", "Heraldic eagle"], "89.24% silver"),
      usDesign("half-dime", "Seated Liberty", "1837-1873", 1837, 1873, ["P", "O", "S", "CC"], ["1870-S rarity reports"], ["Stars/no stars", "Arrows at date"], "90% silver"),
    ],
  },
  {
    id: "nickel",
    name: "Nickel (5 Cents)",
    started: 1866,
    ended: 2026,
    designs: [
      usDesign("nickel", "Shield Nickel", "1866-1883", 1866, 1883, ["P"], ["1867 rays overdate", "Doubled die obverse examples"], ["With Rays", "No Rays"], "75% copper, 25% nickel"),
      usDesign("nickel", "Liberty Head Nickel", "1883-1913", 1883, 1913, ["P"], ["1885 key-date diagnostics"], ["No CENTS", "With CENTS"], "75% copper, 25% nickel"),
      usDesign("nickel", "Buffalo Nickel", "1913-1938", 1913, 1938, ["P", "D", "S"], ["1918/7-D overdate", "3-Legged Buffalo (1937-D)"], ["Type 1 Mound", "Type 2 Recessed Ground"], "75% copper, 25% nickel"),
      usDesign("nickel", "Jefferson Nickel", "1938-2026", 1938, 2026, ["P", "D", "S", "W"], ["1943/2-P overdate", "1954-S over D"], ["Wartime silver alloy", "Full Steps"], "Nickel alloy / wartime silver"),
    ],
  },
  {
    id: "dime",
    name: "Dime (10 Cents)",
    started: 1796,
    ended: 2026,
    designs: [
      usDesign("dime", "Draped Bust Dime", "1796-1807", 1796, 1807, ["P"], ["1798/7 overdate"], ["13 stars", "16 stars"], "89.24% silver"),
      usDesign("dime", "Seated Liberty Dime", "1837-1891", 1837, 1891, ["P", "O", "S", "CC"], ["1844/1844 repunches"], ["No drapery", "Arrows at date"], "90% silver"),
      usDesign("dime", "Barber Dime", "1892-1916", 1892, 1916, ["P", "O", "S", "D"], ["1894-S key-date concerns"], ["Micro O"], "90% silver"),
      usDesign("dime", "Mercury Dime", "1916-1945", 1916, 1945, ["P", "D", "S"], ["1942/1 overdate"], ["Full bands"], "90% silver"),
      usDesign("dime", "Roosevelt Dime", "1946-2026", 1946, 2026, ["P", "D", "S", "W"], ["1965 transitional composition errors"], ["Silver", "Clad", "Proof"], "90% silver then clad"),
    ],
  },
  {
    id: "twenty-cent",
    name: "20 Cent Piece",
    started: 1875,
    ended: 1878,
    designs: [
      usDesign("twenty-cent", "Seated Liberty 20C", "1875-1878", 1875, 1878, ["P", "S", "CC"], ["1876-CC reverse diagnostics"], ["Business strike", "Proof"], "90% silver"),
    ],
  },
  {
    id: "quarter",
    name: "Quarter (25 Cents)",
    started: 1796,
    ended: 2026,
    designs: [
      usDesign("quarter", "Draped Bust Quarter", "1796-1807", 1796, 1807, ["P"], ["1804 re-cut date"], ["Small eagle", "Heraldic eagle"], "89.24% silver"),
      usDesign("quarter", "Seated Liberty Quarter", "1838-1891", 1838, 1891, ["P", "O", "S", "CC"], ["1873 arrows diagnostics"], ["No motto", "With motto"], "90% silver"),
      usDesign("quarter", "Barber Quarter", "1892-1916", 1892, 1916, ["P", "O", "S", "D"], ["1901-S key diagnostics"], ["Proof", "Business strike"], "90% silver"),
      usDesign("quarter", "Standing Liberty Quarter", "1916-1930", 1916, 1930, ["P", "D", "S"], ["1918/7-S overdate"], ["Type 1 bare breast", "Type 2 covered breast"], "90% silver"),
      usDesign("quarter", "Washington Quarter", "1932-2026", 1932, 2026, ["P", "D", "S", "W"], ["1932-D weak strike cases"], ["Silver", "Clad", "State/ATB series"], "Silver then clad"),
    ],
  },
  {
    id: "half-dollar",
    name: "Half Dollar (50 Cents)",
    started: 1794,
    ended: 2026,
    designs: [
      usDesign("half-dollar", "Flowing Hair Half Dollar", "1794-1795", 1794, 1795, ["P"], ["1795 overton die states"], ["Two leaves", "Three leaves"], "89.24% silver"),
      usDesign("half-dollar", "Draped Bust Half Dollar", "1796-1807", 1796, 1807, ["P"], ["1807 large stars"], ["15 stars", "16 stars"], "89.24% silver"),
      usDesign("half-dollar", "Seated Liberty Half Dollar", "1839-1891", 1839, 1891, ["P", "O", "S", "CC"], ["1878-S doubled reverse"], ["No motto", "With motto"], "90% silver"),
      usDesign("half-dollar", "Barber Half Dollar", "1892-1915", 1892, 1915, ["P", "O", "S", "D"], ["1892-O micro O"], ["Proof", "Business strike"], "90% silver"),
      usDesign("half-dollar", "Walking Liberty Half Dollar", "1916-1947", 1916, 1947, ["P", "D", "S"], ["1946 doubled die variety reports"], ["Short skirt lines", "Full hand details"], "90% silver"),
      usDesign("half-dollar", "Franklin Half Dollar", "1948-1963", 1948, 1963, ["P", "D", "S"], ["1955 bugs bunny clash"], ["Full bell lines"], "90% silver"),
      usDesign("half-dollar", "Kennedy Half Dollar", "1964-2026", 1964, 2026, ["P", "D", "S", "W"], ["1974-D doubled die obverse reports"], ["90%", "40%", "Clad"], "Silver then clad"),
    ],
  },
  {
    id: "dollar",
    name: "Dollar Coin ($1)",
    started: 1794,
    ended: 2026,
    designs: [
      usDesign("dollar", "Flowing Hair Dollar", "1794-1795", 1794, 1795, ["P"], ["1795 silver plug examples"], ["Two leaves", "Three leaves"], "89.24% silver"),
      usDesign("dollar", "Draped Bust Dollar", "1795-1804", 1795, 1804, ["P"], ["1804 class rarity diagnostics"], ["Small eagle", "Heraldic eagle"], "89.24% silver"),
      usDesign("dollar", "Morgan Dollar", "1878-1921", 1878, 1921, ["P", "O", "S", "CC", "D"], ["1878 7/8 tail feathers"], ["VAM varieties", "Prooflike", "DMPL"], "90% silver"),
      usDesign("dollar", "Peace Dollar", "1921-1935", 1921, 1935, ["P", "D", "S"], ["1922 high relief die breaks"], ["High relief", "Low relief"], "90% silver"),
      usDesign("dollar", "Eisenhower Dollar", "1971-1978", 1971, 1978, ["P", "D", "S"], ["1972 Type 2 reverse"], ["Type 1", "Type 2", "Type 3"], "Clad / 40% silver"),
      usDesign("dollar", "Susan B. Anthony Dollar", "1979-1999", 1979, 1999, ["P", "D", "S"], ["1979-P wide rim"], ["Wide rim", "Narrow rim"], "Copper-nickel clad"),
      usDesign("dollar", "Sacagawea/Native American Dollar", "2000-2026", 2000, 2026, ["P", "D", "S", "W"], ["2000-P wounded eagle"], ["Cheerios reverse", "Date edge varieties"], "Manganese-brass clad"),
    ],
  },
  {
    id: "gold-dollar",
    name: "Gold Dollar ($1)",
    started: 1849,
    ended: 1889,
    designs: [
      usDesign("gold-dollar", "Liberty Head (Type 1)", "1849-1854", 1849, 1854, ["P", "C", "D", "O", "S"], ["1854-D small date variants"], ["Open wreath", "Closed wreath"], "90% gold"),
      usDesign("gold-dollar", "Indian Princess (small head)", "1854-1856", 1854, 1856, ["P", "S", "O"], ["1855 weak strike diagnostics"], ["Type 2 small head"], "90% gold"),
      usDesign("gold-dollar", "Indian Princess (large head)", "1856-1889", 1856, 1889, ["P", "S", "D", "O", "CC"], ["1870-S rarity context"], ["Large head type"], "90% gold"),
    ],
  },
  {
    id: "quarter-eagle",
    name: "Quarter Eagle ($2.50)",
    started: 1796,
    ended: 1929,
    designs: [
      usDesign("quarter-eagle", "Capped Bust to Classic", "1796-1834", 1796, 1834, ["P", "C", "D"], ["Early gold die cracks"], ["No stars", "With stars"], "91.67% gold"),
      usDesign("quarter-eagle", "Classic Head / Coronet", "1834-1907", 1834, 1907, ["P", "D", "S", "O", "CC"], ["1873-CC key-date context"], ["Motto transitions"], "90% gold"),
      usDesign("quarter-eagle", "Indian Head quarter eagle", "1908-1929", 1908, 1929, ["P", "D", "S"], ["Incuse strike diagnostics"], ["Business strike", "Proof"], "90% gold"),
    ],
  },
  {
    id: "half-eagle",
    name: "Half Eagle ($5)",
    started: 1795,
    ended: 1929,
    designs: [
      usDesign("half-eagle", "Early half eagles", "1795-1838", 1795, 1838, ["P", "C", "D"], ["Large reverse lettering variants"], ["Capped / turban types"], "91.67% gold"),
      usDesign("half-eagle", "Liberty Head half eagle", "1839-1908", 1839, 1908, ["P", "D", "S", "O", "CC"], ["1842 small date / large date"], ["With motto", "No motto"], "90% gold"),
      usDesign("half-eagle", "Indian Head half eagle", "1908-1929", 1908, 1929, ["P", "D", "S"], ["Weak rim examples"], ["Proof", "Business strike"], "90% gold"),
    ],
  },
  {
    id: "eagle",
    name: "Eagle ($10)",
    started: 1795,
    ended: 1933,
    designs: [
      usDesign("eagle", "Early eagles", "1795-1804", 1795, 1804, ["P"], ["Heraldic eagle transitions"], ["Small eagle", "Heraldic eagle"], "91.67% gold"),
      usDesign("eagle", "Liberty Head eagle", "1838-1907", 1838, 1907, ["P", "D", "S", "O", "CC"], ["1879-CC context"], ["Motto changes"], "90% gold"),
      usDesign("eagle", "Indian Head eagle", "1907-1933", 1907, 1933, ["P", "D", "S"], ["1933 cessation context"], ["Wire rim", "Business strike"], "90% gold"),
    ],
  },
  {
    id: "double-eagle",
    name: "Double Eagle ($20)",
    started: 1850,
    ended: 1933,
    designs: [
      usDesign("double-eagle", "Liberty Head twenty", "1850-1907", 1850, 1907, ["P", "D", "S", "O", "CC"], ["1854-O small date"], ["No motto", "With motto"], "90% gold"),
      usDesign("double-eagle", "Saint-Gaudens", "1907-1933", 1907, 1933, ["P", "D", "S"], ["High relief to Roman numerals"], ["Ultra high relief", "Business strike"], "90% gold"),
    ],
  },
  {
    id: "trade-dollar",
    name: "Trade Dollar",
    started: 1873,
    ended: 1885,
    designs: [
      usDesign("trade-dollar", "Seated Liberty trade dollar", "1873-1885", 1873, 1885, ["P", "S", "CC"], ["Chopmark circulation context"], ["Business strike", "Proof"], "90% silver"),
    ],
  },
];

const COIN_NATIONS_DETAILED = [
  {
    id: "usa",
    name: "United States",
    activeFrom: 1792,
    activeTo: 2026,
    items: US_DENOMINATIONS,
  },
  {
    id: "canada",
    name: "Canada",
    activeFrom: 1858,
    activeTo: 2026,
    items: [
      {
        id: "five-cents",
        name: "Five Cents (Nickel)",
        started: 1922,
        ended: 2026,
        designs: [
          design(
            "Beaver / Victory nickel era",
            "2010-2026",
            2010,
            2026,
            ["M", "S"],
            ["1947 Maple Leaf variety (historical)", "1954 Shoulder Fold issue"],
            ["Tombac war years", "Chromium-plated steel"],
            "Nickel-plated steel",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "ten-cents",
        name: "Ten Cents (Dime)",
        started: 1858,
        ended: 2026,
        designs: [
          design(
            "Bluenose / effigy program",
            "2010-2026",
            2010,
            2026,
            ["M", "S"],
            ["Misaligned dies", "Clipped planchet examples"],
            ["Proof-like strikes", "Circulation"],
            "Nickel-plated steel",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "twenty-five-cents",
        name: "Twenty-Five Cents (Quarter)",
        started: 1870,
        ended: 2026,
        designs: [
          design(
            "Caribou / commemorative reverse program",
            "2010-2026",
            2010,
            2026,
            ["M", "S"],
            ["Weak strike high points", "Die clash on rim"],
            ["Collector finishes", "Circulation"],
            "Nickel-plated steel",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "loonie",
        name: "One Dollar (Loonie)",
        started: 1987,
        ended: 2026,
        designs: [
          design(
            "Common loon / security features",
            "2010-2026",
            2010,
            2026,
            ["M", "S"],
            ["Rotation errors", "Edge finning"],
            ["Standard alloy", "Proof"],
            "Aureate bronze plated on nickel",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "toonie",
        name: "Two Dollars (Toonie)",
        started: 1996,
        ended: 2026,
        designs: [
          design(
            "Bi-metallic polar bear program",
            "2010-2026",
            2010,
            2026,
            ["M", "S"],
            ["Centre plug alignment shifts"],
            ["Glow-in-dark issues (era)", "Proof"],
            "Bi-metallic (AlNi-bronze centre, Ni outer ring)",
            "generic",
            false,
          ),
        ],
      },
    ],
  },
  {
    id: "japan",
    name: "Japan",
    activeFrom: 1871,
    activeTo: 2026,
    items: [
      {
        id: "yen1",
        name: "1 Yen",
        started: 1955,
        ended: 2026,
        designs: [
          design(
            "Young tree motif",
            "2010-2026",
            2010,
            2026,
            ["M"],
            ["Weak center tree", "Die cracks"],
            ["Aluminum era", "Proof sets"],
            "100% aluminum",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "yen5",
        name: "5 Yen",
        started: 1959,
        ended: 2026,
        designs: [
          design(
            "Holed brass 5 yen",
            "2010-2026",
            2010,
            2026,
            ["M"],
            ["Water plant design weak strike"],
            ["Business strike", "Proof"],
            "Brass (60–70% Cu)",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "yen10",
        name: "10 Yen",
        started: 1951,
        ended: 2026,
        designs: [
          design(
            "Phoenix temple 10 yen",
            "2010-2026",
            2010,
            2026,
            ["M"],
            ["Ginger orchard motif variants"],
            ["Bronze", "Proof"],
            "Bronze",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "yen50",
        name: "50 Yen",
        started: 1967,
        ended: 2026,
        designs: [
          design(
            "Chrysanthemum 50 yen",
            "2010-2026",
            2010,
            2026,
            ["M", "S"],
            ["Chrysanthemum hub doubling reports"],
            ["Cupronickel", "Proof"],
            "Cupronickel (75% Cu, 25% Ni)",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "yen100",
        name: "100 Yen",
        started: 1957,
        ended: 2026,
        designs: [
          design(
            "Phoenix 100 yen (early)",
            "2010-2026",
            2010,
            2026,
            ["M", "S"],
            ["Weak strike variants"],
            ["Proof", "Circulation"],
            "Silver alloy (historical) / cupronickel (current)",
            "generic",
            false,
          ),
          design(
            "Sakura 100 yen",
            "2010-2026",
            2010,
            2026,
            ["M", "S"],
            ["Off-center strikes", "Die cracks"],
            ["Cherry blossom hub detail", "Collector issues"],
            "Cupronickel",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "yen500",
        name: "500 Yen",
        started: 1982,
        ended: 2026,
        designs: [
          design(
            "Slanted reeds security 500 yen",
            "2010-2026",
            2010,
            2026,
            ["M", "S"],
            ["Bi-metallic transition diagnostics"],
            ["Nickel-brass (old)", "Bi-metallic (new)"],
            "Bi-metallic (Ni-brass ring, Cu-Ni core)",
            "generic",
            false,
          ),
        ],
      },
    ],
  },
  {
    id: "mexico",
    name: "Mexico",
    activeFrom: 1823,
    activeTo: 2026,
    items: [
      {
        id: "5-centavos",
        name: "5 Centavos",
        started: 1992,
        ended: 2026,
        designs: [
          design(
            "National coat small denomination",
            "2010-2026",
            2010,
            2026,
            ["Mo", "C"],
            ["Broadstruck examples"],
            ["Steel core plated", "Proof sets"],
            "Stainless steel plated",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "10-centavos",
        name: "10 Centavos",
        started: 1992,
        ended: 2026,
        designs: [
          design(
            "Ring security 10c",
            "2010-2026",
            2010,
            2026,
            ["Mo", "C"],
            ["Clipped planchet"],
            ["Bi-metallic inner", "Circulation"],
            "Stainless steel",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "20-centavos",
        name: "20 Centavos",
        started: 1992,
        ended: 2026,
        designs: [
          design(
            "Scalloped / security edge era",
            "2010-2026",
            2010,
            2026,
            ["Mo", "C"],
            ["Die clash on shield"],
            ["Standard", "Proof"],
            "Bi-metallic or stainless (era)",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "1-peso",
        name: "1 Peso",
        started: 1869,
        ended: 2026,
        designs: [
          usDesign("mexico-1-peso", "National Emblem Peso", "1869-2026", 1869, 2026, ["Mo", "C", "P"], ["Off-center strikes"], ["Different eagle hubs"], "Nickel alloy"),
        ],
      },
      {
        id: "2-pesos",
        name: "2 Pesos",
        started: 1996,
        ended: 2026,
        designs: [
          design(
            "Bi-metallic 2 pesos",
            "2010-2026",
            2010,
            2026,
            ["Mo", "C"],
            ["Ring alignment shifts"],
            ["Commemorative core program", "Proof"],
            "Bi-metallic",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "5-pesos",
        name: "5 Pesos",
        started: 1993,
        ended: 2026,
        designs: [
          design(
            "Large ring bimetallic 5 pesos",
            "2010-2026",
            2010,
            2026,
            ["Mo", "C"],
            ["Edge lettering weak"],
            ["Independence / Bicentennial themes", "Proof"],
            "Bi-metallic (aluminum-bronze ring, stainless core)",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "10-pesos",
        name: "10 Pesos",
        started: 1997,
        ended: 2026,
        designs: [
          design(
            "Equilateral ring security 10 pesos",
            "2010-2026",
            2010,
            2026,
            ["Mo", "C"],
            ["Misaligned dies"],
            ["Circulation", "Proof"],
            "Bi-metallic",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "20-pesos",
        name: "20 Pesos",
        started: 2000,
        ended: 2026,
        designs: [
          design(
            "Historic figures / polymer-window era",
            "2010-2026",
            2010,
            2026,
            ["Mo", "C"],
            ["Window alignment shifts (NCLT)"],
            ["Silver bullion versions", "Cu-Ni circulating"],
            "Cupronickel / silver (by program)",
            "generic",
            false,
          ),
        ],
      },
    ],
  },
  {
    id: "germany",
    name: "Germany",
    activeFrom: 1871,
    activeTo: 2026,
    items: [
      {
        id: "1-cent-eur",
        name: "1 Euro Cent",
        started: 2002,
        ended: 2026,
        designs: [
          design(
            "Common reverse oak (German issue)",
            "2010-2026",
            2010,
            2026,
            ["A", "D", "F", "G", "J"],
            ["Die clash on oak"],
            ["BU rolls", "Proof"],
            "Copper-plated steel",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "2-cent-eur",
        name: "2 Euro Cents",
        started: 2002,
        ended: 2026,
        designs: [
          design(
            "Oak sprig 2c",
            "2010-2026",
            2010,
            2026,
            ["A", "D", "F", "G", "J"],
            ["Broadstruck"],
            ["Standard", "Proof"],
            "Copper-plated steel",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "50-cent-eur",
        name: "50 Euro Cents",
        started: 2002,
        ended: 2026,
        designs: [
          design(
            "Brandenburg Gate 50c",
            "2010-2026",
            2010,
            2026,
            ["A", "D", "F", "G", "J"],
            ["Weak strike fields"],
            ["Circulation", "Proof"],
            "Nordic gold alloy",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "1-euro",
        name: "1 Euro",
        started: 2002,
        ended: 2026,
        designs: [
          design(
            "Federal eagle obverse",
            "2010-2026",
            2010,
            2026,
            ["A", "D", "F", "G", "J"],
            ["Edge lettering skips"],
            ["Standard", "Proof"],
            "Bi-metallic (CuNi + brass)",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "2-euro",
        name: "2 Euros",
        started: 2002,
        ended: 2026,
        designs: [
          design(
            "Bundesländer / commemorative 2€ program",
            "2010-2026",
            2010,
            2026,
            ["A", "D", "F", "G", "J"],
            ["Rotation errors"],
            ["CC issues", "Proof"],
            "Bi-metallic",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "1-mark",
        name: "1 Mark (historical) / continuity note",
        started: 1873,
        ended: 2001,
        designs: [
          usDesign(
            "germany-1-mark",
            "Imperial to pre-euro Federal",
            "1873-2001",
            1873,
            2001,
            ["A", "D", "F", "G", "J"],
            ["Planchet clips"],
            ["Mint letter varieties"],
            "Silver then cupro-nickel",
          ),
        ],
      },
    ],
  },
  {
    id: "australia",
    name: "Australia",
    activeFrom: 1910,
    activeTo: 2026,
    items: [
      {
        id: "5-cents",
        name: "5 Cents",
        started: 1966,
        ended: 2026,
        designs: [
          design(
            "Echidna 5c",
            "2010-2026",
            2010,
            2026,
            ["C", "M", "P"],
            ["Weak strike spines"],
            ["Proof", "Circulation"],
            "Cupronickel",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "10-cents",
        name: "10 Cents",
        started: 1966,
        ended: 2026,
        designs: [
          design(
            "Superb lyrebird 10c",
            "2010-2026",
            2010,
            2026,
            ["C", "M", "P"],
            ["Die clash"],
            ["Standard", "Proof"],
            "Cupronickel",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "20-cents",
        name: "20 Cents",
        started: 1966,
        ended: 2026,
        designs: [
          design(
            "Platypus 20c",
            "2010-2026",
            2010,
            2026,
            ["C", "M", "P"],
            ["Clipped planchet"],
            ["Standard", "Proof"],
            "Cupronickel",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "50-cents",
        name: "50 Cents",
        started: 1966,
        ended: 2026,
        designs: [
          usDesign("australia-50-cents", "Round then Dodecagon", "1966-2026", 1966, 2026, ["C", "M", "P"], ["Double rim occurrences"], ["Round 1966", "12-sided later"], "Silver then cupronickel"),
        ],
      },
      {
        id: "1-dollar",
        name: "1 Dollar",
        started: 1984,
        ended: 2026,
        designs: [
          design(
            "Mob of roos / commemorative $1",
            "2010-2026",
            2010,
            2026,
            ["C", "M", "P"],
            ["Rotation errors"],
            ["Aluminum-bronze", "Proof"],
            "Aluminum-bronze",
            "generic",
            false,
          ),
        ],
      },
      {
        id: "2-dollars",
        name: "2 Dollars",
        started: 1988,
        ended: 2026,
        designs: [
          design(
            "Aboriginal elder / HH designs",
            "2010-2026",
            2010,
            2026,
            ["C", "M", "P"],
            ["Edge finning"],
            ["Security groove issues", "Proof"],
            "Aluminum-bronze (thick)",
            "generic",
            false,
          ),
        ],
      },
    ],
  },
];

function stubTemplateKeyForNationId(id) {
  if (window.WORLD_STUB_TEMPLATE_OVERRIDE && window.WORLD_STUB_TEMPLATE_OVERRIDE[id]) {
    return window.WORLD_STUB_TEMPLATE_OVERRIDE[id];
  }
  if (typeof id === "string" && (id.startsWith("ancient-") || id.startsWith("historic-"))) return "universal";
  const EUR = new Set([
    "andorra",
    "austria",
    "belgium",
    "croatia",
    "cyprus",
    "estonia",
    "finland",
    "france",
    "germany",
    "greece",
    "ireland",
    "italy",
    "latvia",
    "lithuania",
    "luxembourg",
    "malta",
    "monaco",
    "montenegro",
    "netherlands",
    "portugal",
    "san-marino",
    "slovakia",
    "slovenia",
    "spain",
    "vatican",
  ]);
  const GBP = new Set(["united-kingdom"]);
  const CFA_WAEMU = new Set(["benin", "burkina-faso", "ivory-coast", "guinea-bissau", "mali", "niger", "senegal", "togo"]);
  const CFA_CEMAC = new Set(["cameroon", "central-african-rep", "chad", "congo-rep", "equatorial-guinea", "gabon"]);
  const USD_STYLE = new Set(["ecuador", "el-salvador", "panama", "palau", "liberia"]);
  const LATAM = new Set([
    "argentina",
    "bolivia",
    "brazil",
    "chile",
    "colombia",
    "costa-rica",
    "cuba",
    "dominican-rep",
    "guatemala",
    "guyana",
    "haiti",
    "honduras",
    "jamaica",
    "nicaragua",
    "paraguay",
    "peru",
    "suriname",
    "trinidad",
    "uruguay",
    "venezuela",
    "belize",
    "bahamas",
    "barbados",
  ]);
  const NORDIC = new Set(["denmark", "sweden", "norway"]);
  const CHF_ZONE = new Set(["switzerland", "liechtenstein"]);
  const ASIA_MAJOR = new Set([
    "china",
    "india",
    "indonesia",
    "south-korea",
    "thailand",
    "vietnam",
    "philippines",
    "malaysia",
    "singapore",
    "taiwan",
    "bangladesh",
    "nepal",
    "mongolia",
    "laos",
    "cambodia",
    "myanmar",
    "hong-kong",
    "macau",
    "north-korea",
    "bhutan",
    "brunei",
    "sri-lanka",
    "maldives",
  ]);
  const MENA = new Set([
    "algeria",
    "bahrain",
    "djibouti",
    "egypt",
    "eritrea",
    "ethiopia",
    "iran",
    "iraq",
    "israel",
    "jordan",
    "kuwait",
    "lebanon",
    "libya",
    "mauritania",
    "morocco",
    "oman",
    "qatar",
    "saudi-arabia",
    "somalia",
    "south-sudan",
    "sudan",
    "syria",
    "tunisia",
    "turkey",
    "uae",
    "yemen",
    "afghanistan",
  ]);
  const PACIFIC = new Set([
    "fiji",
    "kiribati",
    "palau",
    "samoa",
    "solomon-islands",
    "tonga",
    "tuvalu",
    "vanuatu",
    "papua-new-guinea",
  ]);
  if (EUR.has(id)) return "eur";
  if (GBP.has(id)) return "gbp";
  if (CFA_WAEMU.has(id) || CFA_CEMAC.has(id)) return "cfa";
  if (USD_STYLE.has(id)) return "usd_style";
  if (LATAM.has(id)) return "latam";
  if (NORDIC.has(id)) return "nordic";
  if (CHF_ZONE.has(id)) return "chf";
  if (ASIA_MAJOR.has(id)) return "asia";
  if (MENA.has(id)) return "mena";
  if (PACIFIC.has(id)) return "pacific";
  if (id === "russia" || id === "belarus") return "rub";
  return "universal";
}

let nationMintMarkRegistry = null;

function mergeAuthoritativeMintNames(reg) {
  reg.usa = {
    P: "Philadelphia",
    D: "Denver",
    S: "San Francisco",
    O: "New Orleans",
    CC: "Carson City",
    C: "Charlotte (gold)",
    W: "West Point",
  };
  reg.germany = {
    A: "Berlin",
    D: "Munich",
    F: "Stuttgart",
    G: "Karlsruhe",
    J: "Hamburg",
  };
  reg.australia = { C: "Canberra", M: "Melbourne", P: "Perth" };
  reg.mexico = {
    Mo: "Mexico City",
    C: "Culiacán (historic)",
    P: "Philadelphia (patterns / joint)",
    G: "Guadalajara (historic)",
    S: "San Luis Potosí (historic)",
    M: "Morelia (historic)",
  };
  reg.canada = {
    M: "Ottawa — Royal Canadian Mint",
    S: "Winnipeg / specimen & proof",
    W: "Winnipeg tooling",
    B: "Birmingham (historic contract striking)",
    H: "Heaton (historic)",
  };
  reg.japan = {
    M: "Japan Mint (primary sites)",
    S: "Saitama / Osaka branch striking",
    H: "Hiroshima tooling (era-dependent)",
  };
  reg.russia = {
    M: "Moscow Mint",
    S: "Saint Petersburg Mint",
    L: "Leningrad (historic mark)",
    Y: "Yekaterinburg",
    E: "Ekaterinburg tooling",
  };
  reg.belarus = {
    M: "Minsk Money Mint",
    S: "Special collector striking",
    L: "Leningrad-style tooling (historic)",
  };
}

function getNationMintMarkRegistry() {
  if (nationMintMarkRegistry) return nationMintMarkRegistry;
  nationMintMarkRegistry = {};
  const tpl = window.WORLD_MINT_BY_TEMPLATE || {};
  const fillFromProfile = (id, nationName, templateKey) => {
    const profile = tpl[templateKey] || tpl.universal;
    if (!profile?.marks?.length) return;
    nationMintMarkRegistry[id] = {};
    const displayName = localizedGeoDisplayName(id, nationName);
    for (const m of profile.marks) {
      nationMintMarkRegistry[id][m] = formatMintFacilityFromTemplate(templateKey, displayName, m);
    }
  };

  const rows = Array.isArray(window.WORLD_CURRENCY_TERRITORIES) ? window.WORLD_CURRENCY_TERRITORIES : [];
  for (const t of rows) {
    if (!t?.id) continue;
    fillFromProfile(t.id, t.name, stubTemplateKeyForNationId(t.id));
  }
  for (const n of COIN_NATIONS_DETAILED) {
    if (nationMintMarkRegistry[n.id]) continue;
    fillFromProfile(n.id, n.name, stubTemplateKeyForNationId(n.id));
  }
  mergeAuthoritativeMintNames(nationMintMarkRegistry);
  for (const n of allAncientHistoricCivilizationsRaw()) {
    if (n?.id && n.mintMap && Object.keys(n.mintMap).length) {
      nationMintMarkRegistry[n.id] = { ...n.mintMap };
    }
  }
  return nationMintMarkRegistry;
}

/** One-line label for the main striking facility (map tooltip / list). */
function getPrincipalMintCaption(nationId) {
  const reg = getNationMintMarkRegistry();
  const marks = reg[nationId];
  if (!marks) return "";
  if (marks.M) return marks.M;
  if (marks.P) return marks.P;
  const keys = Object.keys(marks).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }),
  );
  return keys.length ? marks[keys[0]] : "";
}

/** Short currency string for map dots / list (WORLD_TERRITORY_CURRENCY_DOT_LABEL). */
function getTerritoryCurrencyDotLabel(nationId) {
  const o = window.WORLD_TERRITORY_CURRENCY_DOT_LABEL;
  if (!o || typeof o !== "object" || !nationId) return "";
  const v = o[nationId];
  return typeof v === "string" && v.trim() ? v.trim() : "";
}

/** Second line on map markers and nation list: currency if listed; else mint text on coins/mints. */
function getNationMapSecondaryLine(nationId, viewType) {
  const cur = getTerritoryCurrencyDotLabel(nationId);
  if (cur) return { labelKey: "mapCurrencyLineLabel", text: cur };
  if (viewType === "coins" || viewType === "mints") {
    const m = getPrincipalMintCaption(nationId);
    if (m && m.trim()) return { labelKey: "mapMintLineLabel", text: m.trim() };
  }
  return null;
}

/** Territory rows may omit activeFrom; use illustrative modern coinage starts from world-territory-currency-era.js. */
function resolvedTerritoryActiveFromById(id) {
  const era = window.WORLD_TERRITORY_CURRENCY_ACTIVE_FROM;
  if (id && era && typeof era[id] === "number") return era[id];
  return 1850;
}

function resolvedTerritoryActiveFrom(t) {
  if (t && typeof t.activeFrom === "number") return t.activeFrom;
  return resolvedTerritoryActiveFromById(t?.id);
}

function buildMintsNationsFromRegistry() {
  const reg = getNationMintMarkRegistry();
  const seen = new Set();
  const out = [];
  const pushNation = (id, name, activeFrom, activeTo = 2026) => {
    if (seen.has(id)) return;
    seen.add(id);
    const marksObj = reg[id] || { M: `${name} — Principal mint` };
    const af = typeof activeFrom === "number" ? activeFrom : resolvedTerritoryActiveFromById(id);
    const at = typeof activeTo === "number" ? activeTo : 2026;
    const ancientWindow = at < 500 || String(id).startsWith("historic-");
    const dStart = ancientWindow ? Math.max(af, at - 20) : 2010;
    const dEnd = ancientWindow ? at : 2026;
    const dLabel = ancientWindow ? `${formatEraYear(dStart)}–${formatEraYear(dEnd)}` : "2010-2026";
    const items = Object.keys(marksObj).map((mark) => ({
      id: `mint-${id}-${mark}`,
      name: marksObj[mark],
      started: af,
      ended: at,
      designs: [
        design(
          `${mark} — striking program`,
          dLabel,
          dStart,
          dEnd,
          [mark],
          ancientWindow
            ? ["Hand-guided die alignment", "Flan casting / shearing variability"]
            : ["Die maintenance cycles", "Planchet handling notes"],
          ancientWindow ? ["Hammered flan", "Batch anneal variance"] : ["Business strike", "Proof"],
          ancientWindow ? "Hammered or punch-struck (illustrative)" : "Mixed (illustrative)",
          "generic",
          false,
        ),
      ],
    }));
    out.push({
      id,
      name,
      activeFrom: af,
      activeTo: at,
      items,
    });
  };
  for (const t of window.WORLD_CURRENCY_TERRITORIES || []) {
    if (t?.id)
      pushNation(t.id, localizedGeoDisplayName(t.id, t.name), resolvedTerritoryActiveFrom(t), 2026);
  }
  for (const n of COIN_NATIONS_DETAILED) {
    pushNation(n.id, localizedGeoDisplayName(n.id, n.name), n.activeFrom, n.activeTo);
  }
  for (const n of allAncientHistoricCivilizationsRaw()) {
    if (n?.id) {
      const disp =
        window.WORLD_COINS_ANCIENT_I18N?.[state.lang]?.[n.id]?.name ??
        window.WORLD_COINS_ANCIENT_I18N?.en?.[n.id]?.name ??
        n.name;
      pushNation(n.id, disp, n.activeFrom, n.activeTo);
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

function buildStubNationItemsFromTemplate(templateKey, nationId, nationActiveFrom = 1850) {
  const tpl = window.WORLD_STUB_TEMPLATES && window.WORLD_STUB_TEMPLATES[templateKey];
  const endY = 2026;
  const startY = Math.max(nationActiveFrom, endY - 14);
  const yLabel = `${startY}-${endY}`;
  const profile = window.WORLD_MINT_BY_TEMPLATE?.[templateKey] || window.WORLD_MINT_BY_TEMPLATE?.universal;
  const mintsArr = profile?.marks?.length ? profile.marks : ["M", "S"];

  if (!tpl || !tpl.length) {
    return [
      {
        id: `${nationId}-overview`,
        name: t("stubOverviewItemName"),
        started: startY,
        ended: endY,
        designs: [
          design(
            t("stubOverviewDesignNational"),
            yLabel,
            startY,
            endY,
            mintsArr,
            [t("stubOverviewErrCatalogue")],
            [t("stubOverviewVarBusiness"), t("stubOverviewVarProof")],
            t("stubOverviewCompMixed"),
            "generic",
            false,
          ),
        ],
      },
    ];
  }
  return tpl.map((row, idx) => ({
    id: `${nationId}-circ-${idx}`,
    name: row.label,
    started: startY,
    ended: endY,
    designs: row.designs.map((d) =>
      design(d.name, yLabel, startY, endY, mintsArr, d.errors, d.varieties, d.composition, "generic", false),
    ),
  }));
}

function stubCoinTerritory(t) {
  const templateKey = stubTemplateKeyForNationId(t.id);
  const af = resolvedTerritoryActiveFrom(t);
  const items = buildStubNationItemsFromTemplate(templateKey, t.id, af);
  return {
    id: t.id,
    name: localizedGeoDisplayName(t.id, t.name),
    activeFrom: af,
    activeTo: 2026,
    items,
  };
}

function buildCoinNationsList() {
  const ancient = hydrateAncientCivilizations();
  const base = [...COIN_NATIONS_DETAILED, ...ancient];
  const ids = new Set(base.map((n) => n.id));
  const rows = Array.isArray(window.WORLD_CURRENCY_TERRITORIES) ? window.WORLD_CURRENCY_TERRITORIES : [];
  const extra = rows.filter((r) => r && r.id && !ids.has(r.id)).map(stubCoinTerritory);
  return [...base, ...extra].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

const BILLS_NATIONS_DETAILED = [
  {
    id: "uk",
    name: "United Kingdom",
    activeFrom: 1694,
    activeTo: 2026,
    items: [
      {
        id: "five-pounds",
        name: "Five Pounds",
        started: 1793,
        ended: 2026,
        designs: [
          {
            name: "Paper Era Series",
            years: "1793-2016",
            errors: ["Serial offset prints"],
            varieties: ["Chief Cashier signature varieties"],
          },
          {
            name: "Polymer Churchill",
            years: "2016-2026",
            errors: ["Foil registration shifts"],
            varieties: ["Prefix blocks by printing works"],
          },
        ],
      },
    ],
  },
  {
    id: "switzerland",
    name: "Switzerland",
    activeFrom: 1907,
    activeTo: 2026,
    items: [
      {
        id: "ten-franc",
        name: "Ten Francs",
        started: 1911,
        ended: 2026,
        designs: [
          {
            name: "8th Series",
            years: "1995-2016",
            errors: ["Cutting misalignment known examples"],
            varieties: ["Language layout varieties"],
          },
          {
            name: "9th Series",
            years: "2017-2026",
            errors: ["Color shift minor misprints"],
            varieties: ["Security thread placement range"],
          },
        ],
      },
    ],
  },
];

function buildStubBillNationItems(nationId, nationActiveFrom) {
  const endY = 2026;
  const startY = Math.max(nationActiveFrom, endY - 14);
  const yLabel = `${startY}-${endY}`;
  return [
    {
      id: `${nationId}-bills-overview`,
      name: t("billStubOverviewItemName"),
      started: startY,
      ended: endY,
      designs: [
        design(
          t("billStubOverviewDesign"),
          yLabel,
          startY,
          endY,
          [],
          [t("billStubOverviewErr")],
          [t("billStubOverviewVar1"), t("billStubOverviewVar2")],
          t("billStubOverviewComp"),
          "generic",
          false,
        ),
      ],
    },
  ];
}

function stubBillTerritory(t) {
  const af = resolvedTerritoryActiveFrom(t);
  return {
    id: t.id,
    name: localizedGeoDisplayName(t.id, t.name),
    activeFrom: af,
    activeTo: 2026,
    items: buildStubBillNationItems(t.id, af),
  };
}

/** Coin-only detailed nations (usa, canada, …) are absent from WORLD_CURRENCY_TERRITORIES; add matching bill stubs. */
function stubBillFromCoinNationDetailed(n) {
  if (!n?.id) return null;
  const af =
    typeof n.activeFrom === "number" ? n.activeFrom : resolvedTerritoryActiveFromById(n.id);
  const at = typeof n.activeTo === "number" ? n.activeTo : 2026;
  return {
    id: n.id,
    name: localizedGeoDisplayName(n.id, n.name),
    activeFrom: af,
    activeTo: at,
    items: buildStubBillNationItems(n.id, af),
  };
}

function buildBillsNationsList() {
  const base = BILLS_NATIONS_DETAILED.map((n) => ({
    ...n,
    name: localizedGeoDisplayName(n.id, n.name),
  }));
  const ids = new Set(base.map((n) => n.id));
  const rows = Array.isArray(window.WORLD_CURRENCY_TERRITORIES) ? window.WORLD_CURRENCY_TERRITORIES : [];
  const fromTerritories = rows
    .filter(
      (r) =>
        r &&
        r.id &&
        !ids.has(r.id) &&
        !(r.id === "united-kingdom" && ids.has("uk")),
    )
    .map(stubBillTerritory);
  const territoryIds = new Set(fromTerritories.map((n) => n.id));
  const fromCoinDetailed = COIN_NATIONS_DETAILED.map(stubBillFromCoinNationDetailed).filter(
    (n) => n && !ids.has(n.id) && !territoryIds.has(n.id),
  );
  const histIds = new Set([...base, ...fromTerritories, ...fromCoinDetailed].map((n) => n.id));
  const fromHistoricModern = (window.HISTORIC_MODERN_POLITIES_RAW || [])
    .filter((h) => h && h.id && !histIds.has(h.id))
    .map((h) => ({
      id: h.id,
      name:
        window.WORLD_COINS_ANCIENT_I18N?.[state.lang]?.[h.id]?.name ??
        window.WORLD_COINS_ANCIENT_I18N?.en?.[h.id]?.name ??
        h.name,
      activeFrom: h.activeFrom,
      activeTo: h.activeTo,
      items: buildStubBillNationItems(h.id, h.activeFrom),
    }));
  return [...base, ...fromTerritories, ...fromCoinDetailed, ...fromHistoricModern].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
}

let DATA = {
  coins: {
    label: "Coins",
    nations: buildCoinNationsList(),
  },
  bills: {
    label: "Bills",
    nations: buildBillsNationsList(),
  },
  mints: {
    label: "Mints",
    nations: buildMintsNationsFromRegistry(),
  },
};

function rebuildLocalizedCoinData() {
  nationMintMarkRegistry = null;
  hydratedAncientsCache = null;
  DATA.coins.nations = buildCoinNationsList();
  DATA.bills.nations = buildBillsNationsList();
  DATA.mints.nations = buildMintsNationsFromRegistry();
}

/** Centers for markers not supplied in world-territories-data (WGS84). */
const NATION_POSITIONS_CORE = {
  usa: { lat: 39.8, lng: -98.6 },
  canada: { lat: 56.1, lng: -106.3 },
  japan: { lat: 36.2, lng: 138.3 },
  uk: { lat: 54.0, lng: -2.5 },
  switzerland: { lat: 46.8, lng: 8.2 },
  austria: { lat: 47.5, lng: 14.5 },
  france: { lat: 46.5, lng: 2.2 },
  mexico: { lat: 23.6, lng: -102.5 },
  germany: { lat: 51.2, lng: 10.5 },
  australia: { lat: -25.3, lng: 133.8 },
};

function buildNationPositions() {
  const out = { ...NATION_POSITIONS_CORE };
  const rows = Array.isArray(window.WORLD_CURRENCY_TERRITORIES) ? window.WORLD_CURRENCY_TERRITORIES : [];
  rows.forEach((t) => {
    if (t && t.id && typeof t.lat === "number" && typeof t.lng === "number") {
      out[t.id] = { lat: t.lat, lng: t.lng };
    }
  });
  allAncientHistoricCivilizationsRaw().forEach((n) => {
    if (n?.id && typeof n.lat === "number" && typeof n.lng === "number") {
      out[n.id] = { lat: n.lat, lng: n.lng };
    }
  });
  return out;
}

const NATION_POSITIONS = buildNationPositions();

/** Maps U.S. denomination ids to `from_page` keys in `sources-catalog.json` (Wikipedia article harvest). */
const US_ITEM_WIKI_FROM_PAGE = {
  "half-cent": "Half_cent_(United_States_coin)",
  cent: "Penny_(United_States_coin)",
  nickel: "Nickel_(United_States_coin)",
  dime: "Dime_(United_States_coin)",
  "half-dime": "Half_dime",
  quarter: "Quarter_(United_States_coin)",
  "half-dollar": "Half_dollar_(United_States_coin)",
  dollar: "Coins_of_the_United_States_dollar",
  "three-cent-silver": "Three-cent_piece",
  "three-cent-nickel": "Three-cent_piece",
  "two-cent": "Coins_of_the_United_States_dollar",
  "twenty-cent": "Coins_of_the_United_States_dollar",
  "gold-dollar": "Coins_of_the_United_States_dollar",
  "quarter-eagle": "Coins_of_the_United_States_dollar",
  "half-eagle": "Coins_of_the_United_States_dollar",
  eagle: "Coins_of_the_United_States_dollar",
  "double-eagle": "Coins_of_the_United_States_dollar",
  "trade-dollar": "Coins_of_the_United_States_dollar",
};

function wikiPageTitleFromSlug(slug) {
  return slug.replace(/_/g, " ");
}

function collectMintMarksForNation(nation) {
  const marks = new Set();
  for (const item of nation.items || []) {
    for (const d of item.designs || []) {
      if (d.coinRows && Array.isArray(d.coinRows)) {
        for (const row of d.coinRows) {
          const m = row.mintMark;
          if (m && m !== "n/a" && m !== "-" && m !== "—") marks.add(m);
        }
      }
    }
  }
  const reg = getNationMintMarkRegistry();
  if (nation?.id && reg[nation.id]) {
    Object.keys(reg[nation.id]).forEach((m) => marks.add(m));
  }
  return [...marks].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }));
}

function populateMintSelect(selectEl, marks) {
  selectEl.innerHTML = "";
  const allOpt = document.createElement("option");
  allOpt.value = "all";
  allOpt.textContent = t("allMints");
  selectEl.appendChild(allOpt);
  marks.forEach((m) => {
    const o = document.createElement("option");
    o.value = m;
    o.textContent = m;
    selectEl.appendChild(o);
  });
  if (state.mintFilter !== "all" && !marks.includes(state.mintFilter)) {
    state.mintFilter = "all";
  }
  selectEl.value = state.mintFilter;
}

function catalogEntriesForUSDenomination(itemId) {
  if (!SOURCE_CATALOG.length) return [];
  const fromPage = US_ITEM_WIKI_FROM_PAGE[itemId] || "Coins_of_the_United_States_dollar";
  return SOURCE_CATALOG.filter((e) => e.from_page === fromPage);
}

function sortCatalogEntries(entries) {
  return [...entries].sort((a, b) => {
    const ga = /^government/i.test(a.source || "") ? 0 : 1;
    const gb = /^government/i.test(b.source || "") ? 0 : 1;
    if (ga !== gb) return ga - gb;
    return (a.url || "").localeCompare(b.url || "");
  });
}

function appendCatalogSourceItem(ul, entry) {
  const li = document.createElement("li");
  li.className = "catalog-source-item";
  const tag = document.createElement("span");
  tag.className = "source-type-tag";
  tag.textContent = entry.source || "Source";
  const link = document.createElement("a");
  link.href = entry.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = (entry.url || "").replace(/^https?:\/\//i, "");
  li.appendChild(tag);
  li.appendChild(document.createTextNode(" "));
  li.appendChild(link);
  ul.appendChild(li);
}

const DENOMINATION_FACTS = {
  "half-cent": [
    "Half cent was minted 1793-1857 and struck at Philadelphia with no mint mark.",
    "Half cents were discontinued by the Coinage Act of 1857.",
    "Composition: copper.",
  ],
  cent: [
    "Large cent era ran 1793-1857; modern small cents began with Flying Eagle in 1856-1858.",
    "Indian cent 1859-1909, Lincoln cent began in 1909 and continues in multiple reverse types.",
    "Modern circulating cent composition is copper-plated zinc.",
    "Circulating-design mintages for many U.S. types come from us-mintage-catalog.js (generated from the site master reference markdown). Lincoln proof annual totals remain on the separate proof design row.",
    'From Coins → United States, open “U.S. coins master reference” for the compiled half-cent–dollar article (mintages, varieties, hoard notes, appendices)—same Coins section as this page, not the games.',
  ],
  "two-cent": [
    "Two-cent piece was minted 1864-1873.",
    "It is the first U.S. coin to carry 'In God We Trust'.",
    "Composition was bronze/copper alloy.",
  ],
  "three-cent-silver": [
    "Three-cent silver (trime) was minted 1851-1873.",
    "This denomination began in silver and later overlapped with 3-cent nickel issues.",
  ],
  "three-cent-nickel": [
    "Three-cent nickel was minted 1865-1889.",
    "It helped replace small denomination paper fractional currency after the Civil War.",
  ],
  "half-dime": [
    "Half dime circulated from 1794-1873 (preceded by 1792 half disme pattern/early issue context).",
    "The denomination was replaced by the copper-nickel 5-cent nickel era.",
  ],
  nickel: [
    "Shield nickel 1866-1883, Liberty 1883-1913, Buffalo 1913-1938, Jefferson 1938-present.",
    "Wartime nickels (1942-1945 special issues) used silver alloy.",
  ],
  dime: [
    "Roosevelt dime began in 1946.",
    "Dimes were 90% silver through 1964; clad composition began after Coinage Act changes.",
  ],
  "twenty-cent": [
    "Twenty-cent piece circulated only 1875-1878.",
    "Its short life was partly due to confusion with the quarter in commerce.",
  ],
  quarter: [
    "Washington quarter began in 1932 and continued through multiple program reverses.",
    "Quarters were 90% silver through 1964, then clad in circulation.",
  ],
  "half-dollar": [
    "Kennedy half dollar began in 1964.",
    "Half dollars were 90% silver through 1964, 40% silver 1965-1970, then clad for circulation.",
  ],
  dollar: [
    "Major classic silver-dollar eras include Morgan (1878-1921) and Peace (1921-1935).",
    "Modern small dollars include Eisenhower, SBA, Sacagawea/Native American, and other programs.",
  ],
  "gold-dollar": [
    "U.S. gold dollars were struck 1849-1889 in $1 face value at Philadelphia, Charlotte, Dahlonega, New Orleans, and San Francisco.",
    "Types include Liberty Head, small Indian Princess head, and large Indian Princess head.",
  ],
  "quarter-eagle": [
    "The $2.50 quarter eagle circulated from 1796 into the early 20th century with capped bust, coronet, and Indian head designs.",
    "Classic U.S. gold fineness shifted from ~91.67% to 90% gold with weight law changes.",
  ],
  "half-eagle": [
    "The $5 half eagle was a workhorse gold denomination from 1795 through the early 20th century.",
    "Many issues carry mint marks from Charlotte, Dahlonega, Carson City, and other branch mints.",
  ],
  eagle: [
    "The $10 eagle (and later Indian Head eagle) anchored the classic U.S. gold system alongside half and double eagles.",
    "High-relief 1907 Saint-Gaudens pieces are among the most collected U.S. gold types.",
  ],
  "double-eagle": [
    "The $20 double eagle ran from Liberty Head through Saint-Gaudens; 1933 issues are famous rarities.",
    "Carson City and San Francisco issues often trade at premiums in collector markets.",
  ],
  "trade-dollar": [
    "Trade dollars (1873-1885) were struck for commerce with Asia and later saw domestic circulation controversies.",
    "Philadelphia, San Francisco, and Carson City struck these 90% silver coins.",
  ],
};

const FACT_SOURCES = [
  "U.S. Mint - History of U.S. Circulating Coins",
  "U.S. Mint - Coin Specifications",
  "PCGS CoinFacts denomination category pages",
  "Coins of the United States dollar (cross-reference)",
];

let SOURCE_CATALOG = [];

const app = document.getElementById("app");

/** Leaflet map instance when the map view is open; removed before other views render. */
let worldMapLeaflet = null;

function destroyWorldMap() {
  if (worldMapLeaflet) {
    worldMapLeaflet.remove();
    worldMapLeaflet = null;
  }
}

function updateChrome() {
  const h = document.getElementById("chrome-title");
  const p = document.getElementById("chrome-subtitle");
  if (h) h.textContent = t("chromeTitle");
  if (p) p.textContent = t("chromeSubtitle");
  document.title = t("chromeTitle");
  const langAttr = state.lang === "zh" ? "zh-Hans" : state.lang === "no" ? "nb" : state.lang;
  document.documentElement.lang = langAttr;
}

const byId = (id) => document.getElementById(id);

function getCurrentTypeData() {
  return DATA[state.type];
}

/** True if the nation’s coin items include the given precious metal (U.S. denom ids + design composition text). */
function nationMatchesCoinMetal(nation, metal) {
  if (metal !== "gold" && metal !== "silver") return true;
  const usGoldDenom = /^(?:gold-dollar|quarter-eagle|half-eagle|double-eagle|eagle)$/;
  const usSilverDenom = /^(?:three-cent-silver|half-dime|dime|twenty-cent|quarter|half-dollar|dollar|trade-dollar|nickel)$/;
  for (const it of nation.items || []) {
    const id = it.id || "";
    if (metal === "gold" && usGoldDenom.test(id)) return true;
    if (metal === "silver" && usSilverDenom.test(id)) return true;
    for (const d of it.designs || []) {
      const raw = d.composition;
      if (raw == null || typeof raw !== "string") continue;
      if (metal === "gold") {
        if (/nordic\s+gold/i.test(raw)) continue;
        if (/\b(?:[0-9.]+\s*%\s*gold|electrum)\b/i.test(raw)) return true;
        if (/\bgold\b/i.test(raw)) return true;
      }
      if (metal === "silver" && /\b(?:[0-9.]+\s*%\s*silver|\bsilver\b|argent|billon)\b/i.test(raw)) return true;
    }
  }
  return false;
}

function getCurrentNation() {
  const typeData = getCurrentTypeData();
  return typeData.nations.find((n) => n.id === state.nationId);
}

function getCurrentItem() {
  const nation = getCurrentNation();
  return nation.items.find((item) => item.id === state.itemId);
}

function cloneTemplate(id) {
  const el = byId(id);
  if (!el?.content) {
    console.error(`World Coins: missing <template id="${id}"> in index.html`);
    const fallback = document.createElement("div");
    fallback.className = "panel";
    fallback.setAttribute("role", "alert");
    fallback.textContent = "A page template is missing. Refresh after updating the site, or use the local server from README (not a raw file:// open).";
    return fallback;
  }
  return el.content.cloneNode(true);
}

function render() {
  teardownCoinDetailModalListeners();
  destroyWorldMap();
  app.innerHTML = "";
  document.body.classList.toggle("is-home", state.view === "home");
  updateChrome();
  if (state.view === "home") return renderHome();
  if (state.view === "credits") return renderCredits();
  if (state.view === "games") return renderGames();
  if (state.view === "map") return renderMap();
  if (state.view === "usCoinsMaster") return renderUsCoinsMaster();
  if (state.view === "nation") return renderNation();
  if (state.view === "detail") return renderDetail();
  state.view = "home";
  return renderHome();
}

function renderHome() {
  const content = cloneTemplate("home-template");
  const homePrompt = content.querySelector("#home-prompt");
  if (homePrompt) homePrompt.textContent = t("homePrompt");

  content.querySelectorAll("button[data-type]").forEach((button) => {
    const type = button.dataset.type;
    if (type === "coins") button.textContent = t("btnCoins");
    if (type === "bills") button.textContent = t("btnBills");
    if (type === "mints") button.textContent = t("btnMints");
    button.addEventListener("click", () => {
      state.type = type;
      state.coinMetalFilter = null;
      state.view = "map";
      state.mapNationQuery = "";
      const years = DATA[state.type].nations.flatMap((n) => [n.activeFrom, n.activeTo]);
      state.year = Math.max(...years);
      render();
    });
  });
  content.querySelectorAll("button[data-coin-metal]").forEach((button) => {
    const metal = button.dataset.coinMetal;
    if (metal === "gold") button.textContent = t("btnGold");
    if (metal === "silver") button.textContent = t("btnSilver");
    button.addEventListener("click", () => {
      state.type = "coins";
      state.coinMetalFilter = metal;
      state.view = "map";
      state.mapNationQuery = "";
      const years = DATA.coins.nations.flatMap((n) => [n.activeFrom, n.activeTo]);
      state.year = Math.max(...years);
      render();
    });
  });
  const creditsFoot = content.querySelector("#open-credits-foot");
  if (creditsFoot) {
    creditsFoot.textContent = t("btnCredits");
    creditsFoot.setAttribute("aria-label", t("creditsTitle"));
    creditsFoot.addEventListener("click", () => {
      state.view = "credits";
      render();
    });
  }
  const gamesBtn = content.querySelector("#open-games");
  if (gamesBtn) {
    gamesBtn.textContent = t("btnPlayGames");
    gamesBtn.setAttribute("aria-label", t("btnPlayGames"));
    gamesBtn.addEventListener("click", () => {
      state.view = "games";
      render();
    });
  }
  app.appendChild(content);
}

function renderCredits() {
  const content = cloneTemplate("credits-template");
  const title = content.querySelector("#credits-panel-title");
  const intro = content.querySelector("#credits-intro");
  const back = content.querySelector("#back-from-credits");
  if (title) title.textContent = t("creditsTitle");
  if (intro) intro.textContent = t("creditsIntro");
  if (back) {
    back.textContent = t("back");
    back.addEventListener("click", () => {
      state.view = "home";
      render();
    });
  }
  app.appendChild(content);
}

/** Multiple-choice rounds for the Games page (English prompts; UI chrome is translated). */
const COIN_QUIZ_QUESTIONS = [
  {
    q: "Which symbol is the usual ISO-style code for the Japanese yen?",
    options: ["¥ (yen)", "€ (euro)", "£ (pound sterling)", "₩ (won)"],
    correct: 0,
  },
  {
    q: 'In classic U.S. gold coin vocabulary, the $10 denomination was commonly called an:',
    options: ["eagle", "double eagle", "half eagle", "quarter eagle"],
    correct: 0,
  },
  {
    q: "Today’s U.S. five-cent piece is called a “nickel” mainly because:",
    options: [
      "Modern issues are a copper–nickel alloy (cupronickel)",
      "It has always been pure nickel metal",
      "It contains five grains of silver",
      "It replaced the five-cent bill",
    ],
    correct: 0,
  },
  {
    q: "Which circulating euro coin is typically bi-metallic (two-tone ring and core)?",
    options: ["2 euro", "1 euro", "50 cent", "20 cent"],
    correct: 0,
  },
  {
    q: "The “loonie” ($1 coin with a loon) is issued by:",
    options: ["Canada", "United States", "Australia", "United Kingdom"],
    correct: 0,
  },
  {
    q: "A widely studied silver coin of the Roman Republic was the:",
    options: ["denarius", "daric", "shekel of Tyre", "stater"],
    correct: 0,
  },
  {
    q: "Swiss circulating currency is denominated in:",
    options: ["Swiss franc", "euro", "Swiss mark", "Swiss lira"],
    correct: 0,
  },
  {
    q: "Which country here uses a currency literally named “krone” or “kroner” today?",
    options: ["Norway (Norwegian krone)", "Germany", "France", "Spain"],
    correct: 0,
  },
  {
    q: "Proof coins in modern minting usually mean they were:",
    options: [
      "Struck with polished dies and specially prepared blanks",
      "Struck only before 1965",
      "Punched by hand from sheet metal",
      "Never intended for collectors",
    ],
    correct: 0,
  },
  {
    q: "Reeded (grooved) edges on precious-metal coins helped deter:",
    options: [
      "Clipping metal from the rim without detection",
      "Coins rolling off tables",
      "Counterfeits made of plastic",
      "Machine sorting errors",
    ],
    correct: 0,
  },
  {
    q: 'Canada’s $2 coin is nicknamed the:',
    options: ["toonie (two loonie)", "doubloon", "twonie nickel", "polar"],
    correct: 0,
  },
  {
    q: "The cupronickel British 50 pence piece is famous for its outline:",
    options: ["seven-sided (heptagonal)", "perfect circle only", "square with rounded corners", "12-sided only"],
    correct: 0,
  },
];

function shuffleCoinQuizOrder(length) {
  const idx = Array.from({ length }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i -= 1) {
    const j = (Math.random() * (i + 1)) | 0;
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

function shuffleCoinQuizChoices(options, correctIndex) {
  const tagged = options.map((text, i) => ({ text, correct: i === correctIndex }));
  for (let i = tagged.length - 1; i > 0; i -= 1) {
    const j = (Math.random() * (i + 1)) | 0;
    [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
  }
  return tagged;
}

const ROLL_HUNT_DENOMS = {
  penny: { rollSize: 50 },
  nickel: { rollSize: 40 },
  dime: { rollSize: 50 },
  quarter: { rollSize: 40 },
  halfdollar: { rollSize: 20 },
};

/** USD retail-style roll prices (cents). Face-value style: penny 50¢, nickel $2, dime $5, quarter $10, half-dollar $10. */
const ROLL_PRICE_CENTS = {
  penny: 50,
  nickel: 200,
  dime: 500,
  quarter: 1000,
  halfdollar: 1000,
};

/** Cheapest roll (penny); if wallet is below this and you're not in a roll, you can't play. */
const ROLL_CHEAPEST_PRICE_CENTS = Math.min(...Object.values(ROLL_PRICE_CENTS));

function formatUsdFromCents(cents) {
  const n = Math.round(Number(cents) || 0);
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n / 100);
}

function faceValueCents(coin) {
  const d = coin.denom;
  if (d === "penny") return 1;
  if (d === "nickel") return 5;
  if (d === "dime") return 10;
  if (d === "quarter") return 25;
  if (d === "halfdollar") return 50;
  return 0;
}

/** Full collector estimate before modern bulk caps (1961+ common strikes). */
function estimateAuctionCentsForCoinUncapped(coin) {
  const fv = faceValueCents(coin);
  const y = Number(coin.year);
  const year = Number.isFinite(y) ? y : 2000;
  const age = Math.max(0, 2026 - year);
  let premium = Math.min(2200, Math.round((age * age) / 100));

  if (coin.isProof) premium += 3200 + fv * 35;

  const oc = Number(coin.offCenterPercent);
  if (Number.isFinite(oc) && oc > 0) {
    if (oc >= 50) premium += 14500;
    else if (oc >= 20) premium += 5600;
    else if (oc >= 5) premium += 1500;
    else premium += 320;
  }

  const tagPrem = {
    proof: 950,
    wheat: 420,
    steel: 880,
    silver: 520 + fv * 14,
    old_nickel: 560,
    memorial_cu: 70,
    zinc_era: 28,
    bicent_2009: 140,
    shield_cent: 38,
  };
  for (const tag of coin.highlights || []) premium += tagPrem[tag] ?? 0;

  const total = fv + premium;
  return Math.min(total, fv + 42000);
}

/** Stable 2–5 cent premium for 100M–400M mintage band (same coin → same value). */
function modernBulkSmallPremiumCents(coin) {
  let h = Number(coin.year) | 0;
  for (const ch of String(coin.mint || "")) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  const d =
    coin.denom === "penny" ? 1 : coin.denom === "nickel" ? 2 : coin.denom === "dime" ? 3 : coin.denom === "quarter" ? 4 : 0;
  return 2 + (((h + d) >>> 0) % 4);
}

/** Old = year ≤1960. Bypass modern junk pricing for errors, proofs, off-center, 2009 bicentennial pulls. */
function coinBypassesModernBulkRules(coin) {
  if (!coin) return false;
  const y = Number(coin.year);
  if (Number.isFinite(y) && y <= 1960) return true;
  if (y === 2009) return true;
  if (coin.isProof) return true;
  const oc = Number(coin.offCenterPercent);
  if (Number.isFinite(oc) && oc > 0) return true;
  const h = coin.highlights || [];
  if (h.includes("off_center")) return true;
  if (h.includes("proof")) return true;
  return false;
}

/**
 * 1961+ “bulk” strikes: no premium unless mintage &lt;100M (scarcer) or band 100–400M (+2–5¢ over face).
 * 400M+ or unknown mintage → face value only.
 */
function applyModernBulkAuctionCap(coin, fullTotalCents) {
  const fv = faceValueCents(coin);
  if (coinBypassesModernBulkRules(coin)) return fullTotalCents;

  const y = Number(coin.year);
  if (!Number.isFinite(y) || y <= 1960) return fullTotalCents;

  const m = coin.mintage;
  if (m == null || !Number.isFinite(m)) return fv;

  if (m >= 400_000_000) return fv;

  if (m >= 100_000_000) return fv + modernBulkSmallPremiumCents(coin);

  return fullTotalCents;
}

/** Fantasy auction resale (cents): proofs, varieties, errors, age — modern commons capped by mintage/year rules. */
function estimateAuctionCentsForCoin(coin) {
  const uncapped = estimateAuctionCentsForCoinUncapped(coin);
  return applyModernBulkAuctionCap(coin, uncapped);
}

/**
 * Mutually exclusive tiers (rarest first): 0.005% → 50–90%, 0.02% → 20–50%, 0.1% → 5–20%, 1% → 1–5% off-center.
 */
function maybeOffCenterStrike(coin) {
  if (!coin || typeof coin !== "object") return;
  const u = Math.random();
  let pct = null;
  if (u < 0.00005) pct = 50 + Math.random() * 40;
  else if (u < 0.00025) pct = 20 + Math.random() * 30;
  else if (u < 0.00125) pct = 5 + Math.random() * 15;
  else if (u < 0.01125) pct = 1 + Math.random() * 4;
  if (pct != null) {
    coin.offCenterPercent = Math.round(pct * 100) / 100;
    if (!coin.highlights) coin.highlights = [];
    if (!coin.highlights.includes("off_center")) coin.highlights.push("off_center");
  }
}

function coinKeepSellRecommendation(coin) {
  const fv = Math.max(1, faceValueCents(coin));
  const auc = estimateAuctionCentsForCoin(coin); // uses modern bulk caps
  const ratio = auc / fv;
  const oc = Number(coin.offCenterPercent);
  if (coin.isProof || (Number.isFinite(oc) && oc >= 12)) return "keep";
  const m = coin.mintage;
  if (m != null && Number.isFinite(m) && m < 3_000_000) return "keep";
  if (ratio >= 22) return "keep";
  if (ratio <= 6 && (!Number.isFinite(oc) || oc < 2)) return "sell";
  return ratio >= 13 ? "keep" : "sell";
}

/** One short line for notable coins; omit for “regular” circulation pulls. */
function collectibleCoinBlurb(coin) {
  const oc = Number(coin.offCenterPercent);
  if (Number.isFinite(oc) && oc > 0) return t("gamesRollBlurbOffCenter", { pct: oc.toFixed(1) });
  if (coin.isProof) return t("gamesRollBlurbProofShort");
  const m = coin.mintage;
  if (m != null && Number.isFinite(m) && m < 12_000_000) {
    return t("gamesRollBlurbRareMintageShort", { m: m.toLocaleString() });
  }
  const y = Number(coin.year);
  if (Number.isFinite(y) && y <= 1960) return t("gamesRollBlurbOldCoinShort", { year: y });
  return null;
}

function saveRollEconomy() {
  try {
    localStorage.setItem("worldCoinsRollWallet", String(state.rollWalletCents));
    localStorage.setItem("worldCoinsRollInventory", JSON.stringify(state.rollInventory));
    localStorage.setItem("worldCoinsRollMuseum", JSON.stringify(state.rollMuseum));
  } catch (_) {
    /* ignore */
  }
}

function rollInventoryUniqueId() {
  return `inv_${Date.now()}_${((Math.random() * 1e9) | 0)}`;
}

function computeRollSummaryBankCents(rollHunt) {
  if (!rollHunt?.summaryChoices?.length) return 0;
  let total = 0;
  rollHunt.coins.forEach((c, i) => {
    if (rollHunt.summaryChoices[i] === "bank") total += faceValueCents(c);
  });
  return total;
}

function paintRollSummaryGrid(gridEl, totalEl, rollHunt) {
  if (!gridEl || !totalEl || !rollHunt?.summaryChoices) return;
  gridEl.innerHTML = "";
  const { coins, summaryChoices } = rollHunt;
  coins.forEach((coin, i) => {
    const row = document.createElement("div");
    row.className = "games-roll-summary-row";
    const top = document.createElement("div");
    top.className = "games-roll-summary-top";
    const slug = document.createElement("span");
    slug.className = "games-roll-summary-slug";
    slug.textContent = formatRollCoinDateMintSlug(coin);
    const fv = document.createElement("span");
    fv.className = "games-roll-summary-fv";
    fv.textContent = formatUsdFromCents(faceValueCents(coin));
    const toggles = document.createElement("div");
    toggles.className = "games-roll-summary-toggles";
    const bKeep = document.createElement("button");
    bKeep.type = "button";
    bKeep.className = "games-roll-pick-keep";
    bKeep.textContent = t("gamesRollKeep");
    const bBank = document.createElement("button");
    bBank.type = "button";
    bBank.className = "games-roll-pick-bank";
    bBank.textContent = t("gamesRollBank");
    const sync = () => {
      const isKeep = summaryChoices[i] === "keep";
      bKeep.classList.toggle("is-selected", isKeep);
      bBank.classList.toggle("is-selected", !isKeep);
      totalEl.textContent = t("gamesRollSummaryBankTotal", {
        amount: formatUsdFromCents(computeRollSummaryBankCents(rollHunt)),
      });
    };
    bKeep.addEventListener("click", () => {
      summaryChoices[i] = "keep";
      sync();
    });
    bBank.addEventListener("click", () => {
      summaryChoices[i] = "bank";
      sync();
    });
    toggles.append(bKeep, bBank);
    top.append(slug, fv, toggles);

    const advice = document.createElement("div");
    advice.className = "games-roll-summary-advice";
    const rec = document.createElement("div");
    rec.className = "games-coin-rec";
    rec.textContent = t(coinKeepSellRecommendation(coin) === "keep" ? "gamesCoinRecKeep" : "gamesCoinRecSell");
    advice.appendChild(rec);
    const blurbText = collectibleCoinBlurb(coin);
    if (blurbText) {
      const bl = document.createElement("div");
      bl.className = "games-coin-blurb hint";
      bl.textContent = blurbText;
      advice.appendChild(bl);
    }

    row.append(top, advice);
    gridEl.appendChild(row);
    sync();
  });
}

function paintRollInventoryBody(bodyEl, opts = {}) {
  const onChanged = typeof opts.onChanged === "function" ? opts.onChanged : null;
  if (!bodyEl) return;
  bodyEl.innerHTML = "";
  if (!state.rollInventory.length) {
    const p = document.createElement("p");
    p.className = "games-inventory-empty";
    p.textContent = t("gamesInventoryEmpty");
    bodyEl.appendChild(p);
    return;
  }
  const tbl = document.createElement("table");
  tbl.className = "games-inventory-table";
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  for (const lab of [
    t("gamesInvColSlug"),
    t("gamesInvColType"),
    t("gamesInvColNote"),
    t("gamesInvColAuction"),
    t("gamesInvColAdvice"),
    t("gamesInvColAction"),
  ]) {
    const th = document.createElement("th");
    th.textContent = lab;
    hr.appendChild(th);
  }
  thead.appendChild(hr);
  const tb = document.createElement("tbody");
  for (let j = state.rollInventory.length - 1; j >= 0; j -= 1) {
    const item = state.rollInventory[j];
    const tr = document.createElement("tr");
    const slug = formatRollCoinDateMintSlug(item);
    const typ = rollHuntTypeLabel(item.denom, item);
    const note =
      item.highlights && item.highlights.length > 0
        ? item.highlights.map((h) => rollHuntTagLine(h, item)).join(" · ")
        : "—";
    const auction = formatUsdFromCents(estimateAuctionCentsForCoin(item));

    const tdSlug = document.createElement("td");
    tdSlug.textContent = slug;
    const tdTyp = document.createElement("td");
    tdTyp.textContent = typ;
    const tdNote = document.createElement("td");
    tdNote.className = "games-inv-note-cell";
    tdNote.textContent = note;
    const tdAuc = document.createElement("td");
    tdAuc.className = "games-inv-auction-cell";
    tdAuc.textContent = auction;
    const tdAdvice = document.createElement("td");
    tdAdvice.className = "games-inv-advice-cell";
    const rec = document.createElement("div");
    rec.className = "games-coin-rec";
    rec.textContent = t(coinKeepSellRecommendation(item) === "keep" ? "gamesCoinRecKeep" : "gamesCoinRecSell");
    tdAdvice.appendChild(rec);
    const blurbText = collectibleCoinBlurb(item);
    if (blurbText) {
      const bl = document.createElement("div");
      bl.className = "games-coin-blurb hint";
      bl.textContent = blurbText;
      tdAdvice.appendChild(bl);
    }
    const tdSell = document.createElement("td");
    const sellBtn = document.createElement("button");
    sellBtn.type = "button";
    sellBtn.className = "games-inv-sell-btn";
    sellBtn.textContent = t("gamesInvSell");
    sellBtn.addEventListener("click", () => {
      const id = item.id;
      const payout = estimateAuctionCentsForCoin(item);
      state.rollInventory = state.rollInventory.filter((x) => x.id !== id);
      state.rollWalletCents += payout;
      saveRollEconomy();
      if (onChanged) onChanged();
    });
    const museumBtn = document.createElement("button");
    museumBtn.type = "button";
    museumBtn.className = "games-inv-museum-btn";
    museumBtn.textContent = t("gamesInvMoveMuseum");
    museumBtn.addEventListener("click", () => {
      const id = item.id;
      state.rollInventory = state.rollInventory.filter((x) => x.id !== id);
      state.rollMuseum.push(item);
      saveRollEconomy();
      if (onChanged) onChanged();
    });
    tdSell.append(sellBtn, museumBtn);
    tr.append(tdSlug, tdTyp, tdNote, tdAuc, tdAdvice, tdSell);
    tb.appendChild(tr);
  }
  tbl.appendChild(thead);
  tbl.appendChild(tb);
  bodyEl.appendChild(tbl);
}


function paintRollMuseumBody(bodyEl, opts = {}) {
  const onChanged = typeof opts.onChanged === "function" ? opts.onChanged : null;
  if (!bodyEl) return;
  bodyEl.innerHTML = "";
  if (!state.rollMuseum.length) {
    const p = document.createElement("p");
    p.className = "games-inventory-empty";
    p.textContent = t("gamesMuseumEmpty");
    bodyEl.appendChild(p);
    return;
  }
  const tbl = document.createElement("table");
  tbl.className = "games-inventory-table";
  tbl.innerHTML = `<thead><tr><th>${t("gamesInvColSlug")}</th><th>${t("gamesInvColType")}</th><th>${t("gamesInvColNote")}</th><th>${t("gamesInvColAction")}</th></tr></thead>`;
  const tb = document.createElement("tbody");
  for (let j = state.rollMuseum.length - 1; j >= 0; j -= 1) {
    const item = state.rollMuseum[j];
    const tr = document.createElement("tr");
    const slug = formatRollCoinDateMintSlug(item);
    const typ = rollHuntTypeLabel(item.denom, item);
    const note =
      item.highlights && item.highlights.length > 0
        ? item.highlights.map((h) => rollHuntTagLine(h, item)).join(" · ")
        : "—";
    const td1 = document.createElement("td");
    td1.textContent = slug;
    const td2 = document.createElement("td");
    td2.textContent = typ;
    const td3 = document.createElement("td");
    td3.className = "games-inv-note-cell";
    td3.textContent = note;
    const td4 = document.createElement("td");
    const backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "games-inv-museum-btn";
    backBtn.textContent = t("gamesMuseumRemoveBtn");
    backBtn.addEventListener("click", () => {
      const id = item.id;
      state.rollMuseum = state.rollMuseum.filter((x) => x.id !== id);
      state.rollInventory.push(item);
      saveRollEconomy();
      if (onChanged) onChanged();
    });
    td4.appendChild(backBtn);
    tr.append(td1, td2, td3, td4);
    tb.appendChild(tr);
  }
  tbl.appendChild(tb);
  bodyEl.appendChild(tbl);
}

function rollHuntRandomMint() {
  const r = Math.random();
  if (r < 0.02) return "S";
  if (r < 0.52) return "P";
  return "D";
}

function rollHuntRandomYear(denom) {
  if (denom === "nickel") {
    if (Math.random() < 0.04) return 1939 + ((Math.random() * 26) | 0);
    return 1964 + ((Math.random() * 61) | 0);
  }
  if (denom === "dime") {
    if (Math.random() < 0.045) return 1946 + ((Math.random() * 20) | 0);
    return 1965 + ((Math.random() * 60) | 0);
  }
  if (denom === "quarter") {
    if (Math.random() < 0.04) return 1934 + ((Math.random() * 31) | 0);
    return 1999 + ((Math.random() * 27) | 0);
  }
  if (denom === "halfdollar") {
    if (Math.random() < 0.08) return 1964 + ((Math.random() * 7) | 0);
    return 1971 + ((Math.random() * 55) | 0);
  }
  return 2000;
}

function rollHuntBuildHighlights(denom, year) {
  const h = [];
  if (denom === "penny" && year < 1959) h.push("wheat");
  if (denom === "penny" && year === 1943) h.push("steel");
  if ((denom === "dime" || denom === "quarter") && year < 1965) h.push("silver");
  if (denom === "halfdollar" && year < 1971) h.push("silver");
  if (denom === "nickel" && year < 1960) h.push("old_nickel");
  return h;
}

/** Lincoln proof cents: year/mint weighted by published proof mintages when hit — rarity vs circulation mix is approximate. */
const ROLL_HUNT_PROOF_PENNY_ODDS = 25_000;

function pickWeightedProofPenny() {
  const rows = window.PROOF_PENNY_MINTAGE_ROWS;
  if (!rows?.length) return null;
  if (pickWeightedProofPenny._total == null) {
    let s = 0;
    for (const r of rows) s += r[2];
    pickWeightedProofPenny._total = s;
  }
  let rnd = Math.random() * pickWeightedProofPenny._total;
  for (const r of rows) {
    rnd -= r[2];
    if (rnd <= 0) return { year: r[0], mint: r[1], mintage: r[2] };
  }
  const last = rows[rows.length - 1];
  return { year: last[0], mint: last[1], mintage: last[2] };
}

function rollHuntBuildProofPennyHighlights(year) {
  const h = ["proof"];
  if (year < 1959) h.push("wheat");
  return h;
}

/** Generic weighted row pick: rows are [year, mint, weight]. */
function pickWeightedFromRows(rows) {
  if (!rows?.length) return null;
  let total = 0;
  for (const r of rows) total += r[2];
  if (total <= 0) return null;
  let rnd = Math.random() * total;
  for (const r of rows) {
    rnd -= r[2];
    if (rnd <= 0) return { year: r[0], mint: r[1], mintage: r[2] };
  }
  const last = rows[rows.length - 1];
  return { year: last[0], mint: last[1], mintage: last[2] };
}

function getWheatPennyRowsExcluding1943() {
  const rows = window.WHEAT_PENNY_MINTAGES_1916_1958;
  if (!rows?.length) return [];
  return rows.filter((r) => r[0] !== 1943);
}

function getWheatPennyRows1943Only() {
  const rows = window.WHEAT_PENNY_MINTAGES_1916_1958;
  if (!rows?.length) return [];
  return rows.filter((r) => r[0] === 1943);
}

/**
 * Lincoln cent “roll” simulation — only real circulation types for this denomination:
 * Wheat Ears (1909–1958), 1943 steel, Memorial copper (1959–1981), copper-plated zinc (1982–2008),
 * 2009 bicentennial reverses, shield reverse (2010+). Era weights are illustrative circulation mix.
 */
function pickPennyCirculationEra() {
  const wheatBand = 0.005 + Math.random() * 0.015;
  const w = {
    wheat1909: wheatBand,
    steel1943: 1 / 8_000,
    mem1959: 0.1,
    zinc1982: 0.57,
    y2009: 0.03,
    shield2010: 0.3,
  };
  let sum = 0;
  for (const k of Object.keys(w)) sum += w[k];
  let r = Math.random() * sum;
  if (r < w.wheat1909) return "wheat1909";
  r -= w.wheat1909;
  if (r < w.steel1943) return "steel1943";
  r -= w.steel1943;
  if (r < w.mem1959) return "mem1959";
  r -= w.mem1959;
  if (r < w.zinc1982) return "zinc1982";
  r -= w.zinc1982;
  if (r < w.y2009) return "y2009";
  return "shield2010";
}

function rollHuntPennyFallback1909to1915() {
  const year = 1909 + ((Math.random() * 7) | 0);
  return {
    year,
    mint: rollHuntRandomMint(),
    denom: "penny",
    highlights: ["wheat"],
    mintage: null,
    isProof: false,
    pennyVariant: undefined,
  };
}

function rollHuntGeneratePennyCoin() {
  if (Math.random() < 1 / ROLL_HUNT_PROOF_PENNY_ODDS) {
    const picked = pickWeightedProofPenny();
    if (picked) {
      return {
        year: picked.year,
        mint: picked.mint,
        denom: "penny",
        highlights: rollHuntBuildProofPennyHighlights(picked.year),
        mintage: picked.mintage,
        isProof: true,
        pennyVariant: undefined,
      };
    }
  }

  const era = pickPennyCirculationEra();

  if (era === "steel1943") {
    const rows43 = getWheatPennyRows1943Only();
    const picked = pickWeightedFromRows(rows43);
    if (picked) {
      return {
        year: picked.year,
        mint: picked.mint,
        denom: "penny",
        highlights: ["wheat", "steel"],
        mintage: picked.mintage,
        isProof: false,
        pennyVariant: undefined,
      };
    }
    return {
      year: 1943,
      mint: rollHuntRandomMint(),
      denom: "penny",
      highlights: ["wheat", "steel"],
      mintage: null,
      isProof: false,
      pennyVariant: undefined,
    };
  }

  if (era === "wheat1909") {
    const rowsNo43 = getWheatPennyRowsExcluding1943();
    const picked = pickWeightedFromRows(rowsNo43);
    if (picked) {
      return {
        year: picked.year,
        mint: picked.mint,
        denom: "penny",
        highlights: ["wheat"],
        mintage: picked.mintage,
        isProof: false,
        pennyVariant: undefined,
      };
    }
    return rollHuntPennyFallback1909to1915();
  }

  if (era === "mem1959") {
    const year = 1959 + ((Math.random() * 23) | 0);
    return {
      year,
      mint: rollHuntRandomMint(),
      denom: "penny",
      highlights: ["memorial_cu"],
      mintage: null,
      isProof: false,
      pennyVariant: undefined,
    };
  }

  if (era === "zinc1982") {
    const year = 1982 + ((Math.random() * 27) | 0);
    return {
      year,
      mint: rollHuntRandomMint(),
      denom: "penny",
      highlights: ["zinc_era"],
      mintage: null,
      isProof: false,
      pennyVariant: undefined,
    };
  }

  if (era === "y2009") {
    return {
      year: 2009,
      mint: rollHuntRandomMint(),
      denom: "penny",
      highlights: ["bicent_2009"],
      mintage: null,
      isProof: false,
      pennyVariant: undefined,
    };
  }

  const year = 2010 + ((Math.random() * 16) | 0);
  return {
    year,
    mint: rollHuntRandomMint(),
    denom: "penny",
    highlights: ["shield_cent"],
    mintage: null,
    isProof: false,
    pennyVariant: undefined,
  };
}

function rollHuntGenerateCoin(denom) {
  let c;
  if (denom === "penny") {
    c = rollHuntGeneratePennyCoin();
  } else {
    const year = rollHuntRandomYear(denom);
    const highlights = rollHuntBuildHighlights(denom, year);
    c = {
      year,
      mint: rollHuntRandomMint(),
      denom,
      highlights,
      mintage: null,
    };
  }
  maybeOffCenterStrike(c);
  return c;
}

function rollHuntGenerateRoll(denom) {
  const n = ROLL_HUNT_DENOMS[denom]?.rollSize ?? 50;
  const coins = [];
  for (let i = 0; i < n; i += 1) coins.push(rollHuntGenerateCoin(denom));
  return coins;
}

function rollHuntTypeLabel(denom, coin) {
  if (denom === "penny" && coin?.isProof) return t("gamesRollTypePennyProof");
  if (denom === "penny") return t("gamesRollTypePenny");
  if (denom === "nickel") return t("gamesRollTypeNickel");
  if (denom === "dime") return t("gamesRollTypeDime");
  if (denom === "quarter") return t("gamesRollTypeQuarter");
  if (denom === "halfdollar") return t("gamesRollTypeHalfDollar");
  return "";
}

function rollCoinDenomFaceLabel(denom) {
  if (denom === "penny") return "1¢";
  if (denom === "nickel") return "5¢";
  if (denom === "dime") return "10¢";
  if (denom === "quarter") return "25¢";
  if (denom === "halfdollar") return "50¢";
  return "";
}

/** Internet coin photos (public domain / US gov). Uses Wikimedia Special:FilePath redirects. */
function rollCoinImagePair(denom) {
  if (denom === "penny") {
    return {
      obv: "https://commons.wikimedia.org/wiki/Special:FilePath/1909-S%20VDB%20Lincoln%20cent%20obverse.jpg",
      rev: "https://commons.wikimedia.org/wiki/Special:FilePath/1909-S%20VDB%20Lincoln%20cent%20reverse.jpg",
    };
  }
  if (denom === "nickel") {
    return {
      obv: "https://commons.wikimedia.org/wiki/Special:FilePath/Jefferson-Nickel-Unc-Obv.jpg",
      rev: "https://commons.wikimedia.org/wiki/Special:FilePath/US%20Nickel%20Reverse.jpg",
    };
  }
  if (denom === "dime") {
    return {
      obv: "https://commons.wikimedia.org/wiki/Special:FilePath/2005-Dime-Obv-Unc-P.png",
      rev: "https://commons.wikimedia.org/wiki/Special:FilePath/1%20Dime%20%28United%20States%29.jpg",
    };
  }
  if (denom === "quarter") {
    return {
      obv: "https://commons.wikimedia.org/wiki/Special:FilePath/1994-P%20Washington%20quarter%20obverse.jpg",
      rev: "https://commons.wikimedia.org/wiki/Special:FilePath/George%20Washington%20bicentennial%20quarter%2C%20reverse.jpg",
    };
  }
  if (denom === "halfdollar") {
    return {
      obv: "https://commons.wikimedia.org/wiki/Special:FilePath/2014%20Kennedy%20Half%20Dollar%20Gold%20Proof%20%2814670785209%29.jpg",
      rev: "https://commons.wikimedia.org/wiki/Special:FilePath/2014-W%2050th%20anniversary%20Kennedy%20half%20dollar%20reverse%20proof%20reverse.jpg",
    };
  }
  return null;
}

/** Wikimedia Commons file search → raster thumbnail URLs for roll-hunt penny photos. */
async function commonsSearchImageUrls(searchTerm, limit = 12) {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrsearch", searchTerm);
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrlimit", String(Math.min(limit, 50)));
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|mime");
  url.searchParams.set("iiurlwidth", "480");
  url.searchParams.set("format", "json");
  url.searchParams.set("origin", "*");

  const res = await fetch(url.toString());
  if (!res.ok) return [];
  const data = await res.json();
  const pages = data.query?.pages;
  if (!pages) return [];
  const out = [];
  for (const page of Object.values(pages)) {
    const title = page.title || "";
    const ii = page.imageinfo?.[0];
    if (!ii) continue;
    const mime = ii.mime || "";
    if (!mime.startsWith("image/")) continue;
    if (mime === "image/svg+xml") continue;
    const u = ii.thumburl || ii.url;
    if (!u) continue;
    out.push({ title, url: u });
  }
  return out;
}

function scoreCommonsPennyTitle(title, year, mint, side) {
  const t = (title || "").toLowerCase();
  const y = String(year);
  if (!t.includes(y)) return -1;
  if (/doubled die|doubled_die|pattern coin|fantasy/i.test(t)) return -999;
  let s = 12;
  const m = mint != null ? String(mint).trim().toUpperCase() : "";
  if (m && m !== "—") {
    const ml = m.toLowerCase();
    if (t.includes(`${y}-${ml}`) || t.includes(`${y}-${m}`)) s += 45;
    else if (t.includes(`${y} ${ml}`)) s += 38;
    else if (new RegExp(`(^|[^a-z])${ml}([^a-z]|$)`).test(t)) s += 14;
  }
  if (side === "obv") {
    if (t.includes("obverse")) s += 16;
    if (t.includes("reverse")) s -= 40;
  } else {
    if (t.includes("reverse")) s += 16;
    if (t.includes("obverse")) s -= 40;
  }
  return s;
}

async function collectPennyCommonsCandidates(terms, maxTitles = 28) {
  const seen = new Set();
  const out = [];
  const head = terms.slice(0, 3);
  const batches = await Promise.all(head.map((term) => commonsSearchImageUrls(term, 12).catch(() => [])));
  for (const rows of batches) {
    for (const row of rows) {
      if (seen.has(row.title)) continue;
      seen.add(row.title);
      out.push(row);
      if (out.length >= maxTitles) return out;
    }
  }
  for (const term of terms.slice(3)) {
    const rows = await commonsSearchImageUrls(term, 12).catch(() => []);
    for (const row of rows) {
      if (seen.has(row.title)) continue;
      seen.add(row.title);
      out.push(row);
      if (out.length >= maxTitles) break;
    }
    if (out.length >= maxTitles) break;
  }
  return out;
}

function pickBestPennyImage(candidates, year, mint, side) {
  let bestUrl = null;
  let bestScore = -1;
  for (const c of candidates) {
    const sc = scoreCommonsPennyTitle(c.title, year, mint, side);
    if (sc < 0) continue;
    if (sc > bestScore) {
      bestScore = sc;
      bestUrl = c.url;
    }
  }
  return bestUrl;
}

async function buildPennyPhotoPairFromCommons(coin) {
  const year = coin.year;
  const mint = coin.mint;
  const hl = coin.highlights || [];
  const m = mint != null ? String(mint).trim().toUpperCase() : "";
  const mintPrefix = m ? [`${year}-${m} Lincoln cent`, `${year} ${m} Lincoln cent`] : [];

  const obTerms = [];
  const revTerms = [];

  if (hl.includes("steel")) {
    obTerms.push("1943 steel cent obverse", "1943 Lincoln steel cent obverse");
    revTerms.push("1943 steel cent reverse", "1943 Lincoln steel cent reverse");
  } else if (hl.includes("wheat")) {
    for (const p of mintPrefix) {
      obTerms.push(`${p} obverse`);
      revTerms.push(`${p} reverse`);
    }
    obTerms.push(`${year} wheat cent obverse`, `${year} Lincoln wheat cent obverse`, `${year} Lincoln cent obverse`);
    revTerms.push(`${year} wheat cent reverse`, `${year} Lincoln wheat cent reverse`, `${year} Lincoln cent reverse`);
  } else if (hl.includes("bicent_2009")) {
    for (const p of mintPrefix) {
      obTerms.push(`${p} obverse`);
      revTerms.push(`${p} reverse`);
    }
    obTerms.push("2009 Lincoln cent obverse", "2009 cent obverse", "2009 US cent obverse");
    revTerms.push("2009 Lincoln cent reverse", "2009 cent reverse", "2009 US cent reverse");
  } else if (hl.includes("shield_cent")) {
    for (const p of mintPrefix) {
      obTerms.push(`${p} obverse`);
      revTerms.push(`${p} reverse`);
    }
    obTerms.push(`${year} shield cent obverse`, `${year} Lincoln cent obverse`);
    revTerms.push(`${year} shield cent reverse`, `${year} Lincoln cent reverse`);
  } else if (coin.isProof) {
    for (const p of mintPrefix) {
      obTerms.push(`${p} proof obverse`, `${p} Lincoln proof cent obverse`);
      revTerms.push(`${p} proof reverse`, `${p} Lincoln proof cent reverse`);
    }
    obTerms.push(`${year} proof Lincoln cent obverse`, `${year} Lincoln cent proof obverse`);
    revTerms.push(`${year} proof Lincoln cent reverse`, `${year} Lincoln cent proof reverse`);
  } else {
    for (const p of mintPrefix) {
      obTerms.push(`${p} obverse`);
      revTerms.push(`${p} reverse`);
    }
    obTerms.push(`${year} Lincoln cent obverse`, `${year} Lincoln penny obverse`);
    revTerms.push(`${year} Lincoln cent reverse`, `${year} Lincoln penny reverse`);
  }

  const [obCands, revCands] = await Promise.all([
    collectPennyCommonsCandidates(obTerms),
    collectPennyCommonsCandidates(revTerms),
  ]);

  return {
    obv: pickBestPennyImage(obCands, year, mint, "obv"),
    rev: pickBestPennyImage(revCands, year, mint, "rev"),
  };
}

/** Penny roll hunt: Commons photos by era/year/mint when available; overlay shows exact date & mint. */
function mountRollPennyPortrait(visualEl, coin) {
  if (!visualEl || !coin) return;
  visualEl.replaceChildren();

  const wrap = document.createElement("button");
  wrap.type = "button";
  wrap.className = "games-roll-coin-photo-btn games-roll-coin-photo-btn--penny";
  wrap.setAttribute("aria-label", "Flip coin image between obverse and reverse");

  const stack = document.createElement("span");
  stack.className = "games-roll-coin-photo-stack";

  const img = document.createElement("img");
  img.className = "games-roll-coin-photo games-roll-coin-photo--penny";
  img.loading = "eager";
  img.decoding = "async";
  img.alt = `${rollHuntTypeLabel("penny", coin)} obverse`;
  img.style.opacity = "0";

  const slug = document.createElement("span");
  slug.className = "games-roll-coin-slug-overlay";
  const mintDisp =
    coin.mint != null && String(coin.mint).trim() !== "" ? String(coin.mint).trim().toUpperCase() : "—";
  slug.textContent = `${coin.year} ${mintDisp}`;

  const sideNote = document.createElement("span");
  sideNote.className = "games-roll-coin-side-note";

  let side = "obv";
  let obvUrl = "";
  let revUrl = "";
  let fellBack = false;

  const apply = () => {
    const u = side === "obv" ? obvUrl : revUrl;
    if (u) img.src = u;
    img.alt = `${rollHuntTypeLabel("penny", coin)} ${side === "obv" ? "obverse" : "reverse"}`;
    sideNote.textContent = side === "obv" ? "Obverse - click coin" : "Reverse - click coin";
  };

  img.addEventListener("load", () => {
    img.style.opacity = "1";
  });

  img.addEventListener("error", () => {
    if (!img.getAttribute("src")) return;
    if (fellBack) return;
    fellBack = true;
    mountRollCoinSvgPortrait(visualEl, "penny", coin);
  });

  wrap.addEventListener("click", () => {
    if (!obvUrl || !revUrl) return;
    side = side === "obv" ? "rev" : "obv";
    apply();
  });

  stack.append(img, slug);
  wrap.append(stack, sideNote);
  visualEl.appendChild(wrap);

  buildPennyPhotoPairFromCommons(coin)
    .then((pair) => {
      if (fellBack) return;
      if (!pair?.obv || !pair?.rev) {
        mountRollCoinSvgPortrait(visualEl, "penny", coin);
        return;
      }
      obvUrl = pair.obv;
      revUrl = pair.rev;
      const preload = new Image();
      preload.src = pair.rev;
      apply();
    })
    .catch(() => {
      if (!fellBack) mountRollCoinSvgPortrait(visualEl, "penny", coin);
    });
}

/** SVG “coin face” doodle on top of the CSS metal gradient (roll hunt). */
function mountRollCoinSvgPortrait(visualEl, denom, coin) {
  if (!visualEl || !coin) return;
  visualEl.replaceChildren();
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.classList.add("games-roll-coin-svg");

  const oc = Number(coin.offCenterPercent);
  let tx = 0;
  let ty = 0;
  if (Number.isFinite(oc) && oc > 0) {
    tx = (oc / 100) * 24;
    ty = (oc / 100) * 16;
  }
  const port = document.createElementNS(NS, "g");
  port.setAttribute("class", "games-roll-coin-portrait-g");
  port.setAttribute("transform", `translate(${tx.toFixed(2)} ${ty.toFixed(2)})`);

  const hl = coin.highlights || [];
  const rim = document.createElementNS(NS, "circle");
  rim.setAttribute("cx", "50");
  rim.setAttribute("cy", "50");
  rim.setAttribute("r", "47");
  rim.setAttribute("fill", "rgba(255,255,255,0.12)");
  rim.setAttribute("stroke", coin.isProof ? "rgba(212,175,106,0.88)" : "rgba(45,35,25,0.45)");
  rim.setAttribute("stroke-width", coin.isProof ? "2.6" : "1.8");
  port.appendChild(rim);

  const face = document.createElementNS(NS, "circle");
  face.setAttribute("cx", "50");
  face.setAttribute("cy", "50");
  face.setAttribute("r", "36");
  face.setAttribute(
    "fill",
    hl.includes("steel")
      ? "rgba(195,200,210,0.38)"
      : denom === "nickel"
        ? "rgba(205,210,218,0.32)"
        : denom === "penny"
          ? "rgba(225,195,145,0.34)"
          : "rgba(232,236,242,0.3)",
  );
  port.appendChild(face);

  const bust = document.createElementNS(NS, "ellipse");
  bust.setAttribute("cx", "50");
  bust.setAttribute("cy", "40");
  bust.setAttribute("rx", denom === "quarter" ? "17" : "14");
  bust.setAttribute("ry", denom === "quarter" ? "19" : "17");
  bust.setAttribute("fill", "rgba(38,30,24,0.4)");
  port.appendChild(bust);

  if (hl.includes("wheat")) {
    const wheat = document.createElementNS(NS, "path");
    wheat.setAttribute(
      "d",
      "M32 74 Q34 54 38 46 Q36 60 34 74 M50 74 Q50 52 50 42 Q50 60 50 74 M68 74 Q66 54 62 46 Q64 60 66 74",
    );
    wheat.setAttribute("fill", "none");
    wheat.setAttribute("stroke", "rgba(95,60,32,0.55)");
    wheat.setAttribute("stroke-width", "2");
    wheat.setAttribute("stroke-linecap", "round");
    port.appendChild(wheat);
  }

  const fv = document.createElementNS(NS, "text");
  fv.setAttribute("x", "50");
  fv.setAttribute("y", "25");
  fv.setAttribute("text-anchor", "middle");
  fv.setAttribute("fill", "rgba(35,28,20,0.92)");
  fv.setAttribute("font-size", "11");
  fv.setAttribute("font-weight", "700");
  fv.setAttribute("font-family", "Georgia,ui-serif,serif");
  fv.textContent = rollCoinDenomFaceLabel(denom);
  port.appendChild(fv);

  if (coin.isProof) {
    const star = document.createElementNS(NS, "path");
    star.setAttribute("d", "M50 6 L53.5 15 L63 15 L55 20.5 L58 30 L50 24.5 L42 30 L45 20.5 L37 15 L46.5 15 Z");
    star.setAttribute("fill", "rgba(212,175,106,0.95)");
    port.appendChild(star);
  }

  const ytxt = document.createElementNS(NS, "text");
  ytxt.setAttribute("x", "50");
  ytxt.setAttribute("y", "88");
  ytxt.setAttribute("text-anchor", "middle");
  ytxt.setAttribute("fill", "rgba(28,20,14,0.92)");
  ytxt.setAttribute("font-size", "12");
  ytxt.setAttribute("font-weight", "600");
  ytxt.setAttribute("font-family", "ui-monospace,Courier,monospace");
  ytxt.textContent = String(coin.year);
  port.appendChild(ytxt);

  const mintStr =
    coin.mint != null && String(coin.mint).trim() !== "" ? String(coin.mint).toUpperCase() : "—";
  const mtxt = document.createElementNS(NS, "text");
  mtxt.setAttribute("x", "50");
  mtxt.setAttribute("y", "71");
  mtxt.setAttribute("text-anchor", "middle");
  mtxt.setAttribute("fill", "rgba(58,48,36,0.9)");
  mtxt.setAttribute("font-size", "10");
  mtxt.textContent = mintStr;
  port.appendChild(mtxt);

  svg.appendChild(port);
  visualEl.appendChild(svg);
}

function mountRollCoinPortrait(visualEl, denom, coin) {
  if (!visualEl || !coin) return;
  if (denom === "penny") {
    mountRollPennyPortrait(visualEl, coin);
    return;
  }
  const pair = rollCoinImagePair(denom);
  if (!pair?.obv || !pair?.rev) {
    mountRollCoinSvgPortrait(visualEl, denom, coin);
    return;
  }

  visualEl.replaceChildren();
  const wrap = document.createElement("button");
  wrap.type = "button";
  wrap.className = "games-roll-coin-photo-btn";
  wrap.setAttribute("aria-label", "Flip coin image between obverse and reverse");

  const img = document.createElement("img");
  img.className = "games-roll-coin-photo";
  img.loading = "eager";
  img.decoding = "async";
  img.alt = `${rollHuntTypeLabel(denom, coin)} obverse`;

  const sideNote = document.createElement("span");
  sideNote.className = "games-roll-coin-side-note";

  let side = "obv";
  const apply = () => {
    img.src = side === "obv" ? pair.obv : pair.rev;
    img.alt = `${rollHuntTypeLabel(denom, coin)} ${side === "obv" ? "obverse" : "reverse"}`;
    sideNote.textContent = side === "obv" ? "Obverse - click coin" : "Reverse - click coin";
  };

  let fellBack = false;
  img.addEventListener("error", () => {
    if (fellBack) return;
    fellBack = true;
    mountRollCoinSvgPortrait(visualEl, denom, coin);
  });
  wrap.addEventListener("click", () => {
    side = side === "obv" ? "rev" : "obv";
    apply();
  });

  apply();
  wrap.append(img, sideNote);
  visualEl.appendChild(wrap);
}

/** Catalog-style slug: YEAR-MINT (e.g. 1955-D). Coins only encode calendar year, not month/day. */
function formatRollCoinDateMintSlug(coin) {
  const y = coin.year;
  const raw = coin.mint;
  const m =
    raw != null && String(raw).trim() !== "" ? String(raw).trim().toUpperCase() : "—";
  return `${y}-${m}`;
}

function rollHuntTagLine(tag, coin) {
  if (tag === "off_center") {
    const p = coin?.offCenterPercent;
    if (p != null && Number.isFinite(p)) return t("gamesRollTagOffCenter", { pct: p.toFixed(1) });
    return t("gamesRollTagOffCenterGeneric");
  }
  if (tag === "proof") return t("gamesRollTagProof");
  if (tag === "large_cent") return t("gamesRollTagLargeCent");
  if (tag === "early_small") return t("gamesRollTagEarlySmall");
  if (tag === "memorial_cu") return t("gamesRollTagMemorialCu");
  if (tag === "zinc_era") return t("gamesRollTagZincEra");
  if (tag === "bicent_2009") return t("gamesRollTagBicent2009");
  if (tag === "shield_cent") return t("gamesRollTagShield");
  if (tag === "wheat") return t("gamesRollTagWheat");
  if (tag === "steel") return t("gamesRollTagSteel");
  if (tag === "silver") return t("gamesRollTagSilver");
  if (tag === "old_nickel") return t("gamesRollTagOldNickel");
  if (tag === "prooflike") return t("gamesRollTagProoflike");
  if (tag === "variety_error") return t("gamesRollTagVarietyError");
  return "";
}

function renderGames() {
  const content = cloneTemplate("games-template");
  const title = content.querySelector("#games-panel-title");
  const intro = content.querySelector("#games-intro");
  const offlineNote = content.querySelector("#games-offline-note");
  const tabRoll = content.querySelector("#games-tab-roll");
  const tabQuiz = content.querySelector("#games-tab-quiz");
  const panelRoll = content.querySelector("#games-panel-roll");
  const panelQuiz = content.querySelector("#games-panel-quiz");

  const quizHeading = content.querySelector("#games-quiz-heading");
  const progressEl = content.querySelector("#games-quiz-progress");
  const questionEl = content.querySelector("#games-quiz-question");
  const choicesEl = content.querySelector("#games-quiz-choices");
  const feedbackEl = content.querySelector("#games-quiz-feedback");
  const scoreEl = content.querySelector("#games-quiz-score");
  const nextBtn = content.querySelector("#games-quiz-next");
  const back = content.querySelector("#back-from-games");

  if (title) title.textContent = t("gamesTitle");
  if (intro) intro.textContent = t("gamesIntro");
  if (offlineNote) offlineNote.textContent = t("gamesOfflineNote");

  if (tabRoll) tabRoll.textContent = t("gamesTabRoll");
  if (tabQuiz) tabQuiz.textContent = t("gamesTabQuiz");

  function applyGamesTab() {
    const tab = state.gamesTab === "quiz" ? "quiz" : "rollhunt";
    if (panelRoll) panelRoll.hidden = tab !== "rollhunt";
    if (panelQuiz) panelQuiz.hidden = tab !== "quiz";
    if (tabRoll) {
      tabRoll.classList.toggle("is-active", tab === "rollhunt");
      tabRoll.setAttribute("aria-selected", tab === "rollhunt" ? "true" : "false");
    }
    if (tabQuiz) {
      tabQuiz.classList.toggle("is-active", tab === "quiz");
      tabQuiz.setAttribute("aria-selected", tab === "quiz" ? "true" : "false");
    }
    const invOvEarly = content.querySelector("#games-inventory-overlay");
    if (invOvEarly && tab === "quiz") invOvEarly.hidden = true;
  }

  tabRoll?.addEventListener("click", () => {
    state.gamesTab = "rollhunt";
    applyGamesTab();
  });
  tabQuiz?.addEventListener("click", () => {
    state.gamesTab = "quiz";
    applyGamesTab();
  });
  applyGamesTab();

  const rollWalletDisplay = content.querySelector("#games-roll-wallet-display");
  const rollInvBtn = content.querySelector("#games-roll-inventory-btn");
  const rollMuseumBtn = content.querySelector("#games-roll-museum-btn");
  const rollHeading = content.querySelector("#games-roll-heading");
  const rollBlurb = content.querySelector("#games-roll-blurb");
  const rollBrokePanel = content.querySelector("#games-roll-broke");
  const rollBrokeTitle = content.querySelector("#games-roll-broke-title");
  const rollBrokeHint = content.querySelector("#games-roll-broke-hint");
  const rollRestartBtn = content.querySelector("#games-roll-restart-btn");
  const rollShop = content.querySelector("#games-roll-shop");
  const rollHuntingWrap = content.querySelector("#games-roll-hunting");
  const rollActive = content.querySelector("#games-roll-active");
  const rollSummaryPanel = content.querySelector("#games-roll-summary");
  const rollProgress = content.querySelector("#games-roll-progress");
  const rollCoinBlock = content.querySelector("#games-roll-coin");
  const rollCoinVisual = content.querySelector("#games-roll-coin-visual");
  const rollType = content.querySelector("#games-roll-type");
  const rollDateMintSlug = content.querySelector("#games-roll-date-mint-slug");
  const rollYearExact = content.querySelector("#games-roll-year-exact");
  const rollMintExact = content.querySelector("#games-roll-mint-exact");
  const rollTags = content.querySelector("#games-roll-tags");
  const rollNext = content.querySelector("#games-roll-next");
  const rollAbort = content.querySelector("#games-roll-abort");
  const rollSummaryTitle = content.querySelector("#games-roll-summary-title");
  const rollSummaryHint = content.querySelector("#games-roll-summary-hint");
  const rollSummaryGrid = content.querySelector("#games-roll-summary-grid");
  const rollSummaryTotal = content.querySelector("#games-roll-summary-total");
  const rollSummaryDone = content.querySelector("#games-roll-summary-done");
  const invOverlay = content.querySelector("#games-inventory-overlay");
  const invBody = content.querySelector("#games-inventory-body");
  const invTitle = content.querySelector("#games-inventory-title");
  const invAuctionHint = content.querySelector("#games-inventory-auction-hint");
  const invClose = content.querySelector("#games-inventory-close");

  if (rollWalletDisplay) {
    rollWalletDisplay.textContent = t("gamesRollWalletBalance", {
      balance: formatUsdFromCents(state.rollWalletCents),
    });
  }
  if (rollInvBtn) {
    rollInvBtn.textContent = t("gamesRollInventoryBtn");
    rollInvBtn.onclick = () => {
      if (invTitle) invTitle.textContent = t("gamesInventoryTitle");
      if (invAuctionHint) invAuctionHint.textContent = t("gamesInventoryAuctionHint");
      if (invBody) paintRollInventoryBody(invBody, { onChanged: () => render() });
      if (invOverlay) invOverlay.hidden = false;
    };
  }
  if (rollMuseumBtn) {
    rollMuseumBtn.textContent = t("gamesRollMuseumBtn");
    rollMuseumBtn.onclick = () => {
      if (invTitle) invTitle.textContent = t("gamesMuseumTitle");
      if (invAuctionHint) invAuctionHint.textContent = t("gamesMuseumHint");
      if (invBody) paintRollMuseumBody(invBody, { onChanged: () => render() });
      if (invOverlay) invOverlay.hidden = false;
    };
  }
  if (invClose) {
    invClose.textContent = t("gamesInventoryClose");
    invClose.onclick = () => {
      if (invOverlay) invOverlay.hidden = true;
    };
  }
  if (invOverlay) {
    invOverlay.addEventListener("click", (ev) => {
      if (ev.target === invOverlay) invOverlay.hidden = true;
    });
  }

  if (rollHeading) rollHeading.textContent = t("gamesRollHeading");
  if (rollBlurb) rollBlurb.textContent = t("gamesRollBlurb");

  content.querySelectorAll("button[data-roll-denom]").forEach((btn) => {
    const d = btn.dataset.rollDenom;
    const labelKey =
      d === "penny"
        ? "gamesRollBuyPenny"
        : d === "nickel"
          ? "gamesRollBuyNickel"
          : d === "dime"
            ? "gamesRollBuyDime"
            : d === "quarter"
              ? "gamesRollBuyQuarter"
              : "gamesRollBuyHalfDollar";
    btn.textContent = t(labelKey);
    const price = ROLL_PRICE_CENTS[d] ?? 0;
    btn.disabled = state.rollWalletCents < price;
    btn.classList.toggle("is-disabled-roll", state.rollWalletCents < price);
    btn.addEventListener("click", () => {
      if (state.rollWalletCents < price) return;
      state.rollWalletCents -= price;
      saveRollEconomy();
      state.rollHunt = {
        denom: d,
        coins: rollHuntGenerateRoll(d),
        index: 0,
        phase: "hunting",
      };
      render();
    });
  });

  const rollMintage = content.querySelector("#games-roll-mintage");

  if (state.rollHunt?.phase === "hunting" && state.rollHunt.index >= state.rollHunt.coins.length) {
    state.rollHunt.phase = "summary";
    state.rollHunt.summaryChoices = new Array(state.rollHunt.coins.length).fill("bank");
  }

  if (
    state.rollHunt &&
    rollShop &&
    rollHuntingWrap &&
    rollSummaryPanel &&
    rollProgress &&
    rollCoinBlock &&
    rollCoinVisual &&
    rollType &&
    rollDateMintSlug &&
    rollYearExact &&
    rollMintExact &&
    rollTags &&
    rollNext &&
    rollAbort &&
    rollSummaryGrid &&
    rollSummaryTotal &&
    rollSummaryDone
  ) {
    const rh = state.rollHunt;
    const { denom, coins, phase } = rh;

    if (phase === "summary") {
      rollShop.hidden = true;
      rollHuntingWrap.hidden = true;
      rollSummaryPanel.hidden = false;
      if (rollSummaryTitle) rollSummaryTitle.textContent = t("gamesRollSummaryTitle");
      if (rollSummaryHint) rollSummaryHint.textContent = t("gamesRollSummaryHint");
      paintRollSummaryGrid(rollSummaryGrid, rollSummaryTotal, rh);
      rollSummaryDone.textContent = t("gamesRollSummaryDone");
      rollSummaryDone.onclick = () => {
        let bankTotal = 0;
        rh.coins.forEach((c, i) => {
          if (rh.summaryChoices[i] === "bank") bankTotal += faceValueCents(c);
          else {
            state.rollInventory.push({
              id: rollInventoryUniqueId(),
              savedAt: Date.now(),
              ...c,
            });
          }
        });
        state.rollWalletCents += bankTotal;
        state.rollHunt = null;
        saveRollEconomy();
        render();
      };
    } else {
      rollShop.hidden = true;
      rollSummaryPanel.hidden = true;
      rollHuntingWrap.hidden = false;

      const index = rh.index;
      rollCoinBlock.hidden = false;
      const c = coins[index];
      if (c) {
        rollProgress.textContent = t("gamesRollPosition", { n: index + 1, total: coins.length });
        let visualClass = `games-roll-coin-visual games-roll-coin-visual--${denom}`;
        if (denom === "halfdollar") visualClass += " games-roll-coin-visual--halfdollar";
        if (denom === "penny" && c.year === 1943 && !c.isProof) visualClass += " games-roll-coin-visual--steel";
        if (c.isProof) visualClass += " games-roll-coin-visual--proof";
        rollCoinVisual.className = visualClass;
        mountRollCoinPortrait(rollCoinVisual, denom, c);
        rollType.textContent = rollHuntTypeLabel(denom, c);
        rollDateMintSlug.textContent = formatRollCoinDateMintSlug(c);
        rollYearExact.textContent = t("gamesRollYearExact", { year: c.year });
        const mintDisp = c.mint != null && String(c.mint).trim() !== "" ? String(c.mint).toUpperCase() : "—";
        rollMintExact.textContent = t("gamesRollMintExact", { mint: mintDisp });
        rollCoinBlock.setAttribute(
          "aria-label",
          `${t("gamesRollYearExact", { year: c.year })} ${t("gamesRollMintExact", { mint: mintDisp })}`,
        );
        if (rollMintage) {
          if (c.mintage != null && Number.isFinite(c.mintage)) {
            rollMintage.textContent = t("gamesRollMintageLine", { n: c.mintage.toLocaleString() });
            rollMintage.hidden = false;
          } else {
            rollMintage.textContent = "";
            rollMintage.hidden = true;
          }
        }
        rollTags.textContent =
          c.highlights.length > 0 ? c.highlights.map((h) => rollHuntTagLine(h, c)).join(" · ") : "";
        rollNext.hidden = false;
        rollNext.textContent = t("gamesRollNext");
        rollNext.onclick = () => {
          state.rollHunt.index += 1;
          render();
        };
        rollAbort.textContent = t("gamesRollAbortRoll");
        rollAbort.onclick = () => {
          let total = 0;
          for (const coin of state.rollHunt.coins) total += faceValueCents(coin);
          state.rollWalletCents += total;
          state.rollHunt = null;
          saveRollEconomy();
          render();
        };
      }
    }
  } else if (rollShop && rollHuntingWrap && rollSummaryPanel) {
    const isBroke = !state.rollHunt && state.rollWalletCents < ROLL_CHEAPEST_PRICE_CENTS;
    if (isBroke) {
      if (rollBrokePanel) rollBrokePanel.hidden = false;
      if (rollShop) rollShop.hidden = true;
      if (rollHeading) rollHeading.hidden = true;
      if (rollBlurb) rollBlurb.hidden = true;
      if (rollBrokeTitle) rollBrokeTitle.textContent = t("gamesRollBrokeTitle");
      if (rollBrokeHint) {
        rollBrokeHint.textContent = t("gamesRollBrokeHint", {
          startingCash: formatUsdFromCents(ROLL_STARTING_WALLET_CENTS),
        });
      }
      if (rollRestartBtn) {
        rollRestartBtn.textContent = t("gamesRollRestart");
        rollRestartBtn.onclick = () => {
          state.rollWalletCents = ROLL_STARTING_WALLET_CENTS;
          state.rollInventory = [];
          state.rollMuseum = [];
          state.rollHunt = null;
          saveRollEconomy();
          render();
        };
      }
    } else {
      if (rollBrokePanel) rollBrokePanel.hidden = true;
      if (rollShop) rollShop.hidden = false;
      if (rollHeading) rollHeading.hidden = false;
      if (rollBlurb) rollBlurb.hidden = false;
    }
    rollHuntingWrap.hidden = true;
    rollSummaryPanel.hidden = true;
    if (invOverlay) invOverlay.hidden = true;
  }

  if (quizHeading) quizHeading.textContent = t("gamesQuizTitle");

  const questions = COIN_QUIZ_QUESTIONS;
  let order = shuffleCoinQuizOrder(questions.length);
  let round = 0;
  let score = 0;

  function updateScoreDisplay() {
    if (scoreEl) scoreEl.textContent = t("gamesQuizScoreRunning", { n: score });
  }

  function showRound() {
    if (!choicesEl || !feedbackEl || !nextBtn || !questionEl || !progressEl) return;
    feedbackEl.textContent = "";
    feedbackEl.classList.remove("is-positive", "is-negative");
    nextBtn.hidden = true;
    choicesEl.innerHTML = "";

    if (round >= order.length) {
      questionEl.textContent = "";
      progressEl.textContent = "";
      feedbackEl.textContent = t("gamesQuizComplete", { score, total: questions.length });
      feedbackEl.classList.add("is-positive");
      nextBtn.textContent = t("gamesQuizPlayAgain");
      nextBtn.hidden = false;
      nextBtn.onclick = () => {
        order = shuffleCoinQuizOrder(questions.length);
        round = 0;
        score = 0;
        updateScoreDisplay();
        feedbackEl.classList.remove("is-positive");
        showRound();
      };
      return;
    }

    const raw = questions[order[round]];
    const correctAnswerText = raw.options[raw.correct];
    progressEl.textContent = t("gamesQuizProgress", { n: round + 1, total: questions.length });
    questionEl.textContent = raw.q;

    const shuffled = shuffleCoinQuizChoices(raw.options, raw.correct);
    let answeredThisRound = false;

    shuffled.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "games-quiz-choice-btn";
      btn.textContent = opt.text;
      btn.dataset.correct = opt.correct ? "1" : "0";
      btn.addEventListener("click", () => {
        if (answeredThisRound) return;
        answeredThisRound = true;

        choicesEl.querySelectorAll("button").forEach((b) => {
          b.disabled = true;
        });

        if (opt.correct) {
          score += 1;
          updateScoreDisplay();
          feedbackEl.textContent = t("gamesQuizCorrect");
          feedbackEl.classList.add("is-positive");
          btn.classList.add("is-correct-pick");
        } else {
          feedbackEl.textContent = t("gamesQuizWrong", { answer: correctAnswerText });
          feedbackEl.classList.add("is-negative");
          btn.classList.add("is-wrong-pick");
          choicesEl.querySelectorAll("button").forEach((b) => {
            if (b.dataset.correct === "1") b.classList.add("is-reveal-correct");
          });
        }

        nextBtn.textContent = t("gamesQuizNext");
        nextBtn.hidden = false;
        nextBtn.onclick = () => {
          round += 1;
          showRound();
        };
      });
      choicesEl.appendChild(btn);
    });

    updateScoreDisplay();
  }

  updateScoreDisplay();
  showRound();

  if (back) {
    back.textContent = t("back");
    back.addEventListener("click", () => {
      state.view = "home";
      render();
    });
  }
  app.appendChild(content);
}

function renderMap() {
  const typeData = getCurrentTypeData();
  const content = cloneTemplate("map-template");
  const title = content.querySelector("#map-title");
  const grid = content.querySelector("#map-grid");
  const yearSlider = content.querySelector("#year-slider");
  const yearLabel = content.querySelector("#year-label");
  const timelineInfo = content.querySelector("#timeline-info");
  const backHome = content.querySelector("#back-home");
  const mapHint = content.querySelector("#map-hint");
  const timelinePrefix = content.querySelector("#timeline-label-prefix");

  const yearMin = Math.min(...typeData.nations.map((n) => n.activeFrom));
  const yearMax = Math.max(...typeData.nations.map((n) => n.activeTo));
  if (state.year > yearMax) state.year = yearMax;
  if (state.year < yearMin) state.year = yearMin;
  const typeLabel = state.type === "coins" ? t("typeCoins") : state.type === "bills" ? t("typeBills") : t("typeMints");
  const metalSuffix =
    state.type === "coins" && state.coinMetalFilter === "gold"
      ? ` (${t("btnGold")})`
      : state.type === "coins" && state.coinMetalFilter === "silver"
        ? ` (${t("btnSilver")})`
        : "";
  title.textContent = `${typeLabel}${metalSuffix} ${t("mapWorldSuffix")}`;
  if (mapHint) mapHint.innerHTML = t("mapHintHtml");
  if (timelinePrefix) timelinePrefix.textContent = t("timelineLabel");
  if (backHome) backHome.textContent = t("back");

  yearSlider.min = String(yearMin);
  yearSlider.max = String(yearMax);
  yearSlider.step = "1";
  yearSlider.value = String(state.year);

  app.appendChild(content);

  const mapSearch = document.getElementById("map-nation-search");
  const mapSearchLabel = document.getElementById("map-nation-search-label");
  if (mapSearchLabel) mapSearchLabel.textContent = t("mapSearchLabel");
  if (mapSearch) {
    mapSearch.placeholder = t("mapSearchPlaceholder");
    mapSearch.value = state.mapNationQuery || "";
    mapSearch.addEventListener("input", () => {
      state.mapNationQuery = mapSearch.value;
      renderNationsForYear(Number(yearSlider.value), { flyToSearchMatch: true });
    });
  }

  const mapEl = document.getElementById("leaflet-map");
  if (mapEl) mapEl.setAttribute("aria-label", t("mapAria"));
  let markersLayer = null;

  if (typeof L !== "undefined" && mapEl) {
    const map = L.map(mapEl, {
      scrollWheelZoom: true,
      minZoom: 2,
      maxZoom: 12,
      worldCopyJump: true,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    map.setView([18, 10], 2);
    markersLayer = L.layerGroup().addTo(map);
    worldMapLeaflet = map;
    requestAnimationFrame(() => {
      map.invalidateSize();
      requestAnimationFrame(() => map.invalidateSize());
    });
  } else if (mapEl) {
    mapEl.innerHTML = `<p class="hint leaflet-fallback">${t("leafletFallback")}</p>`;
  }

  const renderNationsForYear = (year, opts = {}) => {
    yearLabel.textContent = formatEraYear(year);
    if (markersLayer) {
      markersLayer.clearLayers();
    }
    grid.innerHTML = "";
    const q = state.mapNationQuery || "";
    const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    const sortedAll = [...typeData.nations].sort(byName);
    const activeAtYear = sortedAll.filter((n) => year >= n.activeFrom && year <= n.activeTo);
    const activeForView =
      state.type === "coins" && state.coinMetalFilter
        ? activeAtYear.filter((n) => nationMatchesCoinMetal(n, state.coinMetalFilter))
        : activeAtYear;
    const listNations = q.trim()
      ? activeForView.filter((n) => nationMatchesMapSearch(n, q))
      : activeForView;
    const activeNations = activeForView.map((n) => displayNationName(n));

    const openNation = (nation) => {
      state.nationId = nation.id;
      state.itemId = null;
      state.mintFilter = "all";
      state.view = "nation";
      render();
    };

    /** Longitudes near ±180° need a duplicate marker at ±360° so panning Oceania does not “lose” dots in Leaflet’s other world copy. */
    const ANT_MERIDIAN_WRAP_ABS = 148;

    const addNationCircleMarker = (nation, lat, lng) => {
      const marker = L.circleMarker([lat, lng], {
        radius: 11,
        color: "#d4af6a",
        weight: 2.5,
        fillColor: "#6b5ce6",
        fillOpacity: 0.92,
        interactive: true,
      });
      marker.addTo(markersLayer);
      const sec = getNationMapSecondaryLine(nation.id, state.type);
      const tip = sec
        ? `${displayNationName(nation)}\n${t(sec.labelKey)}: ${sec.text}`
        : displayNationName(nation);
      marker.bindTooltip(tip, { direction: "top", opacity: 0.95, className: "map-nation-tooltip" });
      marker.on("click", () => {
        openNation(nation);
      });
    };

    activeForView.forEach((nation) => {
      const position = NATION_POSITIONS[nation.id] || { lat: 20, lng: 0 };
      if (markersLayer) {
        addNationCircleMarker(nation, position.lat, position.lng);
        if (Math.abs(position.lng) >= ANT_MERIDIAN_WRAP_ABS) {
          const altLng = position.lng + (position.lng >= 0 ? -360 : 360);
          addNationCircleMarker(nation, position.lat, altLng);
        }
      }
    });

    listNations.forEach((nation) => {
      const btn = document.createElement("button");
      btn.className = "nation-btn active";
      const strong = document.createElement("strong");
      strong.textContent = displayNationName(nation);
      btn.appendChild(strong);
      btn.appendChild(document.createElement("br"));
      const small = document.createElement("small");
      small.textContent = `${formatEraYear(nation.activeFrom)} – ${formatEraYear(nation.activeTo)}`;
      btn.appendChild(small);
      const secLine = getNationMapSecondaryLine(nation.id, state.type);
      if (secLine) {
        btn.appendChild(document.createElement("br"));
        const extra = document.createElement("small");
        extra.className = "nation-btn-mint";
        extra.textContent = `${t(secLine.labelKey)}: ${secLine.text}`;
        btn.appendChild(extra);
      }
      btn.addEventListener("click", () => openNation(nation));
      grid.appendChild(btn);
    });

    if ((q.trim() || (state.type === "coins" && state.coinMetalFilter)) && listNations.length === 0) {
      const empty = document.createElement("p");
      empty.className = "hint map-search-empty";
      empty.textContent = t("mapSearchNoHits");
      grid.appendChild(empty);
    }

    activeNations.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
    const noneWord = t("timelineNone");
    const yLabel = formatEraYear(year);
    const TIMELINE_NAME_CAP = 90;
    let nameList = activeNations.join(", ") || noneWord;
    if (activeNations.length > TIMELINE_NAME_CAP) {
      const more = activeNations.length - TIMELINE_NAME_CAP;
      nameList =
        activeNations.slice(0, TIMELINE_NAME_CAP).join(", ") +
        t("timelineListTruncated", { count: String(more) });
    }
    timelineInfo.textContent = `${activeNations.length} ${t("timelineNationsPrefix")} ${yLabel}: ${nameList}.`;

    const historicMapNote = document.getElementById("historic-map-note");
    if (historicMapNote) {
      historicMapNote.innerHTML = t("historicMapNoteHtml", {
        yearLabel: yLabel,
        ohmUrl: "https://www.openhistoricalmap.org/",
      });
    }

    const flyQ = q.trim().toLowerCase();
    if (opts.flyToSearchMatch && flyQ && worldMapLeaflet && typeof L !== "undefined") {
      const first = activeForView.find((n) => nationMatchesMapSearch(n, flyQ));
      if (first) {
        const pos = NATION_POSITIONS[first.id];
        if (pos) worldMapLeaflet.flyTo([pos.lat, pos.lng], 4, { duration: 0.55 });
      }
    }
  };

  renderNationsForYear(state.year);

  yearSlider.addEventListener("input", () => {
    state.year = Number(yearSlider.value);
    renderNationsForYear(state.year);
  });

  backHome.addEventListener("click", () => {
    const lang = state.lang;
    const rollWalletCents = state.rollWalletCents;
    const rollInventory = state.rollInventory;
    const rollMuseum = state.rollMuseum;
    state = {
      view: "home",
      type: null,
      nationId: null,
      itemId: null,
      year: 2026,
      mintFilter: "all",
      mapNationQuery: "",
      coinMetalFilter: null,
      gamesTab: "rollhunt",
      rollHunt: null,
      rollWalletCents,
      rollInventory,
      rollMuseum,
      lang,
      detailStrikeFilter: "all",
      detailErrorFilter: "all",
      detailSearchQuery: "",
    };
    render();
  });
}

function renderUsCoinsMaster() {
  const content = cloneTemplate("us-master-reference-template");
  content.querySelector("#us-master-title").textContent = t("usCoinsMasterTitle");
  content.querySelector("#us-master-intro").textContent = t("usCoinsMasterIntro");
  const backBtn = content.querySelector("#back-us-master");
  backBtn.textContent = t("backNation");
  backBtn.addEventListener("click", () => {
    state.view = "nation";
    render();
  });

  const bodyEl = content.querySelector("#us-master-body");
  const parseMd = window.marked?.parse;

  if (typeof parseMd !== "function") {
    bodyEl.innerHTML = `<p class="hint">${t("usCoinsMasterNoMarked")}</p>`;
    app.appendChild(content);
    return;
  }

  if (!window.__markedUsCoinsConfigured) {
    marked.setOptions({ gfm: true });
    window.__markedUsCoinsConfigured = true;
  }

  if (usMasterMdCache.status === "ok" && usMasterMdCache.html != null) {
    bodyEl.innerHTML = usMasterMdCache.html;
  } else if (usMasterMdCache.status === "error") {
    bodyEl.innerHTML = `<p class="hint">${t("usCoinsMasterLoadError")}</p>`;
  } else if (usMasterMdCache.status === "loading") {
    bodyEl.textContent = t("usCoinsMasterLoading");
  } else {
    usMasterMdCache.status = "loading";
    bodyEl.textContent = t("usCoinsMasterLoading");
    fetch("./us-coins-master-database.md")
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.text();
      })
      .then((raw) => {
        usMasterMdCache.html = parseMd(raw);
        usMasterMdCache.status = "ok";
        if (state.view === "usCoinsMaster") render();
      })
      .catch(() => {
        usMasterMdCache.status = "error";
        if (state.view === "usCoinsMaster") render();
      });
  }

  app.appendChild(content);
}

function renderNation() {
  const nation = getCurrentNation();
  const typeData = getCurrentTypeData();
  const content = cloneTemplate("nation-template");
  const backMapBtn = content.querySelector("#back-map");
  const typeLabel = state.type === "coins" ? t("typeCoins") : state.type === "bills" ? t("typeBills") : t("typeMints");
  content.querySelector("#nation-title").textContent = `${displayNationName(nation)} - ${typeLabel}`;
  content.querySelector("#nation-subtitle").textContent =
    state.type === "mints" ? t("nationSubtitleMintFac") : t("nationSubtitleDenom");
  backMapBtn.textContent = t("backMap");
  const mintFieldLabel = content.querySelector("#nation-mint-field-label");
  const mintHelp = content.querySelector("#nation-mint-help");
  if (mintFieldLabel) mintFieldLabel.textContent = t("mintLabel");
  if (mintHelp) mintHelp.textContent = t("mintHelpNation");
  const list = content.querySelector("#item-list");
  const mintSection = content.querySelector("#nation-mint-section");
  const mintSelect = content.querySelector("#nation-mint-select");

  const nationMintMarks = collectMintMarksForNation(nation);
  const showMint = state.type === "coins" && nationMintMarks.length > 0;
  if (showMint) {
    mintSection.hidden = false;
    populateMintSelect(mintSelect, nationMintMarks);
    mintSelect.addEventListener("change", () => {
      state.mintFilter = mintSelect.value;
    });
  }

  if (nation.id === "usa" && state.type === "coins") {
    const card = document.createElement("article");
    card.className = "card nation-master-ref-card";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nation-master-ref-btn";
    btn.textContent = t("btnUsCoinsMasterRef");
    btn.addEventListener("click", () => {
      state.view = "usCoinsMaster";
      render();
    });
    const hint = document.createElement("p");
    hint.className = "hint nation-master-ref-hint";
    hint.textContent = t("usCoinsMasterRefHint");
    card.appendChild(btn);
    card.appendChild(hint);
    list.parentNode.insertBefore(card, list);
  }

  nation.items.forEach((item) => {
    const el = document.createElement("article");
    el.className = "list-item";
    const itemTitle = item.id === "national-circulation" ? t("circulatingItem") : item.name;
    el.innerHTML = `
      <div>
        <strong>${itemTitle}</strong><br />
        <small>${formatEraYear(item.started)} – ${formatEraYear(item.ended)}</small>
      </div>
      <button type="button">${t("open")}</button>
    `;
    el.querySelector("button").addEventListener("click", () => {
      state.itemId = item.id;
      state.detailStrikeFilter = "all";
      state.detailErrorFilter = "all";
      state.detailSearchQuery = "";
      state.view = "detail";
      render();
    });
    list.appendChild(el);
  });

  backMapBtn.addEventListener("click", () => {
    state.itemId = null;
    state.view = "map";
    render();
  });

  app.appendChild(content);
}

function renderDetail() {
  const item = getCurrentItem();
  const nation = getCurrentNation();
  const content = cloneTemplate("denomination-template");
  const backNationBtn = content.querySelector("#back-nation");
  const title = content.querySelector("#denom-title");
  const range = content.querySelector("#denom-range");
  const designSelect = content.querySelector("#design-select");
  const factsList = content.querySelector("#facts-list");
  const sourceCount = content.querySelector("#source-count");
  const sourcesPreview = content.querySelector("#sources-preview");
  const detailTableBody = content.querySelector("#detail-table-body");
  const detailMintBlock = content.querySelector("#detail-mint-block");
  const detailMintSelect = content.querySelector("#detail-mint-select");
  const detailTableClickHint = content.querySelector("#detail-table-click-hint");
  const coinDetailOverlay = content.querySelector("#coin-detail-overlay");
  const coinDetailModalTitleEl = content.querySelector("#coin-detail-modal-title");
  const coinDetailModalBodyEl = content.querySelector("#coin-detail-modal-body");
  const coinDetailModalCloseBtn = content.querySelector("#coin-detail-modal-close");

  const itemTitle = item.id === "national-circulation" ? t("circulatingItem") : item.name;
  title.textContent = `${displayNationName(nation)} - ${itemTitle}`;
  range.innerHTML = `${t("denomCoverage")} ${formatEraYear(item.started)} to ${formatEraYear(item.ended)} <span class="status-chip">${t("historicalChip")}</span>`;
  if (nation.id === "usa" && state.type === "coins") {
    const row = document.createElement("p");
    row.className = "hint us-detail-master-row";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "text-btn";
    btn.textContent = t("btnUsCoinsMasterRefShort");
    btn.addEventListener("click", () => {
      state.view = "usCoinsMaster";
      render();
    });
    row.appendChild(document.createTextNode(`${t("usCoinsMasterRefDetailPrefix")} `));
    row.appendChild(btn);
    range.insertAdjacentElement("afterend", row);
  }
  backNationBtn.textContent = t("backNation");
  const researchTitle = content.querySelector("#research-card-title");
  const detailTableTitle = content.querySelector("#detail-table-title");
  if (researchTitle) researchTitle.textContent = t("researchFactsTitle");
  if (detailTableTitle) detailTableTitle.textContent = t("coinDetailTable");
  if (detailTableClickHint) detailTableClickHint.textContent = t("detailTableClickHint");
  const designLab = content.querySelector('label[for="design-select"]');
  const mintLab = content.querySelector("#detail-mint-block label");
  const strikeLab = content.querySelector('label[for="detail-strike-filter"]');
  const errorLab = content.querySelector('label[for="detail-error-filter"]');
  const searchLab = content.querySelector('label[for="detail-search-input"]');
  if (designLab) designLab.textContent = t("designLabel");
  if (mintLab) mintLab.textContent = t("mintLabel");
  if (strikeLab) strikeLab.textContent = t("detailStrikeFilterLabel");
  if (errorLab) errorLab.textContent = t("detailErrorFilterLabel");
  if (searchLab) searchLab.textContent = t("detailSearchLabel");
  const detailStrikeSelect = content.querySelector("#detail-strike-filter");
  const detailErrorSelect = content.querySelector("#detail-error-filter");
  const detailSearchInput = content.querySelector("#detail-search-input");
  const ths = content.querySelectorAll(".detail-table thead th");
  const thKeys = [
    "thDesign",
    "thDate",
    "thMintmark",
    "thMintFull",
    "thVariety",
    "thStrike",
    "thError",
    "thMintage",
    "thComposition",
  ];
  ths.forEach((th, i) => {
    if (thKeys[i]) th.textContent = t(thKeys[i]);
  });

  const nationMintMarks = collectMintMarksForNation(nation);
  const showMintControls = state.type === "coins" && nationMintMarks.length > 0;
  if (showMintControls) {
    detailMintBlock.hidden = false;
    detailMintSelect.setAttribute("aria-label", t("mintLabel"));
    populateMintSelect(detailMintSelect, nationMintMarks);
    detailMintSelect.addEventListener("change", () => {
      state.mintFilter = detailMintSelect.value;
      paintDesign(designSelect.value);
    });
  }

  const factKey = item.id;
  const facts = Array.isArray(item.researchFacts) && item.researchFacts.length
    ? item.researchFacts
    : DENOMINATION_FACTS[factKey] || [
        "Core denomination timeline and composition checked against U.S. Mint and PCGS references.",
      ];
  facts.forEach((fact) => {
    const li = document.createElement("li");
    li.textContent = fact;
    factsList.appendChild(li);
  });

  const matchedCatalog = nation.id === "usa" ? catalogEntriesForUSDenomination(item.id) : [];
  const sortedCatalog = sortCatalogEntries(matchedCatalog);
  if (sortedCatalog.length >= 3) {
    const slug = US_ITEM_WIKI_FROM_PAGE[item.id] || "Coins_of_the_United_States_dollar";
    const li = document.createElement("li");
    li.textContent = `Wikipedia bibliography harvest: ${sortedCatalog.length} URLs indexed for "${wikiPageTitleFromSlug(slug)}" (clickable list below; government-tagged entries first).`;
    factsList.appendChild(li);
  }

  const sourceLi = document.createElement("li");
  sourceLi.textContent = `Editorial references: ${FACT_SOURCES.join(" | ")}`;
  factsList.appendChild(sourceLi);

  const totalCat = SOURCE_CATALOG.length;
  if (sortedCatalog.length) {
    const slug = US_ITEM_WIKI_FROM_PAGE[item.id] || "Coins_of_the_United_States_dollar";
    const govCount = sortedCatalog.filter((m) => /^government/i.test(m.source || "")).length;
    const shown = Math.min(45, sortedCatalog.length);
    sourceCount.textContent = `Showing ${shown} of ${sortedCatalog.length} catalog URLs matched to "${wikiPageTitleFromSlug(slug)}" for ${item.name} (${govCount} tagged government). Entire downloaded catalog: ${totalCat} URLs across nine U.S. coin Wikipedia articles.`;
  } else if (totalCat) {
    sourceCount.textContent =
      nation.id !== "usa"
        ? `The bibliography file has ${totalCat} URLs (nine U.S. coin Wikipedia articles). Per-nation source buckets for ${displayNationName(nation)} are not wired yet; use general references above.`
        : `Catalog loaded (${totalCat} URLs from U.S. coin Wikipedia articles). This denomination id is not mapped to a dedicated article bucket yet; use the general references above or expand US_ITEM_WIKI_FROM_PAGE in code.`;
  } else {
    sourceCount.textContent = "Source catalog still loading or unavailable.";
  }

  sourcesPreview.innerHTML = "";
  sortedCatalog.slice(0, 45).forEach((entry) => appendCatalogSourceItem(sourcesPreview, entry));

  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = t("allDesigns");
  designSelect.appendChild(allOption);

  item.designs.forEach((design, idx) => {
    const option = document.createElement("option");
    option.value = String(idx);
    option.textContent = design.name;
    designSelect.appendChild(option);
  });

  const strikeOpts = [
    ["all", "detailStrikeFilterAll"],
    ["business", "detailStrikeFilterBusiness"],
    ["proof", "detailStrikeFilterProof"],
  ];
  if (detailStrikeSelect) {
    detailStrikeSelect.innerHTML = "";
    strikeOpts.forEach(([val, key]) => {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = t(key);
      detailStrikeSelect.appendChild(o);
    });
    detailStrikeSelect.value = state.detailStrikeFilter;
    detailStrikeSelect.setAttribute("aria-label", t("detailStrikeFilterLabel"));
    detailStrikeSelect.addEventListener("change", () => {
      state.detailStrikeFilter = detailStrikeSelect.value;
      paintDesign(designSelect.value);
    });
  }

  const errorOpts = [
    ["all", "detailErrorFilterAll"],
    ["no_errors", "detailErrorFilterNoErrors"],
    ["errors_only", "detailErrorFilterErrorsOnly"],
  ];
  if (detailErrorSelect) {
    detailErrorSelect.innerHTML = "";
    errorOpts.forEach(([val, key]) => {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = t(key);
      detailErrorSelect.appendChild(o);
    });
    detailErrorSelect.value = state.detailErrorFilter;
    detailErrorSelect.setAttribute("aria-label", t("detailErrorFilterLabel"));
    detailErrorSelect.addEventListener("change", () => {
      state.detailErrorFilter = detailErrorSelect.value;
      paintDesign(designSelect.value);
    });
  }

  if (detailSearchInput) {
    detailSearchInput.placeholder = t("detailSearchPlaceholder");
    detailSearchInput.value = state.detailSearchQuery;
    detailSearchInput.setAttribute("aria-label", t("detailSearchLabel"));
    detailSearchInput.addEventListener("input", () => {
      state.detailSearchQuery = detailSearchInput.value;
      paintDesign(designSelect.value);
    });
  }

  const closeCoinDetailModal = () => {
    if (coinDetailOverlay) coinDetailOverlay.hidden = true;
    teardownCoinDetailModalListeners();
  };

  const openCoinDetailModal = (coinRow) => {
    if (!coinDetailOverlay || !coinDetailModalTitleEl || !coinDetailModalBodyEl) return;
    const dateDisp = formatDetailTableYearLabel(coinRow.date);
    const paras = buildCoinDetailModalParagraphs(coinRow, nation, item, dateDisp);
    const synth = isSyntheticCoinDetailRow(coinRow, dateDisp);
    coinDetailModalTitleEl.textContent = synth
      ? t("coinDescModalTitlePlaceholder")
      : t("coinDescModalTitle", {
          design: coinRow._designName || "",
          date: dateDisp,
        });
    coinDetailModalBodyEl.innerHTML = "";
    paras.forEach((text) => {
      const p = document.createElement("p");
      p.className = "coin-detail-modal-para";
      p.textContent = text;
      coinDetailModalBodyEl.appendChild(p);
    });
    coinDetailOverlay.hidden = false;
    teardownCoinDetailModalListeners();
    coinDetailModalEscHandler = (ev) => {
      if (ev.key === "Escape") closeCoinDetailModal();
    };
    document.addEventListener("keydown", coinDetailModalEscHandler);
  };

  if (coinDetailModalCloseBtn) {
    coinDetailModalCloseBtn.textContent = "×";
    coinDetailModalCloseBtn.setAttribute("aria-label", t("coinDescModalCloseAria"));
    coinDetailModalCloseBtn.title = t("coinDescModalCloseLabel");
    coinDetailModalCloseBtn.addEventListener("click", closeCoinDetailModal);
  }
  if (coinDetailOverlay) {
    coinDetailOverlay.addEventListener("click", (ev) => {
      if (ev.target === coinDetailOverlay) closeCoinDetailModal();
    });
  }

  const paintDesign = (designKey) => {
    detailTableBody.innerHTML = "";
    const selectedDesigns = designKey === "all" ? item.designs : [item.designs[Number(designKey)]];

    if (!selectedDesigns.length) {
      const row = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 9;
      td.className = "design-cell";
      td.textContent = t("detailNoData");
      row.appendChild(td);
      detailTableBody.appendChild(row);
      return;
    }

    const noErrorsLabel = t("detailNoErrors");
    const nationMintMarksAll = collectMintMarksForNation(nation);
    const useMintFilter =
      state.mintFilter !== "all" && state.type === "coins" && nationMintMarksAll.length > 0;

    const taggedRows = [];

    selectedDesigns.forEach((selected) => {
      const expandedRows = buildDesignDetailExpandedRows(selected, nation, noErrorsLabel);
      const compositionText = selected.composition || "Mixed alloys";
      let displayRows = useMintFilter
        ? expandedRows.filter((r) => r.mintMark === state.mintFilter)
        : expandedRows;
      if (!displayRows.length) {
        displayRows = [
          {
            date: "—",
            mintMark: useMintFilter ? state.mintFilter : "—",
            variety: "—",
            error: useMintFilter
              ? t("detailNoRowsForMint", { m: state.mintFilter })
              : t("detailNoRows"),
            mintage: "—",
            strike: "—",
            mintFacility: useMintFilter ? getMintFullName(state.mintFilter, nation.id) : "—",
          },
        ];
      }
      displayRows.forEach((r) => {
        taggedRows.push({
          ...r,
          _designName: selected.name,
          _designYears: selected.years,
          _compositionText: compositionText,
          _varietyChoiceCount: Array.isArray(selected.varieties) ? selected.varieties.length : 0,
        });
      });
    });

    let flatRows = filterDetailRowsByStrike(taggedRows, state.detailStrikeFilter);
    flatRows = filterDetailRowsByError(flatRows, state.detailErrorFilter, noErrorsLabel);
    flatRows = filterDetailRowsBySearch(flatRows, state.detailSearchQuery);
    flatRows.sort((a, b) => compareDenominationDetailRows(a, b, item));

    if (!flatRows.length) {
      const row = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 9;
      td.className = "design-cell";
      td.textContent = t("detailNoMatchingFilters");
      row.appendChild(td);
      detailTableBody.appendChild(row);
      return;
    }

    let i = 0;
    while (i < flatRows.length) {
      const groupDesign = flatRows[i]._designName;
      let j = i + 1;
      while (j < flatRows.length && flatRows[j]._designName === groupDesign) j += 1;
      const group = flatRows.slice(i, j);
      const rowCount = group.length;

      group.forEach((coinRow, idx) => {
        const row = document.createElement("tr");

        if (idx === 0) {
          const designCell = document.createElement("td");
          designCell.className = "design-cell";
          designCell.rowSpan = rowCount;
          const nameEl = document.createElement("span");
          nameEl.textContent = coinRow._designName;
          designCell.appendChild(nameEl);
          const yearsEl = document.createElement("small");
          yearsEl.className = "design-years";
          yearsEl.textContent = coinRow._designYears;
          designCell.appendChild(yearsEl);
          row.appendChild(designCell);
        }

        const dateCell = document.createElement("td");
        dateCell.className = "date-cell";
        dateCell.textContent = formatDetailTableYearLabel(coinRow.date);
        row.appendChild(dateCell);

        const mintmarkCell = document.createElement("td");
        mintmarkCell.className = "mintmark-cell";
        mintmarkCell.textContent = coinRow.mintMark;
        row.appendChild(mintmarkCell);

        const mintFacCell = document.createElement("td");
        mintFacCell.className = "mint-facility-cell";
        mintFacCell.textContent = coinRow.mintFacility ?? getMintFullName(coinRow.mintMark, nation.id);
        row.appendChild(mintFacCell);

        const varietyCell = document.createElement("td");
        varietyCell.className = "variety-cell";
        varietyCell.textContent = detailVarietyDisplayLabel(coinRow);
        row.appendChild(varietyCell);

        const strikeCell = document.createElement("td");
        strikeCell.className = "strike-cell";
        strikeCell.textContent = coinRow.strike ?? strikeFromVariety(coinRow.variety);
        row.appendChild(strikeCell);

        const errorCell = document.createElement("td");
        errorCell.className = "error-cell";
        errorCell.textContent = coinRow.error;
        row.appendChild(errorCell);

        const mintageCell = document.createElement("td");
        mintageCell.className = "mintage-cell";
        mintageCell.textContent = coinRow.mintage;
        row.appendChild(mintageCell);

        const compositionCell = document.createElement("td");
        compositionCell.className = "composition-cell";
        compositionCell.textContent = coinRow._compositionText ?? "Mixed alloys";
        row.appendChild(compositionCell);

        const dateDispForRow = formatDetailTableYearLabel(coinRow.date);
        row.classList.add("detail-table__row--interactive");
        row.tabIndex = 0;
        row.setAttribute(
          "aria-label",
          t("coinDescRowAria", {
            design: coinRow._designName || "",
            date: dateDispForRow,
          }),
        );
        row.addEventListener("click", () => openCoinDetailModal(coinRow));
        row.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            openCoinDetailModal(coinRow);
          }
        });

        detailTableBody.appendChild(row);
      });

      i = j;
    }
  };

  paintDesign("all");
  designSelect.addEventListener("change", () => {
    paintDesign(designSelect.value);
  });

  backNationBtn.addEventListener("click", () => {
    state.detailStrikeFilter = "all";
    state.detailErrorFilter = "all";
    state.detailSearchQuery = "";
    state.view = "nation";
    render();
  });

  app.appendChild(content);
}

function wireChromeLogoHome() {
  const btn = document.getElementById("logo-home");
  if (!btn || btn.dataset.wiredHome === "1") return;
  btn.dataset.wiredHome = "1";
  btn.addEventListener("click", () => {
    const lang = state.lang;
    const rollWalletCents = state.rollWalletCents;
    const rollInventory = state.rollInventory;
    const rollMuseum = state.rollMuseum;
    state = {
      view: "home",
      type: null,
      nationId: null,
      itemId: null,
      year: 2026,
      mintFilter: "all",
      mapNationQuery: "",
      coinMetalFilter: null,
      gamesTab: "rollhunt",
      rollHunt: null,
      rollWalletCents,
      rollInventory,
      rollMuseum,
      lang,
      detailStrikeFilter: "all",
      detailErrorFilter: "all",
      detailSearchQuery: "",
    };
    render();
  });
}

wireChromeLogoHome();
render();

fetch("./sources-catalog.json")
  .then((response) => response.json())
  .then((data) => {
    SOURCE_CATALOG = Array.isArray(data) ? data : [];
    render();
  })
  .catch(() => {
    SOURCE_CATALOG = [];
  });
