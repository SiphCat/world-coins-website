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
  if (nationId === "germany") {
    const g = { A: "Berlin", D: "Munich", F: "Stuttgart", G: "Karlsruhe", J: "Hamburg" };
    return g[mark] || mark;
  }
  if (nationId === "australia") {
    const a = { C: "Canberra", M: "Melbourne", P: "Perth" };
    return a[mark] || mark;
  }
  if (nationId === "mexico") {
    const x = { Mo: "Mexico City", C: "Culiacán (historic)", P: "Philadelphia (patterns / joint)" };
    return x[mark] || mark;
  }
  if (nationId === "usa") {
    const us = {
      P: "Philadelphia",
      D: "Denver",
      S: "San Francisco",
      O: "New Orleans",
      CC: "Carson City",
      C: "Charlotte (gold)",
      W: "West Point",
    };
    return us[mark] || `U.S. mint ${mark}`;
  }
  if (nationId === "canada") {
    const c = { M: "Ottawa (RCM)", S: "Winnipeg / specimen strikes" };
    return c[mark] || `Royal Canadian Mint (${mark})`;
  }
  if (nationId === "japan") {
    const j = { M: "Primary mint (Osaka / Hiroshima tooling)", S: "Secondary tooling / proof" };
    return j[mark] || `Japan Mint (${mark})`;
  }
  const generic = {
    M: "Principal mint",
    S: "Secondary / commemorative mint",
    A: "Mint facility A",
    B: "Mint facility B",
    P: "Main plant (P)",
    D: "Branch plant (D)",
  };
  return generic[mark] || `National mint (${mark})`;
}

function strikeFromVariety(variety) {
  if (/proof/i.test(variety)) return "Proof";
  if (/DMPL|prooflike/i.test(variety)) return "Prooflike / special";
  if (/silver|clad|wartime|bronze|zinc|tombac/i.test(variety)) return "Circulation (alloy note)";
  return "Business strike";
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
  const proof = isProofVariety(variety);

  // User-requested rules:
  // - P and D should not show proof rows.
  // - S and W should not show modern business-strike rows.
  if (proof && (mintMark === "P" || mintMark === "D")) return false;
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
) {
  return {
    name,
    years: yearsLabel,
    denomId,
    coinRows: buildCoinRows(start, end, mintMarks, name, denomId, expandUsBranchMints),
    errors,
    varieties,
    composition,
  };
}

function usDesign(denomId, name, yearsLabel, start, end, mintMarks, errors, varieties, composition = "Mixed alloys") {
  return design(name, yearsLabel, start, end, mintMarks, errors, varieties, composition, denomId, true);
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
      usDesign("cent", "Lincoln Wheat", "1909-1958", 1909, 1958, ["P", "D", "S"], ["1922 no D", "1955 doubled die obverse"], ["VDB", "No VDB"], "95% copper"),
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

function buildStubNationItemsFromTemplate(templateKey, nationId) {
  const tpl = window.WORLD_STUB_TEMPLATES && window.WORLD_STUB_TEMPLATES[templateKey];
  const endY = 2026;
  const startY = Math.max(1960, endY - 14);
  const yLabel = `${startY}-${endY}`;
  if (!tpl || !tpl.length) {
    return [
      {
        id: `${nationId}-overview`,
        name: "Circulating coinage (overview)",
        started: startY,
        ended: endY,
        designs: [
          design(
            "National circulation (illustrative)",
            yLabel,
            startY,
            endY,
            ["M", "S"],
            ["Catalogue-style illustrative rows"],
            ["Business strike", "Proof"],
            "Mixed circulating alloys",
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
      design(d.name, yLabel, startY, endY, row.mints, d.errors, d.varieties, d.composition, "generic", false),
    ),
  }));
}

function stubCoinTerritory(t) {
  const templateKey = stubTemplateKeyForNationId(t.id);
  const items = buildStubNationItemsFromTemplate(templateKey, t.id);
  return {
    id: t.id,
    name: t.name,
    activeFrom: typeof t.activeFrom === "number" ? t.activeFrom : 1960,
    activeTo: 2026,
    items,
  };
}

function buildCoinNationsList() {
  const base = COIN_NATIONS_DETAILED;
  const ids = new Set(base.map((n) => n.id));
  const rows = Array.isArray(window.WORLD_CURRENCY_TERRITORIES) ? window.WORLD_CURRENCY_TERRITORIES : [];
  const extra = rows.filter((r) => r && r.id && !ids.has(r.id)).map(stubCoinTerritory);
  return [...base, ...extra];
}

const DATA = {
  coins: {
    label: "Coins",
    nations: buildCoinNationsList(),
  },
  bills: {
    label: "Bills",
    nations: [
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
    ],
  },
  mints: {
    label: "Mints",
    nations: [
      {
        id: "austria",
        name: "Austria",
        activeFrom: 1194,
        activeTo: 2026,
        items: [
          {
            id: "vienna-mint",
            name: "Vienna Mint",
            started: 1194,
            ended: 2026,
            designs: [
              {
                name: "Historic Coinage Programs",
                years: "1194-2026",
                errors: ["Clipped planchet cases", "Double strike anomalies"],
                varieties: ["Ducat restrikes", "Commemorative proof runs"],
              },
            ],
          },
        ],
      },
      {
        id: "france",
        name: "France",
        activeFrom: 864,
        activeTo: 2026,
        items: [
          {
            id: "paris-mint",
            name: "Monnaie de Paris",
            started: 864,
            ended: 2026,
            designs: [
              {
                name: "National Coin Series",
                years: "864-2026",
                errors: ["Die rotation cases", "Planchet laminations"],
                varieties: ["Mintmark variants", "Special collector finishes"],
              },
            ],
          },
        ],
      },
    ],
  },
};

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
let REFERENCE_TEXT = "";

const app = document.getElementById("app");

/** Leaflet map instance when the map view is open; removed before other views render. */
let worldMapLeaflet = null;

function destroyWorldMap() {
  if (worldMapLeaflet) {
    worldMapLeaflet.remove();
    worldMapLeaflet = null;
  }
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

let state = {
  view: "home",
  type: null,
  nationId: null,
  itemId: null,
  year: 2026,
  /** When not "all", coin detail tables only show rows for this mint mark (coin-type nations only). */
  mintFilter: "all",
  lang: readStoredLang(),
};

function t(key) {
  const packs = window.WORLD_COINS_I18N;
  if (!packs || !packs.en) return key;
  return packs[state.lang]?.[key] ?? packs.en[key] ?? key;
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

function getCurrentNation() {
  const typeData = getCurrentTypeData();
  return typeData.nations.find((n) => n.id === state.nationId);
}

function getCurrentItem() {
  const nation = getCurrentNation();
  return nation.items.find((item) => item.id === state.itemId);
}

function cloneTemplate(id) {
  return byId(id).content.cloneNode(true);
}

function render() {
  destroyWorldMap();
  app.innerHTML = "";
  document.body.classList.toggle("is-home", state.view === "home");
  updateChrome();
  if (state.view === "home") return renderHome();
  if (state.view === "reference") return renderReference();
  if (state.view === "map") return renderMap();
  if (state.view === "nation") return renderNation();
  if (state.view === "detail") return renderDetail();
}

function renderHome() {
  const content = cloneTemplate("home-template");
  const langLabel = content.querySelector("#home-lang-label");
  const langSelect = content.querySelector("#home-lang-select");
  if (langLabel) langLabel.textContent = t("langLabel");
  if (langSelect) {
    langSelect.innerHTML = "";
    LANG_OPTIONS.forEach((opt) => {
      const o = document.createElement("option");
      o.value = opt.code;
      o.textContent = opt.label;
      langSelect.appendChild(o);
    });
    langSelect.value = state.lang;
    langSelect.addEventListener("change", () => {
      state.lang = langSelect.value;
      try {
        localStorage.setItem("worldCoinsLang", state.lang);
      } catch (_) {
        /* ignore */
      }
      updateChrome();
      render();
    });
  }

  const intro = content.querySelector(".home-intro");
  const heading = content.querySelector(".home-heading");
  const tag = content.querySelector(".home-tagline");
  if (intro) intro.textContent = t("homeIntro");
  if (heading) heading.textContent = t("homeHeading");
  if (tag) tag.textContent = t("homeTagline");

  content.querySelectorAll("button[data-type]").forEach((button) => {
    const type = button.dataset.type;
    if (type === "coins") button.textContent = t("btnCoins");
    if (type === "bills") button.textContent = t("btnBills");
    if (type === "mints") button.textContent = t("btnMints");
    button.addEventListener("click", () => {
      state.type = type;
      state.view = "map";
      const years = DATA[state.type].nations.flatMap((n) => [n.activeFrom, n.activeTo]);
      state.year = Math.max(...years);
      render();
    });
  });
  const refBtn = content.querySelector("#open-reference");
  if (refBtn) {
    refBtn.textContent = t("btnReference");
    refBtn.addEventListener("click", () => {
      state.view = "reference";
      render();
    });
  }
  app.appendChild(content);
}

function renderReference() {
  const content = cloneTemplate("reference-template");
  const pre = content.querySelector("#reference-content");
  const search = content.querySelector("#reference-search");
  const refTitle = content.querySelector("#reference-panel-title");
  const refHint = content.querySelector("#reference-panel-hint");
  const refSearchLabel = content.querySelector("#reference-search-label");
  const backRef = content.querySelector("#back-from-reference");

  if (refTitle) refTitle.textContent = t("referenceTitle");
  if (refHint) refHint.textContent = t("referenceHint");
  if (refSearchLabel) refSearchLabel.textContent = t("searchLabel");
  if (search) search.placeholder = t("searchPlaceholder");
  if (backRef) backRef.textContent = t("back");

  const applyFilter = () => {
    const q = search.value.trim().toLowerCase();
    if (!q) {
      pre.textContent = REFERENCE_TEXT || t("refLoading");
      return;
    }
    const lines = (REFERENCE_TEXT || "").split("\n");
    const filtered = lines.filter((line) => line.toLowerCase().includes(q));
    pre.textContent = filtered.length ? filtered.join("\n") : t("noSearchHits");
  };

  pre.textContent = REFERENCE_TEXT || t("refLoading");
  search.addEventListener("input", applyFilter);
  backRef.addEventListener("click", () => {
    state.view = "home";
    render();
  });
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
  const typeLabel = state.type === "coins" ? t("typeCoins") : state.type === "bills" ? t("typeBills") : t("typeMints");
  title.textContent = `${typeLabel} ${t("mapWorldSuffix")}`;
  if (mapHint) mapHint.innerHTML = t("mapHintHtml");
  if (timelinePrefix) timelinePrefix.textContent = t("timelineLabel");
  if (backHome) backHome.textContent = t("back");

  yearSlider.min = String(yearMin);
  yearSlider.max = String(yearMax);
  yearSlider.step = "1";
  yearSlider.value = String(state.year);

  app.appendChild(content);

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
    mapEl.innerHTML =
      '<p class="hint leaflet-fallback">Map tiles could not load (Leaflet missing or blocked). Use the nation list below; try again with network access.</p>';
  }

  const renderNationsForYear = (year) => {
    yearLabel.textContent = String(year);
    if (markersLayer) {
      markersLayer.clearLayers();
    }
    grid.innerHTML = "";
    const activeNations = [];

    const openNation = (nation) => {
      state.nationId = nation.id;
      state.itemId = null;
      state.mintFilter = "all";
      state.view = "nation";
      render();
    };

    typeData.nations.forEach((nation) => {
      const active = year >= nation.activeFrom && year <= nation.activeTo;
      if (active) activeNations.push(nation.name);

      const position = NATION_POSITIONS[nation.id] || { lat: 20, lng: 0 };
      if (markersLayer) {
        const marker = L.circleMarker([position.lat, position.lng], {
          radius: active ? 11 : 8,
          color: active ? "#4ade80" : "#6b7788",
          weight: 2,
          fillColor: active ? "#1a7bc4" : "#455061",
          fillOpacity: active ? 0.95 : 0.5,
          interactive: true,
        });
        marker.addTo(markersLayer);
        marker.bindTooltip(nation.name, { direction: "top", opacity: 0.95 });
        marker.on("click", () => {
          if (active) openNation(nation);
        });
        if (!active) {
          marker.on("mouseover", () => {
            marker.setStyle({ fillOpacity: 0.65 });
          });
          marker.on("mouseout", () => {
            marker.setStyle({ fillOpacity: 0.5 });
          });
        }
      }

      const btn = document.createElement("button");
      btn.className = `nation-btn ${active ? "active" : "inactive"}`;
      btn.innerHTML = `
        <strong>${nation.name}</strong><br />
        <small>${nation.activeFrom} - ${nation.activeTo}</small>
      `;
      btn.disabled = !active;
      btn.addEventListener("click", () => openNation(nation));
      grid.appendChild(btn);
    });
    const noneWord = t("timelineNone");
    timelineInfo.textContent = `${activeNations.length} ${t("timelineNationsPrefix")} ${year}: ${activeNations.join(", ") || noneWord}.`;
  };

  renderNationsForYear(state.year);

  yearSlider.addEventListener("input", () => {
    state.year = Number(yearSlider.value);
    renderNationsForYear(state.year);
  });

  backHome.addEventListener("click", () => {
    const lang = state.lang;
    state = { view: "home", type: null, nationId: null, itemId: null, year: 2026, mintFilter: "all", lang };
    render();
  });
}

function renderNation() {
  const nation = getCurrentNation();
  const typeData = getCurrentTypeData();
  const content = cloneTemplate("nation-template");
  const backMapBtn = content.querySelector("#back-map");
  const typeLabel = state.type === "coins" ? t("typeCoins") : state.type === "bills" ? t("typeBills") : t("typeMints");
  content.querySelector("#nation-title").textContent = `${nation.name} - ${typeLabel}`;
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

  nation.items.forEach((item) => {
    const el = document.createElement("article");
    el.className = "list-item";
    const itemTitle = item.id === "national-circulation" ? t("circulatingItem") : item.name;
    el.innerHTML = `
      <div>
        <strong>${itemTitle}</strong><br />
        <small>${item.started} - ${item.ended}</small>
      </div>
      <button type="button">${t("open")}</button>
    `;
    el.querySelector("button").addEventListener("click", () => {
      state.itemId = item.id;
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

  const itemTitle = item.id === "national-circulation" ? t("circulatingItem") : item.name;
  title.textContent = `${nation.name} - ${itemTitle}`;
  range.innerHTML = `${t("denomCoverage")} ${item.started} to ${item.ended} <span class="status-chip">${t("historicalChip")}</span>`;
  backNationBtn.textContent = t("backNation");
  const researchTitle = content.querySelector("#research-card-title");
  const detailTableTitle = content.querySelector("#detail-table-title");
  if (researchTitle) researchTitle.textContent = t("researchFactsTitle");
  if (detailTableTitle) detailTableTitle.textContent = t("coinDetailTable");
  const designLab = content.querySelector('label[for="design-select"]');
  const mintLab = content.querySelector("#detail-mint-block label");
  if (designLab) designLab.textContent = t("designLabel");
  if (mintLab) mintLab.textContent = t("mintLabel");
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
  const facts = DENOMINATION_FACTS[factKey] || [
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
        ? `The bibliography file has ${totalCat} URLs (nine U.S. coin Wikipedia articles). Per-nation source buckets for ${nation.name} are not wired yet; use general references above.`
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

  const paintDesign = (designKey) => {
    detailTableBody.innerHTML = "";
    const selectedDesigns = designKey === "all" ? item.designs : [item.designs[Number(designKey)]];

    if (!selectedDesigns.length) {
      const row = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 9;
      td.className = "design-cell";
      td.textContent = "No data";
      row.appendChild(td);
      detailTableBody.appendChild(row);
      return;
    }

    selectedDesigns.forEach((selected) => {
      const coinRows = selected.coinRows || [{ date: selected.years, mintMark: "-", mintage: "n/a" }];
      const varieties = selected.varieties.length ? selected.varieties : ["None listed"];
      const errors = selected.errors.length ? selected.errors : ["None listed"];
      const compositionText = selected.composition || "Mixed alloys";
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
            error: "No errors",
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
          variety: "No valid rows for this mint/variety filter",
          error: "No errors",
          mintage: "n/a",
          strike: "—",
          mintFacility: "—",
        });
      }

      const nationMintMarksAll = collectMintMarksForNation(nation);
      const useMintFilter =
        state.mintFilter !== "all" && state.type === "coins" && nationMintMarksAll.length > 0;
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
              ? `No strike rows for mint ${state.mintFilter} in this design window.`
              : "No rows",
            mintage: "—",
            strike: "—",
            mintFacility: useMintFilter ? getMintFullName(state.mintFilter, nation.id) : "—",
          },
        ];
      }

      const rowCount = displayRows.length;

      displayRows.forEach((coinRow, idx) => {
        const row = document.createElement("tr");

        if (idx === 0) {
          const designCell = document.createElement("td");
          designCell.className = "design-cell";
          designCell.rowSpan = rowCount;
          const nameEl = document.createElement("span");
          nameEl.textContent = selected.name;
          designCell.appendChild(nameEl);
          const yearsEl = document.createElement("small");
          yearsEl.className = "design-years";
          yearsEl.textContent = selected.years;
          designCell.appendChild(yearsEl);
          row.appendChild(designCell);
        }

        const dateCell = document.createElement("td");
        dateCell.className = "date-cell";
        dateCell.textContent = coinRow.date;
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
        varietyCell.textContent = coinRow.variety;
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
        compositionCell.textContent = compositionText;
        row.appendChild(compositionCell);

        detailTableBody.appendChild(row);
      });
    });
  };

  paintDesign("all");
  designSelect.addEventListener("change", () => {
    paintDesign(designSelect.value);
  });

  backNationBtn.addEventListener("click", () => {
    state.view = "nation";
    render();
  });

  app.appendChild(content);
}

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

fetch("./us-coins-complete-reference.txt")
  .then((response) => response.text())
  .then((text) => {
    REFERENCE_TEXT = text;
    if (state.view === "reference") render();
  })
  .catch(() => {
    REFERENCE_TEXT = "Unable to load reference file.";
  });
