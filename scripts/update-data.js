const https = require('https');
const fs = require('fs');
const path = require('path');

const DEFAULT_CITY = 'Pimpri Chinchwad, Maharashtra';
const DEFAULT_GAS_URL =
  process.env.GAS_URL ||
  'https://script.google.com/macros/s/AKfycbxWapo7mNskNsIszPhp656uff9jbz2zWf-aOSjIwrlYWSMkKYuuilb6cAPdTnejJ08j/exec';
const DEFAULT_NTFY_TOPIC = process.env.NTFY_TOPIC || 'ipad2-dashboard';
const OUT_FILE = path.join(__dirname, '..', 'public', 'data.json');

const MARKET_SYMBOLS = [
  { symbol: '^NSEI', name: 'NIFTY 50' },
  { symbol: '^NSEBANK', name: 'BANK NIFTY' },
  { symbol: '^BSESN', name: 'BSE SENSEX' }
];

function httpsGet(url, headers) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { timeout: 10000, headers: headers || { 'User-Agent': 'ipad2-dashboard/1.0' } }, (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode, body }));
      })
      .on('error', reject)
      .on('timeout', function () {
        this.destroy(new Error('Request timed out'));
      });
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

async function fetchWeatherAndAqi() {
  const url = `https://wttr.in/${encodeURIComponent(DEFAULT_CITY)}?format=j1`;
  const res = await httpsGet(url);
  const json = JSON.parse(res.body);
  const cur = json.current_condition && json.current_condition[0];
  const area = json.nearest_area && json.nearest_area[0];
  const today = json.weather && json.weather[0];
  const astro = today && today.astronomy && today.astronomy[0];
  if (!cur) throw new Error('Invalid weather response');

  const areaName = area && area.areaName && area.areaName[0] ? area.areaName[0].value : DEFAULT_CITY;
  const lat = area && area.latitude ? area.latitude : null;
  const lon = area && area.longitude ? area.longitude : null;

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

  if (lat && lon) {
    try {
      const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${encodeURIComponent(
        lat
      )}&longitude=${encodeURIComponent(lon)}&current=us_aqi,pm2_5,pm10`;
      const aqiRes = await httpsGet(aqiUrl);
      const aqiJson = JSON.parse(aqiRes.body);
      if (aqiJson && aqiJson.current) {
        const pm25Val =
          typeof aqiJson.current.pm2_5 === 'number' ? Number(aqiJson.current.pm2_5.toFixed(1)) : null;
        const pm10Val =
          typeof aqiJson.current.pm10 === 'number' ? Number(aqiJson.current.pm10.toFixed(1)) : null;
        const aqiVal = calcIndiaAqi(pm25Val, pm10Val);
        const cat = getAqiCategory(aqiVal);
        result.aqi = aqiVal;
        result.aqiLabel = cat.label;
        result.aqiLevel = cat.level;
        result.pm25 = pm25Val;
        result.pm10 = pm10Val;
      }
    } catch (err) {
      console.warn('AQI fetch failed:', err.message);
    }

    try {
      const uvUrl = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
        lat
      )}&longitude=${encodeURIComponent(lon)}&current=uv_index&timezone=auto`;
      const uvRes = await httpsGet(uvUrl);
      const uvJson = JSON.parse(uvRes.body);
      if (uvJson && uvJson.current && typeof uvJson.current.uv_index === 'number') {
        result.uvIndex = Number(uvJson.current.uv_index.toFixed(1));
      }
    } catch (err) {
      console.warn('UV fetch failed:', err.message);
    }
  }

  return result;
}

async function fetchRssFeed(url, sourceName, maxItems) {
  const res = await httpsGet(url);
  const itemMatches = res.body.match(/<item>[\s\S]*?<\/item>/gi) || [];
  const items = [];
  for (let i = 0; i < itemMatches.length && items.length < maxItems; i++) {
    const block = itemMatches[i];
    const title = extractTag(block, 'title');
    const link = extractTag(block, 'link');
    let summary = extractTag(block, 'description');
    if (summary.length > 260) {
      summary = summary.slice(0, 257).replace(/\s+\S*$/, '') + '...';
    }
    const pubDate = extractTag(block, 'pubDate');
    if (title) {
      items.push({
        title,
        summary: summary || 'Tap headline to read full story.',
        url: link || '#',
        source: sourceName,
        pubDate
      });
    }
  }
  return items;
}

async function fetchTechNews() {
  const feeds = await Promise.all([
    fetchRssFeed('https://timesofindia.indiatimes.com/rssfeedstopstories.cms', 'India', 4).catch(() => []),
    fetchRssFeed('https://feeds.bbci.co.uk/news/world/rss.xml', 'World', 4).catch(() => []),
    fetchRssFeed('https://feeds.bbci.co.uk/sport/cricket/rss.xml', 'Cricket', 4).catch(() => []),
    fetchRssFeed('https://feeds.arstechnica.com/arstechnica/index', 'Tech', 4).catch(() => []),
    fetchRssFeed('https://feeds.bbci.co.uk/news/business/rss.xml', 'Biz', 4).catch(() => [])
  ]);
  const combined = [];
  const maxLen = Math.max.apply(null, feeds.map((f) => f.length));
  for (let i = 0; i < maxLen; i++) {
    for (let f = 0; f < feeds.length; f++) {
      if (feeds[f][i]) combined.push(feeds[f][i]);
    }
  }
  return combined;
}

async function fetchMarkets() {
  const results = [];
  for (const entry of MARKET_SYMBOLS) {
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
        entry.symbol
      )}?interval=5m&range=1d`;
      const res = await httpsGet(url, { 'User-Agent': 'Mozilla/5.0' });
      const json = JSON.parse(res.body);
      const result = json.chart && json.chart.result && json.chart.result[0];
      const meta = result && result.meta;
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
      results.push({
        name: entry.name,
        symbol: entry.symbol,
        price: Number(price.toFixed(2)),
        change: Number(change.toFixed(2)),
        changePct: Number(changePct.toFixed(2)),
        spark
      });
    } catch (err) {
      console.warn(`Market fetch failed for ${entry.symbol}:`, err.message);
      results.push({ name: entry.name, symbol: entry.symbol, price: null, change: 0, changePct: 0 });
    }
  }
  return results;
}

function readPreviousNotes() {
  try {
    if (!fs.existsSync(OUT_FILE)) return [];
    const prev = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'));
    return Array.isArray(prev.notes) ? prev.notes : [];
  } catch (_) {
    return [];
  }
}

async function fetchNtfyNotes() {
  const prevNotes = readPreviousNotes();
  if (!DEFAULT_NTFY_TOPIC) return prevNotes;
  const url = `https://ntfy.sh/${encodeURIComponent(DEFAULT_NTFY_TOPIC)}/json?poll=1&since=all`;
  const res = await httpsGet(url);
  const lines = (res.body || '').split('\n');
  let latestSnap = null;
  let latestSnapTime = 0;
  const extraMsgs = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    try {
      const ev = JSON.parse(line);
      if (ev.event !== 'message' || !ev.message) continue;
      const msg = ev.message;
      let snap = null;
      if (msg.startsWith('SNAP:')) {
        try { snap = JSON.parse(msg.slice(5)); } catch (_) {}
      }
      if (Array.isArray(snap)) {
        latestSnap = snap;
        latestSnapTime = ev.time || 0;
      } else {
        extraMsgs.push({ time: ev.time || 0, text: msg });
      }
    } catch (_) {}
  }
  const merged = latestSnap !== null ? latestSnap.slice() : prevNotes.slice();
  for (let j = 0; j < extraMsgs.length; j++) {
    const em = extraMsgs[j];
    if (em.time > latestSnapTime) {
      const cleanText = em.text.replace(/^\+\s*/, '');
      if (cleanText && !merged.some((n) => n.text === cleanText)) {
        merged.unshift({ id: em.time * 1000 + j, text: cleanText, done: false });
      }
    }
  }
  return merged;
}

function httpsGetFollow(url, headers, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { timeout: 10000, headers: headers || { 'User-Agent': 'ipad2-dashboard/1.0' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirectsLeft > 0) {
          res.resume();
          return resolve(httpsGetFollow(res.headers.location, headers, redirectsLeft - 1));
        }
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode, body }));
      })
      .on('error', reject)
      .on('timeout', function () {
        this.destroy(new Error('Request timed out'));
      });
  });
}

async function fetchGistNotes() {
  if (DEFAULT_GAS_URL) {
    try {
      const res = await httpsGetFollow(`${DEFAULT_GAS_URL}?action=get&t=${Date.now()}`);
      const json = JSON.parse(res.body);
      if (json && json.ok && Array.isArray(json.notes)) {
        return json.notes;
      }
    } catch (_) {}
  }
  return fetchNtfyNotes().catch(() => readPreviousNotes());
}

async function main() {
  const [weather, news, markets, notes] = await Promise.all([
    fetchWeatherAndAqi().catch((err) => {
      console.warn('Weather fetch failed:', err.message);
      return null;
    }),
    fetchTechNews().catch((err) => {
      console.warn('News fetch failed:', err.message);
      return [];
    }),
    fetchMarkets().catch((err) => {
      console.warn('Markets fetch failed:', err.message);
      return [];
    }),
    fetchGistNotes().catch((err) => {
      console.warn('Gist notes fetch failed:', err.message);
      return null;
    })
  ]);

  const payload = {
    updatedAt: new Date().toISOString(),
    weather,
    news,
    markets,
    notes
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2), 'utf8');
  console.log('Wrote', OUT_FILE, 'at', payload.updatedAt);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
