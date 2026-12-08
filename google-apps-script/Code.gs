/**
 * Google Apps Script — Dubai Qualified Lead Engine Backend
 *
 * SETUP:
 * 1. Create a Google Sheet and open Extensions -> Apps Script.
 * 2. Paste this entire file into Code.gs and save.
 * 3. Run `setupSheetsStructure()` once from the Apps Script editor to create
 *    the "Leads" and "Waitlist" tabs with Columns A-R and conditional formatting.
 * 4. Click Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the Web App URL into SITE_CONFIG.googleSheetsWebhookUrl in js/app.js.
 * 6. (Optional Meta CAPI) In Apps Script -> Project Settings -> Script Properties,
 *    add property `META_CAPI_TOKEN` with your Meta Conversions API access token.
 */

const META_PIXEL_ID = '749538954568409';

const LEADS_HEADERS = [
  'Date',
  'Name',
  'Company',
  'WhatsApp',
  'Email',
  'Website / IG',
  'Q1 Sells',
  'Q2 Role',
  'Q3 Team',
  'Q4 Licence',
  'Q5 Start',
  'Q6 Budget',
  'Score',
  'Tier',
  'Call booked?',
  'BRN verified?',
  'SQL?',
  'Notes',
];

const VALID_OPTIONS = {
  q1Sells: ['Off-plan', 'Ready / secondary', 'Both', 'Mostly rentals / property management'],
  q2Role: ['Owner / Founder / Partner', 'Head of Sales / GM', 'Team leader (I report to the owner)', 'Agent / Other'],
  q3Team: ['Just me', '2–4', '5–15', '16–50', '50+'],
  q4Licence: ['Yes, RERA/BRN active', 'Yes, another emirate', 'Not yet'],
  q5Start: ['Within 2 weeks', 'Within a month', 'Just researching'],
  q6Budget: ['Yes, AED 10,000–15,000', 'Yes, AED 15,000–25,000', 'Yes, AED 25,000+', 'Not sure yet', 'No, below AED 10,000'],
};

/**
 * Prevent Google Sheets formula injection on untrusted text cells.
 */
function sanitizeCell(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function isValidPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

function validatePayload(d) {
  if (!d || typeof d !== 'object') return 'Invalid payload';
  if (d.websiteHp) return 'Spam detected';
  if (String(d.fullName || '').trim().length < 2) return 'Invalid name';
  if (String(d.companyName || '').trim().length < 2) return 'Invalid company';
  if (!isValidPhone(d.whatsappNumber)) return 'Invalid WhatsApp';
  if (!isValidEmail(d.email)) return 'Invalid email';
  if (String(d.websiteOrIg || '').trim().length < 3) return 'Invalid website/IG';

  for (const key in VALID_OPTIONS) {
    if (VALID_OPTIONS[key].indexOf(String(d[key] || '')) === -1) {
      return 'Invalid option for ' + key;
    }
  }
  return null;
}

/**
 * Server-side MQL Score (0-17) and Lead Tier recalculation.
 */
function calculateServerScoreAndTier(d) {
  const q1 = String(d.q1Sells || '');
  const q2 = String(d.q2Role || '');
  const q3 = String(d.q3Team || '');
  const q4 = String(d.q4Licence || '');
  const q5 = String(d.q5Start || '');
  const q6 = String(d.q6Budget || '');

  const p1 = q1 === 'Mostly rentals / property management' ? 0 : 2;
  const p2 =
    q2 === 'Owner / Founder / Partner'
      ? 3
      : q2 === 'Head of Sales / GM'
        ? 2
        : q2 === 'Team leader (I report to the owner)'
          ? 1
          : 0;
  const p3 =
    q3 === '16–50'
      ? 3
      : q3 === '5–15' || q3 === '50+'
        ? 2
        : q3 === '2–4'
          ? 1
          : 0;
  const p4 = q4 === 'Yes, RERA/BRN active' ? 3 : q4 === 'Yes, another emirate' ? 1 : 0;
  const p5 = q5 === 'Within 2 weeks' ? 3 : q5 === 'Within a month' ? 2 : 0;
  const p6 =
    q6 === 'Yes, AED 25,000+' || q6 === 'Yes, AED 15,000–25,000'
      ? 3
      : q6 === 'Yes, AED 10,000–15,000'
        ? 2
        : 0;

  const score = p1 + p2 + p3 + p4 + p5 + p6;

  const isHardDisqualified =
    q2 === 'Agent / Other' ||
    q3 === 'Just me' ||
    q4 === 'Not yet' ||
    q6 === 'No, below AED 10,000';

  const budgetYes = q6.indexOf('Yes,') === 0;
  const isDecisionMaker = q2 === 'Owner / Founder / Partner' || q2 === 'Head of Sales / GM';

  let tier = 'Not MQL';
  if (!isHardDisqualified) {
    if (score >= 13 && isDecisionMaker && q4 === 'Yes, RERA/BRN active' && budgetYes) {
      tier = 'Hot MQL';
    } else if (score >= 10 && budgetYes) {
      tier = 'MQL';
    } else if (score >= 7 || q6 === 'Not sure yet') {
      tier = 'Review';
    }
  }

  return { score: score, tier: tier, isHardDisqualified: isHardDisqualified };
}

function getOrCreateSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0 && headers && headers.length) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  return sheet;
}

/**
 * Run once manually from the Apps Script editor to initialize Leads & Waitlist tabs
 * with Columns A-R and Tier conditional formatting.
 */
function setupSheetsStructure() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const leads = getOrCreateSheet(ss, 'Leads', LEADS_HEADERS);
  getOrCreateSheet(ss, 'Waitlist', LEADS_HEADERS);

  const tierRange = leads.getRange('N2:N1000');
  const rules = [
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Hot MQL').setBackground('#d1fae5').setFontColor('#065f46').setRanges([tierRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('MQL').setBackground('#ecfdf5').setFontColor('#047857').setRanges([tierRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Review').setBackground('#fef3c7').setFontColor('#92400e').setRanges([tierRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Not MQL').setBackground('#f3f4f6').setFontColor('#4b5563').setRanges([tierRange]).build(),
  ];
  leads.setConditionalFormatRules(rules);
}

function isDuplicateSubmission(sheet, whatsapp, email) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return false;
  const startRow = Math.max(2, lastRow - 200);
  const numRows = lastRow - startRow + 1;
  const rows = sheet.getRange(startRow, 4, numRows, 2).getValues(); // Col D (WhatsApp), Col E (Email)
  const normPhone = String(whatsapp || '').replace(/\D/g, '');
  const normEmail = String(email || '').trim().toLowerCase();

  for (let i = 0; i < rows.length; i++) {
    const rPhone = String(rows[i][0] || '').replace(/\D/g, '');
    const rEmail = String(rows[i][1] || '').trim().toLowerCase();
    if ((normPhone && rPhone === normPhone) || (normEmail && rEmail === normEmail)) {
      return true;
    }
  }
  return false;
}

function isRateLimited(email, whatsapp) {
  try {
    const cache = CacheService.getScriptCache();
    const key = 'dle_rl_' + Utilities.base64EncodeWebSafe((email || '') + '|' + (whatsapp || '')).slice(0, 40);
    if (cache.get(key)) return true;
    cache.put(key, '1', 60); // 60-second cooldown per contact
  } catch (err) {
    // CacheService optional fallback
  }
  return false;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sha256Hex(value) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(value || ''), Utilities.Charset.UTF_8);
  return digest
    .map(function (b) {
      const v = b < 0 ? b + 256 : b;
      return ('0' + v.toString(16)).slice(-2);
    })
    .join('');
}

function sendMetaCapiLead(data, evaluated) {
  try {
    const token = PropertiesService.getScriptProperties().getProperty('META_CAPI_TOKEN');
    if (!token || !META_PIXEL_ID) return;

    const normEmail = String(data.email || '').trim().toLowerCase();
    const normPhone = String(data.whatsappNumber || '').replace(/\D/g, '');
    const nameParts = String(data.fullName || '').trim().toLowerCase().split(/\s+/);
    const fn = nameParts[0] || '';
    const ln = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';

    const userData = {};
    if (normEmail) userData.em = [sha256Hex(normEmail)];
    if (normPhone) userData.ph = [sha256Hex(normPhone)];
    if (fn) userData.fn = [sha256Hex(fn)];
    if (ln) userData.ln = [sha256Hex(ln)];

    const payload = {
      data: [
        {
          event_name: 'Lead',
          event_time: Math.floor(Date.now() / 1000),
          event_id: String(data.eventId || ''),
          action_source: 'website',
          event_source_url: String(data.sourceUrl || ''),
          user_data: userData,
          custom_data: {
            route: evaluated.route,
            tier: evaluated.tier,
            score: evaluated.score,
          },
        },
      ],
    };

    UrlFetchApp.fetch('https://graph.facebook.com/v21.0/' + META_PIXEL_ID + '/events?access_token=' + encodeURIComponent(token), {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });
  } catch (err) {
    // Non-blocking: never fail Sheet persistence if CAPI request fails
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '';
    if (!raw || raw.length > 10000) {
      return jsonResponse({ ok: false, error: 'Payload size rejected' });
    }

    const data = JSON.parse(raw);
    const validationErr = validatePayload(data);
    if (validationErr) {
      return jsonResponse({ ok: false, error: validationErr });
    }

    if (isRateLimited(data.email, data.whatsappNumber)) {
      return jsonResponse({ ok: false, error: 'Rate limit exceeded. Please wait a minute.' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const evaluated = calculateServerScoreAndTier(data);
    const nowStr = sanitizeCell(data.submittedAt || new Date().toISOString());

    const targetName = data.action === 'waitlist' ? 'Waitlist' : 'Leads';
    if (targetName === 'Leads' && evaluated.isHardDisqualified) {
      return jsonResponse({ ok: true, skipped: true, reason: 'hard_disqualified' });
    }

    const sheet = getOrCreateSheet(ss, targetName, LEADS_HEADERS);
    if (isDuplicateSubmission(sheet, data.whatsappNumber, data.email)) {
      return jsonResponse({ ok: true, duplicate: true, sheet: targetName });
    }

    const nextRow = sheet.getLastRow() + 1;
    const scoreFormula =
      '=IFS(G' + nextRow + '="Mostly rentals / property management",0,TRUE,2)+' +
      'IFS(H' + nextRow + '="Owner / Founder / Partner",3,H' + nextRow + '="Head of Sales / GM",2,TRUE,1)+' +
      'IFS(I' + nextRow + '="16–50",3,I' + nextRow + '="5–15",2,I' + nextRow + '="50+",2,TRUE,1)+' +
      'IFS(J' + nextRow + '="Yes, RERA/BRN active",3,TRUE,1)+' +
      'IFS(K' + nextRow + '="Within 2 weeks",3,K' + nextRow + '="Within a month",2,TRUE,0)+' +
      'IFS(LEFT(L' + nextRow + ',3)="Yes",IF(ISNUMBER(SEARCH("10,000",L' + nextRow + ')),2,3),TRUE,0)';
    const tierFormula =
      '=IF(AND(M' + nextRow + '>=13,OR(H' + nextRow + '="Owner / Founder / Partner",H' + nextRow + '="Head of Sales / GM"),J' + nextRow + '="Yes, RERA/BRN active",LEFT(L' + nextRow + ',3)="Yes"),"Hot MQL",' +
      'IF(AND(M' + nextRow + '>=10,LEFT(L' + nextRow + ',3)="Yes"),"MQL",IF(M' + nextRow + '>=7,"Review","Not MQL")))';

    sheet.appendRow([
      nowStr,
      sanitizeCell(data.fullName),
      sanitizeCell(data.companyName),
      sanitizeCell(data.whatsappNumber),
      sanitizeCell(data.email),
      sanitizeCell(data.websiteOrIg),
      sanitizeCell(data.q1Sells),
      sanitizeCell(data.q2Role),
      sanitizeCell(data.q3Team),
      sanitizeCell(data.q4Licence),
      sanitizeCell(data.q5Start),
      sanitizeCell(data.q6Budget),
      targetName === 'Leads' ? scoreFormula : evaluated.score,
      targetName === 'Leads' ? tierFormula : evaluated.tier,
      targetName === 'Waitlist' ? 'No' : '',
      targetName === 'Waitlist' ? 'No' : '',
      targetName === 'Waitlist' ? 'No' : '',
      targetName === 'Waitlist'
        ? 'Explicit Waitlist Opt-In'
        : 'Server Score: ' + evaluated.score + ' (' + evaluated.tier + ') | Ref: ' + sanitizeCell(data.submissionId),
    ]);

    if (targetName === 'Leads') {
      sendMetaCapiLead(data, evaluated);
    }

    return jsonResponse({
      ok: true,
      sheet: targetName,
      score: evaluated.score,
      tier: evaluated.tier,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}
