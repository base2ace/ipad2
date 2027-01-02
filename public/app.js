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
  var themeMode = safeGetStorage('dash_theme') === 'light' ? 'light' : 'dark';
  var useFahrenheit = safeGetStorage('dash_unit') === 'F';
  var savedCity = safeGetStorage('dash_city') || 'Pimpri Chinchwad, Maharashtra';
  var isStaticHost = window.location.hostname.indexOf('github.io') !== -1 || window.location.protocol === 'file:';

  // Parse ?gas=URL or ?ntfy=TOPIC from URL
  (function () {
    var qs = window.location.search || '';
    var gm = qs.match(/[?&]gas=([^&]+)/);
    if (gm && gm[1]) {
      try {
        safeSetStorage('dash_gas_url', decodeURIComponent(gm[1]));
      } catch (e) {}
    }
    var nm = qs.match(/[?&]ntfy=([a-zA-Z0-9_-]+)/);
    if (nm && nm[1]) {
      safeSetStorage('dash_ntfy_topic', nm[1]);
    }
  })();

  var DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbxWapo7mNskNsIszPhp656uff9jbz2zWf-aOSjIwrlYWSMkKYuuilb6cAPdTnejJ08j/exec';
  var gasUrl = safeGetStorage('dash_gas_url') || DEFAULT_GAS_URL;
  var ntfyTopic = safeGetStorage('dash_ntfy_topic') || '';

  var clockModeBtn = document.getElementById('clock-mode-btn');
  var clock24hBtn = document.getElementById('clock-24h-btn');
  var digitalViewEl = document.getElementById('digital-clock-view');
  var analogViewEl = document.getElementById('analog-clock-view');
  var analogFaceEl = document.getElementById('analog-face');
  var analogDateEl = document.getElementById('analog-date');
  var analogSubEl = document.getElementById('analog-sub');
  var clockTimeEl = document.getElementById('clock-time');
  var clockDateEl = document.getElementById('clock-date');

  var weatherCardEl = document.getElementById('weather-card');
  var weatherCityLabelEl = document.getElementById('weather-city-label');
  var weatherIconEl = document.getElementById('weather-icon');
  var weatherTempEl = document.getElementById('weather-temp');
  var weatherCondEl = document.getElementById('weather-cond');
  var weatherFeelsEl = document.getElementById('weather-feels');

  var aqiValEl = document.getElementById('aqi-val');
  var aqiBadgeEl = document.getElementById('aqi-badge');
  var aqiMarkerEl = document.getElementById('aqi-marker');
  var pm25El = document.getElementById('pm25-val');
  var pm10El = document.getElementById('pm10-val');
  var pUvEl = document.getElementById('p-uv');
  var pUvBadgeEl = document.getElementById('p-uv-badge');
  var pUvTipEl = document.getElementById('p-uv-tip');
  var pUvMarkerEl = document.getElementById('p-uv-marker');
  var pMarketsGridEl = document.getElementById('p-markets-grid');
  var tickerTrackEl = document.getElementById('ticker-track');

  var quoteTextEl = document.getElementById('quote-text');
  var quoteMetaEl = document.getElementById('quote-meta');

  var todoProgressLabelEl = document.getElementById('todo-progress-label');
  var todoFillEl = document.getElementById('todo-fill');
  var themeBtn = document.getElementById('theme-btn');
  var refreshAllBtn = document.getElementById('refresh-all-btn');
  var toggleSyncBtn = document.getElementById('toggle-sync-btn');
  var syncBoxEl = document.getElementById('sync-box');
  var gasUrlInput = document.getElementById('gas-url-input');
  var ntfyTopicInput = document.getElementById('ntfy-topic-input');
  var saveSyncBtn = document.getElementById('save-sync-btn');
  var syncShareUrlEl = document.getElementById('sync-share-url');

  var noteForm = document.getElementById('note-form');
  var noteInput = document.getElementById('note-input');
  var notesListEl = document.getElementById('notes-list');
  var notesSyncLabelEl = document.getElementById('notes-sync-label');
  var footerWeatherInfoEl = document.getElementById('footer-weather-info');

  var statusDotEl = document.getElementById('status-dot');
  var statusEl = document.getElementById('connection-status');
  var laptopMetaEl = document.getElementById('laptop-meta');

  var pCalNumEl = document.getElementById('p-cal-num');
  var pCalMonthEl = document.getElementById('p-cal-month');
  var pCalDayEl = document.getElementById('p-cal-day');
  var calWidgetBtn = document.getElementById('calendar-widget-btn');
  var calModalEl = document.getElementById('calendar-modal');
  var calModalTitleEl = document.getElementById('cal-modal-title');
  var calCloseBtn = document.getElementById('cal-close-btn');
  var calPrevBtn = document.getElementById('cal-prev-btn');
  var calTodayBtn = document.getElementById('cal-today-btn');
  var calNextBtn = document.getElementById('cal-next-btn');
  var calTbodyEl = document.getElementById('cal-tbody');
  var calHolidaysListEl = document.getElementById('cal-holidays-list');
  var calViewYear = new Date().getFullYear();
  var calViewMonth = new Date().getMonth();

  var FIXED_HOLIDAYS = {
    '01-01': "New Year's Day",
    '01-26': 'Republic Day',
    '05-01': 'Maharashtra / Labour Day',
    '08-15': 'Independence Day',
    '10-02': 'Gandhi Jayanti',
    '12-25': 'Christmas Day'
  };

  var DATED_HOLIDAYS = {
    '2027-01-14': 'Makar Sankranti',
    '2027-03-06': 'Maha Shivratri',
    '2027-03-10': 'Eid-ul-Fitr',
    '2027-03-22': 'Holi',
    '2027-03-26': 'Good Friday',
    '2027-04-14': 'Ambedkar Jayanti',
    '2027-04-15': 'Ram Navami',
    '2027-05-17': 'Eid-ul-Adha',
    '2027-08-17': 'Raksha Bandhan',
    '2027-08-25': 'Janmashtami',
    '2027-09-04': 'Ganesh Chaturthi',
    '2027-10-10': 'Dussehra',
    '2027-10-29': 'Diwali',
    '2027-11-14': 'Guru Nanak Jayanti'
  };

  function getHolidayName(year, month0, day) {
    var mmdd = pad2(month0 + 1) + '-' + pad2(day);
    var full = year + '-' + mmdd;
    return DATED_HOLIDAYS[full] || FIXED_HOLIDAYS[mmdd] || '';
  }

  function updateCalendarWidget(now) {
    if (pCalNumEl) pCalNumEl.innerHTML = now.getDate();
    if (pCalMonthEl) pCalMonthEl.innerHTML = MONTHS[now.getMonth()].slice(0, 3).toUpperCase() + ' ' + now.getFullYear();
    if (pCalDayEl) pCalDayEl.innerHTML = DAYS[now.getDay()];
  }

  function renderCalendarModal() {
    if (!calTbodyEl || !calModalTitleEl) return;
    calModalTitleEl.innerHTML = MONTHS[calViewMonth] + ' ' + calViewYear;
    var firstDay = (new Date(calViewYear, calViewMonth, 1).getDay() + 6) % 7;
    var daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
    var today = new Date();
    var isCurrentMonth = (today.getFullYear() === calViewYear && today.getMonth() === calViewMonth);

    var tableEl = document.getElementById('cal-table');
    if (tableEl) {
      var ths = tableEl.getElementsByTagName('th');
      if (ths.length === 7) {
        ths[5].className = 'cal-sat';
        ths[6].className = 'cal-sun';
      }
    }

    var html = '';
    var monthHolidays = [];
    var day = 1;
    for (var row = 0; row < 6; row++) {
      if (day > daysInMonth) break;
      html += '<tr>';
      for (var col = 0; col < 7; col++) {
        if ((row === 0 && col < firstDay) || day > daysInMonth) {
          html += '<td class="cal-empty">&nbsp;</td>';
        } else {
          var hol = getHolidayName(calViewYear, calViewMonth, day);
          if (hol) monthHolidays.push({ day: day, name: hol });
          var classes = [];
          if (col === 5) classes.push('cal-sat');
          else if (col === 6) classes.push('cal-sun');
          if (hol) classes.push('cal-holiday');
          if (isCurrentMonth && day === today.getDate()) classes.push('cal-today');
          var clsAttr = classes.length ? ' class="' + classes.join(' ') + '"' : '';
          var titleAttr = hol ? ' title="' + hol.replace(/"/g, '&quot;') + '"' : '';
          html += '<td' + clsAttr + titleAttr + '>' + day + '</td>';
          day++;
        }
      }
      html += '</tr>';
    }
    calTbodyEl.innerHTML = html;

    if (calHolidaysListEl) {
      if (monthHolidays.length === 0) {
        calHolidaysListEl.innerHTML = '<div class="cal-holiday-item">No major public holidays this month.</div>';
      } else {
        var hHtml = '';
        var mShort = MONTHS[calViewMonth].slice(0, 3);
        for (var i = 0; i < monthHolidays.length; i++) {
          hHtml += '<div class="cal-holiday-item"><span class="cal-holiday-date">' + monthHolidays[i].day + ' ' + mShort + '</span>' + monthHolidays[i].name + '</div>';
        }
        calHolidaysListEl.innerHTML = hHtml;
      }
    }
  }

  if (calWidgetBtn) {
    calWidgetBtn.onclick = function () {
      var now = new Date();
      calViewYear = now.getFullYear();
      calViewMonth = now.getMonth();
      renderCalendarModal();
      if (calModalEl) calModalEl.className = 'modal-backdrop';
    };
  }
  if (calCloseBtn) {
    calCloseBtn.onclick = function () {
      if (calModalEl) calModalEl.className = 'modal-backdrop hidden';
    };
  }
  if (calModalEl) {
    calModalEl.onclick = function (e) {
      if (e && e.target === calModalEl) calModalEl.className = 'modal-backdrop hidden';
    };
  }
  if (calPrevBtn) {
    calPrevBtn.onclick = function () {
      calViewMonth -= 1;
      if (calViewMonth < 0) { calViewMonth = 11; calViewYear -= 1; }
      renderCalendarModal();
    };
  }
  if (calNextBtn) {
    calNextBtn.onclick = function () {
      calViewMonth += 1;
      if (calViewMonth > 11) { calViewMonth = 0; calViewYear += 1; }
      renderCalendarModal();
    };
  }
  if (calTodayBtn) {
    calTodayBtn.onclick = function () {
      var now = new Date();
      calViewYear = now.getFullYear();
      calViewMonth = now.getMonth();
      renderCalendarModal();
    };
  }

  var lastWeather = null;
  var lastStaticNotes = null;
  var lastStaticDataTs = 0;
  var ntfySyncOk = false;
  var lastLocalSaveTs = 0;
  var notes = [];

  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  var QUOTES = [
    { text: 'We suffer more often in imagination than in reality.', author: 'Seneca' },
    { text: 'You have power over your mind—not outside events. Realize this, and you will find strength.', author: 'Marcus Aurelius' },
    { text: 'First say to yourself what you would be; and then do what you have to do.', author: 'Epictetus' },
    { text: 'Do not pray for an easy life; pray for the strength to endure a difficult one.', author: 'Bruce Lee' },
    { text: 'The best time to plant a tree was 20 years ago. The second best time is now.', author: 'Chinese Proverb' },
    { text: 'Hard choices, easy life. Easy choices, hard life.', author: 'Jerzy Gregorek' },
    { text: 'Amateurs sit and wait for inspiration; the rest of us just get up and go to work.', author: 'Stephen King' },
    { text: 'He who has a why to live can bear almost any how.', author: 'Friedrich Nietzsche' },
    { text: 'Every action you take is a vote for the type of person you wish to become.', author: 'James Clear' },
    { text: 'Action is the foundational key to all success.', author: 'Pablo Picasso' },
    { text: 'What stands in the way becomes the way.', author: 'Marcus Aurelius' },
    { text: 'Impatience with actions, patience with results.', author: 'Naval Ravikant' }
  ];
  var quoteIndex = 0;

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function jsonp(url, cb) {
    var cbName = 'corehudCb_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
    var script = document.createElement('script');
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      cleanup();
      cb(new Error('JSONP Timeout'));
    }, 12000);

    function cleanup() {
      clearTimeout(timer);
      try { delete window[cbName]; } catch (e) { window[cbName] = undefined; }
      if (script && script.parentNode) script.parentNode.removeChild(script);
    }

    window[cbName] = function (data) {
      if (done) return;
      done = true;
      cleanup();
      cb(null, data);
    };

    script.onerror = function () {
      if (done) return;
      done = true;
      cleanup();
      cb(new Error('JSONP Error'));
    };

    var sep = url.indexOf('?') === -1 ? '?' : '&';
    script.src = url + sep + 'callback=' + cbName;
    document.body.appendChild(script);
  }

  function ajax(method, url, data, cb) {
    var xhr = new XMLHttpRequest();
    var done = false;
    function finish(err, res) {
      if (done) return;
      done = true;
      cb(err, res);
    }
    xhr.open(method, url, true);
    try { xhr.timeout = 15000; } catch (e) {}
    if (data !== null) {
      xhr.setRequestHeader('Content-Type', 'application/json');
    }
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4 || done) return;
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          finish(null, JSON.parse(xhr.responseText));
        } catch (e) {
          finish(e);
        }
      } else {
        finish(new Error('HTTP ' + xhr.status));
      }
    };
    xhr.onerror = function () {
      finish(new Error('Network error'));
    };
    xhr.ontimeout = function () {
      finish(new Error('Timeout'));
    };
    xhr.send(data !== null ? JSON.stringify(data) : null);
  }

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

  // --- Theme (Dark / Light) ---
  function applyTheme() {
    if (themeMode === 'light') {
      document.body.className = 'theme-light';
      if (themeBtn) themeBtn.innerHTML = 'Dark';
    } else {
      document.body.className = '';
      if (themeBtn) themeBtn.innerHTML = 'Light';
    }
  }

  if (themeBtn) {
    themeBtn.onclick = function () {
      themeMode = themeMode === 'light' ? 'dark' : 'light';
      safeSetStorage('dash_theme', themeMode);
      applyTheme();
    };
  }
  applyTheme();

  // --- Clock (Digital / Analog) ---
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
      '<svg viewBox="0 0 100 100" width="144" height="144">' +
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

  function apply24hBtn() {
    if (clock24hBtn) clock24hBtn.innerHTML = use24Hour ? 'AM/PM' : '24h';
  }
  apply24hBtn();
  if (clock24hBtn) {
    clock24hBtn.onclick = function () {
      use24Hour = !use24Hour;
      safeSetStorage('dash_24h', use24Hour ? '1' : '0');
      apply24hBtn();
      updateClock();
    };
  }

  function updateClock() {
    var now = new Date();
    var h24 = now.getHours();
    var hours = h24;
    var mins = pad2(now.getMinutes());
    var secs = pad2(now.getSeconds());
    var suffix = '';
    var ampmCls = '';

    if (!use24Hour) {
      suffix = h24 >= 12 ? ' PM' : ' AM';
      if (h24 < 6) ampmCls = 'clock-ampm-dawn';
      else if (h24 < 12) ampmCls = 'clock-ampm-am';
      else if (h24 < 17) ampmCls = 'clock-ampm-pm';
      else ampmCls = 'clock-ampm-eve';
      hours = hours % 12;
      if (hours === 0) hours = 12;
    } else {
      hours = pad2(hours);
    }

    var dateText = '<span class="clock-day">' + DAYS[now.getDay()] + '</span>, ' + now.getDate() + ' ' + MONTHS[now.getMonth()] + ' ' + now.getFullYear();
    updateCalendarWidget(now);
    clockTimeEl.innerHTML =
      hours + ':' + mins +
      '<span class="clock-sec">:' + secs + '</span>' +
      (suffix ? '<span class="clock-ampm ' + ampmCls + '">' + suffix + '</span>' : '');
    clockDateEl.innerHTML = dateText;

    if (clockMode === 'analog') {
      analogDateEl.innerHTML = dateText;
      analogSubEl.innerHTML = hours + ':' + mins + ':' + secs + (suffix ? '<span class="clock-ampm ' + ampmCls + '">' + suffix + '</span>' : '');
      renderAnalogClock(now);
    }

    if (lastWeather && now.getSeconds() === 0 && now.getMinutes() % 5 === 0) {
      renderWeather();
    }
  }

  applyClockMode();
  updateClock();
  setInterval(updateClock, 1000);

  // --- Daily Motivation (500+ quotes, shuffled, rotates every 5 mins) ---
  function shuffleArray(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  }

  function renderQuote() {
    var q = QUOTES[quoteIndex];
    quoteTextEl.innerHTML = '&ldquo;' + q.text + '&rdquo;';
    quoteMetaEl.innerHTML = '&mdash; ' + q.author;
  }

  function loadQuotes() {
    var p = window.location.pathname.replace(/\/index\.html$/, '');
    if (p.slice(-1) !== '/') p += '/';
    ajax('GET', p + 'quotes.json?t=' + Date.now(), null, function (err, list) {
      if (!err && list && Object.prototype.toString.call(list) === '[object Array]' && list.length > 0) {
        QUOTES = QUOTES.concat(list);
        shuffleArray(QUOTES);
        quoteIndex = 0;
        renderQuote();
      }
    });
  }

  shuffleArray(QUOTES);
  renderQuote();
  loadQuotes();
  setInterval(function () {
    quoteIndex = (quoteIndex + 1) % QUOTES.length;
    if (quoteIndex === 0) shuffleArray(QUOTES);
    renderQuote();
  }, 5 * 60 * 1000);

  // --- Weather SVG (Realistic glow) ---
  function parseAmPmMinutes(str) {
    if (!str) return null;
    var m = String(str).match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!m) return null;
    var h = parseInt(m[1], 10);
    var min = parseInt(m[2], 10);
    var ap = m[3].toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  }

  function getSkyArcState() {
    var now = new Date();
    var mins = now.getHours() * 60 + now.getMinutes();
    var sr = lastWeather ? parseAmPmMinutes(lastWeather.sunrise) : 6 * 60 + 30;
    var ss = lastWeather ? parseAmPmMinutes(lastWeather.sunset) : 18 * 60 + 15;
    if (sr === null) sr = 6 * 60 + 30;
    if (ss === null) ss = 18 * 60 + 15;

    // Day of year for seasonal arc height (Pimpri ~18.6N: higher in summer, lower southward in winter)
    var startOfYear = new Date(now.getFullYear(), 0, 0);
    var dayOfYear = Math.floor((now - startOfYear) / 86400000);
    var seasonCos = Math.cos(((dayOfYear - 172) * 2 * Math.PI) / 365);
    // seasonCos: +1 around June 21 (summer), -1 around Dec 21 (winter)
    // Wide panoramic Bezier: P0(18, 64), P1(120, ctrlY), P2(222, 64)
    var ctrlY = Math.round(-6 - seasonCos * 14); // -20 in summer (high arch), +8 in winter (lower arch)

    var night = mins < sr || mins >= ss;
    var progress;
    if (!night) {
      progress = (mins - sr) / Math.max(1, ss - sr);
    } else {
      var nightLen = (24 * 60 - ss) + sr;
      var elapsed = mins >= ss ? (mins - ss) : ((24 * 60 - ss) + mins);
      progress = elapsed / Math.max(1, nightLen);
    }
    progress = Math.max(0.03, Math.min(0.97, progress));

    var u = 1 - progress;
    var x = Math.round(u * u * 18 + 2 * u * progress * 120 + progress * progress * 222);
    var y = Math.round(u * u * 64 + 2 * u * progress * ctrlY + progress * progress * 64);

    var eLabel = seasonCos > 0.35 ? 'ENE' : (seasonCos < -0.35 ? 'ESE' : 'E');
    var wLabel = seasonCos > 0.35 ? 'WNW' : (seasonCos < -0.35 ? 'WSW' : 'W');
    var midLabel = seasonCos > 0.6 ? 'N' : 'S';

    return {
      night: night,
      progress: progress,
      x: x,
      y: y,
      ctrlY: ctrlY,
      eLabel: eLabel,
      midLabel: midLabel,
      wLabel: wLabel
    };
  }

  function getSkyPhase() {
    var now = new Date();
    var mins = now.getHours() * 60 + now.getMinutes();
    var sr = lastWeather ? parseAmPmMinutes(lastWeather.sunrise) : 6 * 60 + 30;
    var ss = lastWeather ? parseAmPmMinutes(lastWeather.sunset) : 18 * 60 + 15;
    if (sr === null) sr = 6 * 60 + 30;
    if (ss === null) ss = 18 * 60 + 15;

    if (mins < sr - 20 || mins >= ss + 25) return 'night';
    if (mins < sr + 45) return 'sunrise';
    if (mins >= ss - 45) return 'sunset';
    if (mins >= 15 * 60 + 30) return 'afternoon';
    return 'midday';
  }

  function getWeatherSvg(cond) {
    var c = (cond || '').toLowerCase();
    var phase = getSkyPhase();
    var arc = getSkyArcState();
    var night = arc.night;

    var sunInner = '#fffbeb';
    var sunMid = '#fde047';
    var sunOuter = '#f59e0b';
    var sunDeep = '#d97706';
    var glowOp = '0.55';
    if (phase === 'afternoon') {
      sunInner = '#fffdf2';
      sunMid = '#fef08a';
      sunOuter = '#fdba74';
      sunDeep = '#f59e0b';
      glowOp = '0.38';
    } else if (phase === 'sunrise' || phase === 'sunset') {
      sunInner = '#ffedd5';
      sunMid = '#fbbf24';
      sunOuter = '#f97316';
      sunDeep = '#ea580c';
      glowOp = '0.50';
    }

    var defs =
      '<defs>' +
      '<radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0%" stop-color="' + sunMid + '" stop-opacity="' + glowOp + '"/>' +
      '<stop offset="55%" stop-color="' + sunOuter + '" stop-opacity="0.16"/>' +
      '<stop offset="100%" stop-color="' + sunOuter + '" stop-opacity="0"/>' +
      '</radialGradient>' +
      '<radialGradient id="sunCore" cx="35%" cy="35%" r="65%">' +
      '<stop offset="0%" stop-color="' + sunInner + '"/>' +
      '<stop offset="35%" stop-color="' + sunMid + '"/>' +
      '<stop offset="80%" stop-color="' + sunOuter + '"/>' +
      '<stop offset="100%" stop-color="' + sunDeep + '"/>' +
      '</radialGradient>' +
      '<radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0%" stop-color="#bae6fd" stop-opacity="0.48"/>' +
      '<stop offset="60%" stop-color="#38bdf8" stop-opacity="0.14"/>' +
      '<stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>' +
      '</radialGradient>' +
      '<linearGradient id="moonCore" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#f8fafc"/>' +
      '<stop offset="100%" stop-color="#93c5fd"/>' +
      '</linearGradient>' +
      '<linearGradient id="cloudGrad" x1="0%" y1="0%" x2="0%" y2="100%">' +
      '<stop offset="0%" stop-color="#f8fafc"/>' +
      '<stop offset="100%" stop-color="#94a3b8"/>' +
      '</linearGradient>' +
      '</defs>';

    var skyBase =
      '<path d="M18 64 Q 120 ' + arc.ctrlY + ' 222 64" fill="none" stroke="' + (night ? '#38bdf8' : '#fbbf24') + '" stroke-opacity="0.34" stroke-width="1.6" stroke-dasharray="3,3"/>' +
      '<line x1="10" y1="65" x2="230" y2="65" stroke="#64748b" stroke-opacity="0.4" stroke-width="1"/>' +
      '<text x="18" y="79" text-anchor="middle" font-size="9.5" font-weight="bold" fill="#94a3b8">' + arc.eLabel + '</text>' +
      '<text x="120" y="79" text-anchor="middle" font-size="9.5" font-weight="bold" fill="#cbd5e1">' + arc.midLabel + '</text>' +
      '<text x="222" y="79" text-anchor="middle" font-size="9.5" font-weight="bold" fill="#94a3b8">' + arc.wLabel + '</text>';

    var bodySvg = night
      ? '<g class="svg-moon-float">' +
        '<circle cx="' + arc.x + '" cy="' + arc.y + '" r="22" fill="url(#moonGlow)"/>' +
        '<path d="M' + (arc.x + 3) + ' ' + (arc.y - 11) + 'a11 11 0 1 0 10 16 9 9 0 0 1-10-16z" fill="url(#moonCore)"/>' +
        '</g>' +
        '<circle class="svg-star-1" cx="44" cy="20" r="1.6" fill="#e0f2fe"/>' +
        '<circle class="svg-star-2" cx="194" cy="18" r="1.5" fill="#bae6fd"/>' +
        '<circle class="svg-star-3" cx="120" cy="10" r="1.3" fill="#bae6fd"/>' +
        '<circle class="svg-star-2" cx="76" cy="14" r="1.1" fill="#e0f2fe"/>'
      : '<g class="svg-sun-pulse">' +
        '<circle cx="' + arc.x + '" cy="' + arc.y + '" r="26" fill="url(#sunGlow)"/>' +
        '<circle cx="' + arc.x + '" cy="' + arc.y + '" r="11" fill="url(#sunCore)"/>' +
        '</g>';

    if (c.indexOf('thunder') !== -1 || c.indexOf('storm') !== -1 || c.indexOf('lightning') !== -1) {
      return '<svg viewBox="0 0 240 86" width="100%" height="86">' + defs + skyBase + bodySvg +
        '<path d="M24 44h28a7 7 0 0 0 1-14 10 10 0 0 0-20 1 6.5 6.5 0 0 0-9 13z" fill="url(#cloudGrad)"/>' +
        '<polygon points="38,45 32,54 37,54 34,62 43,51 38,51" fill="#fbbf24"/>' +
        '</svg>';
    }
    if (c.indexOf('rain') !== -1 || c.indexOf('drizzle') !== -1 || c.indexOf('shower') !== -1) {
      return '<svg viewBox="0 0 240 86" width="100%" height="86">' + defs + skyBase + bodySvg +
        '<path d="M24 44h28a7 7 0 0 0 1-14 10 10 0 0 0-20 1 6.5 6.5 0 0 0-9 13z" fill="url(#cloudGrad)"/>' +
        '<line x1="29" y1="48" x2="26" y2="57" stroke="#60a5fa" stroke-width="2.2" stroke-linecap="round"/>' +
        '<line x1="38" y1="48" x2="35" y2="57" stroke="#60a5fa" stroke-width="2.2" stroke-linecap="round"/>' +
        '<line x1="47" y1="48" x2="44" y2="57" stroke="#60a5fa" stroke-width="2.2" stroke-linecap="round"/>' +
        '</svg>';
    }
    if (c.indexOf('mist') !== -1 || c.indexOf('fog') !== -1 || c.indexOf('haze') !== -1 || c.indexOf('smoke') !== -1) {
      return '<svg viewBox="0 0 240 86" width="100%" height="86">' + defs + skyBase + bodySvg +
        '<path d="M24 44h28a7 7 0 0 0 1-14 10 10 0 0 0-20 1 6.5 6.5 0 0 0-9 13z" fill="url(#cloudGrad)" fill-opacity="0.88"/>' +
        '<line x1="24" y1="50" x2="52" y2="50" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>' +
        '</svg>';
    }
    if (c.indexOf('overcast') !== -1 || c.indexOf('cloud') !== -1) {
      return '<svg viewBox="0 0 240 86" width="100%" height="86">' + defs + skyBase + bodySvg +
        '<path d="M24 46h28a7 7 0 0 0 1-14 10 10 0 0 0-20 1 6.5 6.5 0 0 0-9 13z" fill="url(#cloudGrad)" fill-opacity="0.92"/>' +
        '</svg>';
    }
    return '<svg viewBox="0 0 240 86" width="100%" height="86">' + defs + skyBase + bodySvg + '</svg>';
  }

  function renderWeather() {
    if (!lastWeather) return;
    var temp = useFahrenheit ? lastWeather.tempF + '&deg;' : lastWeather.tempC + '&deg;';
    var hi = useFahrenheit ? lastWeather.highF + '&deg;' : lastWeather.highC + '&deg;';
    var lo = useFahrenheit ? lastWeather.lowF + '&deg;' : lastWeather.lowC + '&deg;';

    var phase = getSkyPhase();
    if (weatherCardEl) {
      weatherCardEl.className = 'card card-weather sky-' + phase;
    }

    weatherCityLabelEl.innerHTML = (lastWeather.city || 'LOCAL').toUpperCase();
    weatherIconEl.innerHTML = getWeatherSvg(lastWeather.condition);
    weatherTempEl.innerHTML = temp;
    weatherCondEl.innerHTML = lastWeather.condition;
    weatherFeelsEl.innerHTML =
      '<div class="w-line w-hl"><span class="w-hi">H ' + hi + '</span> <span class="w-sep">/</span> <span class="w-lo">L ' + lo + '</span></div>' +
      '<div class="w-line w-wind">Wind ' + lastWeather.windKmph + ' km/h ' + (lastWeather.windDir || '') + '</div>' +
      '<div class="w-line w-rain">Rain ' + lastWeather.rainChance + '%</div>' +
      '<div class="w-line w-hum">Humidity ' + lastWeather.humidity + '%</div>';

    if (lastWeather.aqi !== null && lastWeather.aqi !== undefined) {
      aqiValEl.innerHTML = lastWeather.aqi;
      aqiBadgeEl.innerHTML = lastWeather.aqiLabel;
      aqiBadgeEl.className = 'aqi-pill ' + lastWeather.aqiLevel;
      var pct = Math.min(96, Math.max(4, Math.round((lastWeather.aqi / 500) * 100)));
      aqiMarkerEl.style.left = pct + '%';

      var cls = 'metric-green';
      if (lastWeather.aqiLevel === 'moderate') cls = 'metric-amber';
      else if (lastWeather.aqiLevel === 'sensitive') cls = 'metric-orange';
      else if (lastWeather.aqiLevel === 'unhealthy' || lastWeather.aqiLevel === 'very-unhealthy' || lastWeather.aqiLevel === 'hazardous') cls = 'metric-red';
      aqiValEl.className = 'tile-val ' + cls;
    } else {
      aqiValEl.innerHTML = '--';
      aqiBadgeEl.innerHTML = '--';
      aqiBadgeEl.className = 'aqi-pill';
      aqiMarkerEl.style.left = '4%';
    }

    pm25El.innerHTML = lastWeather.pm25 !== null ? lastWeather.pm25 : '--';
    pm10El.innerHTML = lastWeather.pm10 !== null ? lastWeather.pm10 : '--';

    var uvNum = parseFloat(lastWeather.uvIndex);
    var uvInfo = { label: 'Low', pill: 'good', cls: 'metric-green', tip: 'Low risk — safe outside' };
    if (!isNaN(uvNum)) {
      if (uvNum >= 11) uvInfo = { label: 'Extreme', pill: 'very-unhealthy', cls: 'metric-red', tip: 'Avoid midday sun' };
      else if (uvNum >= 8) uvInfo = { label: 'Very High', pill: 'unhealthy', cls: 'metric-red', tip: 'Extra protection needed' };
      else if (uvNum >= 6) uvInfo = { label: 'High', pill: 'sensitive', cls: 'metric-orange', tip: 'Sunscreen & shade advised' };
      else if (uvNum >= 3) uvInfo = { label: 'Moderate', pill: 'moderate', cls: 'metric-amber', tip: 'Wear sunglasses' };
    }

    footerWeatherInfoEl.innerHTML = 'UV ' + (isNaN(uvNum) ? '--' : uvNum + ' (' + uvInfo.label + ')');

    if (pUvEl) {
      pUvEl.innerHTML = isNaN(uvNum) ? '--' : uvNum;
      pUvEl.className = 'uv-val ' + uvInfo.cls;
    }
    if (pUvBadgeEl) {
      pUvBadgeEl.innerHTML = uvInfo.label;
      pUvBadgeEl.className = 'aqi-pill ' + uvInfo.pill;
    }
    if (pUvTipEl) pUvTipEl.innerHTML = uvInfo.tip;
    if (pUvMarkerEl && !isNaN(uvNum)) {
      pUvMarkerEl.style.left = Math.min(96, Math.max(4, Math.round((uvNum / 11) * 100))) + '%';
    }
  }

  function renderPortraitMarkets(items) {
    if (!pMarketsGridEl || !items || !items.length) return;
    pMarketsGridEl.innerHTML = '';
    for (var m = 0; m < items.length; m++) {
      var item = items[m];
      var isUp = item.price !== null && item.change > 0;
      var isDown = item.price !== null && item.change < 0;
      var col = document.createElement('div');
      col.className = 'p-mkt-col' + (m === items.length - 1 ? ' p-col-last' : '');

      var lbl = document.createElement('div');
      lbl.className = 'tile-label';
      lbl.appendChild(document.createTextNode(item.name));

      var val = document.createElement('div');
      val.className = 'p-mkt-val';
      val.appendChild(document.createTextNode(item.price !== null ? item.price.toLocaleString ? item.price.toLocaleString('en-IN') : item.price : '--'));

      var chg = document.createElement('div');
      chg.className = 'p-mkt-chg ' + (isUp ? 'p-up' : isDown ? 'p-down' : 'p-flat');
      if (item.price !== null) {
        var sign = isUp ? '+' : '';
        chg.appendChild(document.createTextNode(sign + item.changePct.toFixed(2) + '%'));
      } else {
        chg.appendChild(document.createTextNode('--'));
      }

      col.appendChild(lbl);
      col.appendChild(val);
      col.appendChild(chg);
      pMarketsGridEl.appendChild(col);
    }
  }

  function renderNewsTicker(items) {
    if (!tickerTrackEl || !items || !items.length) return;
    var html = '';
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var title = String(it.title || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        var rawSum = String(it.summary || '');
        if (rawSum === 'Tap headline to read full story.') rawSum = '';
        if (rawSum.length > 140) rawSum = rawSum.slice(0, 137).replace(/\s+\S*$/, '') + '...';
        var sum = rawSum.replace(/</g, '&lt;').replace(/>/g, '&gt;');
        var url = String(it.url || '#').replace(/"/g, '&quot;');
        var srcKey = String(it.source || 'tech').toLowerCase();
        if (srcKey !== 'india' && srcKey !== 'world' && srcKey !== 'cricket' && srcKey !== 'biz') {
          srcKey = 'tech';
        }
        var tagCls = 'ticker-tag ticker-tag-' + srcKey;
        var tagTxt = srcKey.toUpperCase();
        html += '<span class="' + tagCls + '">' + tagTxt + '</span>';
        html += '<a class="ticker-link ticker-link-' + srcKey + '" href="' + url + '" target="_blank">' + title + '</a>';
        if (sum) {
          html += '<span class="ticker-summary"> &mdash; ' + sum + '</span>';
        }
        html += '<span class="ticker-sep">&bull;</span>';
      }
    }
    tickerTrackEl.innerHTML = html;
  }

  // --- Static / GitHub Pages Loader ---
  function getStaticDataUrls() {
    var p = window.location.pathname.replace(/\/index\.html$/, '');
    if (p.slice(-1) !== '/') p += '/';
    var t = Date.now();
    var urls = [p + 'data.json?t=' + t];
    if (p.indexOf('/public/') !== -1) {
      urls.push(p.replace('/public/', '/') + 'data.json?t=' + t);
    } else {
      urls.push(p + 'public/data.json?t=' + t);
    }
    if (window.location.hostname.indexOf('github.io') !== -1 && p.indexOf('/ipad2/public/') === -1) {
      urls.push('/ipad2/public/data.json?t=' + t);
    }
    return urls;
  }

  function applyStaticData(data, fromCache) {
    if (!fromCache) {
      safeSetStorage('dash_static_cache', JSON.stringify(data));
      statusDotEl.className = 'status-dot online';
      statusEl.innerHTML = 'Dashboard online';
    }
    if (data.updatedAt) {
      var d = new Date(data.updatedAt);
      laptopMetaEl.innerHTML = 'Updated ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    } else {
      laptopMetaEl.innerHTML = 'GitHub Pages';
    }
    if (data.weather) {
      lastWeather = data.weather;
      try { renderWeather(); } catch (e) {}
    }
    if (data.markets) {
      try { renderPortraitMarkets(data.markets); } catch (e) {}
    }
    if (data.news && data.news.length > 0) {
      try { renderNewsTicker(data.news); } catch (e) {}
    }
    if (data.notes && Object.prototype.toString.call(data.notes) === '[object Array]') {
      lastStaticNotes = data.notes;
      lastStaticDataTs = data.updatedAt ? Date.parse(data.updatedAt) : 0;
      if (!gasUrl && !ntfySyncOk && (!lastLocalSaveTs || lastStaticDataTs > lastLocalSaveTs)) {
        notesSyncLabelEl.innerHTML = fromCache ? 'Cached' : 'Synced via GitHub Pages';
        notes = data.notes;
        safeSetStorage('dash_notes', JSON.stringify(notes));
        renderNotes();
      }
    }
  }

  var staticRetryTimer = null;
  function scheduleStaticRetry() {
    if (staticRetryTimer) return;
    staticRetryTimer = setTimeout(function () {
      staticRetryTimer = null;
      loadStaticData();
    }, 5000);
  }

  function loadStaticData() {
    var urls = getStaticDataUrls();
    function tryNext(idx, lastErr) {
      if (idx >= urls.length) {
        statusDotEl.className = 'status-dot offline';
        statusEl.innerHTML = 'Retrying...';
        laptopMetaEl.innerHTML = (lastErr ? lastErr.message : 'Error');
        scheduleStaticRetry();
        return;
      }
      ajax('GET', urls[idx], null, function (err, data) {
        if (!err && data) {
          applyStaticData(data, false);
          return;
        }
        tryNext(idx + 1, err);
      });
    }
    tryNext(0, null);
  }

  function loadWeather() {
    if (isStaticHost) return loadStaticData();
    var q = savedCity ? '?city=' + encodeURIComponent(savedCity) : '';
    ajax('GET', '/api/weather' + q, null, function (err, data) {
      if (err) return;
      lastWeather = data;
      renderWeather();
    });
  }

  function loadMarkets() {
    if (isStaticHost) return;
    ajax('GET', '/api/markets', null, function (err, data) {
      if (!err && data && data.items) {
        renderPortraitMarkets(data.items);
      }
    });
  }

  function loadNews() {
    if (isStaticHost) return;
    ajax('GET', '/api/news', null, function (err, data) {
      if (!err && data && data.items) {
        renderNewsTicker(data.items);
      }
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
      statusEl.innerHTML = 'Dashboard online';
      var batText = data.battery && data.battery.percent !== null ? 'Bat ' + data.battery.percent + '%' : 'AC';
      laptopMetaEl.innerHTML = (data.hostname || 'Laptop') + ' &middot; ' + batText + ' &middot; Up ' + formatUptime(data.uptimeSeconds || 0);
    });
  }

  // --- To-do & Sync (Google Script + ntfy) ---
  function updateSyncShareUi() {
    if (gasUrlInput) gasUrlInput.value = gasUrl;
    if (ntfyTopicInput) ntfyTopicInput.value = ntfyTopic;
    if (!syncShareUrlEl) return;
    var base = window.location.origin + window.location.pathname;
    if (gasUrl) {
      syncShareUrlEl.innerHTML = 'iPad: ' + base + '?gas=' + encodeURIComponent(gasUrl);
    } else if (ntfyTopic) {
      syncShareUrlEl.innerHTML = 'iPad: ' + base + '?ntfy=' + ntfyTopic;
    } else {
      syncShareUrlEl.innerHTML = '';
    }
  }

  if (toggleSyncBtn) {
    toggleSyncBtn.onclick = function () {
      if (!syncBoxEl) return;
      if (syncBoxEl.className.indexOf('hidden') !== -1) {
        syncBoxEl.className = 'sync-box';
      } else {
        syncBoxEl.className = 'sync-box hidden';
      }
    };
  }

  if (refreshAllBtn) {
    refreshAllBtn.onclick = function () {
      refreshAllBtn.innerHTML = '...';
      if (isStaticHost) {
        loadStaticData();
      } else {
        loadStats();
        loadWeather();
        loadMarkets();
        loadNews();
      }
      loadNotes(true);
      setTimeout(function () {
        refreshAllBtn.innerHTML = 'Refresh';
      }, 1000);
    };
  }

  if (saveSyncBtn) {
    saveSyncBtn.onclick = function () {
      gasUrl = gasUrlInput ? gasUrlInput.value.replace(/^\s+|\s+$/g, '') : '';
      ntfyTopic = ntfyTopicInput ? ntfyTopicInput.value.replace(/^\s+|\s+$/g, '') : '';
      safeSetStorage('dash_gas_url', gasUrl);
      safeSetStorage('dash_ntfy_topic', ntfyTopic);
      updateSyncShareUi();
      loadNotes(true);
    };
  }

  function ntfyPost(topic, payloadText, cb) {
    var xhr = new XMLHttpRequest();
    xhr.open('POST', 'https://ntfy.sh/' + encodeURIComponent(topic), true);
    try { xhr.timeout = 10000; } catch (e) {}
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      cb(xhr.status >= 200 && xhr.status < 300 ? null : new Error('HTTP ' + xhr.status));
    };
    xhr.ontimeout = function () { cb(new Error('Timeout')); };
    xhr.send(payloadText);
  }

  function ntfyFetch(topic, cb) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', 'https://ntfy.sh/' + encodeURIComponent(topic) + '/json?poll=1&since=all', true);
    try { xhr.timeout = 10000; } catch (e) {}
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status < 200 || xhr.status >= 300) {
        return cb(new Error('HTTP ' + xhr.status));
      }
      var lines = (xhr.responseText || '').split('\n');
      var latestSnap = null;
      var latestSnapTime = 0;
      var extraMsgs = [];
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].replace(/^\s+|\s+$/g, '');
        if (!line) continue;
        try {
          var ev = JSON.parse(line);
          if (ev.event !== 'message' || !ev.message) continue;
          var msg = ev.message;
          var snap = null;
          if (msg.indexOf('SNAP:') === 0) {
            try { snap = JSON.parse(msg.slice(5)); } catch (e) {}
          }
          if (snap && Object.prototype.toString.call(snap) === '[object Array]') {
            latestSnap = snap;
            latestSnapTime = ev.time || 0;
          } else {
            extraMsgs.push({ id: ev.id, time: ev.time || 0, text: msg });
          }
        } catch (e) {}
      }
      var merged = latestSnap ? latestSnap.slice() : [];
      for (var j = 0; j < extraMsgs.length; j++) {
        var em = extraMsgs[j];
        if (em.time > latestSnapTime) {
          var cleanText = em.text.replace(/^\+\s*/, '');
          var exists = false;
          for (var k = 0; k < merged.length; k++) {
            if (merged[k].text === cleanText) { exists = true; break; }
          }
          if (!exists && cleanText) {
            merged.unshift({ id: em.time * 1000 + j, text: cleanText, done: false });
          }
        }
      }
      cb(null, merged, latestSnap !== null, extraMsgs.length > 0);
    };
    xhr.ontimeout = function () { cb(new Error('Timeout')); };
    xhr.send(null);
  }

  function saveNotes() {
    lastLocalSaveTs = Date.now();
    safeSetStorage('dash_notes', JSON.stringify(notes));
    if (gasUrl) {
      notesSyncLabelEl.innerHTML = 'Syncing Google...';
      var sep = gasUrl.indexOf('?') === -1 ? '?' : '&';
      var saveEndpoint = gasUrl + sep + 'action=save&notes=' + encodeURIComponent(JSON.stringify(notes)) + '&t=' + Date.now();
      ajax('GET', saveEndpoint, null, function (err, res) {
        if (!err && res && res.ok) {
          notesSyncLabelEl.innerHTML = 'Synced via Google';
          return;
        }
        jsonp(saveEndpoint, function (jErr, jRes) {
          notesSyncLabelEl.innerHTML = !jErr && jRes && jRes.ok ? 'Synced via Google' : 'Google sync error (' + (jErr ? jErr.message : 'err') + ')';
        });
      });
      return;
    }
    if (ntfyTopic) {
      notesSyncLabelEl.innerHTML = 'Syncing ntfy...';
      ntfyPost(ntfyTopic, 'SNAP:' + JSON.stringify(notes), function (err) {
        notesSyncLabelEl.innerHTML = err ? 'ntfy error (' + err.message + ')' : 'Synced via ntfy';
      });
      return;
    }
    if (!isStaticHost) {
      ajax('POST', '/api/notes', { notes: notes }, function () {});
    }
  }

  function formatTaskTime(ts) {
    if (!ts || isNaN(ts)) return '';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    var dayName = DAYS[d.getDay()].slice(0, 3);
    var monName = MONTHS[d.getMonth()].slice(0, 3);
    return dayName + ' ' + d.getDate() + ' ' + monName + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function getTaskMarkerColor(id) {
    if (!id || id < 1000000000000) return '#5eead4';
    var hrs = (Date.now() - id) / 3600000;
    if (hrs <= 0) return 'rgb(94, 234, 212)';
    if (hrs >= 24) return 'rgb(248, 113, 113)';
    var c1, c2, t;
    if (hrs < 12) {
      t = hrs / 12;
      c1 = [94, 234, 212];
      c2 = [251, 191, 36];
    } else {
      t = (hrs - 12) / 12;
      c1 = [251, 191, 36];
      c2 = [248, 113, 113];
    }
    var r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
    var g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
    var b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function getTaskAgeInfo(id) {
    if (!id || id < 1000000000000) return null;
    var ageMs = Date.now() - id;
    if (ageMs < 0) ageMs = 0;
    var hrs = Math.floor(ageMs / 3600000);
    var mins = Math.floor(ageMs / 60000);
    var label = hrs >= 48 ? Math.floor(hrs / 24) + 'd' : (hrs >= 1 ? hrs + 'h' : Math.max(1, mins) + 'm');
    if (ageMs >= 24 * 3600000) {
      return { level: 'red', label: label };
    }
    if (ageMs >= 12 * 3600000) {
      return { level: 'amber', label: label };
    }
    return { level: 'fresh', label: label };
  }

  function renderNotes() {
    var total = notes.length;
    var doneCount = 0;
    for (var c = 0; c < total; c++) {
      if (notes[c].done) doneCount += 1;
    }
    var pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

    todoProgressLabelEl.innerHTML = doneCount + ' of ' + total + ' completed';
    todoFillEl.style.width = pct + '%';

    notesListEl.innerHTML = '';
    for (var k = 0; k < total; k++) {
      (function (idx) {
        var note = notes[idx];
        var ageInfo = !note.done ? getTaskAgeInfo(note.id) : null;
        var li = document.createElement('li');
        var ageCls = (ageInfo && (ageInfo.level === 'amber' || ageInfo.level === 'red')) ? ' todo-' + ageInfo.level : '';
        li.className = 'todo-item' + (note.done ? ' done' : '') + ageCls;

        var check = document.createElement('div');
        check.className = 'todo-check';
        check.innerHTML = note.done ? '&#10003;' : '';
        if (!note.done) {
          check.style.borderColor = getTaskMarkerColor(note.id);
        }
        check.onclick = function () {
          notes[idx].done = !notes[idx].done;
          renderNotes();
          saveNotes();
        };

        var body = document.createElement('div');
        body.className = 'todo-body';

        var span = document.createElement('div');
        span.className = 'todo-text';
        span.appendChild(document.createTextNode(note.text));
        span.onclick = function () {
          notes[idx].done = !notes[idx].done;
          renderNotes();
          saveNotes();
        };

        body.appendChild(span);

        var timeStr = formatTaskTime(note.id);
        if (timeStr || ageInfo) {
          var timeEl = document.createElement('div');
          timeEl.className = 'todo-time';
          if (timeStr) {
            timeEl.appendChild(document.createTextNode(timeStr));
          }
          if (ageInfo) {
            var ageTag = document.createElement('span');
            ageTag.className = 'todo-age-tag';
            ageTag.appendChild(document.createTextNode(ageInfo.label));
            timeEl.appendChild(ageTag);
          }
          body.appendChild(timeEl);
        }

        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'todo-del';
        delBtn.innerHTML = '&times;';
        delBtn.onclick = function () {
          notes.splice(idx, 1);
          renderNotes();
          saveNotes();
        };

        li.appendChild(check);
        li.appendChild(body);
        li.appendChild(delBtn);
        notesListEl.appendChild(li);
      })(k);
    }
  }

  function loadNotes(force) {
    if (!force && Date.now() - lastLocalSaveTs < 15000) {
      return;
    }
    if (gasUrl) {
      var sep = gasUrl.indexOf('?') === -1 ? '?' : '&';
      var getEndpoint = gasUrl + sep + 'action=get&t=' + Date.now();
      ajax('GET', getEndpoint, null, function (err, res) {
        if (!err && res && res.ok && Object.prototype.toString.call(res.notes) === '[object Array]') {
          ntfySyncOk = true;
          notesSyncLabelEl.innerHTML = 'Synced via Google';
          notes = res.notes;
          safeSetStorage('dash_notes', JSON.stringify(notes));
          renderNotes();
          return;
        }
        jsonp(getEndpoint, function (jErr, jRes) {
          if (!jErr && jRes && jRes.ok && Object.prototype.toString.call(jRes.notes) === '[object Array]') {
            ntfySyncOk = true;
            notesSyncLabelEl.innerHTML = 'Synced via Google';
            notes = jRes.notes;
            safeSetStorage('dash_notes', JSON.stringify(notes));
            renderNotes();
            return;
          }
          notesSyncLabelEl.innerHTML = 'Google sync retrying...';
        });
      });
      return;
    }
    if (ntfyTopic) {
      ntfyFetch(ntfyTopic, function (err, list, hasSnap, hasExtra) {
        if (err) {
          ntfySyncOk = false;
          if (lastStaticNotes) {
            if (!lastLocalSaveTs || lastStaticDataTs > lastLocalSaveTs) {
              notesSyncLabelEl.innerHTML = 'Synced via GitHub Pages';
              notes = lastStaticNotes;
              renderNotes();
            } else {
              notesSyncLabelEl.innerHTML = 'Saved locally (iPad SSL limit)';
            }
            return;
          }
          notesSyncLabelEl.innerHTML = err.message === 'HTTP 0' ? 'Syncing via Pages...' : 'ntfy error (' + err.message + ')';
          if (isStaticHost) loadStaticData();
          return;
        }
        ntfySyncOk = true;
        notesSyncLabelEl.innerHTML = 'Synced via ntfy';
        if (hasSnap) {
          notes = list;
          safeSetStorage('dash_notes', JSON.stringify(notes));
          renderNotes();
        } else if (hasExtra) {
          // Merge new plain-text messages into existing local notes so 12h ntfy expiry never wipes tasks
          var changed = false;
          for (var i = list.length - 1; i >= 0; i--) {
            var item = list[i];
            var found = false;
            for (var j = 0; j < notes.length; j++) {
              if (notes[j].text === item.text) { found = true; break; }
            }
            if (!found) {
              notes.unshift(item);
              changed = true;
            }
          }
          if (changed) {
            safeSetStorage('dash_notes', JSON.stringify(notes));
            renderNotes();
          }
        }
      });
      return;
    }
    if (!isStaticHost) {
      notesSyncLabelEl.innerHTML = 'Synced to laptop';
      ajax('GET', '/api/notes', null, function (err, data) {
        if (!err && data && data.notes) {
          notes = data.notes;
          renderNotes();
        }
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
              { id: 1, text: 'Check morning email', done: true },
              { id: 2, text: 'Review project plan', done: false }
            ];
      } catch (e) {
        notes = [];
      }
      renderNotes();
      return;
    }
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

  updateSyncShareUi();

  // --- Boot (Hydrate from cache immediately, then fetch live) ---
  if (isStaticHost) {
    try {
      var cachedStatic = safeGetStorage('dash_static_cache');
      if (cachedStatic) {
        applyStaticData(JSON.parse(cachedStatic), true);
      }
    } catch (e) {}
    loadStaticData();
    setInterval(loadStaticData, 2 * 60 * 1000);
    window.addEventListener('focus', function () {
      loadStaticData();
    }, false);
  } else {
    loadStats();
    loadWeather();
    loadMarkets();
    loadNews();
    setInterval(loadStats, 10000);
    setInterval(loadWeather, 30 * 60 * 1000);
    setInterval(loadMarkets, 60 * 1000);
    setInterval(loadNews, 15 * 60 * 1000);
  }

  // Hydrate saved notes immediately on boot so 12h ntfy expiry never shows an empty list
  try {
    var savedRawNotes = safeGetStorage('dash_notes');
    if (savedRawNotes) {
      var savedParsed = JSON.parse(savedRawNotes);
      if (Object.prototype.toString.call(savedParsed) === '[object Array]') {
        notes = savedParsed;
        renderNotes();
      }
    }
  } catch (e) {}

  loadNotes();
  setInterval(function () {
    if (gasUrl || ntfyTopic || !isStaticHost) {
      loadNotes();
    }
  }, 8000);

  // --- Overdue (>24h) Task Reminders (4h Snooze) ---
  var reminderModalEl = document.getElementById('reminder-modal');
  var reminderListEl = document.getElementById('reminder-list');
  var reminderCloseBtn = document.getElementById('reminder-close-btn');
  var reminderSnoozeBtn = document.getElementById('reminder-snooze-btn');
  var reminderDismissBtn = document.getElementById('reminder-dismiss-btn');

  function getOverdueTasks() {
    var list = [];
    var now = Date.now();
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i];
      if (!n.done && n.id && n.id > 1000000000000 && (now - n.id) >= 24 * 3600000) {
        list.push({ idx: i, note: n, hrs: Math.floor((now - n.id) / 3600000) });
      }
    }
    return list;
  }

  function snoozeReminders4h() {
    safeSetStorage('dash_reminder_snooze_until', String(Date.now() + 4 * 3600000));
    if (reminderModalEl) reminderModalEl.className = 'modal-backdrop hidden';
  }

  function checkOverdueReminders(force) {
    if (!reminderModalEl || !reminderListEl) return;
    var overdue = getOverdueTasks();
    if (overdue.length === 0) {
      reminderModalEl.className = 'modal-backdrop hidden';
      return;
    }
    if (!force) {
      var snoozeUntil = parseInt(safeGetStorage('dash_reminder_snooze_until') || '0', 10);
      if (snoozeUntil && Date.now() < snoozeUntil) return;
    }
    reminderListEl.innerHTML = '';
    for (var i = 0; i < overdue.length; i++) {
      (function (item) {
        var li = document.createElement('li');
        li.className = 'reminder-item clearfix';

        var doneBtn = document.createElement('button');
        doneBtn.type = 'button';
        doneBtn.className = 'btn-sync reminder-done-btn';
        doneBtn.innerHTML = 'Done';
        doneBtn.onclick = function () {
          if (notes[item.idx]) {
            notes[item.idx].done = true;
            renderNotes();
            saveNotes();
          }
          checkOverdueReminders(true);
        };

        var txt = document.createElement('div');
        txt.className = 'reminder-text';
        txt.appendChild(document.createTextNode(item.note.text));

        var age = document.createElement('div');
        age.className = 'reminder-age';
        var ageStr = item.hrs >= 48 ? Math.floor(item.hrs / 24) + ' days pending' : item.hrs + ' hours pending';
        age.appendChild(document.createTextNode(ageStr));

        li.appendChild(doneBtn);
        li.appendChild(txt);
        li.appendChild(age);
        reminderListEl.appendChild(li);
      })(overdue[i]);
    }
    reminderModalEl.className = 'modal-backdrop';
  }

  if (reminderCloseBtn) reminderCloseBtn.onclick = snoozeReminders4h;
  if (reminderSnoozeBtn) reminderSnoozeBtn.onclick = snoozeReminders4h;
  if (reminderDismissBtn) reminderDismissBtn.onclick = snoozeReminders4h;

  setTimeout(function () { checkOverdueReminders(false); }, 3500);
  setInterval(function () { checkOverdueReminders(false); }, 15 * 60 * 1000);

  // --- Timers & Alarms + WebAudio Chime ---
  var timerAlarmBtn = document.getElementById('timer-alarm-btn');
  var activeTaPillEl = document.getElementById('active-ta-pill');
  var taModalEl = document.getElementById('timer-alarm-modal');
  var taCloseBtn = document.getElementById('ta-close-btn');
  var timerMinInput = document.getElementById('timer-min-input');
  var timerStartBtn = document.getElementById('timer-start-btn');
  var timerActiveRowEl = document.getElementById('timer-active-row');
  var timerLiveTimeEl = document.getElementById('timer-live-time');
  var timerPauseBtn = document.getElementById('timer-pause-btn');
  var timerResetBtn = document.getElementById('timer-reset-btn');
  var timerAdd1Btn = document.getElementById('timer-add1-btn');
  var alarmHrUpBtn = document.getElementById('alarm-hr-up');
  var alarmHrDnBtn = document.getElementById('alarm-hr-dn');
  var alarmMinUpBtn = document.getElementById('alarm-min-up');
  var alarmMinDnBtn = document.getElementById('alarm-min-dn');
  var alarmHrValEl = document.getElementById('alarm-hr-val');
  var alarmMinValEl = document.getElementById('alarm-min-val');
  var alarmAmpmBtn = document.getElementById('alarm-ampm-btn');
  var alarmDaysHintEl = document.getElementById('alarm-days-hint');
  var alarmLabelInput = document.getElementById('alarm-label-input');
  var alarmAddBtn = document.getElementById('alarm-add-btn');
  var alarmsListEl = document.getElementById('alarms-list');
  var taTestSoundBtn = document.getElementById('ta-test-sound-btn');

  var DAY_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  var pickerHour = 10;
  var pickerMin = 0;
  var pickerDays = [];

  var ringingModalEl = document.getElementById('ringing-modal');
  var ringingBadgeEl = document.getElementById('ringing-badge');
  var ringingTitleEl = document.getElementById('ringing-title');
  var ringingSubEl = document.getElementById('ringing-sub');
  var ringingStopBtn = document.getElementById('ringing-stop-btn');
  var ringingSnoozeBtn = document.getElementById('ringing-snooze-btn');

  var audioCtx = null;
  var ringInterval = null;

  function unlockAudio() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended' && audioCtx.resume) {
        audioCtx.resume();
      }
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      gain.gain.value = 0.001;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(0);
      osc.stop(audioCtx.currentTime + 0.02);
    } catch (e) {}
  }

  function playChimeOnce() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended' && audioCtx.resume) {
        audioCtx.resume();
      }
      var now = audioCtx.currentTime;
      var notesHz = [880, 1174.66];
      for (var i = 0; i < notesHz.length; i++) {
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = notesHz[i];
        gain.gain.setValueAtTime(0.001, now + i * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.28, now + i * 0.18 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.18 + 0.35);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.18);
        osc.stop(now + i * 0.18 + 0.38);
      }
    } catch (e) {}
  }

  function stopRinging() {
    if (ringInterval) {
      clearInterval(ringInterval);
      ringInterval = null;
    }
    if (ringingModalEl) ringingModalEl.className = 'modal-backdrop ringing-backdrop hidden';
  }

  function startRinging(badge, title, sub) {
    stopRinging();
    if (ringingBadgeEl) ringingBadgeEl.innerHTML = badge;
    if (ringingTitleEl) ringingTitleEl.innerHTML = title;
    if (ringingSubEl) ringingSubEl.innerHTML = sub;
    if (ringingModalEl) ringingModalEl.className = 'modal-backdrop ringing-backdrop';
    playChimeOnce();
    ringInterval = setInterval(playChimeOnce, 2400);
  }

  var timerState = { running: false, endTs: 0, remainingMs: 0 };
  try {
    var savedTimer = safeGetStorage('dash_timer_state');
    if (savedTimer) timerState = JSON.parse(savedTimer);
  } catch (e) {}

  function saveTimerState() {
    safeSetStorage('dash_timer_state', JSON.stringify(timerState));
  }

  var alarms = [];
  try {
    var savedAlarms = safeGetStorage('dash_alarms');
    if (savedAlarms) alarms = JSON.parse(savedAlarms);
  } catch (e) {}

  function saveAlarms() {
    safeSetStorage('dash_alarms', JSON.stringify(alarms));
  }

  function formatCountdown(ms) {
    if (ms < 0) ms = 0;
    var totalSec = Math.ceil(ms / 1000);
    var hrs = Math.floor(totalSec / 3600);
    var mins = Math.floor((totalSec % 3600) / 60);
    var secs = totalSec % 60;
    if (hrs > 0) return pad2(hrs) + ':' + pad2(mins) + ':' + pad2(secs);
    return pad2(mins) + ':' + pad2(secs);
  }

  function getNextEnabledAlarm() {
    for (var i = 0; i < alarms.length; i++) {
      if (alarms[i].enabled) return alarms[i];
    }
    return null;
  }

  function updateTaUi() {
    var remMs = timerState.running ? (timerState.endTs - Date.now()) : timerState.remainingMs;
    var hasTimer = timerState.running || timerState.remainingMs > 0;
    if (timerActiveRowEl && timerLiveTimeEl && timerPauseBtn) {
      if (hasTimer) {
        timerActiveRowEl.className = 'ta-active-row clearfix';
        timerLiveTimeEl.innerHTML = formatCountdown(remMs);
        timerPauseBtn.innerHTML = timerState.running ? 'Pause' : 'Resume';
      } else {
        timerActiveRowEl.className = 'ta-active-row hidden clearfix';
      }
    }

    var parts = [];
    if (hasTimer) {
      parts.push('Timer ' + formatCountdown(remMs) + (timerState.running ? '' : ' (Paused)'));
    }
    var nextAl = getNextEnabledAlarm();
    if (nextAl) {
      parts.push('Alarm ' + formatAlarm12h(nextAl.hour, nextAl.min));
    }
    if (activeTaPillEl) {
      if (parts.length > 0) {
        activeTaPillEl.innerHTML = parts.join(' &middot; ');
        activeTaPillEl.className = 'active-ta-pill';
      } else {
        activeTaPillEl.className = 'active-ta-pill hidden';
      }
    }
  }

  function renderAlarmsList() {
    if (!alarmsListEl) return;
    alarmsListEl.innerHTML = '';
    for (var i = 0; i < alarms.length; i++) {
      (function (idx) {
        var al = alarms[idx];
        var li = document.createElement('li');
        li.className = 'ta-alarm-item clearfix';

        var actions = document.createElement('div');
        actions.className = 'ta-alarm-actions';

        var toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'btn-sync' + (al.enabled ? ' btn-sync-primary' : '');
        toggleBtn.innerHTML = al.enabled ? 'On' : 'Off';
        toggleBtn.onclick = function () {
          unlockAudio();
          alarms[idx].enabled = !alarms[idx].enabled;
          saveAlarms();
          renderAlarmsList();
          updateTaUi();
        };

        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn-sync';
        delBtn.innerHTML = 'Del';
        delBtn.onclick = function () {
          alarms.splice(idx, 1);
          saveAlarms();
          renderAlarmsList();
          updateTaUi();
        };

        actions.appendChild(toggleBtn);
        actions.appendChild(delBtn);

        var timeSpan = document.createElement('span');
        timeSpan.className = 'ta-alarm-time';
        timeSpan.innerHTML = formatAlarm12h(al.hour, al.min);

        li.appendChild(actions);
        li.appendChild(timeSpan);
        var daysStr = formatAlarmDays(al.days);
        var metaText = daysStr + (al.label ? ' \u00b7 ' + al.label : '');
        var lblSpan = document.createElement('span');
        lblSpan.className = 'ta-alarm-label';
        lblSpan.appendChild(document.createTextNode(metaText));
        li.appendChild(lblSpan);
        alarmsListEl.appendChild(li);
      })(i);
    }
  }

  function formatAlarm12h(hour24, min) {
    var ampm = hour24 >= 12 ? 'PM' : 'AM';
    var h12 = hour24 % 12;
    if (h12 === 0) h12 = 12;
    return pad2(h12) + ':' + pad2(min) + ' ' + ampm;
  }

  function formatAlarmDays(days) {
    if (!days || days.length === 0 || days.length === 7) return 'Daily';
    var names = [];
    for (var i = 0; i < days.length; i++) {
      names.push(DAY_SHORT[days[i]]);
    }
    return names.join(' ');
  }

  function startCountdownMinutes(mins) {
    if (!mins || mins <= 0) return;
    unlockAudio();
    timerState = {
      running: true,
      endTs: Date.now() + Math.round(mins * 60000),
      remainingMs: Math.round(mins * 60000)
    };
    saveTimerState();
    updateTaUi();
  }

  function renderAlarmPicker() {
    var h12 = pickerHour % 12;
    if (h12 === 0) h12 = 12;
    if (alarmHrValEl) alarmHrValEl.innerHTML = pad2(h12);
    if (alarmMinValEl) alarmMinValEl.innerHTML = pad2(pickerMin);
    if (alarmAmpmBtn) alarmAmpmBtn.innerHTML = pickerHour >= 12 ? 'PM' : 'AM';
  }

  function renderDaysPicker() {
    var btns = document.querySelectorAll('.ta-day-btn');
    for (var i = 0; i < btns.length; i++) {
      var d = parseInt(btns[i].getAttribute('data-day'), 10);
      var active = pickerDays.indexOf(d) !== -1;
      btns[i].className = 'btn-sync ta-day-btn' + (active ? ' btn-sync-primary' : '');
    }
    if (alarmDaysHintEl) {
      alarmDaysHintEl.innerHTML = formatAlarmDays(pickerDays);
    }
  }

  function setPickerFromOffset(offsetMins) {
    var d = new Date(Date.now() + offsetMins * 60000);
    pickerHour = d.getHours();
    pickerMin = d.getMinutes();
    renderAlarmPicker();
  }

  setPickerFromOffset(5);
  renderDaysPicker();

  if (alarmHrUpBtn) alarmHrUpBtn.onclick = function () { unlockAudio(); pickerHour = (pickerHour + 1) % 24; renderAlarmPicker(); };
  if (alarmHrDnBtn) alarmHrDnBtn.onclick = function () { unlockAudio(); pickerHour = (pickerHour + 23) % 24; renderAlarmPicker(); };
  if (alarmMinUpBtn) alarmMinUpBtn.onclick = function () { unlockAudio(); pickerMin = (pickerMin + 1) % 60; renderAlarmPicker(); };
  if (alarmMinDnBtn) alarmMinDnBtn.onclick = function () { unlockAudio(); pickerMin = (pickerMin + 59) % 60; renderAlarmPicker(); };
  if (alarmAmpmBtn) {
    alarmAmpmBtn.onclick = function () {
      unlockAudio();
      pickerHour = (pickerHour + 12) % 24;
      renderAlarmPicker();
    };
  }

  var dayBtns = document.querySelectorAll('.ta-day-btn');
  for (var dIdx = 0; dIdx < dayBtns.length; dIdx++) {
    (function (btn) {
      btn.onclick = function () {
        unlockAudio();
        var d = parseInt(btn.getAttribute('data-day'), 10);
        var pos = pickerDays.indexOf(d);
        if (pos === -1) pickerDays.push(d);
        else pickerDays.splice(pos, 1);
        pickerDays.sort(function (a, b) { return a - b; });
        renderDaysPicker();
      };
    })(dayBtns[dIdx]);
  }

  var offsetBtns = document.querySelectorAll('.ta-offset-btn');
  for (var oIdx = 0; oIdx < offsetBtns.length; oIdx++) {
    (function (btn) {
      btn.onclick = function () {
        unlockAudio();
        var off = parseInt(btn.getAttribute('data-offset'), 10);
        if (off > 0) setPickerFromOffset(off);
      };
    })(offsetBtns[oIdx]);
  }

  function openTaModal() {
    unlockAudio();
    setPickerFromOffset(5);
    renderAlarmsList();
    updateTaUi();
    if (taModalEl) taModalEl.className = 'modal-backdrop';
  }

  if (timerAlarmBtn) timerAlarmBtn.onclick = openTaModal;
  if (activeTaPillEl) activeTaPillEl.onclick = openTaModal;
  if (taCloseBtn) {
    taCloseBtn.onclick = function () {
      if (taModalEl) taModalEl.className = 'modal-backdrop hidden';
    };
  }
  if (taModalEl) {
    taModalEl.onclick = function (e) {
      if (e && e.target === taModalEl) {
        taModalEl.className = 'modal-backdrop hidden';
      }
    };
  }
  if (reminderModalEl) {
    reminderModalEl.onclick = function (e) {
      if (e && e.target === reminderModalEl) {
        snoozeReminders4h();
      }
    };
  }

  var presetBtns = document.querySelectorAll('.ta-preset-btn');
  for (var pIdx = 0; pIdx < presetBtns.length; pIdx++) {
    (function (btn) {
      btn.onclick = function () {
        var mins = parseInt(btn.getAttribute('data-min'), 10);
        startCountdownMinutes(mins);
      };
    })(presetBtns[pIdx]);
  }

  if (timerStartBtn) {
    timerStartBtn.onclick = function () {
      var mins = parseFloat(timerMinInput ? timerMinInput.value : '0');
      if (mins > 0) {
        startCountdownMinutes(mins);
        if (timerMinInput) timerMinInput.value = '';
      }
    };
  }

  if (timerPauseBtn) {
    timerPauseBtn.onclick = function () {
      unlockAudio();
      if (timerState.running) {
        timerState.remainingMs = Math.max(0, timerState.endTs - Date.now());
        timerState.running = false;
      } else if (timerState.remainingMs > 0) {
        timerState.endTs = Date.now() + timerState.remainingMs;
        timerState.running = true;
      }
      saveTimerState();
      updateTaUi();
    };
  }

  if (timerAdd1Btn) {
    timerAdd1Btn.onclick = function () {
      unlockAudio();
      if (timerState.running) {
        timerState.endTs += 60000;
      } else {
        timerState.remainingMs += 60000;
      }
      saveTimerState();
      updateTaUi();
    };
  }

  if (timerResetBtn) {
    timerResetBtn.onclick = function () {
      timerState = { running: false, endTs: 0, remainingMs: 0 };
      saveTimerState();
      updateTaUi();
    };
  }

  if (alarmAddBtn) {
    alarmAddBtn.onclick = function () {
      unlockAudio();
      var hh = pickerHour;
      var mm = pickerMin;
      var lbl = alarmLabelInput ? alarmLabelInput.value.replace(/^\s+|\s+$/g, '') : '';
      alarms.push({
        id: Date.now(),
        hour: hh,
        min: mm,
        days: pickerDays.slice(),
        label: lbl,
        enabled: true,
        lastTriggeredKey: ''
      });
      if (alarmLabelInput) alarmLabelInput.value = '';
      pickerDays = [];
      renderDaysPicker();
      saveAlarms();
      renderAlarmsList();
      updateTaUi();
    };
  }

  if (taTestSoundBtn) {
    taTestSoundBtn.onclick = function () {
      unlockAudio();
      playChimeOnce();
    };
  }

  if (ringingStopBtn) ringingStopBtn.onclick = stopRinging;
  if (ringingSnoozeBtn) {
    ringingSnoozeBtn.onclick = function () {
      stopRinging();
      startCountdownMinutes(5);
    };
  }

  renderAlarmsList();
  updateTaUi();

  setInterval(function () {
    var nowMs = Date.now();
    if (timerState.running && timerState.endTs <= nowMs) {
      timerState = { running: false, endTs: 0, remainingMs: 0 };
      saveTimerState();
      startRinging('TIMER', "Timer Complete!", 'Countdown finished');
    }

    var dNow = new Date();
    var minKey = dNow.getFullYear() + '-' + pad2(dNow.getMonth() + 1) + '-' + pad2(dNow.getDate()) + ' ' + pad2(dNow.getHours()) + ':' + pad2(dNow.getMinutes());
    var changedAlarms = false;
    for (var i = 0; i < alarms.length; i++) {
      var al = alarms[i];
      var dayOk = !al.days || al.days.length === 0 || al.days.indexOf(dNow.getDay()) !== -1;
      if (al.enabled && dayOk && al.hour === dNow.getHours() && al.min === dNow.getMinutes() && al.lastTriggeredKey !== minKey) {
        al.lastTriggeredKey = minKey;
        changedAlarms = true;
        startRinging('ALARM', al.label || 'Alarm', formatAlarm12h(al.hour, al.min));
      }
    }
    if (changedAlarms) saveAlarms();
    updateTaUi();
  }, 1000);
})();
