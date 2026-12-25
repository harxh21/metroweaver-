const CITY = {
  name: "Vasai-Virar area",

  settings: {
    widthKm: 13.9,
    heightKm: 13.2,
    speedKmph: 32,
    transferPenaltyMin: 5,
    walkRadiusKm: 1,
    budgetKm: 45,
    crossingMultiplier: 2
  },

  areas: [
    { id: "chandansar", name: "Chandansar",         x: 0.72, y: 0.00, weight: 2, isRailway: false },
    { id: "globalcity", name: "Global City",        x: 0.40, y: 0.02, weight: 2, isRailway: false },
    { id: "agashi",     name: "Agashi",             x: 0.21, y: 0.08, weight: 3, isRailway: false },
    { id: "arnala",     name: "Arnala",             x: 0.00, y: 0.08, weight: 2, isRailway: false },
    { id: "virar",      name: "Virar station",      x: 0.49, y: 0.13, weight: 5, isRailway: true  },
    { id: "pelhar",     name: "Pelhar",             x: 1.00, y: 0.22, weight: 3, isRailway: false },
    { id: "bolinj",     name: "Bolinj",             x: 0.36, y: 0.23, weight: 3, isRailway: false },
    { id: "rajodi",     name: "Rajodi",             x: 0.10, y: 0.37, weight: 2, isRailway: false },
    { id: "nalasopara", name: "Nalasopara station", x: 0.54, y: 0.44, weight: 5, isRailway: true  },
    { id: "waliv",      name: "Waliv",              x: 0.86, y: 0.45, weight: 4, isRailway: false },
    { id: "achole",     name: "Achole",             x: 0.61, y: 0.50, weight: 4, isRailway: false, side: "left" },
    { id: "sativali",   name: "Sativali",           x: 0.98, y: 0.50, weight: 3, isRailway: false },
    { id: "evershine",  name: "Evershine City",     x: 0.68, y: 0.52, weight: 4, isRailway: false },
    { id: "golani",     name: "Golani Naka",        x: 0.72, y: 0.59, weight: 3, isRailway: false },
    { id: "nirmal",     name: "Nirmal",             x: 0.23, y: 0.59, weight: 4, isRailway: false },
    { id: "vasairoad",  name: "Vasai Road station", x: 0.64, y: 0.74, weight: 5, isRailway: true  },
    { id: "bhuigaon",   name: "Bhuigaon",           x: 0.18, y: 0.74, weight: 3, isRailway: false },
    { id: "giriz",      name: "Giriz",              x: 0.32, y: 0.79, weight: 2, isRailway: false },
    { id: "manickpur",  name: "Manickpur",          x: 0.59, y: 0.80, weight: 4, isRailway: false },
    { id: "vasaiwest",  name: "Vasai West",         x: 0.51, y: 0.87, weight: 4, isRailway: false },
    { id: "juchandra",  name: "Juchandra",          x: 0.94, y: 0.96, weight: 2, isRailway: false },
    { id: "naigaon",    name: "Naigaon station",    x: 0.74, y: 1.00, weight: 4, isRailway: true  }
  ],

  lines: [
    { id: "red",   name: "Red line",   color: "#D6322E", stations: ["arnala", "agashi", "virar", "nalasopara", "vasairoad", "naigaon"] },
    { id: "blue",  name: "Blue line",  color: "#1F5FA8", stations: ["pelhar", "waliv", "evershine", "achole", "nalasopara", "nirmal", "bhuigaon"] },
    { id: "green", name: "Green line", color: "#2E8B57", stations: ["sativali", "golani", "vasairoad", "manickpur", "vasaiwest"] }
  ],

  barriers: [
    {
      id: "railway",
      name: "Western Railway (schematic)",
      type: "railway",
      userDrawn: false,
      points: [[0.49, 0.13], [0.54, 0.44], [0.64, 0.74], [0.74, 1.00]]
    }
  ]
};