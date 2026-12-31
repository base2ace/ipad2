const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { exec } = require('child_process');

const PORT = parseInt(process.env.PORT, 10) || 8080;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const NOTES_FILE = path.join(DATA_DIR, 'notes.json');
const DEFAULT_CITY = 'Pimpri Chinchwad, Maharashtra';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// --- Battery Caching (Windows) ---
let batteryCache = { percent: null, charging: null, updatedAt: 0 };

function refreshBattery() {
  if (process.platform !== 'win32') return;
  const cmd =
    'powershell -NoProfile -Command "Get-CimInstance Win32_Battery | Select-Object EstimatedChargeRemaining,BatteryStatus | ConvertTo-Json -Compress"';
  try {
    exec(cmd, { timeout: 4000 }, (err, stdout) => {
      if (err || !stdout || !stdout.trim()) return;
      try {
        let data = JSON.parse(stdout.trim());
        if (Array.isArray(data)) data = data[0];
        if (data && typeof data.EstimatedChargeRemaining === 'number') {
          batteryCache = {
            percent: Math.min(100, Math.max(0, data.EstimatedChargeRemaining)),
            charging: data.BatteryStatus === 2 || data.BatteryStatus === 6 || data.BatteryStatus === 7,
            updatedAt: Date.now()
          };
        }
      } catch (_) {
        // Ignore parse errors on desktops without a battery
      }
    });
  } catch (_) {
    // Ignore transient Windows spawn errors
  }
}

refreshBattery();
setInterval(refreshBattery, 15000);

// --- Weather & AQI Proxy & Cache ---
const weatherCache = new Map();
const WEATHER_TTL_MS = 30 * 60 * 1000;

function httpsGetJson(url, callback) {
  https
    .get(url, { timeout: 7000, headers: { 'User-Agent': 'ipad2-dashboard/1.0' } }, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          callback(null, JSON.parse(body));
        } catch (err) {
          callback(err);
        }
      });
    })
    .on('error', callback)
    .on('timeout', function () {
      this.destroy(new Error('Request timed out'));
    });
}

function calcSubIndex(val, bps) {
  if (val === null || val === undefined || Number.isNaN(val) || val < 0) return null;
  for (const [cLow, cHigh, iLow, iHigh] of bps) {
    if (val <= cHigh) {
      return Math.round(((iHigh - iLow) / (cHigh - cLow)) * (val - cLow) + iLow);
    }
  }
  return 500;
}

function calcIndiaAqi(pm25, pm10) {
  const pm25Bps = [
    [0, 30, 0, 50],
    [30, 60, 51, 100],
    [60, 90, 101, 200],
    [90, 120, 201, 300],
    [120, 250, 301, 400],
    [250, 500, 401, 500]
  ];
  const pm10Bps = [
    [0, 50, 0, 50],
    [50, 100, 51, 100],
    [100, 250, 101, 200],
    [250, 350, 201, 300],
    [350, 430, 301, 400],
    [430, 600, 401, 500]
  ];
  const s25 = calcSubIndex(pm25, pm25Bps);
  const s10 = calcSubIndex(pm10, pm10Bps);
  if (s25 === null && s10 === null) return null;
  return Math.max(s25 || 0, s10 || 0);
}

function getAqiCategory(aqi) {
  if (aqi === null || aqi === undefined || Number.isNaN(aqi)) return { label: 'Unavailable', level: 'unknown' };
  if (aqi <= 50) return { label: 'Good', level: 'good' };
  if (aqi <= 100) return { label: 'Satisfactory', level: 'moderate' };
  if (aqi <= 200) return { label: 'Moderate', level: 'sensitive' };
  if (aqi <= 300) return { label: 'Poor', level: 'unhealthy' };
  if (aqi <= 400) return { label: 'Very Poor', level: 'very-unhealthy' };
  return { label: 'Severe', level: 'hazardous' };
}

function fetchWeather(city, callback) {
  const targetCity = (city || DEFAULT_CITY).trim();
  const key = targetCity.toLowerCase();
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.ts < WEATHER_TTL_MS) {
    return callback(null, cached.data);
  }

  const encodedCity = encodeURIComponent(targetCity);
  const url = `https://wttr.in/${encodedCity}?format=j1`;

  httpsGetJson(url, (err, json) => {
    if (err) return callback(err);
    try {
      const cur = json.current_condition && json.current_condition[0];
      const area = json.nearest_area && json.nearest_area[0];
      const today = json.weather && json.weather[0];
      const astro = today && today.astronomy && today.astronomy[0];
      if (!cur) throw new Error('Invalid weather response');

      const areaName =
        area && area.areaName && area.areaName[0] ? area.areaName[0].value : city || 'Local';
      const lat = area && area.latitude ? area.latitude : null;
      const lon = area && area.longitude ? area.longitude : null;

      // Estimate max rain chance from today's hourly forecast
      let rainChance = 0;
      if (today && Array.isArray(today.hourly)) {
        for (const h of today.hourly) {
          const ch = Number(h.chanceofrain || 0);
          if (ch > rainChance) rainChance = ch;
        }
      }

      const result = {
        city: areaName,
        tempC: Number(cur.temp_C),
        tempF: Number(cur.temp_F),
        feelsLikeC: Number(cur.FeelsLikeC),
        feelsLikeF: Number(cur.FeelsLikeF),
        highC: today ? Number(today.maxtempC) : null,
        lowC: today ? Number(today.mintempC) : null,
        highF: today ? Number(today.maxtempF) : null,
        lowF: today ? Number(today.mintempF) : null,
        humidity: Number(cur.humidity),
        windKmph: Number(cur.windspeedKmph),
        windDir: cur.winddir16Point || '',
        uvIndex: Number(cur.uvIndex || 0),
        rainChance,
        condition: cur.weatherDesc && cur.weatherDesc[0] ? cur.weatherDesc[0].value : 'Unknown',
        sunrise: astro ? astro.sunrise : '--',
        sunset: astro ? astro.sunset : '--',
        moonPhase: astro ? astro.moon_phase : '--',
        aqi: null,
        aqiLabel: 'Unavailable',
        aqiLevel: 'unknown',
        pm25: null,
        pm10: null
      };

      if (!lat || !lon) {
        weatherCache.set(key, { ts: Date.now(), data: result });
        return callback(null, result);
      }

      const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${encodeURIComponent(
        lat
      )}&longitude=${encodeURIComponent(lon)}&current=us_aqi,pm2_5,pm10`;

      httpsGetJson(aqiUrl, (aqiErr, aqiJson) => {
        if (!aqiErr && aqiJson && aqiJson.current) {
          const pm25Val =
            typeof aqiJson.current.pm2_5 === 'number'
              ? Number(aqiJson.current.pm2_5.toFixed(1))
              : null;
          const pm10Val =
            typeof aqiJson.current.pm10 === 'number'
              ? Number(aqiJson.current.pm10.toFixed(1))
              : null;
          const aqiVal = calcIndiaAqi(pm25Val, pm10Val);
          const cat = getAqiCategory(aqiVal);
          result.aqi = aqiVal;
          result.aqiLabel = cat.label;
          result.aqiLevel = cat.level;
          result.pm25 = pm25Val;
          result.pm10 = pm10Val;
        }
        weatherCache.set(key, { ts: Date.now(), data: result });
        callback(null, result);
      });
    } catch (parseErr) {
      callback(parseErr);
    }
  });
}

// --- Indian Markets Cache (NIFTY 50, Bank NIFTY, BSE SENSEX) ---
let marketsCache = { ts: 0, items: [] };
const MARKETS_TTL_MS = 60 * 1000;

const MARKET_SYMBOLS = [
  { symbol: '^NSEI', name: 'NIFTY 50' },
  { symbol: '^NSEBANK', name: 'BANK NIFTY' },
  { symbol: '^BSESN', name: 'BSE SENSEX' }
];

function fetchMarketQuote(entry, callback) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    entry.symbol
  )}?interval=5m&range=1d`;

  https
    .get(url, { timeout: 7000, headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          const result = json.chart && json.chart.result && json.chart.result[0];
          const meta = result && result.meta;
          if (!meta || typeof meta.regularMarketPrice !== 'number') {
            return callback(new Error('Invalid market data'));
          }
          const price = meta.regularMarketPrice;
          const prev = typeof meta.chartPreviousClose === 'number' ? meta.chartPreviousClose : price;
          const change = price - prev;
          const changePct = prev > 0 ? (change / prev) * 100 : 0;
          const rawCloses =
            (result.indicators &&
              result.indicators.quote &&
              result.indicators.quote[0] &&
              result.indicators.quote[0].close) ||
            [];
          const spark = rawCloses
            .filter((v) => typeof v === 'number' && !Number.isNaN(v))
            .slice(-24)
            .map((v) => Number(v.toFixed(2)));

          callback(null, {
            name: entry.name,
            symbol: entry.symbol,
            price: Number(price.toFixed(2)),
            change: Number(change.toFixed(2)),
            changePct: Number(changePct.toFixed(2)),
            spark
          });
        } catch (err) {
          callback(err);
        }
      });
    })
    .on('error', callback)
    .on('timeout', function () {
      this.destroy(new Error('Market request timed out'));
    });
}

function fetchMarkets(forceRefresh, callback) {
  if (!forceRefresh && marketsCache.items.length > 0 && Date.now() - marketsCache.ts < MARKETS_TTL_MS) {
    return callback(null, marketsCache.items);
  }

  const results = new Array(MARKET_SYMBOLS.length);
  let completed = 0;

  MARKET_SYMBOLS.forEach((entry, idx) => {
    fetchMarketQuote(entry, (err, quote) => {
      results[idx] = err
        ? { name: entry.name, symbol: entry.symbol, price: null, change: 0, changePct: 0 }
        : quote;
      completed += 1;
      if (completed === MARKET_SYMBOLS.length) {
        marketsCache = { ts: Date.now(), items: results };
        callback(null, results);
      }
    });
  });
}

// --- Notes Persistence ---
function readNotes() {
  try {
    if (!fs.existsSync(NOTES_FILE)) {
      return [
        { id: 1, text: 'Tap "+ Add" or type a note below', done: false },
        { id: 2, text: 'Add to Home Screen for full-screen mode', done: false }
      ];
    }
    return JSON.parse(fs.readFileSync(NOTES_FILE, 'utf8'));
  } catch (_) {
    return [];
  }
}

function writeNotes(notes) {
  fs.writeFileSync(NOTES_FILE, JSON.stringify(notes, null, 2), 'utf8');
}

// --- Tech News Cache (Ars Technica RSS) ---
let newsCache = { ts: 0, items: [] };
const NEWS_TTL_MS = 15 * 60 * 1000;

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&hellip;/g, '...')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tag) {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? decodeHtmlEntities(match[1]) : '';
}

function fetchRssFeed(feedUrl, sourceName, maxItems, callback) {
  https
    .get(
      feedUrl,
      { timeout: 7000, headers: { 'User-Agent': 'corehud/1.0' } },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            const itemMatches = body.match(/<item>[\s\S]*?<\/item>/gi) || [];
            const items = [];
            for (let i = 0; i < itemMatches.length && items.length < maxItems; i++) {
              const block = itemMatches[i];
              const title = extractTag(block, 'title');
              const url = extractTag(block, 'link');
              let summary = extractTag(block, 'description');
              if (summary.length > 260) {
                summary = summary.slice(0, 257).replace(/\s+\S*$/, '') + '...';
              }
              const pubDate = extractTag(block, 'pubDate');
              if (title) {
                items.push({
                  title,
                  summary: summary || 'Tap headline to read full story.',
                  url: url || '#',
                  source: sourceName,
                  pubDate
                });
              }
            }
            callback(null, items);
          } catch (err) {
            callback(err);
          }
        });
      }
    )
    .on('error', callback)
    .on('timeout', function () {
      this.destroy(new Error('News request timed out'));
    });
}

function fetchTechNews(forceRefresh, callback) {
  if (!forceRefresh && newsCache.items.length > 0 && Date.now() - newsCache.ts < NEWS_TTL_MS) {
    return callback(null, newsCache.items);
  }

  let techItems = [];
  let indiaItems = [];
  let done = 0;

  function finish() {
    done += 1;
    if (done < 2) return;
    const combined = [];
    const maxLen = Math.max(techItems.length, indiaItems.length);
    for (let i = 0; i < maxLen; i++) {
      if (indiaItems[i]) combined.push(indiaItems[i]);
      if (techItems[i]) combined.push(techItems[i]);
    }
    if (combined.length > 0) {
      newsCache = { ts: Date.now(), items: combined };
      return callback(null, combined);
    }
    callback(new Error('News unavailable'));
  }

  fetchRssFeed('https://feeds.arstechnica.com/arstechnica/index', 'Tech', 5, (err, items) => {
    if (!err && items) techItems = items;
    finish();
  });

  fetchRssFeed('https://timesofindia.indiatimes.com/rssfeedstopstories.cms', 'India', 5, (err, items) => {
    if (!err && items) indiaItems = items;
    finish();
  });
}

// --- Helpers ---
function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req, callback) {
  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
    if (raw.length > 100 * 1024) {
      req.destroy();
    }
  });
  req.on('end', () => {
    try {
      callback(null, raw ? JSON.parse(raw) : {});
    } catch (err) {
      callback(err);
    }
  });
}

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push({ name, address: net.address });
      }
    }
  }
  return ips;
}

// --- HTTP Server ---
const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  if (pathname === '/api/stats' && req.method === 'GET') {
    return sendJson(res, 200, {
      hostname: os.hostname(),
      uptimeSeconds: Math.floor(os.uptime()),
      battery: batteryCache
    });
  }

  if (pathname === '/api/weather' && req.method === 'GET') {
    const city = urlObj.searchParams.get('city') || '';
    return fetchWeather(city, (err, data) => {
      if (err) {
        return sendJson(res, 502, { error: 'Weather unavailable' });
      }
      sendJson(res, 200, data);
    });
  }

  if (pathname === '/api/markets' && req.method === 'GET') {
    const force = urlObj.searchParams.get('refresh') === '1';
    return fetchMarkets(force, (err, items) => {
      if (err) {
        return sendJson(res, 502, { error: 'Markets unavailable' });
      }
      sendJson(res, 200, { items });
    });
  }

  if (pathname === '/api/notes' && req.method === 'GET') {
    const gistParam = urlObj.searchParams.get('gist');
    if (gistParam) {
      const apiUrl = `https://api.github.com/gists/${encodeURIComponent(gistParam)}?t=${Date.now()}`;
      return https
        .get(apiUrl, { timeout: 7000, headers: { 'User-Agent': 'corehud/1.0', Accept: 'application/vnd.github.v3+json' } }, (gRes) => {
          let body = '';
          gRes.on('data', (c) => (body += c));
          gRes.on('end', () => {
            try {
              const json = JSON.parse(body);
              const file = json.files && json.files['deskdash-tasks.json'];
              if (file && file.content) {
                const parsed = JSON.parse(file.content);
                if (Array.isArray(parsed)) {
                  return sendJson(res, 200, { notes: parsed });
                }
              }
            } catch (_) {}
            sendJson(res, 200, { notes: readNotes() });
          });
        })
        .on('error', () => sendJson(res, 200, { notes: readNotes() }));
    }
    return sendJson(res, 200, { notes: readNotes() });
  }

  if (pathname === '/api/notes' && req.method === 'POST') {
    return readJsonBody(req, (err, body) => {
      if (err || !Array.isArray(body.notes)) {
        return sendJson(res, 400, { error: 'Expected { notes: [] }' });
      }
      const sanitized = body.notes.slice(0, 50).map((n) => ({
        id: Number(n.id) || Date.now(),
        text: String(n.text || '').slice(0, 200),
        done: Boolean(n.done)
      }));
      writeNotes(sanitized);
      sendJson(res, 200, { ok: true, notes: sanitized });
    });
  }

  if (pathname === '/api/news' && req.method === 'GET') {
    const force = urlObj.searchParams.get('refresh') === '1';
    return fetchTechNews(force, (err, items) => {
      if (err) {
        return sendJson(res, 502, { error: 'Tech news unavailable' });
      }
      sendJson(res, 200, { items });
    });
  }

  // Static files
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.join(PUBLIC_DIR, path.normalize(safePath));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      return res.end('Not Found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('\niPad 2 Dashboard Server is running!\n');
  console.log(`  Local:   http://localhost:${PORT}`);
  const ips = getLanIps();
  if (ips.length > 0) {
    console.log('  On your iPad 2 Safari, open:');
    for (const ip of ips) {
      console.log(`    http://${ip.address}:${PORT}  (${ip.name})`);
    }
  }
  console.log('\nPress Ctrl+C to stop.\n');
});
