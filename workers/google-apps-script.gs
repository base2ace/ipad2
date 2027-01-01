// Google Apps Script: CoreHUD Permanent To-do Sync + ntfy Bridge
// Deploy at https://script.google.com -> New project -> Deploy -> New deployment -> Web app
// Execute as: Me | Who has access: Anyone

var PROPS_KEY = 'COREHUD_NOTES';
var NTFY_TOPIC = 'ipad2-dashboard'; // Set to '' to disable ntfy phone-app bridge

function readNotes() {
  var raw = PropertiesService.getScriptProperties().getProperty(PROPS_KEY);
  if (!raw) return [];
  try {
    var parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function writeNotes(notes) {
  PropertiesService.getScriptProperties().setProperty(PROPS_KEY, JSON.stringify(notes));
}

function mergeNtfy(notes) {
  if (!NTFY_TOPIC) return notes;
  try {
    var res = UrlFetchApp.fetch('https://ntfy.sh/' + encodeURIComponent(NTFY_TOPIC) + '/json?poll=1&since=all', {
      muteHttpExceptions: true
    });
    if (res.getResponseCode() !== 200) return notes;
    var lines = (res.getContentText() || '').split('\n');
    var props = PropertiesService.getScriptProperties();
    var seenRaw = props.getProperty('COREHUD_NTFY_SEEN') || '{}';
    var seen = JSON.parse(seenRaw);
    var changed = false;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      try {
        var ev = JSON.parse(line);
        if (ev.event !== 'message' || !ev.message || !ev.id) continue;
        if (ev.message.indexOf('SNAP:') === 0) continue;
        if (seen[ev.id]) continue;
        seen[ev.id] = ev.time || 1;
        var cleanText = ev.message.replace(/^\+\s*/, '').trim();
        if (cleanText && !notes.some(function (n) { return n.text === cleanText; })) {
          notes.unshift({ id: (ev.time || Math.floor(Date.now() / 1000)) * 1000 + i, text: cleanText, done: false });
          changed = true;
        }
      } catch (e) {}
    }
    if (changed) writeNotes(notes);
    props.setProperty('COREHUD_NTFY_SEEN', JSON.stringify(seen));
  } catch (e) {}
  return notes;
}

function jsonOut(obj, callbackName) {
  var json = JSON.stringify(obj);
  if (callbackName && /^[a-zA-Z0-9_.$]+$/.test(callbackName)) {
    return ContentService.createTextOutput(callbackName + '(' + json + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var params = (e && e.parameter) || {};
  var action = params.action || 'get';
  var cb = params.callback || '';

  if (action === 'save' && params.notes) {
    try {
      var incoming = JSON.parse(params.notes);
      if (Array.isArray(incoming)) {
        writeNotes(incoming);
        return jsonOut({ ok: true, notes: incoming }, cb);
      }
    } catch (err) {
      return jsonOut({ ok: false, error: err.message }, cb);
    }
  }

  var notes = mergeNtfy(readNotes());
  return jsonOut({ ok: true, notes: notes }, cb);
}
