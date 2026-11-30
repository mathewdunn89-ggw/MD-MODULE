// Google Apps Script for the "MD|442 free pack signups (private)" sheet.
// In the sheet: Extensions > Apps Script, paste this, then Project Settings > Script properties > add SECRET
// (any long random string). Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
// Put the web app URL in Vercel as SIGNUP_WEBHOOK_URL and the same secret as SIGNUP_WEBHOOK_SECRET.
// The sheet itself stays private: only the script writes to it.
function doPost(e) {
  var out = function (o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); };
  try {
    var b = JSON.parse(e.postData.contents);
    if (b.secret !== PropertiesService.getScriptProperties().getProperty('SECRET')) return out({ ok: false, error: 'forbidden' });
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    var lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      var emails = sh.getRange(2, 2, Math.max(1, sh.getLastRow() - 1), 1).getValues().map(function (r) { return r[0]; });
      if (emails.indexOf(b.email) === -1)
        sh.appendRow([b.at, b.email, b.consent, b.consent_text, b.pack, b.utm_source, b.utm_medium, b.utm_campaign, b.utm_content, '']);
    } finally { lock.releaseLock(); }
    return out({ ok: true });
  } catch (err) { return out({ ok: false, error: String(err) }); }
}
