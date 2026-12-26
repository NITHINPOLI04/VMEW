// Invoice Types
export interface InvoiceItem {
  id: string;
  description: string;
  hsnSacCode: string;
  quantity: number;
  unit: string; // 'Nos' | 'Mts' | 'Lts' | 'Pkt' | 'Kgs'
  rate: number;
  taxableAmount: number;
  sgstPercentage: number;
  sgstAmount: number;
  cgstPercentage: number;
  cgstAmount: number;
  igstPercentage: number;
  igstAmount: number;
}

export interface PaymentEntry {
  _id: string;
  paymentDate: string;
  grossAmount: number;
  mode: 'NEFT' | 'RTGS' | 'Cheque' | 'Cash' | 'UPI';
  utrNumber: string;
  notes: string;

  // Permanent deductions
  ldRecovery: number;
  itTds: number;
  otherPermanent: number;
  otherPermanentNote: string;

  // Recoverable deductions
  gstTds: number;
  gstRetention: number;
  securityDeposit: number;
  bankGuarantee: number;
  otherRecoverable: number;
  otherRecoverableNote: string;

  // Computed
  totalPermanentDeductions: number;
  totalRecoverableDeductions: number;
  netAmount: number;
}

export interface InvoiceFormData {
  _id?: string;
  invoiceNumber: string;
  date: string;
  buyerName: string;
  buyerAddress: string;
  buyerGst: string;
  buyerPan: string;
  buyerMsme: string;
  vessel: string;
  poNumber: string;
  dcNumber: string;
  ewayBillNo: string;
  items: InvoiceItem[];
  discountEnabled?: boolean;
  discountPercentage?: number;
  discountAmount?: number;
  discountType?: 'percentage' | 'fixed';
  discountFixedAmount?: number;
  taxType: string; // 'sgstcgst' | 'igst'
  subTotal?: number;
  totalSgst?: number;
  totalCgst?: number;
  totalIgst?: number;
  grandTotal: number;
  totalInWords: string;
  paymentStatus: string; // 'Payment Complete' | 'Partially Paid' | 'Unpaid'
  invoiceType?: 'Product' | 'Service';
  documentType?: 'invoice' | 'credit_note' | 'debit_note';
  linkedInvoiceId?: string | null;
  linkedInvoiceNumber?: string;
  reason?: string;
  payments?: PaymentEntry[];
  receivedAmount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Invoice extends InvoiceFormData {
  _id: string;
  createdAt: string;
  updatedAt: string;
}

// Delivery Challan Types
export interface DeliveryChallanItem {
  id: string;
  description: string;
  hsnSacCode: string;
  quantity: number;
  unit: string;
}

export interface DeliveryChallanFormData {
  _id?: string;
  dcNumber: string;
  date: string;
  buyerName: string;
  buyerAddress: string;
  buyerGst?: string;
  poNumber: string;
  prqNumber?: string;
  vehicleName: string;
  vehicleNumber: string;

  items: DeliveryChallanItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface DeliveryChallan extends DeliveryChallanFormData {
  _id: string;
  financialYear: string;
  createdAt: string;
  updatedAt: string;
}

// Quotation Types
export interface QuotationItem {
  id: string;
  description: string;
  hsnSacCode: string;
  quantity: number;
  unit: string;
  rate: number;
  taxableAmount: number;
  sgstPercentage: number;
  sgstAmount: number;
  cgstPercentage: number;
  cgstAmount: number;
  igstPercentage: number;
  igstAmount: number;
}

export interface QuotationFormData {
  _id?: string;
  quotationNumber: string;
  date: string;
  buyerName: string;
  buyerAddress: string;
  buyerGst?: string;
  refNumber?: string;
  enqNumber?: string;
  items: QuotationItem[];
  discountEnabled?: boolean;
  discountPercentage?: number;
  discountAmount?: number;
  discountType?: 'percentage' | 'fixed';
  discountFixedAmount?: number;
  subTotal?: number;
  deliveryTerms?: string;
  paymentTerms?: string;
  guarantee?: string;
  validity?: string;
  taxType: string; // 'sgstcgst' | 'igst'
  totalSgst?: number;
  totalCgst?: number;
  totalIgst?: number;
  grandTotal: number;
  totalInWords: string;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Quotation extends QuotationFormData {
  _id: string;
  financialYear: string;
  createdAt: string;
  updatedAt: string;
}

// Inventory Types
export interface InventoryItem {
  id: string;
  description: string;
  hsnSacCode: string;
  quantity: number;
  unit: string; // 'Nos' | 'Mts' | 'Lts' | 'Pkt' | 'Kgs'
  rate: number;
  transactionType: 'Sales' | 'Purchase';
  status: string; // 'In Stock' | 'Low Stock' | 'Out of Stock'
  financialYear: string; // e.g., '2024-2025'
  productKey?: string;
  currentStock?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductSuggestion {
  productKey: string;
  description: string;
  hsnSacCode: string;
  rate: number;
  unit: string;
  currentStock: number;
  status: string;
}

// Template Types
export interface Letterhead {
  companyName: string;
  gstNo: string;
  address: string;
  workshop: string;
  email: string;
  cell: string;
}

export interface DefaultInfo {
  bankName: string;
  accountNo: string;
  ifscCode: string;
  branch: string;
  panNo: string;
  msmeNo: string;
  terms: string[];
}

// Supplier Types
export interface Supplier {
  _id: string;
  name: string;
  address?: string;
  gstNo?: string;
  createdAt: string;
  updatedAt: string;
}

// Customer Types
export interface Customer {
  _id: string;
  name: string;
  address?: string;
  gstNo?: string;
  pan?: string;
  msme?: string;
  createdAt: string;
  updatedAt: string;
}

// Purchase Order Types
export interface PurchaseOrderItem {
  id: string;
  description: string;
  hsnSacCode: string;
  quantity: number;
  unit: string;
  rate: number;
  taxableAmount: number;
  sgstPercentage: number;
  sgstAmount: number;
  cgstPercentage: number;
  cgstAmount: number;
  igstPercentage: number;
  igstAmount: number;
}

export interface PurchaseOrderFormData {
  _id?: string;
  poNumber: string;
  date: string;
  supplierName: string;
  supplierAddress: string;
  supplierGst?: string;
  subject?: string;
  reference?: string;
  items: PurchaseOrderItem[];
  discountEnabled?: boolean;
  discountPercentage?: number;
  discountAmount?: number;
  discountType?: 'percentage' | 'fixed';
  discountFixedAmount?: number;
  subTotal?: number;
  taxType: string; // 'sgstcgst' | 'igst'
  totalSgst?: number;
  totalCgst?: number;
  totalIgst?: number;
  grandTotal: number;
  totalInWords: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PurchaseOrder extends PurchaseOrderFormData {
  _id: string;
  financialYear: string;
  createdAt: string;
  updatedAt: string;
}

// HSN Summary Calculator Types
export interface HsnSummaryRow {
  hsnSacCode: string;
  description: string;
  unit: string;
  taxType: string;
  totalQty: number;
  totalTaxableAmt: number;
  totalSgstAmt: number;
  totalCgstAmt: number;
  totalIgstAmt: number;
  totalValue: number;
  invoiceCount: number;
}

export interface HsnSummaryTotals {
  totalTaxableAmt: number;
  totalSgstAmt: number;
  totalCgstAmt: number;
  totalIgstAmt: number;
  totalValue: number;
  distinctHsnCount: number;
  invoiceCount: number;
}

export interface HsnDetailRow {
  invoiceNumber: string;
  date: string;
  buyerName: string;
  buyerGst: string;
  taxType: string;
  hsnSacCode: string;
  description: string;
  quantity: number;
  unit: string;
  rate: number;
  taxableAmount: number;
  sgstPercentage: number;
  sgstAmount: number;
  cgstPercentage: number;
  cgstAmount: number;
  igstPercentage: number;
  igstAmount: number;
}

// Purchase Report Types
export interface PurchasePaymentEntry {
  _id: string;
  paymentDate: string;
  amount: number;
  mode: 'NEFT' | 'RTGS' | 'Cheque' | 'Cash' | 'UPI';
  referenceNumber: string;
  notes: string;
}

export interface TaxLine {
  taxableValue: number;
  sgstPercentage: number;
  cgstPercentage: number;
  igstPercentage: number;
  sgstAmount: number;
  cgstAmount: number;
  igstAmount: number;
}

export interface PurchaseReportFormData {
  _id?: string;
  partyInvoiceNumber: string;
  date: string;
  partyName: string;
  partyAddress: string;
  partyGst: string;
  taxType: string; // 'sgstcgst' | 'igst'
  taxableValue: number;
  sgstPercentage?: number;
  cgstPercentage?: number;
  igstPercentage?: number;
  igstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  totalAmount: number;
  taxLines?: TaxLine[];
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PurchaseReport extends PurchaseReportFormData {
  _id: string;
  financialYear: string;
  paymentStatus: string; // 'Payment Complete' | 'Advance Paid' | 'Unpaid'
  payments: PurchasePaymentEntry[];
  receivedAmount: number;
  gstFiled: boolean;
  gstFiledDate: string | null;
  createdAt: string;
  updatedAt: string;
}