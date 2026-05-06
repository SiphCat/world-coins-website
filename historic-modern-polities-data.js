/**
 * Illustrative 20th-century polities (coins/bills map) — merged like ancients in app.js.
 * Years CE. Not exhaustive; includes USSR as requested.
 */
window.HISTORIC_MODERN_POLITIES_RAW = [
  {
    id: "historic-ussr",
    name: "USSR (Soviet Union)",
    activeFrom: 1923,
    activeTo: 1991,
    lat: 55.76,
    lng: 37.62,
    mintMap: {
      M: "Moscow Mint — commemorative & circulation roubles",
      L: "Leningrad (St. Petersburg) Mint — mass coinage",
    },
    items: [
      {
        id: "ussr-rouble-kopek",
        name: "Soviet rouble & kopeck coinage",
        started: 1923,
        ended: 1991,
        researchFacts: [
          "State Bank of the USSR coordinated emission; Leningrad and Moscow were principal striking centres for circulation.",
          "Alloy shifts (silver to cupronickel, brass commemorative programmes) track monetary policy across the Soviet period.",
        ],
        designs: [
          {
            name: "State emblem / denomination circulation types",
            years: "1961–1991",
            start: 1961,
            end: 1991,
            mintMarks: ["M", "L"],
            errors: ["Rotation misalignment (illustrative)", "Weak relief from worn dies"],
            varieties: ["Proof Leningrad sets", "Standard circulation"],
            composition: "Cupronickel & brass; struck",
          },
        ],
      },
    ],
  },
  {
    id: "historic-yugoslavia",
    name: "Yugoslavia (SFR)",
    activeFrom: 1945,
    activeTo: 1992,
    lat: 44.82,
    lng: 20.46,
    mintMap: { B: "Belgrade — federal dinar coinage" },
    items: [
      {
        id: "yugo-dinar",
        name: "Yugoslav dinar coinage",
        started: 1945,
        ended: 1992,
        researchFacts: ["Illustrative federal issues struck chiefly at Belgrade across successive dinar reforms."],
        designs: [
          {
            name: "Socialist federation circulation types",
            years: "1976–1989",
            start: 1976,
            end: 1989,
            mintMarks: ["B"],
            errors: ["Die fatigue legends (illustrative)"],
            varieties: ["Commemorative high-nickel issues"],
            composition: "Cupronickel & zinc-coated steel; struck",
          },
        ],
      },
    ],
  },
  {
    id: "historic-east-germany",
    name: "East Germany (GDR)",
    activeFrom: 1949,
    activeTo: 1990,
    lat: 52.52,
    lng: 13.41,
    mintMap: { B: "Berlin (East) — mark of the GDR" },
    items: [
      {
        id: "gdr-mark-coins",
        name: "GDR mark coinage",
        started: 1949,
        ended: 1990,
        researchFacts: ["State emission of aluminium-bronze and cupronickel marks for domestic circulation."],
        designs: [
          {
            name: "National emblem / denomination types",
            years: "1968–1990",
            start: 1968,
            end: 1990,
            mintMarks: ["B"],
            errors: ["Clipped planchet (illustrative)"],
            varieties: ["Commemorative 5-mark modules"],
            composition: "Aluminium-bronze & cupronickel; struck",
          },
        ],
      },
    ],
  },
  {
    id: "historic-czechoslovakia",
    name: "Czechoslovakia",
    activeFrom: 1918,
    activeTo: 1992,
    lat: 50.09,
    lng: 14.44,
    mintMap: { K: "Kremnica (historically Košice region supply)", P: "Prague — koruna coinage" },
    items: [
      {
        id: "cs-koruna",
        name: "Czechoslovak koruna coinage",
        started: 1918,
        ended: 1992,
        researchFacts: ["Kremnica and Prague supplied much of the koruna circulation across the federation period."],
        designs: [
          {
            name: "Crowned lion / denomination circulation",
            years: "1953–1990",
            start: 1953,
            end: 1990,
            mintMarks: ["P", "K"],
            errors: ["Weak crown detail (illustrative)"],
            varieties: ["Proof sets", "Business strikes"],
            composition: "Cupronickel & aluminium; struck",
          },
        ],
      },
    ],
  },
];
