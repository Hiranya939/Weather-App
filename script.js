/* =============================================================
   ASSAM WEATHER — script.js
   Designed by Hiranya Das
   -------------------------------------------------------------
   Table of contents:
   1.  Configuration & constants
   2.  DOM element references
   3.  Application state
   4.  Initialization
   5.  City list + dropdown population
   6.  City validation
   7.  Search event handlers
   8.  Search history (localStorage)
   9.  Weather data fetching (current, forecast, AQI, UV)
   10. Rendering — current weather
   11. Rendering — hourly forecast
   12. Rendering — daily forecast
   13. Weather-reactive background
   14. Unit conversion (°C / °F)
   15. Dark mode toggle
   16. Loading overlay helpers
   17. Error handling helpers
   18. Online / offline detection
   19. Date & time helpers
   20. Live clock
============================================================= */


/* =============================================================
   1. CONFIGURATION & CONSTANTS
============================================================= */


const API_KEY = "93941c180a46e0d1026cfa54b1f715aa";

// Base URLs for each OpenWeatherMap endpoint used in this app.
const CURRENT_WEATHER_URL = "https://api.openweathermap.org/data/2.5/weather";
const FORECAST_URL = "https://api.openweathermap.org/data/2.5/forecast";
const AIR_POLLUTION_URL = "https://api.openweathermap.org/data/2.5/air_pollution";
const UV_INDEX_URL = "https://api.openweathermap.org/data/2.5/uvi";

// localStorage keys — namespaced so we don't collide with other apps.
const STORAGE_HISTORY = "assamWeather_searchHistory";
const STORAGE_UNIT = "assamWeather_unit";
const STORAGE_DARK_MODE = "assamWeather_darkMode";

// Maximum number of recent searches to remember.
const MAX_HISTORY_ITEMS = 6;

// -----------------------------------------------------------
// The 25 supported Assam towns, with approximate coordinates.
// Coordinates are used for the Air Quality and UV Index calls,
// which need lat/lon rather than a city name.
// -----------------------------------------------------------
const ASSAM_CITIES = [
  { name: "Guwahati", lat: 26.1445, lon: 91.7362 },
  { name: "Dibrugarh", lat: 27.4728, lon: 94.9120 },
  { name: "Jorhat", lat: 26.7509, lon: 94.2037 },
  { name: "Tezpur", lat: 26.6338, lon: 92.8000 },
  { name: "Silchar", lat: 24.8333, lon: 92.7789 },
  { name: "Nagaon", lat: 26.3480, lon: 92.6840 },
  { name: "Barpeta", lat: 26.3220, lon: 91.0060 },
  { name: "Tinsukia", lat: 27.4898, lon: 95.3597 },
  { name: "Sivasagar", lat: 26.9850, lon: 94.6380 },
  { name: "Goalpara", lat: 26.1660, lon: 90.6260 },
  { name: "Nalbari", lat: 26.4460, lon: 91.4370 },
  { name: "Mangaldoi", lat: 26.4390, lon: 92.0300 },
  { name: "Dhemaji", lat: 27.4830, lon: 94.5840 },
  { name: "Morigaon", lat: 26.2520, lon: 92.3400 },
  { name: "Bongaigaon", lat: 26.4830, lon: 90.5580 },
  { name: "Kokrajhar", lat: 26.4010, lon: 90.2720 },
  { name: "Diphu", lat: 25.8420, lon: 93.4290 },
  { name: "Karimganj", lat: 24.8700, lon: 92.3560 },
  { name: "Hailakandi", lat: 24.6840, lon: 92.5630 },
  { name: "Dhubri", lat: 26.0200, lon: 89.9850 },
  { name: "Lakhimpur", lat: 27.2360, lon: 94.1050 },
  { name: "Golaghat", lat: 26.5100, lon: 93.9700 },
  { name: "Haflong", lat: 25.1670, lon: 93.0170 },
  { name: "Biswanath Chariali", lat: 26.7330, lon: 93.1540 },
  { name: "Rangia", lat: 26.4460, lon: 91.6140 },
];


/* =============================================================
   2. DOM ELEMENT REFERENCES
============================================================= */

const dom = {
  bgLayer: document.getElementById("bgLayer"),
  offlineBanner: document.getElementById("offlineBanner"),
  loadingOverlay: document.getElementById("loadingOverlay"),

  unitToggleBtn: document.getElementById("unitToggleBtn"),
  darkModeBtn: document.getElementById("darkModeBtn"),

  cityInput: document.getElementById("cityInput"),
  cityDropdown: document.getElementById("cityDropdown"),
  searchBtn: document.getElementById("searchBtn"),
  searchError: document.getElementById("searchError"),

  historyRow: document.getElementById("historyRow"),
  historyChips: document.getElementById("historyChips"),
  clearHistoryBtn: document.getElementById("clearHistoryBtn"),

  currentWeatherSection: document.getElementById("currentWeatherSection"),
  cityName: document.getElementById("cityName"),
  dateTimeLine: document.getElementById("dateTimeLine"),
  weatherIcon: document.getElementById("weatherIcon"),
  weatherDesc: document.getElementById("weatherDesc"),
  currentTemp: document.getElementById("currentTemp"),
  feelsLike: document.getElementById("feelsLike"),

  statHumidity: document.getElementById("statHumidity"),
  statWind: document.getElementById("statWind"),
  statPressure: document.getElementById("statPressure"),
  statVisibility: document.getElementById("statVisibility"),
  statSunrise: document.getElementById("statSunrise"),
  statSunset: document.getElementById("statSunset"),
  statUv: document.getElementById("statUv"),
  statAqi: document.getElementById("statAqi"),

  hourlySection: document.getElementById("hourlySection"),
  hourlyStrip: document.getElementById("hourlyStrip"),

  dailySection: document.getElementById("dailySection"),
  dailyGrid: document.getElementById("dailyGrid"),
};


/* =============================================================
   3. APPLICATION STATE
============================================================= */

const state = {
  unit: localStorage.getItem(STORAGE_UNIT) || "metric", // "metric" (°C) or "imperial" (°F)
  darkMode: localStorage.getItem(STORAGE_DARK_MODE) === "true",
  lastCity: null,       // the ASSAM_CITIES entry currently displayed
  lastCurrentData: null, // raw current-weather API response, kept so we can re-render on unit toggle
  lastForecastData: null, // raw forecast API response
  clockInterval: null,   // interval id for the live date/time line
};


/* =============================================================
   4. INITIALIZATION
============================================================= */

function initApp() {
  populateCityDropdown();
  applyStoredPreferences();
  attachEventListeners();
  renderHistory();
  window.addEventListener("online", updateOfflineBanner);
  window.addEventListener("offline", updateOfflineBanner);
  updateOfflineBanner();
}

// Apply the unit + dark-mode preferences that were saved from a previous visit.
function applyStoredPreferences() {
  if (state.darkMode) {
    document.body.classList.add("dark-mode");
    dom.darkModeBtn.textContent = "☀️ Light";
  }
  dom.unitToggleBtn.textContent = state.unit === "metric" ? "°C / °F" : "°F / °C";
}

document.addEventListener("DOMContentLoaded", initApp);


/* =============================================================
   5. CITY LIST + DROPDOWN POPULATION
============================================================= */

function populateCityDropdown() {
  ASSAM_CITIES.forEach((city) => {
    const option = document.createElement("option");
    option.value = city.name;
    option.textContent = city.name;
    dom.cityDropdown.appendChild(option);
  });
}


/* =============================================================
   6. CITY VALIDATION
   Only the 25 whitelisted Assam towns are accepted. Matching is
   case-insensitive and ignores leading/trailing whitespace so
   "guwahati" or "  Guwahati " both resolve correctly.
============================================================= */

function findAssamCity(rawName) {
  if (!rawName) return null;
  const normalized = rawName.trim().toLowerCase();
  return ASSAM_CITIES.find((c) => c.name.toLowerCase() === normalized) || null;
}


/* =============================================================
   7. SEARCH EVENT HANDLERS
============================================================= */

function attachEventListeners() {
  // Search button click.
  dom.searchBtn.addEventListener("click", handleSearchSubmit);

  // Pressing Enter inside the text input triggers a search.
  dom.cityInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleSearchSubmit();
    }
  });

  // Picking a city from the dropdown searches it immediately.
  dom.cityDropdown.addEventListener("change", () => {
    if (dom.cityDropdown.value) {
      dom.cityInput.value = dom.cityDropdown.value;
      handleSearchSubmit();
    }
  });

  // Unit toggle (°C <-> °F). Re-renders using already-fetched data —
  // no need to hit the network again.
  dom.unitToggleBtn.addEventListener("click", toggleUnit);

  // Dark mode toggle.
  dom.darkModeBtn.addEventListener("click", toggleDarkMode);

  // Clear recent searches.
  dom.clearHistoryBtn.addEventListener("click", clearHistory);
}

// Kick off a search using whatever the user has typed into the text field.
async function handleSearchSubmit() {
  const typed = dom.cityInput.value;
  const city = findAssamCity(typed);

  if (!city) {
    showSearchError("Please enter a valid city from Assam, India.");
    return;
  }

  hideSearchError();
  await loadWeatherForCity(city);
}


/* =============================================================
   8. SEARCH HISTORY (localStorage)
============================================================= */

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_HISTORY)) || [];
  } catch (err) {
    // If the stored value is somehow corrupted, fail safe with an empty list.
    return [];
  }
}

function addToHistory(cityName) {
  let history = getHistory();
  // Remove any existing occurrence so the city moves to the front instead of duplicating.
  history = history.filter((name) => name.toLowerCase() !== cityName.toLowerCase());
  history.unshift(cityName);
  history = history.slice(0, MAX_HISTORY_ITEMS);
  localStorage.setItem(STORAGE_HISTORY, JSON.stringify(history));
  renderHistory();
}

function clearHistory() {
  localStorage.removeItem(STORAGE_HISTORY);
  renderHistory();
}

function renderHistory() {
  const history = getHistory();
  dom.historyChips.innerHTML = "";

  if (history.length === 0) {
    dom.historyRow.hidden = true;
    return;
  }

  dom.historyRow.hidden = false;
  history.forEach((cityName) => {
    const chip = document.createElement("button");
    chip.className = "history-chip";
    chip.type = "button";
    chip.textContent = cityName;
    chip.addEventListener("click", () => {
      dom.cityInput.value = cityName;
      handleSearchSubmit();
    });
    dom.historyChips.appendChild(chip);
  });
}


/* =============================================================
   9. WEATHER DATA FETCHING
============================================================= */

// Orchestrates every network call needed to fully render one city,
// and drives the loading overlay / error states around them.
async function loadWeatherForCity(city) {
  showLoader();
  hideSearchError();

  try {
    const [currentData, forecastData] = await Promise.all([
      fetchCurrentWeather(city.name),
      fetchForecastData(city.name),
    ]);

    // Air quality and UV are treated as optional — the spec says
    // "if available" — so failures there should not block the rest
    // of the UI from rendering.
    const [aqiData, uvData] = await Promise.all([
      fetchAirQuality(city.lat, city.lon).catch(() => null),
      fetchUvIndex(city.lat, city.lon).catch(() => null),
    ]);

    state.lastCity = city;
    state.lastCurrentData = currentData;
    state.lastForecastData = forecastData;

    renderCurrentWeather(currentData, aqiData, uvData);
    renderHourlyForecast(forecastData);
    renderDailyForecast(forecastData);
    setWeatherBackground(currentData.weather[0].main);
    startLiveClock(currentData.timezone);
    addToHistory(city.name);
  } catch (err) {
    console.error("Weather fetch failed:", err);
    if (!navigator.onLine) {
      showSearchError("No Internet Connection. Please check your network and try again.");
    } else {
      showSearchError("Could not load weather data right now. Please try again in a moment.");
    }
  } finally {
    hideLoader();
  }
}

// Fetches current conditions for a named Assam city.
async function fetchCurrentWeather(cityName) {
  const url = `${CURRENT_WEATHER_URL}?q=${encodeURIComponent(cityName)},IN&units=metric&appid=${API_KEY}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Current weather request failed with status ${response.status}`);
  }
  return response.json();
}

// Fetches the 5-day / 3-hour forecast, which we slice up into both
// the hourly strip and the daily cards.
async function fetchForecastData(cityName) {
  const url = `${FORECAST_URL}?q=${encodeURIComponent(cityName)},IN&units=metric&appid=${API_KEY}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Forecast request failed with status ${response.status}`);
  }
  return response.json();
}

// Fetches the Air Quality Index for a coordinate pair.
async function fetchAirQuality(lat, lon) {
  const url = `${AIR_POLLUTION_URL}?lat=${lat}&lon=${lon}&appid=${API_KEY}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Air quality request failed with status ${response.status}`);
  }
  return response.json();
}

// Fetches the UV Index for a coordinate pair. Note: OpenWeatherMap's
// standalone UV endpoint is not available on every plan, so this is
// wrapped defensively and treated as optional throughout the app.
async function fetchUvIndex(lat, lon) {
  const url = `${UV_INDEX_URL}?lat=${lat}&lon=${lon}&appid=${API_KEY}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`UV index request failed with status ${response.status}`);
  }
  return response.json();
}


/* =============================================================
   10. RENDERING — CURRENT WEATHER
============================================================= */

function renderCurrentWeather(data, aqiData, uvData) {
  dom.currentWeatherSection.hidden = false;

  const regionLabel = `${data.name}, Assam, India`;
  dom.cityName.textContent = regionLabel;

  const iconCode = data.weather[0].icon;
  dom.weatherIcon.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
  dom.weatherIcon.alt = data.weather[0].description;
  dom.weatherDesc.textContent = data.weather[0].description;

  dom.currentTemp.textContent = `${formatTemperature(data.main.temp)}°`;
  dom.feelsLike.textContent = `Feels like ${formatTemperature(data.main.feels_like)}°`;

  dom.statHumidity.textContent = `${data.main.humidity}%`;
  dom.statWind.textContent = `${Math.round(data.wind.speed * 3.6)} km/h`; // m/s -> km/h
  dom.statPressure.textContent = `${data.main.pressure} hPa`;
  dom.statVisibility.textContent = `${(data.visibility / 1000).toFixed(1)} km`;

  dom.statSunrise.textContent = formatUnixTime(data.sys.sunrise, data.timezone);
  dom.statSunset.textContent = formatUnixTime(data.sys.sunset, data.timezone);

  dom.statUv.textContent = uvData && typeof uvData.value === "number"
    ? uvData.value.toFixed(1)
    : "N/A";

  dom.statAqi.textContent = aqiData && aqiData.list && aqiData.list.length
    ? describeAqi(aqiData.list[0].main.aqi)
    : "N/A";

  updateDateTimeLine(data.timezone);
}

// OpenWeatherMap's Air Quality Index is a 1–5 scale; translate it into
// a short human-readable label instead of a bare number.
function describeAqi(aqiLevel) {
  const labels = {
    1: "Good",
    2: "Fair",
    3: "Moderate",
    4: "Poor",
    5: "Very Poor",
  };
  return labels[aqiLevel] || "N/A";
}


/* =============================================================
   11. RENDERING — HOURLY FORECAST
============================================================= */

function renderHourlyForecast(forecastData) {
  dom.hourlySection.hidden = false;
  dom.hourlyStrip.innerHTML = "";

  // The free forecast endpoint returns data in 3-hour steps.
  // Showing the next 8 entries covers roughly the next 24 hours.
  const nextEntries = forecastData.list.slice(0, 8);

  nextEntries.forEach((entry) => {
    const card = document.createElement("div");
    card.className = "hourly-card";

    const time = formatHourLabel(entry.dt, forecastData.city.timezone);
    const iconCode = entry.weather[0].icon;
    const temp = formatTemperature(entry.main.temp);
    const pop = Math.round((entry.pop || 0) * 100);

    card.innerHTML = `
      <div class="hourly-time">${time}</div>
      <img class="hourly-icon" src="https://openweathermap.org/img/wn/${iconCode}.png" alt="${entry.weather[0].description}" />
      <div class="hourly-temp">${temp}°</div>
      <div class="hourly-pop">${pop}% rain</div>
    `;
    dom.hourlyStrip.appendChild(card);
  });
}


/* =============================================================
   12. RENDERING — DAILY FORECAST
============================================================= */

// The 5-day/3-hour endpoint has to be grouped by calendar day
// ourselves — OpenWeatherMap doesn't pre-aggregate it for the
// free tier. For each day we take the min/max temperature across
// all entries, and use the entry closest to midday to represent
// the icon and description for that day.
function renderDailyForecast(forecastData) {
  dom.dailySection.hidden = false;
  dom.dailyGrid.innerHTML = "";

  const groupedByDay = groupForecastByDay(forecastData.list, forecastData.city.timezone);
  const dayKeys = Object.keys(groupedByDay).slice(0, 5);

  dayKeys.forEach((dayKey, index) => {
    const entries = groupedByDay[dayKey];
    const temps = entries.map((e) => e.main.temp);
    const high = Math.max(...temps);
    const low = Math.min(...temps);
    const middayEntry = pickMiddayEntry(entries);

    const card = document.createElement("div");
    card.className = "daily-card";
    card.innerHTML = `
      <div class="daily-day">${index === 0 ? "Today" : dayKey}</div>
      <div class="daily-date">${formatShortDate(middayEntry.dt, forecastData.city.timezone)}</div>
      <img class="daily-icon" src="https://openweathermap.org/img/wn/${middayEntry.weather[0].icon}.png" alt="${middayEntry.weather[0].description}" />
      <div class="daily-desc">${middayEntry.weather[0].description}</div>
      <div class="daily-range">
        <span class="hi">${formatTemperature(high)}°</span>
        <span class="lo">${formatTemperature(low)}°</span>
      </div>
    `;
    dom.dailyGrid.appendChild(card);
  });
}

// Groups the raw 3-hour forecast list into an object keyed by weekday name.
function groupForecastByDay(list, timezoneOffsetSeconds) {
  const groups = {};
  list.forEach((entry) => {
    const localDate = new Date((entry.dt + timezoneOffsetSeconds) * 1000);
    const dayKey = localDate.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
    if (!groups[dayKey]) groups[dayKey] = [];
    groups[dayKey].push(entry);
  });
  return groups;
}

// Picks the forecast entry closest to 12:00 local time, since that best
// represents "the weather" for a day in a single icon/description.
function pickMiddayEntry(entries) {
  let closest = entries[0];
  let smallestDiff = Infinity;
  entries.forEach((entry) => {
    const hour = new Date(entry.dt * 1000).getUTCHours();
    const diff = Math.abs(hour - 12);
    if (diff < smallestDiff) {
      smallestDiff = diff;
      closest = entry;
    }
  });
  return closest;
}


/* =============================================================
   13. WEATHER-REACTIVE BACKGROUND
============================================================= */

// Maps OpenWeatherMap's broad "main" condition field to one of the
// gradient classes defined in style.css.
function setWeatherBackground(mainCondition) {
  const map = {
    Clear: "bg-sunny",
    Clouds: "bg-clouds",
    Rain: "bg-rain",
    Drizzle: "bg-rain",
    Thunderstorm: "bg-thunderstorm",
    Snow: "bg-snow",
    Mist: "bg-mist",
    Fog: "bg-mist",
    Haze: "bg-mist",
    Smoke: "bg-mist",
  };
  const targetClass = map[mainCondition] || "bg-default";

  // Remove any previously applied weather background class before adding the new one.
  dom.bgLayer.classList.remove(
    "bg-default", "bg-sunny", "bg-clouds", "bg-rain", "bg-thunderstorm", "bg-snow", "bg-mist"
  );
  dom.bgLayer.classList.add(targetClass);
}


/* =============================================================
   14. UNIT CONVERSION (°C / °F)
============================================================= */

function toggleUnit() {
  state.unit = state.unit === "metric" ? "imperial" : "metric";
  localStorage.setItem(STORAGE_UNIT, state.unit);
  dom.unitToggleBtn.textContent = state.unit === "metric" ? "°C / °F" : "°F / °C";

  // Re-render from the already-fetched data rather than hitting the API again.
  if (state.lastCurrentData) {
    renderCurrentWeather(state.lastCurrentData, null, null);
  }
  if (state.lastForecastData) {
    renderHourlyForecast(state.lastForecastData);
    renderDailyForecast(state.lastForecastData);
  }
}

// Converts a Celsius value to the currently selected display unit
// and rounds it to a whole number for display.
function formatTemperature(celsiusValue) {
  if (state.unit === "imperial") {
    return Math.round((celsiusValue * 9) / 5 + 32);
  }
  return Math.round(celsiusValue);
}


/* =============================================================
   15. DARK MODE TOGGLE
============================================================= */

function toggleDarkMode() {
  state.darkMode = !state.darkMode;
  document.body.classList.toggle("dark-mode", state.darkMode);
  dom.darkModeBtn.textContent = state.darkMode ? "☀️ Light" : "🌙 Dark";
  localStorage.setItem(STORAGE_DARK_MODE, String(state.darkMode));
}


/* =============================================================
   16. LOADING OVERLAY HELPERS
============================================================= */

function showLoader() {
  dom.loadingOverlay.hidden = false;
}

function hideLoader() {
  dom.loadingOverlay.hidden = true;
}


/* =============================================================
   17. ERROR HANDLING HELPERS
============================================================= */

function showSearchError(message) {
  dom.searchError.textContent = message;
  dom.searchError.hidden = false;
}

function hideSearchError() {
  dom.searchError.hidden = true;
  dom.searchError.textContent = "";
}


/* =============================================================
   18. ONLINE / OFFLINE DETECTION
============================================================= */

function updateOfflineBanner() {
  dom.offlineBanner.hidden = navigator.onLine;
}


/* =============================================================
   19. DATE & TIME HELPERS
   OpenWeatherMap gives times as UTC unix timestamps plus a
   "timezone" field (seconds offset from UTC for that city).
   Adding the offset and formatting the result "as UTC" is a
   simple, reliable way to display the city's local time
   regardless of the visitor's own timezone.
============================================================= */

function formatUnixTime(unixSeconds, timezoneOffsetSeconds) {
  const localDate = new Date((unixSeconds + timezoneOffsetSeconds) * 1000);
  return localDate.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

function formatHourLabel(unixSeconds, timezoneOffsetSeconds) {
  const localDate = new Date((unixSeconds + timezoneOffsetSeconds) * 1000);
  return localDate.toLocaleTimeString("en-US", { hour: "numeric", timeZone: "UTC" });
}

function formatShortDate(unixSeconds, timezoneOffsetSeconds) {
  const localDate = new Date((unixSeconds + timezoneOffsetSeconds) * 1000);
  return localDate.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function formatFullDate(localDate) {
  return localDate.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}


/* =============================================================
   20. LIVE CLOCK
   Keeps the "today's date / current time" line ticking once a
   second, using the searched city's UTC offset so the time shown
   is that city's local time rather than the visitor's.
============================================================= */

function startLiveClock(timezoneOffsetSeconds) {
  // Clear any previous interval so switching cities doesn't stack timers.
  if (state.clockInterval) {
    clearInterval(state.clockInterval);
  }
  updateDateTimeLine(timezoneOffsetSeconds);
  state.clockInterval = setInterval(() => updateDateTimeLine(timezoneOffsetSeconds), 1000);
}

function updateDateTimeLine(timezoneOffsetSeconds) {
  const nowUnixSeconds = Math.floor(Date.now() / 1000);
  const localDate = new Date((nowUnixSeconds + timezoneOffsetSeconds) * 1000);

  const dateText = formatFullDate(localDate);
  const timeText = localDate.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "UTC",
  });

  dom.dateTimeLine.textContent = `${dateText} · ${timeText}`;
}
