# 🚇 MetroWeaver

**An Interactive Metro Route Planning Prototype for the Vasai-Virar Region**

MetroWeaver is a low-fidelity, interactive metro route planning prototype designed to visualize a proposed metro network across the Vasai-Virar region of Maharashtra, India.

The project allows users to explore metro routes, select starting and destination locations, calculate estimated journey times, and visualize the shortest available route on an interactive map.

## ✨ Features

- **Interactive Metro Map:** Visual representation of the proposed metro network.
- **Multiple Metro Lines:** Three sample metro lines — Red, Blue, and Green.
- **Route Finder:** Select your starting point and destination to find a route.
- **Shortest Path Algorithm:** Uses Dijkstra's algorithm to calculate the shortest travel-time route.
- **Journey Time Estimation:** Calculates estimated travel time based on distance and assumed metro speed.
- **Transfer Information:** Displays the number of interchanges and estimated transfer penalties.
- **Station-Level Details:** Shows stations passed and step-by-step route instructions.
- **Draggable Stations:** Move stations on the map and see route calculations update dynamically.
- **Reset Functionality:** Restore station positions to their original locations.

## 🗺️ Project Coverage

The prototype includes 22 areas across the Vasai-Virar region, including:

- Virar
- Nalasopara
- Vasai Road
- Naigaon
- Global City
- Arnala
- Agashi
- Pelhar
- Waliv
- Evershine City
- Achole
- Sativali
- Golani Naka
- Nirmal
- Bhuigaon
- Manickpur
- Vasai West
- Juchandra
- Bolinj
- Rajodi
- Chandansar
- Giriz

## 🚆 Proposed Metro Lines

| Metro Line | Color | Sample Route |
|---|---|---|
| Red Line | 🔴 Red | Arnala – Agashi – Virar – Nalasopara – Vasai Road – Naigaon |
| Blue Line | 🔵 Blue | Pelhar – Waliv – Evershine – Achole – Nalasopara – Nirmal – Bhuigaon |
| Green Line | 🟢 Green | Sativali – Golani – Vasai Road – Manickpur – Vasai West |

## 🛠️ Technologies Used

- HTML5
- CSS3
- JavaScript
- SVG (Scalable Vector Graphics)
- Dijkstra's Shortest Path Algorithm

No external libraries or frameworks are required.

## 📂 Project Structure

```text
MetroWeaver/
│
├── index.html   # Main webpage and user interface
├── data.js      # Metro stations, locations and line data
├── map.js       # Map rendering and route calculation logic
└── README.md    # Project documentation
```

## 🚀 Getting Started

1. Clone the repository:

```bash
git clone https://github.com/harxh21/metroweaver.git
```

2. Navigate to the project directory:

```bash
cd metroweaver
```

3. Open `index.html` in your web browser.

No installation or build process is required.

## 🧮 How It Works

MetroWeaver uses Dijkstra's shortest path algorithm to calculate the fastest available route between two metro-connected locations.

The prototype uses:
- Assumed metro speed: 32 km/h
- Transfer penalty: 5 minutes
- Estimated regional map dimensions: 13.9 km × 13.2 km

Travel times are calculated using approximate distances between station coordinates.

## ⚠️ Important Disclaimer

MetroWeaver is currently a **Stage 3 low-fidelity working prototype**.

- Metro lines and travel times are sample data.
- The metro network is conceptual and does not represent an officially approved or operational metro system.
- Station positions are approximate visual representations.
- Journey times are algorithmic estimates, not real-world travel predictions.

This project is intended for experimentation, visualization, and demonstrating metro route-planning concepts.

## 🔮 Future Improvements

- Integration of real geographical map data.
- More accurate station coordinates.
- Realistic route and distance calculations.
- Metro fare estimation.
- Mobile-friendly interface improvements.
- Additional metro routes and interchange stations.
- Live transit information, if available.

## 👨‍💻 Author

**harxh21**

GitHub: [@harxh21](https://github.com/harxh21)

---

*MetroWeaver — Connecting the Vasai-Virar Region, One Route at a Time.* 🚇
