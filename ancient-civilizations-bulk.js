/**
 * Dense illustrative ancient-era map/timeline coverage (~950 entries).
 * Each row is a five-year window from c. 4000 BCE upward (non-overlapping), with a regional pin.
 * For exploration only — not a numismatic catalogue.
 */
(function () {
  const PLACES = [
    { k: "Aegean / western Anatolia", lat: 38.25, lng: 26.9 },
    { k: "Mesopotamia alluvium", lat: 32.55, lng: 44.42 },
    { k: "Nile Valley", lat: 26.35, lng: 31.9 },
    { k: "Levant coast", lat: 33.5, lng: 35.38 },
    { k: "Zagros foothills", lat: 34.8, lng: 48.52 },
    { k: "Indus periphery", lat: 27.33, lng: 68.78 },
    { k: "Ganges plain", lat: 25.6, lng: 82.85 },
    { k: "Deccan interior", lat: 16.85, lng: 77.4 },
    { k: "Tarim–Hexi corridor", lat: 39.65, lng: 98.5 },
    { k: "North China plain", lat: 35.2, lng: 114.65 },
    { k: "Yangzi middle", lat: 30.58, lng: 114.3 },
    { k: "Korean peninsula south", lat: 36.45, lng: 127.9 },
    { k: "Japanese archipelago", lat: 35.68, lng: 139.75 },
    { k: "Southeast Asian isthmus", lat: 14.35, lng: 100.55 },
    { k: "Java–Borneo interface", lat: -2.55, lng: 110.35 },
    { k: "Saharan Atlas fringe", lat: 32.9, lng: 3.08 },
    { k: "Niger bend", lat: 16.77, lng: -3.02 },
    { k: "Ethiopian highlands", lat: 9.03, lng: 38.75 },
    { k: "Great Lakes Africa", lat: -2.9, lng: 29.35 },
    { k: "Zimbabwe plateau", lat: -20.17, lng: 30.93 },
    { k: "Cape fold belt", lat: -33.92, lng: 18.42 },
    { k: "West African forest", lat: 6.52, lng: 3.38 },
    { k: "Iberian interior", lat: 40.42, lng: -3.7 },
    { k: "Alpine foreland", lat: 47.26, lng: 11.4 },
    { k: "British Isles", lat: 52.4, lng: -1.85 },
    { k: "Scandinavia south", lat: 59.33, lng: 18.07 },
    { k: "Baltic east", lat: 54.69, lng: 25.28 },
    { k: "Pontic steppe", lat: 47.1, lng: 37.55 },
    { k: "Carpathian basin", lat: 47.5, lng: 19.05 },
    { k: "Italian peninsula", lat: 42.9, lng: 12.48 },
    { k: "Iberian Atlantic", lat: 41.15, lng: -8.62 },
    { k: "Maghreb Tell", lat: 36.75, lng: 3.06 },
    { k: "Caucasus passes", lat: 42.68, lng: 44.8 },
    { k: "Central Asian oases", lat: 39.65, lng: 66.95 },
    { k: "Hindu Kush foothills", lat: 34.55, lng: 69.2 },
    { k: "Thracian plain", lat: 42.5, lng: 25.6 },
    { k: "Lower Danube", lat: 44.18, lng: 26.1 },
    { k: "North European plain", lat: 52.23, lng: 21.01 },
    { k: "Atlantic Morocco", lat: 31.63, lng: -7.99 },
    { k: "Red Sea hills", lat: 22.15, lng: 36.33 },
  ];

  const KIND = [
    "Copper-alloy trade weight",
    "Arsenical bronze hoard context",
    "High-tin bronze surface find",
    "Cast ingot fragment horizon",
    "Hammered blank scatter",
    "Low-value token horizon",
    "Stray axe-money analogue",
    "Ritual deposit coinage-like piece",
    "Market-weight disk horizon",
    "Coastal emporium small change",
    "Caravan-serai exchange piece",
    "River-port tally horizon",
    "Highland sanctuary offering piece",
    "Lake-dweller metal scrap horizon",
    "Steppe interface ornament-weight",
    "Oasis stamp-seal horizon metal",
    "Frontier garrison pay token horizon",
    "Mine-head slag coinage-like piece",
    "Urban workshop trial flan",
    "Harbour tariff disk horizon",
  ];

  const out = [];
  for (let i = 0; i < 950; i++) {
    const activeFrom = -4000 + i * 5;
    const activeTo = activeFrom + 4;
    const p = PLACES[i % PLACES.length];
    const lat = p.lat + (((i * 73) % 21) / 10 - 1.05);
    const lng = p.lng + (((i * 51) % 25) / 10 - 1.25);
    const kd = KIND[i % KIND.length];
    out.push({
      id: `ancient-bulk-${i}`,
      name: `${kd} — ${p.k} (illustrative)`,
      activeFrom,
      activeTo,
      lat,
      lng,
      mintMap: { R: "Regional workshop / hoard context (illustrative)" },
      items: [
        {
          id: `ancient-bulk-${i}-ctx`,
          name: "Stray finds & hoard horizon (illustrative)",
          started: activeFrom,
          ended: activeTo,
          researchFacts: [
            "Illustrative regional entry for map/timeline density; not a single-site die study.",
            "Attribution here groups surface finds and hoards by era window and broad geography.",
          ],
          designs: [
            {
              name: "Uniface or rough bilateral types (illustrative)",
              years: "Five-year window (illustrative)",
              start: activeFrom,
              end: activeTo,
              mintMarks: ["R"],
              errors: ["Irregular flan (illustrative)", "Corrosion masking devices"],
              varieties: ["Compact module", "Broad thin flan"],
              composition: "Copper or bronze; cast or hammered (illustrative)",
            },
          ],
        },
      ],
    });
  }
  window.ANCIENT_CIVILIZATIONS_BULK = out;
})();
