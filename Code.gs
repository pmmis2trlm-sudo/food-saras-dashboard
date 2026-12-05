/**
 * FOOD SARAS 1.0 — LIVE DATA FEED for the GitHub dashboard
 * ---------------------------------------------------------
 * Reads the Food SARAS Google Sheet and returns ONE clean JSON object.
 * Member phone numbers, LokOS codes and coordinator phone numbers are
 * NEVER sent — only names, SHG, block, stall, category, stay, bed and bus.
 *
 * Deploy:  Deploy ▸ New deployment ▸ Web app
 *          Execute as: Me      Who has access: Anyone
 * Then paste the /exec URL into CONFIG.API_URL in index.html.
 */

const SHEET_ID = '1YrFj04mb5rCo1-y3rKnnY5G2Um5F8E1zdB4mcK-77QE';
const DISTRICT_SHEETS = ['Dhalai', 'Gomati', 'Khowai', 'North Tripura', 'Sepahijala', 'South Tripura', 'Unakoti', 'West Tripura'];
const OUTSIDE_SHEET = 'Out side States';
const COORD_SHEET = 'TRLM-SHG Coordinators';
const CACHE_SECONDS = 120;   // sheet is read at most once every 2 minutes

function doGet() {
  try {
    const cache = CacheService.getScriptCache();
    const hit = cache.get('fs_json');
    if (hit) return out_(hit);
    const json = JSON.stringify(build_());
    try { cache.put('fs_json', json, CACHE_SECONDS); } catch (e) { /* >100KB: skip cache */ }
    return out_(json);
  } catch (err) {
    return out_(JSON.stringify({ error: String(err) }));
  }
}

/** Run this once from the editor to test (View ▸ Logs). */
function testBuild() {
  const d = build_();
  Logger.log('Venues: %s | Buses: %s | Districts: %s | Blocks: %s | Participants: %s',
    d.venues.length, d.buses.length, d.districts.length, d.blocks.length, d.participants.length);
}

function out_(s) {
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.JSON);
}

/* ---------------- helpers ---------------- */
const num_ = v => Number(String(v).replace(/[^\d.\-]/g, '')) || 0;
const clean_ = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();

function catCode_(s) {
  s = String(s || '').split('\n')[0].split('(')[0].toLowerCase();   // category title only, not the examples
  if (!s.trim()) return '';
  if (s.indexOf('traditional') > -1) return 'TR';
  if (s.indexOf('regional') > -1) return 'RF';
  if (s.indexOf('community') > -1) return 'CC';
  if (s.indexOf('full meal') > -1) return 'FM';
  if (s.indexOf('farm') > -1) return 'FB';
  if (s.indexOf('veg') > -1) return 'PV';
  return '';
}

function busId_(s) {
  const m = String(s || '').match(/BUS\s*-?\s*(\d+)/i);
  return m ? 'BUS-' + m[1] : '';
}

function parseBus_(s) {
  const m = String(s).match(/Operator:\s*(.+?)\s*-\s*(\d{10})/i);
  return { id: busId_(s), operator: m ? clean_(m[1]) : '', phone: m ? m[2] : '' };
}

function districtName_(s) {
  const t = clean_(s).toLowerCase();
  for (const d of DISTRICT_SHEETS) if (d.toLowerCase() === t) return d;
  return clean_(s);
}

/* ---------------- main builder ---------------- */
function build_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  const ms = ss.getSheetByName('Master_Sheet');
  const m = ms.getRange(1, 1, Math.min(ms.getLastRow(), 220), Math.min(ms.getLastColumn(), 68)).getDisplayValues();
  const cell = (r, c) => (m[r] && m[r][c] != null) ? String(m[r][c]) : '';

  // 1) Accommodation venues (A2:D…)
  const venues = [];
  for (let r = 1; r < m.length && clean_(cell(r, 0)); r++) {
    venues.push({ name: clean_(cell(r, 0)), booked: num_(cell(r, 1)), available: num_(cell(r, 2)), allotted: num_(cell(r, 3)) });
  }

  // 2) Buses (E/F)
  const buses = [], vendors = [];
  for (let r = 1; r < Math.min(m.length, 40); r++) {
    const e = clean_(cell(r, 4));
    if (/^BUS/i.test(e)) { const b = parseBus_(e); b.riders = num_(cell(r, 5)); b.venues = {}; buses.push(b); }
  }

  // Food vendors – fixed range G1:H25 (row 1 = heading, so data from G2)
  ms.getRange('G2:H25').getDisplayValues().forEach(row => {
    const name = clean_(row[0]);
    if (name) vendors.push({ name: name, assigned: num_(row[1]) });
  });
  // 3) District-wise table (row whose column A = "District Name")
  const districts = [];
  const rd = m.findIndex(row => clean_(row[0]) === 'District Name');
  if (rd > -1) {
    const hdr = [];
    for (let c = 3; c <= 15; c++) hdr[c] = clean_(cell(rd, c));
    for (let r = rd + 1; r < m.length; r++) {
      const n = clean_(cell(r, 0));
      if (!n || n === 'Total') break;
      const d = { name: n, members: num_(cell(r, 1)), accommodation: num_(cell(r, 2)), venues: {} };
      for (let c = 3; c <= 15; c++) if (hdr[c]) d.venues[hdr[c]] = num_(cell(r, c));
      districts.push(d);
    }
  }

  // 4) Bus × venue matrix (row whose column A = "Bus")
  const rb = m.findIndex(row => clean_(row[0]) === 'Bus');
  if (rb > -1) {
    const hdr = [];
    for (let c = 1; c <= 14; c++) hdr[c] = clean_(cell(rb, c));
    for (let r = rb + 1; r < m.length; r++) {
      const a = clean_(cell(r, 0));
      if (a === 'Total') break;
      const id = busId_(a);
      const bus = buses.find(b => b.id === id);
      if (!bus) continue;
      for (let c = 1; c <= 14; c++) if (hdr[c] && num_(cell(r, c))) bus.venues[hdr[c]] = num_(cell(r, c));
    }
  }

  // 5) Block-wise table (AM:AQ) then block product value table below it
  const AM = 38;
  const blocks = [];
  let totalRow = -1;
  for (let r = 1; r < m.length; r++) {
    const a = clean_(cell(r, AM)), b = clean_(cell(r, AM + 1));
    if (a === 'Total') { totalRow = r; break; }
    if (a && b && !/total/i.test(a)) {
      blocks.push({ district: districtName_(a), block: b, members: num_(cell(r, AM + 2)), accReq: num_(cell(r, AM + 3)), allotted: num_(cell(r, AM + 4)), value: 0 });
    }
  }
  if (totalRow > -1) {
    for (let r = totalRow + 1; r < m.length; r++) {
      const a = clean_(cell(r, AM)), b = clean_(cell(r, AM + 1));
      // members for Out side States / Coordinators rows
      if (!a && b) { const d = districts.find(x => x.name === b); if (d && !d.members) d.members = num_(cell(r, AM + 2)); continue; }
      if (!a || !b || cell(r, AM + 2) === '' || isNaN(Number(cell(r, AM + 2)))) continue;
      const blk = blocks.find(x => x.district === districtName_(a) && x.block === b);
      if (blk) blk.value = num_(cell(r, AM + 2));
    }
  }

  // 6) Product categories by district (AR:BH) — Nos & Value pairs
  const AR = 43;
  const catHdr = [];
  for (let j = 0; j < 8; j++) catHdr[j] = clean_(cell(0, AR + 1 + j * 2));
  const categories = [];
  for (let r = 2; r < Math.min(m.length, 20); r++) {
    const name = clean_(cell(r, AR));
    if (name === 'Total') break;
    const code = catCode_(name);
    if (!code) continue;
    const d = {};
    catHdr.forEach((h, j) => { if (h) d[h] = [num_(cell(r, AR + 1 + j * 2)), num_(cell(r, AR + 2 + j * 2))]; });
    categories.push({ code: code, d: d });
  }

  // 7) Participants from each district sheet (row 3 onwards)
  const participants = [];
  DISTRICT_SHEETS.forEach(name => {
    const sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 3) return;
    const v = sh.getRange(3, 1, sh.getLastRow() - 2, Math.min(sh.getLastColumn(), 20)).getDisplayValues();
    let stall = '', stallCat = '', block = '';
    v.forEach(r => {
      const member = clean_(r[6]);
      if (!member) return;
      if (clean_(r[2])) { stall = clean_(r[2]); stallCat = catCode_(r[9]); }
      block = clean_(r[3]) || block;
      participants.push({
        d: name, b: block, st: stall, shg: clean_(r[4]), m: member,
        cat: catCode_(r[9]) || stallCat, acc: clean_(r[16]), bed: clean_(r[17]), bus: busId_(r[18]), type: 'shg'
      });
    });
  });

  // Outside states
  const os = ss.getSheetByName(OUTSIDE_SHEET);
  if (os && os.getLastRow() >= 3) {
    os.getRange(3, 1, os.getLastRow() - 2, Math.min(os.getLastColumn(), 19)).getDisplayValues().forEach(r => {
      const member = clean_(r[6]).replace(/^`/, '');
      if (!member) return;
      participants.push({
        d: OUTSIDE_SHEET, state: clean_(r[3]), b: clean_(r[4]) || 'State Team', shg: clean_(r[5]), m: member, st: clean_(r[2]),
        cat: catCode_(r[8]), acc: clean_(r[16]), bed: clean_(r[17]), bus: busId_(r[18]), type: 'outside'
      });
    });
  }

  // TRLM SHG coordinators (no phone numbers sent)
  const cs = ss.getSheetByName(COORD_SHEET);
  if (cs && cs.getLastRow() >= 3) {
    cs.getRange(3, 1, cs.getLastRow() - 2, Math.min(cs.getLastColumn(), 12)).getDisplayValues().forEach(r => {
      const name = clean_(r[3]);
      if (!name) return;
      participants.push({
        d: COORD_SHEET, b: clean_(r[2]), shg: 'SHG Co-ordinator · ' + clean_(r[1]).replace(/\s*DMMU/i, ''), m: name, st: '',
        cat: '', acc: clean_(r[8]), bed: clean_(r[9]), bus: busId_(r[10]), type: 'coord'
      });
    });
  }

  return {
    updated: Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd MMM yyyy, h:mm a') + ' (live)',
    venues: venues, buses: buses, vendors: vendors, districts: districts,
    blocks: blocks, categories: categories, participants: participants
  };
}
