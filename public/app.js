/* Strict ES5 for iPad 2 (iOS 9.3.5 Safari) compatibility */
(function () {
  function safeGetStorage(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function safeSetStorage(key, val) {
    try { localStorage.setItem(key, val); } catch (e) {}
  }

  var use24Hour = safeGetStorage('dash_24h') !== '0';
  var clockMode = safeGetStorage('dash_clock_mode') === 'analog' ? 'analog' : 'digital';
  var useFahrenheit = safeGetStorage('dash_unit') === 'F';
  var savedCity = safeGetStorage('dash_city') || 'Pimpri Chinchwad, Maharashtra';
  var isStaticHost = window.location.hostname.indexOf('github.io') !== -1 || window.location.protocol === 'file:';

  var navBtns = document.getElementById('nav-pills').getElementsByTagName('button');
  var tabPanels = {
    overview: document.getElementById('tab-overview'),
    briefing: document.getElementById('tab-briefing'),
    notes: document.getElementById('tab-notes')
  };

  var clockModeBtn = document.getElementById('clock-mode-btn');
  var digitalViewEl = document.getElementById('digital-clock-view');
  var analogViewEl = document.getElementById('analog-clock-view');
  var analogFaceEl = document.getElementById('analog-face');
  var analogDateEl = document.getElementById('analog-date');
  var analogSubEl = document.getElementById('analog-sub');
  var clockTimeEl = document.getElementById('clock-time');
  var clockDateEl = document.getElementById('clock-date');
  var sunriseEl = document.getElementById('sunrise-val');
  var sunsetEl = document.getElementById('sunset-val');
  var daylightFillEl = document.getElementById('daylight-fill');
  var daylightSunEl = document.getElementById('daylight-sun');

  var weatherCityLabelEl = document.getElementById('weather-city-label');
  var weatherIconEl = document.getElementById('weather-icon');
  var weatherTempEl = document.getElementById('weather-temp');
  var weatherCondEl = document.getElementById('weather-cond');
  var weatherFeelsEl = document.getElementById('weather-feels');

  var aqiValEl = document.getElementById('aqi-val');
  var aqiBarEl = document.getElementById('aqi-bar');
  var aqiSubEl = document.getElementById('aqi-sub');
  var wHumidityEl = document.getElementById('w-humidity');
  var humidityBarEl = document.getElementById('humidity-bar');
  var wWindNumEl = document.getElementById('w-wind-num');
  var windBarEl = document.getElementById('wind-bar');
  var wWindDirEl = document.getElementById('w-wind-dir');
  var wUvCardEl = document.getElementById('w-uv-card');
  var uvBarEl = document.getElementById('uv-bar');
  var moonCardEl = document.getElementById('moon-card');

  var briefingPreviewEl = document.getElementById('briefing-preview');
  var briefingFullEl = document.getElementById('briefing-full');
  var marketsGridEl = document.getElementById('markets-grid');

  var pm25El = document.getElementById('pm25-val');
  var pm10El = document.getElementById('pm10-val');
  var wUvEl = document.getElementById('w-uv');
  var moonEl = document.getElementById('moon-val');

  var cityInput = document.getElementById('city-input');
  var saveCityBtn = document.getElementById('save-city-btn');
  var unitBtn = document.getElementById('toggle-unit-btn');
  var formatBtn = document.getElementById('toggle-format-btn');
  var refreshNewsBtn = document.getElementById('refresh-news-btn');

  var notesSyncLabelEl = document.getElementById('notes-sync-label');
  var toggleSyncBtn = document.getElementById('toggle-sync-btn');
  var syncBoxEl = document.getElementById('sync-box');
  var gistIdInput = document.getElementById('gist-id-input');
  var gistTokenInput = document.getElementById('gist-token-input');
  var saveSyncBtn = document.getElementById('save-sync-btn');
  var createGistBtn = document.getElementById('create-gist-btn');
  var syncShareUrlEl = document.getElementById('sync-share-url');
  var noteForm = document.getElementById('note-form');
  var noteInput = document.getElementById('note-input');
  var notesListEl = document.getElementById('notes-list');

  // Parse ?gist=ID from URL for 1-tap iPad sync setup
  (function () {
    var qs = window.location.search || '';
    var m = qs.match(/[?&]gist=([a-zA-Z0-9]+)/);
    if (m && m[1]) {
      safeSetStorage('dash_gist_id', m[1]);
    }
  })();

  var gistId = safeGetStorage('dash_gist_id') || '';
  var gistToken = safeGetStorage('dash_gist_token') || '';

  var statusDotEl = document.getElementById('status-dot');
  var statusEl = document.getElementById('connection-status');
  var laptopMetaEl = document.getElementById('laptop-meta');

  var lastWeather = null;
  var lastStaticNotes = null;
  var notes = [];
  var newsItems = [];
  var newsOffset = 0;

  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function ajax(method, url, data, cb) {
    var xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    try { xhr.timeout = 9000; } catch (e) {}
    if (data !== null) {
      xhr.setRequestHeader('Content-Type', 'application/json');
    }
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          cb(null, JSON.parse(xhr.responseText));
        } catch (e) {
          cb(e);
        }
      } else {
        cb(new Error('HTTP ' + xhr.status));
      }
    };
    xhr.ontimeout = function () {
      cb(new Error('Timeout'));
    };
    xhr.send(data !== null ? JSON.stringify(data) : null);
  }

  // --- Tabs ---
  for (var t = 0; t < navBtns.length; t++) {
    navBtns[t].onclick = function () {
      var target = this.getAttribute('data-tab');
      for (var i = 0; i < navBtns.length; i++) {
        navBtns[i].className = navBtns[i].getAttribute('data-tab') === target ? 'nav-btn active' : 'nav-btn';
      }
      tabPanels.overview.className = target === 'overview' ? 'tab-panel' : 'tab-panel hidden';
      tabPanels.briefing.className = target === 'briefing' ? 'tab-panel' : 'tab-panel hidden';
      tabPanels.notes.className = target === 'notes' ? 'tab-panel' : 'tab-panel hidden';
    };
  }

  // --- Daylight & Time Formatting ---
  function parseTimeMinutes(str) {
    if (!str) return null;
    var m = str.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!m) return null;
    var h = parseInt(m[1], 10);
    var min = parseInt(m[2], 10);
    var ap = m[3].toUpperCase();
    if (ap === 'PM' && h !== 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  }

  function to24hShort(str) {
    var mins = parseTimeMinutes(str);
    if (mins === null) return str || '--:--';
    return pad2(Math.floor(mins / 60)) + ':' + pad2(mins % 60);
  }

  function updateDaylight(sunriseStr, sunsetStr) {
    var sr = parseTimeMinutes(sunriseStr);
    var ss = parseTimeMinutes(sunsetStr);
    if (sr === null || ss === null || ss <= sr) return;
    var now = new Date();
    var cur = now.getHours() * 60 + now.getMinutes();
    var pct = Math.round(((cur - sr) / (ss - sr)) * 100);
    if (pct < 2) pct = 2;
    if (pct > 98) pct = 98;
    daylightFillEl.style.width = pct + '%';
    daylightSunEl.style.left = pct + '%';
  }

  function renderAnalogClock(now) {
    var sec = now.getSeconds();
    var min = now.getMinutes() + sec / 60;
    var hr = (now.getHours() % 12) + min / 60;
    var secDeg = sec * 6;
    var minDeg = min * 6;
    var hrDeg = hr * 30;

    var ticks = '';
    for (var i = 0; i < 12; i++) {
      var angle = i * 30;
      var y1 = i % 3 === 0 ? 7 : 9;
      var sw = i % 3 === 0 ? 2 : 1.2;
      var col = i % 3 === 0 ? '#cbd5e1' : '#64748b';
      ticks += '<line x1="50" y1="' + y1 + '" x2="50" y2="13" stroke="' + col + '" stroke-width="' + sw + '" stroke-linecap="round" transform="rotate(' + angle + ' 50 50)"/>';
    }

    analogFaceEl.innerHTML =
      '<svg viewBox="0 0 100 100" width="98" height="98">' +
      '<circle cx="50" cy="50" r="46" fill="#0e1924" stroke="#2c4157" stroke-width="2"/>' +
      ticks +
      '<line x1="50" y1="50" x2="50" y2="26" stroke="#f8fafc" stroke-width="3.2" stroke-linecap="round" transform="rotate(' + hrDeg + ' 50 50)"/>' +
      '<line x1="50" y1="50" x2="50" y2="17" stroke="#93c5fd" stroke-width="2.2" stroke-linecap="round" transform="rotate(' + minDeg + ' 50 50)"/>' +
      '<line x1="50" y1="56" x2="50" y2="14" stroke="#f4b860" stroke-width="1.3" stroke-linecap="round" transform="rotate(' + secDeg + ' 50 50)"/>' +
      '<circle cx="50" cy="50" r="3.2" fill="#f4b860"/>' +
      '</svg>';
  }

  function applyClockMode() {
    if (clockMode === 'analog') {
      digitalViewEl.className = 'hidden';
      analogViewEl.className = 'analog-wrap clearfix';
      clockModeBtn.innerHTML = 'Digital';
    } else {
      digitalViewEl.className = '';
      analogViewEl.className = 'analog-wrap clearfix hidden';
      clockModeBtn.innerHTML = 'Analog';
    }
  }

  clockModeBtn.onclick = function () {
    clockMode = clockMode === 'analog' ? 'digital' : 'analog';
    safeSetStorage('dash_clock_mode', clockMode);
    applyClockMode();
    updateClock();
  };

  function updateClock() {
    var now = new Date();
    var hours = now.getHours();
    var mins = pad2(now.getMinutes());
    var secs = pad2(now.getSeconds());
    var suffix = '';

    if (!use24Hour) {
      suffix = hours >= 12 ? ' PM' : ' AM';
      hours = hours % 12;
      if (hours === 0) hours = 12;
    } else {
      hours = pad2(hours);
    }

    var dateText = DAYS[now.getDay()] + ', ' + now.getDate() + ' ' + MONTHS[now.getMonth()];
    clockTimeEl.innerHTML = hours + ':' + mins + (suffix ? '<span style="font-size:20px;color:#94a3b8;font-weight:normal;">' + suffix + '</span>' : '');
    clockDateEl.innerHTML = dateText;

    if (clockMode === 'analog') {
      analogDateEl.innerHTML = dateText;
      analogSubEl.innerHTML = hours + ':' + mins + ':' + secs + suffix;
      renderAnalogClock(now);
    }
  }

  applyClockMode();

  formatBtn.innerHTML = use24Hour ? '24H' : '12H';
  formatBtn.onclick = function () {
    use24Hour = !use24Hour;
    safeSetStorage('dash_24h', use24Hour ? '1' : '0');
    formatBtn.innerHTML = use24Hour ? '24H' : '12H';
    updateClock();
  };

  updateClock();
  setInterval(updateClock, 1000);

  // --- Weather Hero SVG (Realistic radial-gradient sun & clouds) ---
  function getWeatherSvg(cond) {
    var c = (cond || '').toLowerCase();
    var sunDefs =
      '<defs>' +
      '<radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0%" stop-color="#fde047" stop-opacity="0.55"/>' +
      '<stop offset="55%" stop-color="#f59e0b" stop-opacity="0.18"/>' +
      '<stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>' +
      '</radialGradient>' +
      '<radialGradient id="sunCore" cx="35%" cy="35%" r="65%">' +
      '<stop offset="0%" stop-color="#fffbeb"/>' +
      '<stop offset="35%" stop-color="#fde047"/>' +
      '<stop offset="80%" stop-color="#f59e0b"/>' +
      '<stop offset="100%" stop-color="#d97706"/>' +
      '</radialGradient>' +
      '<linearGradient id="cloudGrad" x1="0%" y1="0%" x2="0%" y2="100%">' +
      '<stop offset="0%" stop-color="#f8fafc"/>' +
      '<stop offset="100%" stop-color="#94a3b8"/>' +
      '</linearGradient>' +
      '</defs>';

    if (c.indexOf('rain') !== -1 || c.indexOf('drizzle') !== -1 || c.indexOf('shower') !== -1) {
      return '<svg viewBox="0 0 132 132" width="132" height="132">' + sunDefs +
        '<path d="M32 76h66a19 19 0 0 0 2-37.8A27 27 0 0 0 44 40a17 17 0 0 0-12 36z" fill="url(#cloudGrad)" opacity="0.95"/>' +
        '<line x1="44" y1="86" x2="37" y2="104" stroke="#60a5fa" stroke-width="3.5" stroke-linecap="round" opacity="0.85"/>' +
        '<line x1="64" y1="86" x2="57" y2="104" stroke="#60a5fa" stroke-width="3.5" stroke-linecap="round" opacity="0.85"/>' +
        '<line x1="84" y1="86" x2="77" y2="104" stroke="#60a5fa" stroke-width="3.5" stroke-linecap="round" opacity="0.85"/>' +
        '</svg>';
    }
    if (c.indexOf('cloud') !== -1 || c.indexOf('overcast') !== -1) {
      return '<svg viewBox="0 0 132 132" width="132" height="132">' + sunDefs +
        '<circle cx="78" cy="48" r="38" fill="url(#sunGlow)"/>' +
        '<circle cx="78" cy="48" r="22" fill="url(#sunCore)"/>' +
        '<path d="M26 92h64a16 16 0 0 0 2-31.8A23 23 0 0 0 49 56a15 15 0 0 0-23 36z" fill="url(#cloudGrad)" opacity="0.96"/>' +
        '</svg>';
    }
    return '<svg viewBox="0 0 132 132" width="132" height="132">' + sunDefs +
      '<circle cx="68" cy="62" r="56" fill="url(#sunGlow)"/>' +
      '<circle cx="68" cy="62" r="38" fill="#fbbf24" opacity="0.16"/>' +
      '<circle cx="68" cy="62" r="27" fill="url(#sunCore)"/>' +
      '</svg>';
  }

  function renderWeather() {
    if (!lastWeather) return;
    var temp = useFahrenheit ? lastWeather.tempF + '&deg;' : lastWeather.tempC + '&deg;';
    var feels = useFahrenheit ? lastWeather.feelsLikeF + '&deg;' : lastWeather.feelsLikeC + '&deg;';
    var hi = useFahrenheit ? lastWeather.highF + '&deg;' : lastWeather.highC + '&deg;';
    var lo = useFahrenheit ? lastWeather.lowF + '&deg;' : lastWeather.lowC + '&deg;';

    weatherCityLabelEl.innerHTML = (lastWeather.city || 'LOCAL').toUpperCase() + ' &middot; WEATHER';
    weatherIconEl.innerHTML = getWeatherSvg(lastWeather.condition);
    weatherTempEl.innerHTML = temp;
    weatherCondEl.innerHTML = lastWeather.condition;
    weatherFeelsEl.innerHTML =
      'Feels ' + feels + ' &middot; H ' + hi + ' / L ' + lo + ' &middot; Rain ' + lastWeather.rainChance + '%';

    sunriseEl.innerHTML = to24hShort(lastWeather.sunrise);
    sunsetEl.innerHTML = to24hShort(lastWeather.sunset);
    updateDaylight(lastWeather.sunrise, lastWeather.sunset);

    // Metric Tiles
    if (lastWeather.aqi !== null && lastWeather.aqi !== undefined) {
      aqiValEl.innerHTML = lastWeather.aqi;
      var pmText =
        lastWeather.pm25 !== null && lastWeather.pm10 !== null
          ? 'PM2.5 ' + lastWeather.pm25 + ' · PM10 ' + lastWeather.pm10 + ' &mu;g/m&sup3;'
          : 'US AQI &middot; ' + lastWeather.aqiLabel;
      aqiSubEl.innerHTML = pmText;
      var aqiPct = Math.min(100, Math.max(8, Math.round((lastWeather.aqi / 300) * 100)));
      aqiBarEl.style.width = aqiPct + '%';

      var colorCls = 'metric-green';
      var fillCls = 'fill-green';
      if (lastWeather.aqiLevel === 'moderate') { colorCls = 'metric-amber'; fillCls = 'fill-amber'; }
      else if (lastWeather.aqiLevel === 'sensitive') { colorCls = 'metric-orange'; fillCls = 'fill-orange'; }
      else if (lastWeather.aqiLevel === 'unhealthy' || lastWeather.aqiLevel === 'very-unhealthy' || lastWeather.aqiLevel === 'hazardous') {
        colorCls = 'metric-red'; fillCls = 'fill-red';
      }
      aqiValEl.className = 'metric-big ' + colorCls;
      aqiBarEl.className = 'mini-fill ' + fillCls;
    } else {
      aqiValEl.innerHTML = '--';
      aqiSubEl.innerHTML = 'US AQI &middot; Unavailable';
    }

    wHumidityEl.innerHTML = lastWeather.humidity + '%';
    humidityBarEl.style.width = Math.min(100, Math.max(4, lastWeather.humidity)) + '%';

    wWindNumEl.innerHTML = lastWeather.windKmph;
    windBarEl.style.width = Math.min(100, Math.max(8, Math.round((lastWeather.windKmph / 50) * 100))) + '%';
    wWindDirEl.innerHTML = lastWeather.windDir || 'Calm';

    wUvCardEl.innerHTML = 'UV ' + lastWeather.uvIndex;
    uvBarEl.style.width = Math.min(100, Math.max(8, Math.round((lastWeather.uvIndex / 11) * 100))) + '%';
    moonCardEl.innerHTML = lastWeather.moonPhase || '--';

    pm25El.innerHTML = lastWeather.pm25 !== null ? lastWeather.pm25 + ' &mu;g/m&sup3;' : '--';
    pm10El.innerHTML = lastWeather.pm10 !== null ? lastWeather.pm10 + ' &mu;g/m&sup3;' : '--';
    wUvEl.innerHTML = lastWeather.uvIndex;
    moonEl.innerHTML = lastWeather.moonPhase || '--';
  }

  // --- Tech Briefing ---
  function timeAgo(dateStr) {
    if (!dateStr) return 'Recent';
    var ts = Date.parse(dateStr);
    if (isNaN(ts)) return 'Recent';
    var diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
    if (diffMin < 60) return diffMin + ' min ago';
    var diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return diffHr + ' hr ago';
    return Math.floor(diffHr / 24) + 'd ago';
  }

  function renderBriefingPreview() {
    if (!newsItems || newsItems.length === 0) {
      briefingPreviewEl.innerHTML = '<div class="brief-item">Tech briefing unavailable</div>';
      return;
    }
    briefingPreviewEl.innerHTML = '';
    var count = Math.min(2, newsItems.length);
    for (var i = 0; i < count; i++) {
      var idx = (newsOffset + i) % newsItems.length;
      var item = newsItems[idx];

      var row = document.createElement('div');
      row.className = 'brief-item clearfix';

      var num = document.createElement('div');
      num.className = 'brief-num';
      num.appendChild(document.createTextNode(pad2(idx + 1)));

      var body = document.createElement('div');
      body.className = 'brief-body';

      var a = document.createElement('a');
      a.className = 'brief-link';
      a.href = item.url;
      a.target = '_blank';
      a.appendChild(document.createTextNode(item.title));

      var meta = document.createElement('div');
      meta.className = 'brief-meta';
      meta.appendChild(document.createTextNode((item.source || 'Ars Technica') + ' · ' + timeAgo(item.pubDate)));

      body.appendChild(a);
      body.appendChild(meta);
      row.appendChild(num);
      row.appendChild(body);
      briefingPreviewEl.appendChild(row);
    }
  }

  function renderBriefingFull() {
    if (!newsItems || newsItems.length === 0) {
      briefingFullEl.innerHTML = '<div class="briefing-full-item">No stories available</div>';
      return;
    }
    briefingFullEl.innerHTML = '';
    for (var i = 0; i < newsItems.length; i++) {
      var item = newsItems[i];
      var wrap = document.createElement('div');
      wrap.className = 'briefing-full-item';

      var a = document.createElement('a');
      a.className = 'briefing-full-title';
      a.href = item.url;
      a.target = '_blank';
      a.appendChild(document.createTextNode(pad2(i + 1) + '  ' + item.title));

      var sum = document.createElement('div');
      sum.className = 'briefing-full-sum';
      sum.appendChild(document.createTextNode(item.summary || ''));

      wrap.appendChild(a);
      wrap.appendChild(sum);
      briefingFullEl.appendChild(wrap);
    }
  }

  // --- Indian Markets with Real SVG Sparklines & Gradient Fill ---
  function buildSparkSvg(points, color, uid) {
    if (!points || points.length < 2) {
      return '<svg viewBox="0 0 110 28" width="100%" height="28"><line x1="2" y1="14" x2="108" y2="14" stroke="' + color + '" stroke-width="1.8" opacity="0.5"/></svg>';
    }
    var min = points[0];
    var max = points[0];
    for (var i = 1; i < points.length; i++) {
      if (points[i] < min) min = points[i];
      if (points[i] > max) max = points[i];
    }
    var range = max - min || 1;
    var coords = [];
    var lastX = 2;
    var lastY = 14;
    for (var j = 0; j < points.length; j++) {
      var x = Math.round((j / (points.length - 1)) * 102) + 2;
      var y = Math.round(24 - ((points[j] - min) / range) * 20);
      coords.push(x + ',' + y);
      lastX = x;
      lastY = y;
    }
    var gradId = 'spk_' + uid;
    var areaPoints = '2,27 ' + coords.join(' ') + ' ' + lastX + ',27';
    return '<svg viewBox="0 0 110 28" width="100%" height="28">' +
      '<defs><linearGradient id="' + gradId + '" x1="0%" y1="0%" x2="0%" y2="100%">' +
      '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.32"/>' +
      '<stop offset="100%" stop-color="' + color + '" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      '<polygon points="' + areaPoints + '" fill="url(#' + gradId + ')"/>' +
      '<polyline points="' + coords.join(' ') + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + lastX + '" cy="' + lastY + '" r="2.6" fill="' + color + '"/>' +
      '</svg>';
  }

  function renderMarkets(items) {
    if (!items || !items.length) return;
    marketsGridEl.innerHTML = '';
    for (var m = 0; m < items.length; m++) {
      var item = items[m];
      var isUp = item.price !== null && item.change > 0;
      var isDown = item.price !== null && item.change < 0;
      var color = isUp ? '#4ade80' : isDown ? '#f87171' : '#94a3b8';

      var row = document.createElement('div');
      row.className = 'mkt-row clearfix';

      var nameEl = document.createElement('div');
      nameEl.className = 'mkt-name';
      nameEl.appendChild(document.createTextNode(item.name));

      var sparkEl = document.createElement('div');
      sparkEl.className = 'mkt-spark';
      sparkEl.innerHTML = buildSparkSvg(item.spark, color, m);

      var valEl = document.createElement('div');
      valEl.className = 'mkt-val-wrap';

      var pctEl = document.createElement('span');
      pctEl.className = 'mkt-pct ' + (isUp ? 'mkt-up' : isDown ? 'mkt-down' : 'mkt-flat');
      if (item.price === null) {
        pctEl.appendChild(document.createTextNode('--'));
      } else {
        var sign = isUp ? '+' : '';
        pctEl.appendChild(document.createTextNode(sign + item.changePct.toFixed(2) + '%'));
      }

      valEl.appendChild(pctEl);
      row.appendChild(nameEl);
      row.appendChild(sparkEl);
      row.appendChild(valEl);
      marketsGridEl.appendChild(row);
    }
  }

  // --- Static / GitHub Pages Loader ---
  function getStaticDataUrls() {
    var p = window.location.pathname.replace(/\/index\.html$/, '');
    if (p.slice(-1) !== '/') p += '/';
    var primary = p + 'data.json?t=' + Date.now();
    var fallback = p.indexOf('/public/') === -1 ? p + 'public/data.json?t=' + Date.now() : null;
    return fallback ? [primary, fallback] : [primary];
  }

  function applyStaticData(data) {
    statusDotEl.className = 'status-dot online';
    statusEl.innerHTML = 'GitHub Pages';
    if (data.updatedAt) {
      var d = new Date(data.updatedAt);
      laptopMetaEl.innerHTML = 'Updated ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    } else {
      laptopMetaEl.innerHTML = 'Cloud sync';
    }
    if (data.weather) {
      lastWeather = data.weather;
      renderWeather();
    }
    if (data.news && data.news.length > 0) {
      newsItems = data.news;
      newsOffset = 0;
      renderBriefingPreview();
      renderBriefingFull();
    }
    if (data.markets) {
      renderMarkets(data.markets);
    }
    if (data.notes && Object.prototype.toString.call(data.notes) === '[object Array]') {
      lastStaticNotes = data.notes;
      if (notes.length === 0) {
        notes = data.notes;
        renderNotes();
      }
    }
  }

  function loadStaticData() {
    var urls = getStaticDataUrls();
    ajax('GET', urls[0], null, function (err, data) {
      if (!err && data) {
        applyStaticData(data);
        return;
      }
      if (urls[1]) {
        ajax('GET', urls[1], null, function (err2, data2) {
          if (!err2 && data2) {
            applyStaticData(data2);
            return;
          }
          statusDotEl.className = 'status-dot offline';
          statusEl.innerHTML = 'Offline';
        });
        return;
      }
      statusDotEl.className = 'status-dot offline';
      statusEl.innerHTML = 'Offline';
    });
  }

  // --- Live Server Loaders ---
  function loadWeather() {
    if (isStaticHost) return loadStaticData();
    var q = savedCity ? '?city=' + encodeURIComponent(savedCity) : '';
    ajax('GET', '/api/weather' + q, null, function (err, data) {
      if (err) return;
      lastWeather = data;
      renderWeather();
    });
  }

  function loadNews(force) {
    if (isStaticHost) return loadStaticData();
    var q = force ? '?refresh=1' : '';
    ajax('GET', '/api/news' + q, null, function (err, data) {
      if (err || !data || !data.items) return;
      newsItems = data.items;
      newsOffset = 0;
      renderBriefingPreview();
      renderBriefingFull();
    });
  }

  function loadMarkets(force) {
    if (isStaticHost) return loadStaticData();
    var q = force ? '?refresh=1' : '';
    ajax('GET', '/api/markets' + q, null, function (err, data) {
      if (err || !data || !data.items) return;
      renderMarkets(data.items);
    });
  }

  function formatUptime(sec) {
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    return h + 'h ' + m + 'm';
  }

  function loadStats() {
    if (isStaticHost) return;
    ajax('GET', '/api/stats', null, function (err, data) {
      if (err) {
        statusDotEl.className = 'status-dot offline';
        statusEl.innerHTML = 'Laptop Offline';
        return;
      }
      statusDotEl.className = 'status-dot online';
      statusEl.innerHTML = 'Connected · ' + (data.hostname || 'Laptop');
      var batText = data.battery && data.battery.percent !== null ? 'Bat ' + data.battery.percent + '%' : 'AC';
      laptopMetaEl.innerHTML = batText + ' · Up ' + formatUptime(data.uptimeSeconds || 0);
    });
  }

  // --- Controls ---
  cityInput.value = savedCity;
  unitBtn.innerHTML = useFahrenheit ? '&deg;F' : '&deg;C';

  saveCityBtn.onclick = function () {
    savedCity = cityInput.value.replace(/^\s+|\s+$/g, '');
    safeSetStorage('dash_city', savedCity);
    loadWeather();
  };

  unitBtn.onclick = function () {
    useFahrenheit = !useFahrenheit;
    safeSetStorage('dash_unit', useFahrenheit ? 'F' : 'C');
    unitBtn.innerHTML = useFahrenheit ? '&deg;F' : '&deg;C';
    renderWeather();
  };

  refreshNewsBtn.onclick = function () {
    loadNews(true);
  };

  // --- Notes / Tasks (Local Server + GitHub Gist Cross-Device Sync) ---
  var GIST_FILENAME = 'deskdash-tasks.json';

  function gistAjax(method, url, token, data, cb) {
    var xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    try { xhr.timeout = 9000; } catch (e) {}
    xhr.setRequestHeader('Accept', 'application/vnd.github.v3+json');
    if (token) {
      xhr.setRequestHeader('Authorization', 'token ' + token);
    }
    if (data !== null) {
      xhr.setRequestHeader('Content-Type', 'application/json');
    }
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          cb(null, JSON.parse(xhr.responseText));
        } catch (e) {
          cb(e);
        }
      } else {
        cb(new Error('HTTP ' + xhr.status));
      }
    };
    xhr.ontimeout = function () {
      cb(new Error('Timeout'));
    };
    xhr.send(data !== null ? JSON.stringify(data) : null);
  }

  function updateSyncShareUi() {
    gistIdInput.value = gistId;
    gistTokenInput.value = gistToken;
    if (gistId) {
      var base = window.location.origin + window.location.pathname;
      syncShareUrlEl.innerHTML = 'iPad link: ' + base + '?gist=' + gistId;
    } else {
      syncShareUrlEl.innerHTML = '';
    }
  }

  toggleSyncBtn.onclick = function () {
    if (syncBoxEl.className.indexOf('hidden') !== -1) {
      syncBoxEl.className = 'sync-box';
    } else {
      syncBoxEl.className = 'sync-box hidden';
    }
  };

  saveSyncBtn.onclick = function () {
    gistId = gistIdInput.value.replace(/^\s+|\s+$/g, '');
    gistToken = gistTokenInput.value.replace(/^\s+|\s+$/g, '');
    safeSetStorage('dash_gist_id', gistId);
    safeSetStorage('dash_gist_token', gistToken);
    updateSyncShareUi();
    loadNotes();
  };

  createGistBtn.onclick = function () {
    var tok = gistTokenInput.value.replace(/^\s+|\s+$/g, '');
    if (!tok) {
      alert('Paste your GitHub Token (with Gist permission) first.');
      return;
    }
    gistToken = tok;
    safeSetStorage('dash_gist_token', gistToken);
    var filesPayload = {};
    filesPayload[GIST_FILENAME] = { content: JSON.stringify(notes, null, 2) };
    notesSyncLabelEl.innerHTML = 'Creating Gist...';
    gistAjax(
      'POST',
      'https://api.github.com/gists',
      gistToken,
      { description: 'DeskDash Synced Tasks', public: false, files: filesPayload },
      function (err, res) {
        if (err || !res || !res.id) {
          notesSyncLabelEl.innerHTML = 'Gist creation failed';
          return;
        }
        gistId = res.id;
        safeSetStorage('dash_gist_id', gistId);
        updateSyncShareUi();
        notesSyncLabelEl.innerHTML = 'Synced via Gist';
      }
    );
  };

  function saveNotes() {
    safeSetStorage('dash_notes', JSON.stringify(notes));
    if (gistId && gistToken) {
      var filesPayload = {};
      filesPayload[GIST_FILENAME] = { content: JSON.stringify(notes, null, 2) };
      notesSyncLabelEl.innerHTML = 'Syncing...';
      gistAjax(
        'PATCH',
        'https://api.github.com/gists/' + encodeURIComponent(gistId),
        gistToken,
        { files: filesPayload },
        function (err) {
          notesSyncLabelEl.innerHTML = err ? 'Sync error (' + err.message + ')' : 'Synced via Gist';
        }
      );
      return;
    }
    if (!isStaticHost) {
      ajax('POST', '/api/notes', { notes: notes }, function () {});
    }
  }

  function renderNotes() {
    notesListEl.innerHTML = '';
    for (var k = 0; k < notes.length; k++) {
      (function (idx) {
        var note = notes[idx];
        var li = document.createElement('li');
        li.className = 'note-item' + (note.done ? ' done' : '');

        var span = document.createElement('span');
        span.className = 'note-text';
        span.appendChild(document.createTextNode(note.text));
        span.onclick = function () {
          notes[idx].done = !notes[idx].done;
          renderNotes();
          saveNotes();
        };

        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn note-del';
        delBtn.innerHTML = 'Delete';
        delBtn.onclick = function () {
          notes.splice(idx, 1);
          renderNotes();
          saveNotes();
        };

        li.appendChild(span);
        li.appendChild(delBtn);
        notesListEl.appendChild(li);
      })(k);
    }
  }

  function loadNotes() {
    if (gistId) {
      var rawUrl =
        'https://gist.githubusercontent.com/raw/' +
        encodeURIComponent(gistId) +
        '/' +
        GIST_FILENAME +
        '?t=' +
        Date.now();
      ajax('GET', rawUrl, null, function (err, parsed) {
        if (!err && parsed && Object.prototype.toString.call(parsed) === '[object Array]') {
          notesSyncLabelEl.innerHTML = 'Synced via Gist';
          notes = parsed;
          safeSetStorage('dash_notes', JSON.stringify(notes));
          renderNotes();
          return;
        }
        // Fallback 1: Try api.github.com/gists (for iOS 9 TLS compatibility)
        gistAjax(
          'GET',
          'https://api.github.com/gists/' + encodeURIComponent(gistId) + '?t=' + Date.now(),
          gistToken,
          null,
          function (apiErr, res) {
            if (!apiErr && res && res.files && res.files[GIST_FILENAME]) {
              try {
                var apiParsed = JSON.parse(res.files[GIST_FILENAME].content);
                if (Object.prototype.toString.call(apiParsed) === '[object Array]') {
                  notesSyncLabelEl.innerHTML = 'Synced via Gist';
                  notes = apiParsed;
                  safeSetStorage('dash_notes', JSON.stringify(notes));
                  renderNotes();
                  return;
                }
              } catch (e) {}
            }
            // Fallback 2: Use notes bundled in same-origin data.json
            if (lastStaticNotes) {
              notesSyncLabelEl.innerHTML = 'Synced via GitHub Pages';
              notes = lastStaticNotes;
              renderNotes();
              return;
            }
            notesSyncLabelEl.innerHTML = 'Gist sync error (' + (err ? err.message : 'parse') + ')';
          }
        );
      });
      return;
    }
    if (isStaticHost) {
      notesSyncLabelEl.innerHTML = 'Saved on device';
      try {
        var raw = safeGetStorage('dash_notes');
        notes = raw
          ? JSON.parse(raw)
          : [
              { id: 1, text: 'Tap "+ Add" or type a note below', done: false },
              { id: 2, text: 'Use Sync Setup to sync tasks from your laptop', done: false }
            ];
      } catch (e) {
        notes = [];
      }
      renderNotes();
      return;
    }
    notesSyncLabelEl.innerHTML = 'Synced to laptop';
    ajax('GET', '/api/notes', null, function (err, data) {
      if (!err && data && data.notes) {
        notes = data.notes;
        renderNotes();
      }
    });
  }

  updateSyncShareUi();

  noteForm.onsubmit = function (e) {
    if (e && e.preventDefault) e.preventDefault();
    var text = noteInput.value.replace(/^\s+|\s+$/g, '');
    if (!text) return false;
    notes.unshift({ id: Date.now(), text: text, done: false });
    noteInput.value = '';
    renderNotes();
    saveNotes();
    return false;
  };

  // --- Boot ---
  if (isStaticHost) {
    loadStaticData();
    setInterval(loadStaticData, 5 * 60 * 1000);
  } else {
    loadStats();
    loadWeather();
    loadNews(false);
    loadMarkets(false);
    setInterval(loadStats, 10000);
    setInterval(loadWeather, 15 * 60 * 1000);
    setInterval(function () {
      loadNews(false);
    }, 15 * 60 * 1000);
    setInterval(function () {
      loadMarkets(false);
    }, 60000);
  }

  loadNotes();
  setInterval(function () {
    if (!isStaticHost || gistId) {
      loadNotes();
    }
  }, 8000);
  setInterval(function () {
    if (newsItems.length > 2) {
      newsOffset = (newsOffset + 2) % newsItems.length;
      renderBriefingPreview();
    }
  }, 10000);
})();
