/* Strict ES5 for iPad 2 (iOS 9.3.5 Safari) compatibility */
(function () {
  function safeGetStorage(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function safeSetStorage(key, val) {
    try { localStorage.setItem(key, val); } catch (e) {}
  }

  var use24Hour = safeGetStorage('dash_24h') === '1';
  var useFahrenheit = safeGetStorage('dash_unit') === 'F';
  var savedCity = safeGetStorage('dash_city') || 'Pimpri Chinchwad, Maharashtra';
  var isStaticHost = window.location.hostname.indexOf('github.io') !== -1 || window.location.protocol === 'file:';

  var clockTimeEl = document.getElementById('clock-time');
  var clockSecEl = document.getElementById('clock-seconds');
  var clockDateEl = document.getElementById('clock-date');
  var formatBtn = document.getElementById('toggle-format-btn');
  var statusEl = document.getElementById('connection-status');
  var laptopMetaEl = document.getElementById('laptop-meta');

  var sunriseEl = document.getElementById('sunrise-val');
  var sunsetEl = document.getElementById('sunset-val');
  var moonEl = document.getElementById('moon-val');

  var cityInput = document.getElementById('city-input');
  var saveCityBtn = document.getElementById('save-city-btn');
  var unitBtn = document.getElementById('toggle-unit-btn');
  var weatherTempEl = document.getElementById('weather-temp');
  var weatherCityEl = document.getElementById('weather-city');
  var weatherCondEl = document.getElementById('weather-cond');
  var weatherFeelsEl = document.getElementById('weather-feels');
  var wHumidityEl = document.getElementById('w-humidity');
  var wWindEl = document.getElementById('w-wind');
  var wUvEl = document.getElementById('w-uv');
  var wRainEl = document.getElementById('w-rain');
  var lastWeather = null;

  var aqiBadgeEl = document.getElementById('aqi-badge');
  var aqiValEl = document.getElementById('aqi-val');
  var aqiBarEl = document.getElementById('aqi-bar');
  var pm25El = document.getElementById('pm25-val');
  var pm10El = document.getElementById('pm10-val');

  var newsListEl = document.getElementById('news-list');
  var refreshNewsBtn = document.getElementById('refresh-news-btn');
  var marketsGridEl = document.getElementById('markets-grid');
  var refreshMarketsBtn = document.getElementById('refresh-markets-btn');
  var noteForm = document.getElementById('note-form');
  var noteInput = document.getElementById('note-input');
  var notesListEl = document.getElementById('notes-list');

  var notes = [];
  var newsItems = [];
  var newsIndex = 0;
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

  // --- Clock ---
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

    clockTimeEl.innerHTML = hours + ':' + mins;
    clockSecEl.innerHTML = ':' + secs + suffix;
    clockDateEl.innerHTML =
      DAYS[now.getDay()] + ', ' + MONTHS[now.getMonth()] + ' ' + now.getDate() + ', ' + now.getFullYear();
  }

  formatBtn.innerHTML = use24Hour ? '24H' : '12H';
  formatBtn.onclick = function () {
    use24Hour = !use24Hour;
    safeSetStorage('dash_24h', use24Hour ? '1' : '0');
    formatBtn.innerHTML = use24Hour ? '24H' : '12H';
    updateClock();
  };

  updateClock();
  setInterval(updateClock, 1000);

  // --- Weather & AQI ---
  function getAqiBarClass(level) {
    if (level === 'good') return 'bar-fill bar-green';
    if (level === 'moderate') return 'bar-fill bar-amber';
    if (level === 'sensitive') return 'bar-fill bar-orange';
    if (level === 'unhealthy') return 'bar-fill bar-red';
    return 'bar-fill bar-purple';
  }

  function renderWeather() {
    if (!lastWeather) return;
    var temp = useFahrenheit ? lastWeather.tempF + '&deg;F' : lastWeather.tempC + '&deg;C';
    var feels = useFahrenheit ? lastWeather.feelsLikeF + '&deg;F' : lastWeather.feelsLikeC + '&deg;C';
    var hi = useFahrenheit ? lastWeather.highF + '&deg;' : lastWeather.highC + '&deg;';
    var lo = useFahrenheit ? lastWeather.lowF + '&deg;' : lastWeather.lowC + '&deg;';

    weatherTempEl.innerHTML = temp;
    weatherCityEl.innerHTML = lastWeather.city;
    weatherCondEl.innerHTML = lastWeather.condition;
    weatherFeelsEl.innerHTML = 'Feels ' + feels + ' &middot; H: ' + hi + ' / L: ' + lo;

    wHumidityEl.innerHTML = lastWeather.humidity + '%';
    wWindEl.innerHTML = lastWeather.windKmph + ' km/h ' + lastWeather.windDir;
    wUvEl.innerHTML = lastWeather.uvIndex;
    wRainEl.innerHTML = lastWeather.rainChance + '%';

    sunriseEl.innerHTML = lastWeather.sunrise || '--';
    sunsetEl.innerHTML = lastWeather.sunset || '--';
    moonEl.innerHTML = lastWeather.moonPhase || '--';

    if (lastWeather.aqi !== null && lastWeather.aqi !== undefined) {
      aqiValEl.innerHTML = lastWeather.aqi;
      aqiBadgeEl.innerHTML = lastWeather.aqiLabel;
      aqiBadgeEl.className = 'aqi-badge ' + lastWeather.aqiLevel;
      var pct = Math.min(100, Math.max(5, Math.round((lastWeather.aqi / 300) * 100)));
      aqiBarEl.className = getAqiBarClass(lastWeather.aqiLevel);
      aqiBarEl.style.width = pct + '%';
    } else {
      aqiValEl.innerHTML = '--';
      aqiBadgeEl.innerHTML = 'Unavailable';
      aqiBadgeEl.className = 'aqi-badge';
      aqiBarEl.style.width = '0%';
    }

    pm25El.innerHTML = lastWeather.pm25 !== null ? lastWeather.pm25 + ' &mu;g/m&sup3;' : '--';
    pm10El.innerHTML = lastWeather.pm10 !== null ? lastWeather.pm10 + ' &mu;g/m&sup3;' : '--';
  }

  // --- Tech News (1 item, rotates every 10s) ---
  function renderNewsItem() {
    if (!newsItems || newsItems.length === 0) {
      newsListEl.innerHTML = '<li class="news-loading">Tech news unavailable</li>';
      return;
    }
    var item = newsItems[newsIndex];
    newsListEl.innerHTML = '';

    var li = document.createElement('li');
    li.className = 'news-item';

    var a = document.createElement('a');
    a.className = 'news-link';
    a.href = item.url;
    a.target = '_blank';
    a.appendChild(document.createTextNode(item.title));

    var summary = document.createElement('div');
    summary.className = 'news-summary';
    summary.appendChild(document.createTextNode(item.summary || ''));

    var meta = document.createElement('div');
    meta.className = 'news-meta clearfix';

    var info = document.createElement('span');
    info.appendChild(document.createTextNode(item.source || 'Tech News'));

    var counter = document.createElement('span');
    counter.className = 'news-counter';
    counter.appendChild(document.createTextNode((newsIndex + 1) + ' / ' + newsItems.length));

    meta.appendChild(info);
    meta.appendChild(counter);
    li.appendChild(a);
    li.appendChild(summary);
    li.appendChild(meta);
    newsListEl.appendChild(li);
  }

  // --- Indian Markets ---
  function formatNumber(n) {
    var parts = n.toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function renderMarkets(items) {
    if (!items || !items.length) return;
    marketsGridEl.innerHTML = '';
    for (var m = 0; m < items.length; m++) {
      var item = items[m];
      var tile = document.createElement('div');
      tile.className = 'market-tile' + (m === items.length - 1 ? ' market-last' : '');

      var nameEl = document.createElement('div');
      nameEl.className = 'market-name';
      nameEl.appendChild(document.createTextNode(item.name));

      var priceEl = document.createElement('div');
      priceEl.className = 'market-price';
      priceEl.appendChild(
        document.createTextNode(item.price !== null ? formatNumber(item.price) : '--')
      );

      var chEl = document.createElement('div');
      if (item.price === null) {
        chEl.className = 'market-change market-flat';
        chEl.appendChild(document.createTextNode('Unavailable'));
      } else {
        var isUp = item.change > 0;
        var isDown = item.change < 0;
        chEl.className = 'market-change ' + (isUp ? 'market-up' : isDown ? 'market-down' : 'market-flat');
        var sign = isUp ? '+' : '';
        var arrow = isUp ? '▲ ' : isDown ? '▼ ' : '';
        chEl.appendChild(
          document.createTextNode(
            arrow + sign + item.change.toFixed(2) + ' (' + sign + item.changePct.toFixed(2) + '%)'
          )
        );
      }

      tile.appendChild(nameEl);
      tile.appendChild(priceEl);
      tile.appendChild(chEl);
      marketsGridEl.appendChild(tile);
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
    statusEl.className = 'status-pill online';
    statusEl.innerHTML = 'GitHub Pages';
    if (data.updatedAt) {
      var d = new Date(data.updatedAt);
      laptopMetaEl.innerHTML = 'Updated ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    } else {
      laptopMetaEl.innerHTML = 'Cloud Sync';
    }
    if (data.weather) {
      lastWeather = data.weather;
      renderWeather();
    }
    if (data.news && data.news.length > 0) {
      newsItems = data.news;
      newsIndex = 0;
      renderNewsItem();
    }
    if (data.markets) {
      renderMarkets(data.markets);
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
          statusEl.className = 'status-pill offline';
          statusEl.innerHTML = 'Offline';
          weatherCityEl.innerHTML = 'Data unavailable';
        });
        return;
      }
      statusEl.className = 'status-pill offline';
      statusEl.innerHTML = 'Offline';
      weatherCityEl.innerHTML = 'Data unavailable';
    });
  }

  // --- Live Server Loaders ---
  function loadWeather() {
    if (isStaticHost) return loadStaticData();
    var q = savedCity ? '?city=' + encodeURIComponent(savedCity) : '';
    ajax('GET', '/api/weather' + q, null, function (err, data) {
      if (err) {
        weatherCityEl.innerHTML = 'Weather unavailable';
        weatherCondEl.innerHTML = 'Check laptop internet';
        return;
      }
      lastWeather = data;
      renderWeather();
    });
  }

  function loadNews(force) {
    if (isStaticHost) return loadStaticData();
    var q = force ? '?refresh=1' : '';
    ajax('GET', '/api/news' + q, null, function (err, data) {
      if (err || !data || !data.items || data.items.length === 0) {
        if (newsItems.length === 0) {
          newsListEl.innerHTML = '<li class="news-loading">Tech news unavailable</li>';
        }
        return;
      }
      newsItems = data.items;
      newsIndex = 0;
      renderNewsItem();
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
        statusEl.className = 'status-pill offline';
        statusEl.innerHTML = 'Laptop Offline';
        return;
      }
      statusEl.className = 'status-pill online';
      statusEl.innerHTML = 'Connected';

      var batText = 'AC';
      if (data.battery && data.battery.percent !== null) {
        batText = 'Bat ' + data.battery.percent + '%' + (data.battery.charging ? ' (AC)' : '');
      }
      laptopMetaEl.innerHTML =
        (data.hostname || 'Laptop') + ' &middot; ' + batText + ' &middot; Up ' + formatUptime(data.uptimeSeconds || 0);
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
    newsListEl.innerHTML = '<li class="news-loading">Refreshing...</li>';
    loadNews(true);
  };

  refreshMarketsBtn.onclick = function () {
    loadMarkets(true);
  };

  // --- Notes / Tasks ---
  function saveNotes() {
    if (isStaticHost) {
      safeSetStorage('dash_notes', JSON.stringify(notes));
      return;
    }
    ajax('POST', '/api/notes', { notes: notes }, function () {});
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
    if (isStaticHost) {
      try {
        var raw = safeGetStorage('dash_notes');
        notes = raw
          ? JSON.parse(raw)
          : [
              { id: 1, text: 'Tap "+ Add" or type a note below', done: false },
              { id: 2, text: 'Add to Home Screen for full-screen mode', done: false }
            ];
      } catch (e) {
        notes = [];
      }
      renderNotes();
      return;
    }
    ajax('GET', '/api/notes', null, function (err, data) {
      if (!err && data && data.notes) {
        notes = data.notes;
        renderNotes();
      }
    });
  }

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

  // --- Initial Boot ---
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
    if (newsItems.length > 1) {
      newsIndex = (newsIndex + 1) % newsItems.length;
      renderNewsItem();
    }
  }, 10000);
})();
