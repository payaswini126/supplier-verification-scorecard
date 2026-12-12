/**
 * Pure verification rules for Indian supplier identifiers.
 * GSTIN layout and check digit, PAN holder types, Udyam and IFSC formats follow the public specs
 * published by GSTN / CBIC, the Income Tax Department, the MSME Udyam portal and RBI.
 */

const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const STATES: Record<string, { name: string; abbr: string }> = {
  '01': { name: 'Jammu and Kashmir', abbr: 'JK' }, '02': { name: 'Himachal Pradesh', abbr: 'HP' },
  '03': { name: 'Punjab', abbr: 'PB' }, '04': { name: 'Chandigarh', abbr: 'CH' },
  '05': { name: 'Uttarakhand', abbr: 'UK' }, '06': { name: 'Haryana', abbr: 'HR' },
  '07': { name: 'Delhi', abbr: 'DL' }, '08': { name: 'Rajasthan', abbr: 'RJ' },
  '09': { name: 'Uttar Pradesh', abbr: 'UP' }, '10': { name: 'Bihar', abbr: 'BR' },
  '11': { name: 'Sikkim', abbr: 'SK' }, '12': { name: 'Arunachal Pradesh', abbr: 'AR' },
  '13': { name: 'Nagaland', abbr: 'NL' }, '14': { name: 'Manipur', abbr: 'MN' },
  '15': { name: 'Mizoram', abbr: 'MZ' }, '16': { name: 'Tripura', abbr: 'TR' },
  '17': { name: 'Meghalaya', abbr: 'ML' }, '18': { name: 'Assam', abbr: 'AS' },
  '19': { name: 'West Bengal', abbr: 'WB' }, '20': { name: 'Jharkhand', abbr: 'JH' },
  '21': { name: 'Odisha', abbr: 'OD' }, '22': { name: 'Chhattisgarh', abbr: 'CG' },
  '23': { name: 'Madhya Pradesh', abbr: 'MP' }, '24': { name: 'Gujarat', abbr: 'GJ' },
  '26': { name: 'Dadra and Nagar Haveli and Daman and Diu', abbr: 'DH' }, '27': { name: 'Maharashtra', abbr: 'MH' },
  '29': { name: 'Karnataka', abbr: 'KA' }, '30': { name: 'Goa', abbr: 'GA' },
  '31': { name: 'Lakshadweep', abbr: 'LD' }, '32': { name: 'Kerala', abbr: 'KL' },
  '33': { name: 'Tamil Nadu', abbr: 'TN' }, '34': { name: 'Puducherry', abbr: 'PY' },
  '35': { name: 'Andaman and Nicobar Islands', abbr: 'AN' }, '36': { name: 'Telangana', abbr: 'TS' },
  '37': { name: 'Andhra Pradesh', abbr: 'AP' }, '38': { name: 'Ladakh', abbr: 'LA' },
};

/** 4th character of a PAN = type of holder. */
export const PAN_HOLDER: Record<string, string> = {
  P: 'Individual / proprietor', C: 'Company', H: 'Hindu Undivided Family', F: 'Firm / LLP',
  A: 'Association of Persons', T: 'Trust', B: 'Body of Individuals', L: 'Local authority',
  J: 'Artificial juridical person', G: 'Government',
};

export const CONSTITUTIONS = {
  proprietorship: { label: 'Proprietorship', pan: 'P' },
  partnership: { label: 'Partnership firm', pan: 'F' },
  llp: { label: 'LLP', pan: 'F' },
  private_ltd: { label: 'Private limited company', pan: 'C' },
  public_ltd: { label: 'Public limited company', pan: 'C' },
  huf: { label: 'HUF', pan: 'H' },
  trust: { label: 'Trust', pan: 'T' },
} as const;
export type Constitution = keyof typeof CONSTITUTIONS;

export const FREE_EMAIL = new Set(['gmail.com', 'yahoo.com', 'yahoo.co.in', 'hotmail.com', 'outlook.com', 'rediffmail.com', 'ymail.com', 'proton.me', 'icloud.com']);

export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const UDYAM_RE = /^UDYAM-([A-Z]{2})-(\d{2})-(\d{7})$/;
export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

/** GSTN check digit: weighted base-36 sum over the first 14 characters (factor 1,2,1,2...). */
export function gstinCheckDigit(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = CHARS.indexOf(first14[i]);
    if (v < 0) throw new Error('invalid character');
    const p = v * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36];
}

export interface GstinAnalysis {
  input: string;
  formatOk: boolean;
  checksumOk: boolean;
  valid: boolean;
  stateCode: string | null;
  stateName: string | null;
  pan: string | null;
  panHolder: string | null;
  entityNumber: string | null;
  expectedCheckDigit: string | null;
  problems: string[];
}

export function analyseGstin(raw: string): GstinAnalysis {
  const input = raw.trim().toUpperCase().replace(/\s+/g, '');
  const problems: string[] = [];
  const res: GstinAnalysis = { input, formatOk: false, checksumOk: false, valid: false, stateCode: null, stateName: null, pan: null, panHolder: null, entityNumber: null, expectedCheckDigit: null, problems };
  if (input.length !== 15) problems.push(`GSTIN must be 15 characters (got ${input.length}).`);
  if (!GSTIN_RE.test(input)) {
    if (input.length === 15) problems.push('Pattern should be 2-digit state + 10-char PAN + entity no. + "Z" + check digit.');
    return res;
  }
  res.formatOk = true;
  res.stateCode = input.slice(0, 2);
  res.stateName = STATES[res.stateCode]?.name ?? null;
  if (!res.stateName) problems.push(`State code ${res.stateCode} is not a GST state code.`);
  res.pan = input.slice(2, 12);
  res.panHolder = PAN_HOLDER[res.pan[3]] ?? null;
  if (!res.panHolder) problems.push(`PAN holder type "${res.pan[3]}" does not exist.`);
  res.entityNumber = input[12];
  res.expectedCheckDigit = gstinCheckDigit(input.slice(0, 14));
  res.checksumOk = res.expectedCheckDigit === input[14];
  if (!res.checksumOk) problems.push(`Check digit should be "${res.expectedCheckDigit}", not "${input[14]}": typo or made-up GSTIN.`);
  res.valid = res.checksumOk && !!res.stateName && !!res.panHolder;
  return res;
}

/** Builds a valid GSTIN from a state code, PAN and entity number (used for seed data and tests). */
export function makeGstin(state: string, pan: string, entity = '1'): string {
  const first14 = `${state}${pan}${entity}Z`;
  return first14 + gstinCheckDigit(first14);
}

const STOP = new Set(['M', 'S', 'MS', 'THE', 'PVT', 'PRIVATE', 'LTD', 'LIMITED', 'LLP', 'AND', 'CO', 'COMPANY', 'INDIA']);

export function nameTokens(name: string): string[] {
  return name.toUpperCase().replace(/&/g, ' ').replace(/[^A-Z0-9 ]+/g, ' ').split(/\s+/).filter((t) => t && !STOP.has(t));
}

/** Token overlap (Jaccard) between two business names after dropping "Pvt Ltd", "M/s" etc. 0..1 */
export function nameSimilarity(a: string, b: string): number {
  const A = new Set(nameTokens(a));
  const B = new Set(nameTokens(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

/** For non-individual PANs the 5th character is the first letter of the entity's name. */
export function expectedPanInitial(legalName: string): string | null {
  const t = nameTokens(legalName);
  return t.length ? t[0][0] : null;
}

export function emailDomain(email: string): string | null {
  const m = /@([^@\s]+)$/.exec(email.trim().toLowerCase());
  return m ? m[1] : null;
}
