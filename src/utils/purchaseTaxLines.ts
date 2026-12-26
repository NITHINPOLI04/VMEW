import { TaxLine } from '../types';
import { round2 } from './calcEngine';

export interface TaxLinesSummary {
  taxableValue: number;
  sgstAmount: number;
  cgstAmount: number;
  igstAmount: number;
  rawTotal: number;
}

/**
 * Returns the effective GST rate % for a single tax line.
 * For CGST+SGST invoices, rate is sgstPercentage + cgstPercentage.
 * For IGST invoices, rate is igstPercentage.
 */
export function getLineRate(line: Partial<TaxLine>, taxType: string): number {
  if (taxType === 'igst') {
    return round2(Number(line.igstPercentage) || 0);
  }
  return round2((Number(line.sgstPercentage) || 0) + (Number(line.cgstPercentage) || 0));
}

/**
 * Computes per-line tax amounts rounded to 2 decimal places from taxableValue
 * and percentages, enforcing zero on the inactive tax type's fields.
 */
export function computeTaxLineAmounts(
  line: Partial<TaxLine>,
  taxType: string
): TaxLine {
  const taxableValue = round2(Number(line.taxableValue) || 0);
  if (taxType === 'igst') {
    const igstPercentage = Number(line.igstPercentage) || 0;
    const igstAmount = round2((taxableValue * igstPercentage) / 100);
    return {
      taxableValue,
      sgstPercentage: 0,
      cgstPercentage: 0,
      igstPercentage,
      sgstAmount: 0,
      cgstAmount: 0,
      igstAmount,
    };
  }

  const sgstPercentage = Number(line.sgstPercentage) || 0;
  const cgstPercentage = Number(line.cgstPercentage) || 0;
  const sgstAmount = round2((taxableValue * sgstPercentage) / 100);
  const cgstAmount = round2((taxableValue * cgstPercentage) / 100);
  return {
    taxableValue,
    sgstPercentage,
    cgstPercentage,
    igstPercentage: 0,
    sgstAmount,
    cgstAmount,
    igstAmount: 0,
  };
}

/**
 * Returns rate-wise tax lines for a PurchaseReport record.
 * Uses record.taxLines when present and non-empty; otherwise builds
 * a single line from legacy top-level fields without altering stored amounts.
 */
export function getTaxLines(record: {
  taxType?: string;
  taxableValue?: number;
  sgstPercentage?: number;
  cgstPercentage?: number;
  igstPercentage?: number;
  sgstAmount?: number;
  cgstAmount?: number;
  igstAmount?: number;
  taxLines?: TaxLine[];
}): TaxLine[] {
  if (Array.isArray(record?.taxLines) && record.taxLines.length > 0) {
    return record.taxLines.map((line) => ({
      taxableValue: Number(line.taxableValue) || 0,
      sgstPercentage: Number(line.sgstPercentage) || 0,
      cgstPercentage: Number(line.cgstPercentage) || 0,
      igstPercentage: Number(line.igstPercentage) || 0,
      sgstAmount: Number(line.sgstAmount) || 0,
      cgstAmount: Number(line.cgstAmount) || 0,
      igstAmount: Number(line.igstAmount) || 0,
    }));
  }

  const isIgst = record?.taxType === 'igst';
  return [
    {
      taxableValue: Number(record?.taxableValue) || 0,
      sgstPercentage: isIgst ? 0 : (record?.sgstPercentage !== undefined ? Number(record.sgstPercentage) : 9),
      cgstPercentage: isIgst ? 0 : (record?.cgstPercentage !== undefined ? Number(record.cgstPercentage) : 9),
      igstPercentage: isIgst ? (record?.igstPercentage !== undefined ? Number(record.igstPercentage) : 18) : 0,
      sgstAmount: isIgst ? 0 : (Number(record?.sgstAmount) || 0),
      cgstAmount: isIgst ? 0 : (Number(record?.cgstAmount) || 0),
      igstAmount: isIgst ? (Number(record?.igstAmount) || 0) : 0,
    },
  ];
}

/**
 * Sums taxableValue and tax amounts across all tax lines.
 */
export function sumTaxLines(lines: TaxLine[]): TaxLinesSummary {
  const taxableValue = round2(lines.reduce((s, l) => s + (Number(l.taxableValue) || 0), 0));
  const sgstAmount = round2(lines.reduce((s, l) => s + (Number(l.sgstAmount) || 0), 0));
  const cgstAmount = round2(lines.reduce((s, l) => s + (Number(l.cgstAmount) || 0), 0));
  const igstAmount = round2(lines.reduce((s, l) => s + (Number(l.igstAmount) || 0), 0));
  const rawTotal = round2(taxableValue + sgstAmount + cgstAmount + igstAmount);
  return { taxableValue, sgstAmount, cgstAmount, igstAmount, rawTotal };
}

/**
 * Returns the set of 0-based line indices that share a duplicate GST rate.
 */
export function getDuplicateRateIndices(lines: Partial<TaxLine>[], taxType: string): Set<number> {
  const byRate = new Map<number, number[]>();
  lines.forEach((line, idx) => {
    const rate = getLineRate(line, taxType);
    const list = byRate.get(rate) || [];
    list.push(idx);
    byRate.set(rate, list);
  });

  const duplicates = new Set<number>();
  byRate.forEach((indices) => {
    if (indices.length > 1) {
      indices.forEach((i) => duplicates.add(i));
    }
  });
  return duplicates;
}
