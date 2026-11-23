import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText, Search, ChevronDown, Trash2, FileCheck,
  Clock, AlertTriangle, Download, Truck, FileSpreadsheet, PlusCircle,
  ReceiptText, ArrowUpDown, X, Calendar, CheckCircle2, XCircle, SlidersHorizontal, Edit,
  ArrowDownLeft, ArrowUpRight, MoreVertical
} from 'lucide-react';
import RaiseNoteModal from '../components/RaiseNoteModal';
import PaymentLogPanel from '../components/PaymentLogPanel';
import PaymentLedgerPanel from '../components/PaymentLedgerPanel';
import { useAuthStore } from '../stores/authStore';
import { useInvoiceStore } from '../stores/invoiceStore';
import { useDCStore } from '../stores/dcStore';
import { useQuotationStore } from '../stores/quotationStore';
import { useContactStore } from '../stores/contactStore';
import { useFinancialYearStore } from '../stores/financialYearStore';
import { Invoice, DeliveryChallan, Quotation } from '../types';
import { updatePaymentStatus } from '../utils/api';
import { DOCUMENT_TYPE_CONFIG, BillingDocumentType } from '../config/documentConfigs';
import { notify } from '../utils/notify';
import { useConfirm } from '../components/ConfirmDialog';
import { usePopper } from 'react-popper';
import CustomSelect from '../components/CustomSelect';
import CustomDatePicker from '../components/CustomDatePicker';
import { useNavigate } from 'react-router-dom';
import { parseISO, format } from 'date-fns';
import TableSkeleton from '../components/TableSkeleton';
import { MetricSkeleton } from '../components/Skeleton';
import { exportStandardExcel, exportGroupedExcel } from '../utils/excelExport';

type TabType = 'invoice' | 'dc' | 'quotation' | 'credit_note' | 'debit_note';
type SortKey = 'inv-desc' | 'inv-asc' | 'newest' | 'oldest' | 'amount-high' | 'amount-low';

const TABS: { key: TabType; label: string; icon: React.ElementType; color: string; group: 'core' | 'adjustment' }[] = [
  { key: 'invoice',     label: 'Tax Invoices',      icon: FileText,       color: 'blue',    group: 'core' },
  { key: 'dc',          label: 'Delivery Challans', icon: Truck,          color: 'amber',   group: 'core' },
  { key: 'quotation',   label: 'Quotations',        icon: FileSpreadsheet,color: 'emerald', group: 'core' },
  { key: 'credit_note', label: 'Credit Notes',      icon: ArrowDownLeft,  color: 'rose',    group: 'adjustment' },
  { key: 'debit_note',  label: 'Debit Notes',       icon: ArrowUpRight,   color: 'orange',  group: 'adjustment' },
];

const TAB_COLORS: Record<string, string> = {
  blue:    'border-blue-600 text-blue-700 bg-blue-50/60',
  amber:   'border-amber-500 text-amber-700 bg-amber-50/60',
  emerald: 'border-emerald-500 text-emerald-700 bg-emerald-50/60',
  rose:    'border-rose-500 text-rose-700 bg-rose-50/60',
  orange:  'border-orange-500 text-orange-700 bg-orange-50/60',
};

const months = [
  { value: '', label: 'All Months' },
  { value: '0', label: 'January' }, { value: '1', label: 'February' },
  { value: '2', label: 'March' }, { value: '3', label: 'April' },
  { value: '4', label: 'May' }, { value: '5', label: 'June' },
  { value: '6', label: 'July' }, { value: '7', label: 'August' },
  { value: '8', label: 'September' }, { value: '9', label: 'October' },
  { value: '10', label: 'November' }, { value: '11', label: 'December' },
];

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'inv-desc', label: 'Invoice No: High → Low' },
  { value: 'inv-asc', label: 'Invoice No: Low → High' },
  { value: 'newest', label: 'Date: Newest First' },
  { value: 'oldest', label: 'Date: Oldest First' },
  { value: 'amount-high', label: 'Amount: High → Low' },
  { value: 'amount-low', label: 'Amount: Low → High' },
];

// ─── Summary Card ─────────────────────────────────────────────────────────────
interface MetricCardProps {
  label: string;
  value: string | number;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  sub?: string;
  valueClassName?: string;
}

const MetricCard: React.FC<MetricCardProps> = ({ label, value, icon: Icon, iconBg, iconColor, sub, valueClassName }) => (
  <div className="card p-4 flex items-start gap-3 min-w-0">
    <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBg}`}>
      <Icon size={16} className={iconColor} />
    </div>
    <div className="min-w-0">
      <p className={`text-lg font-bold leading-tight truncate ${valueClassName || 'text-slate-900'}`}>{value}</p>
      <p className="text-xs font-medium text-slate-500 mt-0.5">{label}</p>
      {sub && <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>}
    </div>
  </div>
);

// ─── Status Badge ──────────────────────────────────────────────────────────────
const StatusBadge: React.FC<{ status: string; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void; showCaret?: boolean }> = ({ status, onClick, showCaret }) => {
  const map: Record<string, { cls: string; icon: React.ElementType }> = {
    'Payment Complete': { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-200/50', icon: FileCheck },
    'Partially Paid': { cls: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-200/50', icon: Clock },
    'Unpaid': { cls: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-200/50', icon: AlertTriangle },
  };
  const cfg = map[status] || map['Unpaid'];
  const Icon = cfg.icon;
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${cfg.cls}`}
    >
      <Icon className="h-3 w-3" />
      {status}
      {showCaret && <ChevronDown className="h-3 w-3 opacity-60" />}
    </button>
  );
};

// ─── Main Component ────────────────────────────────────────────────────────────
const BillLibrary: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('invoice');

  const invoiceStore = useInvoiceStore();
  const dcStore = useDCStore();
  const quotationStore = useQuotationStore();
  const { fetchCustomers } = useContactStore();

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [dcs, setDcs] = useState<DeliveryChallan[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [creditNotes, setCreditNotes] = useState<Invoice[]>([]);
  const [debitNotes, setDebitNotes] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  // Credit/Debit note redesign states
  const [actionMenuOpenId, setActionMenuOpenId] = useState<string | null>(null);
  const [raiseNoteModalOpen, setRaiseNoteModalOpen] = useState(false);
  const [selectedParentInvoice, setSelectedParentInvoice] = useState<any | null>(null);
  const [selectedNoteType, setSelectedNoteType] = useState<'credit_note' | 'debit_note'>('credit_note');
  const [highlightedInvoiceId, setHighlightedInvoiceId] = useState<string | null>(null);

  // ── Primary filters (FY/Month) ──────────────────────────────────────────────
  const selectedYear = useFinancialYearStore(state => state.selectedFY);
  const setSelectedYear = useFinancialYearStore(state => state.setSelectedFY);
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [availableYears, setAvailableYears] = useState<string[]>([]);

  // ── Filter panel state ─────────────────────────────────────────────────────
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [filterCustomer, setFilterCustomer] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterFromDate, setFilterFromDate] = useState('');
  const [filterToDate, setFilterToDate] = useState('');
  // staged (until Apply is clicked)
  const [stagedCustomer, setStagedCustomer] = useState('');
  const [stagedStatus, setStagedStatus] = useState('');
  const [stagedFromDate, setStagedFromDate] = useState('');
  const [stagedToDate, setStagedToDate] = useState('');

  // ── Search & Sort ──────────────────────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('inv-desc');
  const [sortOpen, setSortOpen] = useState(false);

  const [exportOpen, setExportOpen] = useState(false);
  const exportBtnRef = useRef<HTMLButtonElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const filterPanelRef = useRef<HTMLDivElement>(null);
  const filterBtnRef = useRef<HTMLButtonElement>(null);
  const createMenuRef = useRef<HTMLDivElement>(null);
  const sortRef = useRef<HTMLDivElement>(null);
  const sortBtnRef = useRef<HTMLButtonElement>(null);

  const navigate = useNavigate();
  const confirm = useConfirm();
  const [dropdownOpenId, setDropdownOpenId] = useState<string | null>(null);
  const [dropdownRefEl, setDropdownRefEl] = useState<Element | null>(null);
  const [popperEl, setPopperEl] = useState<HTMLDivElement | null>(null);

  // ── Payment panel state ────────────────────────────────────────────────────
  const [paymentPanelOpen, setPaymentPanelOpen] = useState(false);
  const [paymentPanelInvoice, setPaymentPanelInvoice] = useState<Invoice | null>(null);
  const [paymentPanelMode, setPaymentPanelMode] = useState<'partial' | 'full'>('partial');
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [ledgerInvoice, setLedgerInvoice] = useState<Invoice | null>(null);
  const [unpaidConfirmOpen, setUnpaidConfirmOpen] = useState(false);
  const [unpaidConfirmInvoice, setUnpaidConfirmInvoice] = useState<Invoice | null>(null);

  const { styles: popperStyles, attributes: popperAttrs } = usePopper(dropdownRefEl, popperEl, {
    placement: 'bottom-start',
    modifiers: [
      { name: 'offset', options: { offset: [0, 4] } },
      { name: 'preventOverflow', options: { padding: 8 } },
      { name: 'flip', options: { fallbackPlacements: ['top-start'] } },
    ],
  });

  // ── Pagination ──────────────────────────────────────────────────────────────
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  // ── Init ────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const today = new Date();
    const month = today.getMonth();
    const year = today.getFullYear();
    const fy = month >= 3 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
    const list = [
      fy,
      `${parseInt(fy.split('-')[0]) - 1}-${parseInt(fy.split('-')[1]) - 1}`,
      `${parseInt(fy.split('-')[0]) - 2}-${parseInt(fy.split('-')[1]) - 2}`,
    ];
    setAvailableYears(list);
    fetchCustomers();
  }, [fetchCustomers]);

  useEffect(() => {
    if (selectedYear) { loadData(); setSelectedMonth(''); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedYear, activeTab]);

  // Compute linked notes for invoices synchronously from loaded credit/debit notes
  const invoiceNotes = useMemo(() => {
    const map: Record<string, any[]> = {};
    creditNotes.forEach((cn) => {
      if (cn.linkedInvoiceId) {
        if (!map[cn.linkedInvoiceId]) map[cn.linkedInvoiceId] = [];
        map[cn.linkedInvoiceId].push(cn);
      }
    });
    debitNotes.forEach((dn) => {
      if (dn.linkedInvoiceId) {
        if (!map[dn.linkedInvoiceId]) map[dn.linkedInvoiceId] = [];
        map[dn.linkedInvoiceId].push(dn);
      }
    });
    return map;
  }, [creditNotes, debitNotes]);

  // Scroll to and briefly highlight targeted row
  useEffect(() => {
    if (highlightedInvoiceId && !loading) {
      const element = document.getElementById(`row-${highlightedInvoiceId}`);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const timer = setTimeout(() => {
          setHighlightedInvoiceId(null);
        }, 1500);
        return () => clearTimeout(timer);
      }
    }
  }, [highlightedInvoiceId, loading, invoices, creditNotes, debitNotes]);

  const handleNoteChipClick = (note: any) => {
    const targetTab = note.documentType;
    setActiveTab(targetTab);
    setHighlightedInvoiceId(note._id);
  };

  const handleRefInvoiceClick = (linkedInvoiceId: string) => {
    setActiveTab('invoice');
    if (linkedInvoiceId) {
      setHighlightedInvoiceId(linkedInvoiceId);
    }
  };

  // ── Click outside handlers ─────────────────────────────────────────────────
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (filterPanelOpen && filterBtnRef.current && filterPanelRef.current &&
        !filterBtnRef.current.contains(target) &&
        !filterPanelRef.current.contains(target) &&
        !(target as Element).closest('.react-datepicker-popper')) {
        setFilterPanelOpen(false);
      }
      if (sortRef.current && sortBtnRef.current && !sortRef.current.contains(target) && !sortBtnRef.current.contains(target)) {
        setSortOpen(false);
      }
      if (exportRef.current && exportBtnRef.current && !exportRef.current.contains(target) && !exportBtnRef.current.contains(target)) {
        setExportOpen(false);
      }
      if (createMenuRef.current && !createMenuRef.current.contains(target)) {
        setCreateMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [filterPanelOpen, sortOpen, exportOpen, createMenuOpen]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownOpenId && popperEl && !popperEl.contains(e.target as Node)) {
        setDropdownOpenId(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [dropdownOpenId, popperEl]);

  // ── Data loading ────────────────────────────────────────────────────────────
  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'invoice' || activeTab === 'credit_note' || activeTab === 'debit_note') {
        const [invData, cnData, dnData] = await Promise.all([
          invoiceStore.fetchInvoices(selectedYear),
          invoiceStore.fetchCreditNotes(selectedYear),
          invoiceStore.fetchDebitNotes(selectedYear),
        ]);
        setInvoices(invData);
        setCreditNotes(cnData);
        setDebitNotes(dnData);
      } else if (activeTab === 'dc') {
        const data = await dcStore.fetchDCs(selectedYear);
        setDcs(data);
      } else if (activeTab === 'quotation') {
        const data = await quotationStore.fetchQuotations(selectedYear);
        setQuotations(data);
      }
      setCurrentPage(1);
    } catch {
      notify.error(`Failed to load documents`);
    } finally {
      setLoading(false);
    }
  };

  // ── Delete handler ──────────────────────────────────────────────────────────
  const handleDelete = async (id: string, type: TabType) => {
    const typeLabel = TABS.find(t => t.key === type)?.label.replace(/s$/, '') || 'Document';
    await confirm({
      title: `Delete ${typeLabel}`,
      description: 'Are you sure? This action cannot be undone.',
      variant: 'danger',
      confirmLabel: 'Delete',
      onConfirm: async () => {
        try {
          if (type === 'invoice') { await invoiceStore.deleteInvoice(id); setInvoices(inv => inv.filter(i => i._id !== id)); }
          else if (type === 'dc') { await dcStore.deleteDC(id); setDcs(d => d.filter(d => d._id !== id)); }
          else if (type === 'quotation') { await quotationStore.deleteQuotation(id); setQuotations(q => q.filter(q => q._id !== id)); }
          else if (type === 'credit_note') { await invoiceStore.deleteInvoice(id); setCreditNotes(cn => cn.filter(c => c._id !== id)); }
          else if (type === 'debit_note') { await invoiceStore.deleteInvoice(id); setDebitNotes(dn => dn.filter(d => d._id !== id)); }
          notify.success(`${typeLabel} deleted`);
        } catch (error: any) {
          notify.error(error.message || `Failed to delete ${typeLabel.toLowerCase()}`);
          throw error;
        }
      }
    });
  };

  // ── Payment status change — Three-state routing ────────────────────────────
  const handlePaymentStatusChange = async (invoiceId: string, newStatus: string) => {
    if (activeTab !== 'invoice') return;
    setDropdownOpenId(null);

    const inv = invoices.find(i => i._id === invoiceId);
    if (!inv) return;

    if (newStatus === 'Partially Paid') {
      setPaymentPanelInvoice(inv);
      setPaymentPanelMode('partial');
      setPaymentPanelOpen(true);
      return;
    }

    if (newStatus === 'Payment Complete') {
      if (inv.payments && inv.payments.length > 0) {
        setLedgerInvoice(inv);
        setLedgerOpen(true);
      } else {
        setPaymentPanelInvoice(inv);
        setPaymentPanelMode('full');
        setPaymentPanelOpen(true);
      }
      return;
    }

    if (newStatus === 'Unpaid') {
      if (inv.payments && inv.payments.length > 0) {
        setUnpaidConfirmInvoice(inv);
        setUnpaidConfirmOpen(true);
      } else {
        try {
          const token = useAuthStore.getState().token;
          if (!token) return;
          await updatePaymentStatus(inv._id, 'Unpaid', token);
          setInvoices(prev => prev.map(i => i._id === inv._id ? { ...i, paymentStatus: 'Unpaid', payments: [], receivedAmount: 0 } : i));
          notify.success('Payment status updated');
        } catch { notify.error('Failed to update payment status'); }
      }
    }
  };

  const handleUnpaidConfirm = async () => {
    if (!unpaidConfirmInvoice) return;
    try {
      const token = useAuthStore.getState().token;
      if (!token) return;
      await updatePaymentStatus(unpaidConfirmInvoice._id, 'Unpaid', token);
      setInvoices(prev => prev.map(i => i._id === unpaidConfirmInvoice._id ? { ...i, paymentStatus: 'Unpaid', payments: [], receivedAmount: 0 } : i));
      notify.success('All payments cleared');
    } catch { notify.error('Failed to clear payments'); }
    setUnpaidConfirmOpen(false);
    setUnpaidConfirmInvoice(null);
  };

  const handlePaymentSaved = (updatedInvoice: Invoice) => {
    setInvoices(prev => prev.map(i => i._id === updatedInvoice._id ? updatedInvoice : i));
  };

  const handleDownload = (item: any) => {
    if (activeTab === 'invoice') navigate(`/invoice-preview/${item._id}?action=download`);
    else if (activeTab === 'dc') navigate(`/dc-preview/${item._id}?action=download`);
    else if (activeTab === 'quotation') navigate(`/quotation-preview/${item._id}?action=download`);
    else if (activeTab === 'credit_note' || activeTab === 'debit_note') navigate(`/invoice-preview/${item._id}?action=download`);
  };

  // ── Apply filters ───────────────────────────────────────────────────────────
  const handleApplyFilters = () => {
    setFilterCustomer(stagedCustomer);
    setFilterStatus(stagedStatus);
    setFilterFromDate(stagedFromDate);
    setFilterToDate(stagedToDate);
    setCurrentPage(1);
    setFilterPanelOpen(false);
  };

  const handleClearFilters = () => {
    setStagedCustomer(''); setStagedStatus(''); setStagedFromDate(''); setStagedToDate('');
    setFilterCustomer(''); setFilterStatus(''); setFilterFromDate(''); setFilterToDate('');
    setCurrentPage(1);
  };

  const activeFilterCount = [filterCustomer, filterStatus, filterFromDate || filterToDate].filter(Boolean).length;

  // ── Processed items ─────────────────────────────────────────────────────────
  const getProcessedItems = useCallback(() => {
    let items: any[] = [];
    if (activeTab === 'invoice') items = invoices;
    else if (activeTab === 'dc') items = dcs;
    else if (activeTab === 'quotation') items = quotations;
    else if (activeTab === 'credit_note') items = creditNotes;
    else if (activeTab === 'debit_note') items = debitNotes;

    return items
      .filter(item => {
        const docNum = item.invoiceNumber || item.dcNumber || item.quotationNumber || '';
        const docName = item.buyerName || '';
        const matchesSearch = !searchQuery ||
          docNum.toLowerCase().includes(searchQuery.toLowerCase()) ||
          docName.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesMonth = !selectedMonth ||
          new Date(item.date).getMonth().toString() === selectedMonth;
        const matchesCustomer = !filterCustomer ||
          docName.toLowerCase().includes(filterCustomer.toLowerCase());
        const matchesStatus = !filterStatus ||
          (item.paymentStatus === filterStatus);
        const itemDate = new Date(item.date);
        const matchesFrom = !filterFromDate || itemDate >= new Date(filterFromDate);
        const matchesTo = !filterToDate || itemDate <= new Date(filterToDate + 'T23:59:59');
        return matchesSearch && matchesMonth && matchesCustomer && matchesStatus && matchesFrom && matchesTo;
      })
      .sort((a, b) => {
        // Extract leading number from invoice/doc number for numeric sorting
        const extractNum = (item: any) => {
          const num = (item.invoiceNumber || item.dcNumber || item.quotationNumber || '').match(/\d+/);
          return num ? parseInt(num[0], 10) : 0;
        };
        if (sortKey === 'inv-desc') return extractNum(b) - extractNum(a);
        if (sortKey === 'inv-asc') return extractNum(a) - extractNum(b);
        if (sortKey === 'newest') return new Date(b.date).getTime() - new Date(a.date).getTime();
        if (sortKey === 'oldest') return new Date(a.date).getTime() - new Date(b.date).getTime();
        if (sortKey === 'amount-high') return (b.grandTotal || 0) - (a.grandTotal || 0);
        if (sortKey === 'amount-low') return (a.grandTotal || 0) - (b.grandTotal || 0);
        return 0;
      });
  }, [activeTab, invoices, dcs, quotations, creditNotes, debitNotes, searchQuery, selectedMonth, filterCustomer, filterStatus, filterFromDate, filterToDate, sortKey]);

  const sortedItems = getProcessedItems();
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = sortedItems.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(sortedItems.length / itemsPerPage);

  // ── Summary metrics ─────────────────────────────────────────────────────────
  const fmt = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

  const invoiceMetrics = (() => {
    const getInvoiceNetAmt = (i: Invoice) => {
      const notes = invoiceNotes[i._id] || [];
      const cnTotal = notes.filter(n => n.documentType === 'credit_note').reduce((s, n) => s + (n.grandTotal || 0), 0);
      const dnTotal = notes.filter(n => n.documentType === 'debit_note').reduce((s, n) => s + (n.grandTotal || 0), 0);
      return i.grandTotal - cnTotal + dnTotal;
    };

    const getPaymentsTotal = (i: Invoice) => {
      return (i.payments || []).reduce((s: number, p: any) => s + (p.netAmount || 0), 0);
    };

    // Paid Amount = sum of netAmount from fully-paid invoices only
    const paidInvoices = invoices.filter(i => i.paymentStatus === 'Payment Complete');
    const paid = paidInvoices.reduce((s, i) => s + getPaymentsTotal(i), 0);

    // Unpaid Amount = sum of net invoice amounts for invoices with status 'Unpaid' (no payments)
    const unpaidInvoices = invoices.filter(i => i.paymentStatus === 'Unpaid');
    const unpaid = unpaidInvoices.reduce((s, i) => s + Math.max(0, getInvoiceNetAmt(i)), 0);

    // Partially Paid = remaining balance on partially-paid invoices
    const partialInvoices = invoices.filter(i => i.paymentStatus === 'Partially Paid');
    const partialReceived = partialInvoices.reduce((s, i) => s + getPaymentsTotal(i), 0);
    const partialRemaining = partialInvoices.reduce((s, i) => {
      const invoiceNet = getInvoiceNetAmt(i);
      const received = getPaymentsTotal(i);
      return s + Math.max(0, invoiceNet - received);
    }, 0);

    return [
      { label: 'Paid Amount', value: fmt(paid), icon: CheckCircle2, iconBg: 'bg-emerald-50', iconColor: 'text-emerald-600', sub: `${paidInvoices.length} invoices` },
      { label: 'Unpaid Amount', value: fmt(unpaid), icon: XCircle, iconBg: 'bg-rose-50', iconColor: 'text-rose-500', sub: `${unpaidInvoices.length} invoices` },
      { label: 'Partially Paid', value: fmt(partialReceived), icon: Clock, iconBg: 'bg-amber-50', iconColor: 'text-amber-500', sub: `${partialInvoices.length} invoices · ${fmt(partialRemaining)} remaining` },
      { label: 'Total Invoices', value: invoices.length, icon: ReceiptText, iconBg: 'bg-blue-50', iconColor: 'text-blue-600', sub: `FY ${selectedYear}` },
    ];
  })();

  const dcMetrics = [
    { label: 'Total Challans', value: dcs.length, icon: Truck, iconBg: 'bg-amber-50', iconColor: 'text-amber-600', sub: `FY ${selectedYear}` },
    { label: 'This Month', value: dcs.filter(d => new Date(d.date).getMonth() === new Date().getMonth()).length, icon: Calendar, iconBg: 'bg-blue-50', iconColor: 'text-blue-600', sub: new Date().toLocaleString('default', { month: 'long' }) },
  ];

  const quotationMetrics = [
    { label: 'Total Quotations', value: quotations.length, icon: FileSpreadsheet, iconBg: 'bg-emerald-50', iconColor: 'text-emerald-600', sub: `FY ${selectedYear}` },
    { label: 'This Month', value: quotations.filter(q => new Date(q.date).getMonth() === new Date().getMonth()).length, icon: Calendar, iconBg: 'bg-blue-50', iconColor: 'text-blue-600', sub: new Date().toLocaleString('default', { month: 'long' }) },
  ];

  const totalCNValue = creditNotes.reduce((s, i) => s + (i.grandTotal || 0), 0);
  const totalDNValue = debitNotes.reduce((s, i) => s + (i.grandTotal || 0), 0);
  
  let netAdjFormatted = '₹0';
  let netAdjColor = 'text-slate-900';
  let netAdjIconBg = 'bg-slate-50';
  let netAdjIconColor = 'text-slate-600';
  
  if (totalCNValue > totalDNValue) {
    const diff = totalCNValue - totalDNValue;
    netAdjFormatted = `-₹${diff.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    netAdjColor = 'text-rose-600';
    netAdjIconBg = 'bg-rose-50';
    netAdjIconColor = 'text-rose-600';
  } else if (totalDNValue > totalCNValue) {
    const diff = totalDNValue - totalCNValue;
    netAdjFormatted = `₹${diff.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    netAdjColor = 'text-emerald-600';
    netAdjIconBg = 'bg-emerald-50';
    netAdjIconColor = 'text-emerald-600';
  }

  const adjustmentMetrics = [
    { label: 'Total Credit Notes', value: fmt(totalCNValue), icon: ArrowDownLeft, iconBg: 'bg-rose-50', iconColor: 'text-rose-600', sub: `${creditNotes.length} notes · FY ${selectedYear}` },
    { label: 'Total Debit Notes', value: fmt(totalDNValue), icon: ArrowUpRight, iconBg: 'bg-orange-50', iconColor: 'text-orange-600', sub: `${debitNotes.length} notes · FY ${selectedYear}` },
    {
      label: 'Net Adjustment',
      value: netAdjFormatted,
      icon: ReceiptText,
      iconBg: netAdjIconBg,
      iconColor: netAdjIconColor,
      sub: 'credit - debit',
      valueClassName: netAdjColor
    }
  ];

  const currentMetrics = activeTab === 'invoice' ? invoiceMetrics
    : activeTab === 'dc' ? dcMetrics
    : activeTab === 'quotation' ? quotationMetrics
    : adjustmentMetrics;

  // ── Export ──────────────────────────────────────────────────────────────────
  const handleStandardExport = () => {
    const isInvoiceLike = activeTab === 'invoice' || activeTab === 'credit_note' || activeTab === 'debit_note';
    if (!isInvoiceLike) return notify.error('Export supported for invoice-type documents only');
    const docLabel = activeTab === 'credit_note' ? 'Credit Notes' : activeTab === 'debit_note' ? 'Debit Notes' : 'Invoices';
    const exportData = sortedItems.map((invoice: any, index) => {
      const totalTaxable = invoice.items.reduce((s: number, item: any) => s + (item.taxableAmount || 0), 0);
      const isIgst = invoice.taxType === 'igst';
      const totalIgst = invoice.items.reduce((s: number, item: any) => s + (item.igstAmount || 0), 0);
      const totalCgst = invoice.items.reduce((s: number, item: any) => s + (item.cgstAmount || 0), 0);
      const totalSgst = invoice.items.reduce((s: number, item: any) => s + (item.sgstAmount || 0), 0);
      return {
        'S.No': index + 1,
        'Date': new Date(invoice.date).toLocaleDateString('en-IN'),
        'Invoice No': invoice.invoiceNumber,
        'Buyer GST': invoice.buyerGst || '',
        'Buyer Name': invoice.buyerName,
        'Taxable Amount': totalTaxable,
        'IGST': isIgst ? totalIgst : 0,
        'CGST': isIgst ? 0 : totalCgst,
        'SGST': isIgst ? 0 : totalSgst,
        'Grand Total': invoice.grandTotal,
      };
    });
    exportStandardExcel(exportData, docLabel, `${docLabel.replace(' ', '_')}_${selectedYear.replace('-', '_')}.xlsx`);
    notify.success('Exported successfully!');
  };

  const handleGroupedExport = () => {
    const isInvoiceLike = activeTab === 'invoice' || activeTab === 'credit_note' || activeTab === 'debit_note';
    if (!isInvoiceLike) return notify.error('Export supported for invoice-type documents only');
    const docLabel = activeTab === 'credit_note' ? 'Credit_Notes' : activeTab === 'debit_note' ? 'Debit_Notes' : 'Invoices';
    const allItems: any[] = [];
    sortedItems.forEach((invoice: any) => {
      const isIgst = invoice.taxType === 'igst';
      invoice.items.forEach((item: any, itemIndex: number) => {
        allItems.push({
          'Invoice No': invoice.invoiceNumber,
          'Date': new Date(invoice.date).toLocaleDateString('en-IN'),
          'Buyer Name': invoice.buyerName,
          'Buyer GST': invoice.buyerGst || '',
          'S.No': itemIndex + 1,
          'Description': item.description,
          'HSN/SAC Code': item.hsnSacCode || '',
          'Qty': item.quantity,
          'Unit': item.unit,
          'Rate': item.rate,
          'Taxable Amount': item.taxableAmount || 0,
          'IGST %': isIgst ? item.igstPercentage || 0 : 0,
          'IGST Amount': isIgst ? item.igstAmount || 0 : 0,
          'SGST %': isIgst ? 0 : item.sgstPercentage || 0,
          'SGST Amount': isIgst ? 0 : item.sgstAmount || 0,
          'CGST %': isIgst ? 0 : item.cgstPercentage || 0,
          'CGST Amount': isIgst ? 0 : item.cgstAmount || 0,
          'Item Total': (item.taxableAmount || 0) + (item.igstAmount || 0) + (item.sgstAmount || 0) + (item.cgstAmount || 0)
        });
      });
    });
    exportGroupedExcel(allItems, 'HSN Summary', `HSN_Summary_${docLabel}_${selectedYear.replace('-', '_')}.xlsx`);
    notify.success('Exported successfully!');
  };

  const linkTypeMap: Record<TabType, string> = {
    invoice: 'invoice',
    dc: 'dc',
    quotation: 'quotation',
    credit_note: 'invoice',
    debit_note: 'invoice',
  };
  const activeTabMeta = TABS.find(t => t.key === activeTab)!;
  const EmptyIcon = activeTabMeta.icon;
  const currentSortLabel = SORT_OPTIONS.find(s => s.value === sortKey)?.label || 'Newest First';

  return (
    <div className="space-y-4 pb-10">
      {/* ── Page Header ── */}
      <div className="page-header items-center">
        <div>
          <h1 className="page-title">Bill Library</h1>
        </div>

        {/* Create Document Dropdown Match Reference 3 */}
        <div className="relative" ref={createMenuRef}>
          <button
            onClick={() => setCreateMenuOpen(!createMenuOpen)}
            className="btn btn-primary bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-5 py-2.5 rounded-full flex items-center gap-2 font-medium"
          >
            Create a Document
            <ChevronDown size={16} className={`transition-transform duration-200 ${createMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {createMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-slate-100 py-2 z-50">
              <p className="px-4 pt-1 pb-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Documents</p>
              <button
                onClick={() => { navigate('/generate-bills?type=invoice'); setCreateMenuOpen(false); }}
                className="w-full text-left px-4 py-2.5 flex items-center gap-3 hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors"
              >
                <FileText size={18} className="text-slate-500" />
                Invoice
              </button>
              <button
                onClick={() => { navigate('/generate-bills?type=dc'); setCreateMenuOpen(false); }}
                className="w-full text-left px-4 py-2.5 flex items-center gap-3 hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors"
              >
                <Truck size={18} className="text-slate-500" />
                Delivery Challan
              </button>
              <button
                onClick={() => { navigate('/generate-bills?type=quotation'); setCreateMenuOpen(false); }}
                className="w-full text-left px-4 py-2.5 flex items-center gap-3 hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors"
              >
                <FileSpreadsheet size={18} className="text-slate-500" />
                Quotation
              </button>
              <div className="mx-4 my-1.5 border-t border-slate-100" />
              <p className="px-4 pb-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Adjustment Notes</p>
              <button
                onClick={() => { navigate('/generate-bills?type=credit_note'); setCreateMenuOpen(false); }}
                className="w-full text-left px-4 py-2.5 flex items-center gap-3 hover:bg-rose-50 text-sm font-medium text-rose-700 transition-colors"
              >
                <ArrowDownLeft size={18} className="text-rose-500" />
                Credit Note
              </button>
              <button
                onClick={() => { navigate('/generate-bills?type=debit_note'); setCreateMenuOpen(false); }}
                className="w-full text-left px-4 py-2.5 flex items-center gap-3 hover:bg-orange-50 text-sm font-medium text-orange-700 transition-colors"
              >
                <ArrowUpRight size={18} className="text-orange-500" />
                Debit Note
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── FY/Month selectors ── */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">FY</span>
          <CustomSelect
            value={selectedYear}
            options={availableYears.map(y => ({ value: y, label: y }))}
            onChange={setSelectedYear}
            className="w-[130px]"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Month</span>
          <CustomSelect
            value={selectedMonth}
            options={months}
            onChange={v => { setSelectedMonth(v); setCurrentPage(1); }}
            className="w-[140px]"
          />
        </div>
      </div>

      {/* ── Summary Metric Cards ── */}
      {loading ? (
        <div className={`grid gap-3 ${
          activeTab === 'invoice' ? 'grid-cols-2 xl:grid-cols-4' :
          (activeTab === 'credit_note' || activeTab === 'debit_note') ? 'grid-cols-3' :
          'grid-cols-2'
        }`}>
          {Array.from({
            length: activeTab === 'invoice' ? 4 :
                    (activeTab === 'credit_note' || activeTab === 'debit_note') ? 3 :
                    2
          }).map((_, i) => (
            <MetricSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div className={`grid gap-3 ${
          activeTab === 'invoice' ? 'grid-cols-2 xl:grid-cols-4' :
          (activeTab === 'credit_note' || activeTab === 'debit_note') ? 'grid-cols-3' :
          'grid-cols-2'
        }`}>
          {currentMetrics.map(m => (
            <MetricCard key={m.label} {...m} />
          ))}
        </div>
      )}

      {/* ── Main Card ── */}
      <div className="bg-white rounded-[24px] border border-slate-200 shadow-sm overflow-visible">
        {/* Tabs — core + divider + adjustment notes */}
        <div className="flex border-b border-slate-200 overflow-x-auto scrollbar-hide">
          {TABS.filter(t => t.group === 'core').map(({ key, label, icon: Icon, color }) => (
            <button
              key={key}
              onClick={() => { setActiveTab(key); setCurrentPage(1); }}
              className={`flex-1 flex items-center justify-center gap-2 py-3.5 px-5 text-sm font-medium transition-all duration-200 border-b-2 whitespace-nowrap min-w-[140px] ${activeTab === key ? TAB_COLORS[color] : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
          {/* Divider */}
          <div className="flex items-center px-1 border-b-2 border-transparent">
            <div className="w-px h-5 bg-slate-200" />
          </div>
          {TABS.filter(t => t.group === 'adjustment').map(({ key, label, icon: Icon, color }) => (
            <button
              key={key}
              onClick={() => { setActiveTab(key); setCurrentPage(1); }}
              className={`flex items-center justify-center gap-2 py-3.5 px-5 text-sm font-medium transition-all duration-200 border-b-2 whitespace-nowrap min-w-[130px] ${activeTab === key ? TAB_COLORS[color] : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {/* ── Search + Filter + Sort Toolbar ── */}
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-slate-100 bg-white">
          {/* Search */}
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              placeholder="Search bills by number or buyer..."
              autoComplete="off"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-slate-900"
            />
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {/* Active filter tags */}
            {activeFilterCount > 0 && (
              <button onClick={handleClearFilters} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors">
                <X size={11} /> Clear filters ({activeFilterCount})
              </button>
            )}

            {/* Filter button */}
            <div className="relative">
              <button
                ref={filterBtnRef}
                onClick={() => setFilterPanelOpen(o => !o)}
                className={`btn btn-secondary btn-sm gap-1.5 ${filterPanelOpen || activeFilterCount > 0 ? 'border-blue-400 text-blue-600 bg-blue-50' : ''}`}
              >
                <SlidersHorizontal size={13} />
                Filter
                {activeFilterCount > 0 && (
                  <span className="ml-0.5 w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">{activeFilterCount}</span>
                )}
              </button>

              {/* Filter Dropdown Panel */}
              {filterPanelOpen && (
                <div ref={filterPanelRef} className="absolute right-0 top-full mt-2 w-[340px] bg-white rounded-[20px] shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-slate-100 p-5 z-40 flex flex-col gap-4">
                  {/* Customer */}
                  <CustomSelect
                    value={stagedCustomer}
                    options={[
                      { value: '', label: 'All Customers' },
                      ...Array.from(new Set(
                        (activeTab === 'invoice' ? invoices : activeTab === 'dc' ? dcs : quotations)
                          .map((i: any) => i.buyerName).filter(Boolean)
                      )).map(name => ({ value: String(name), label: String(name) }))
                    ]}
                    onChange={setStagedCustomer}
                    buttonClassName="rounded-full py-2.5 pl-4 pr-3 text-sm border-slate-200 text-slate-700"
                  />

                  {/* Status (invoice only) */}
                  {activeTab === 'invoice' && (
                    <CustomSelect
                      value={stagedStatus}
                      options={[
                        { value: '', label: 'All Statuses' },
                        { value: 'Payment Complete', label: 'Payment Complete', colorClass: 'text-emerald-700', bgClass: 'bg-emerald-50' },
                        { value: 'Partially Paid', label: 'Partially Paid', colorClass: 'text-amber-700', bgClass: 'bg-amber-50' },
                        { value: 'Unpaid', label: 'Unpaid', colorClass: 'text-rose-700', bgClass: 'bg-rose-50' },
                      ]}
                      onChange={setStagedStatus}
                      buttonClassName="rounded-full py-2.5 pl-4 pr-3 text-sm border-slate-200 text-slate-700"
                    />
                  )}

                  {/* Date range */}
                  <div className="flex items-center gap-3">
                    <div className="relative flex-1 min-w-0">
                      <CustomDatePicker
                        selected={stagedFromDate ? parseISO(stagedFromDate) : null}
                        onChange={(date) => setStagedFromDate(date ? format(date, 'yyyy-MM-dd') : '')}
                        placeholderText="From"
                      />
                    </div>
                    <div className="relative flex-1 min-w-0">
                      <CustomDatePicker
                        selected={stagedToDate ? parseISO(stagedToDate) : null}
                        onChange={(date) => setStagedToDate(date ? format(date, 'yyyy-MM-dd') : '')}
                        placeholderText="To"
                      />
                    </div>
                  </div>

                  {/* Apply */}
                  <button onClick={handleApplyFilters} className="bg-white border border-blue-200 text-blue-600 hover:bg-blue-50 rounded-full py-2.5 text-sm font-bold transition-colors w-full mt-2 shadow-sm">
                    Apply Filters
                  </button>
                </div>
              )}
            </div>

            {/* Sort dropdown */}
            <div className="relative">
              <button
                ref={sortBtnRef}
                onClick={() => setSortOpen(o => !o)}
                className={`btn btn-secondary btn-sm gap-1.5 ${sortOpen ? 'border-blue-400 text-blue-600 bg-blue-50' : ''}`}
              >
                <ArrowUpDown size={13} />
                {currentSortLabel}
                <ChevronDown size={11} className="opacity-60" />
              </button>
              {sortOpen && (
                <div ref={sortRef} className="dropdown-panel right-0 top-full mt-2 w-52">
                  {SORT_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => { setSortKey(opt.value); setSortOpen(false); setCurrentPage(1); }}
                      className={`dropdown-item !text-xs !py-2 ${sortKey === opt.value ? 'dropdown-item-active font-semibold' : ''}`}
                    >
                      {sortKey === opt.value && <span className="w-1.5 h-1.5 rounded-full bg-blue-600 flex-shrink-0" />}
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Export */}
            {(activeTab === 'invoice' || activeTab === 'credit_note' || activeTab === 'debit_note') && (
              <div className="relative">
                <button
                  ref={exportBtnRef}
                  onClick={() => setExportOpen(o => !o)}
                  disabled={loading || sortedItems.length === 0}
                  className={`btn btn-secondary btn-sm gap-1.5 ${exportOpen ? 'border-blue-400 text-blue-600 bg-blue-50' : ''}`}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export
                  <ChevronDown size={11} className="opacity-60" />
                </button>
                {exportOpen && (
                  <div ref={exportRef} className="dropdown-panel right-0 top-full mt-2 w-56 z-50">
                    <button
                      onClick={() => { handleStandardExport(); setExportOpen(false); }}
                      className="dropdown-item"
                    >
                      Export (Standard)
                    </button>
                    <button
                      onClick={() => { handleGroupedExport(); setExportOpen(false); }}
                      className="dropdown-item"
                    >
                      Export (Grouped by HSN)
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {loading ? (
          <TableSkeleton columns={activeTab === 'dc' ? 4 : activeTab === 'invoice' ? 6 : 5} rows={10} hasTabs={false} />
        ) : currentItems.length > 0 ? (
          <div className="overflow-hidden rounded-b-[24px]">
            <div className="overflow-x-auto custom-scrollbar">
              <table className="saas-table min-w-full">
                <thead>
                  <tr>
                    <th className="pl-6">Number</th>
                    <th>Date</th>
                    <th>Billed To</th>
                    {(activeTab === 'credit_note' || activeTab === 'debit_note') && <th>Ref. Invoice</th>}
                    {activeTab !== 'dc' && <th>Amount</th>}
                    {activeTab === 'invoice' && <th>Payment Status</th>}
                    <th className="text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {currentItems.map((item: any) => {
                    const num = activeTab === 'invoice' || activeTab === 'credit_note' || activeTab === 'debit_note'
                      ? item.invoiceNumber
                      : activeTab === 'dc' ? item.dcNumber : item.quotationNumber;
                    const linkType = linkTypeMap[activeTab];
                    return (
                      <tr 
                        key={item._id} 
                        id={`row-${item._id}`}
                        onClick={() => navigate(`/${linkType}-preview/${item._id}`)} 
                        className={`cursor-pointer hover:bg-slate-50 transition-colors ${
                          highlightedInvoiceId === item._id ? 'row-highlight' : ''
                        }`}
                      >
                        <td data-label="Number" className="md:pl-6">
                          <div className="flex flex-col items-start gap-1">
                            <Link to={`/${linkType}-preview/${item._id}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-blue-600 hover:text-blue-800 hover:underline">
                              {num}
                            </Link>
                            
                            {activeTab === 'invoice' && invoiceNotes[item._id] && invoiceNotes[item._id].map((note) => {
                              const isCredit = note.documentType === 'credit_note';
                              const formattedAmt = (note.grandTotal || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
                              return (
                                <button
                                  key={note._id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleNoteChipClick(note);
                                  }}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                                    isCredit
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/85'
                                      : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100/85'
                                  }`}
                                >
                                  {isCredit ? '↩' : '↗'} {note.invoiceNumber} · ₹{formattedAmt}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td data-label="Date" className="text-slate-500 whitespace-nowrap">
                          {new Date(item.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                        <td data-label="Billed To">
                          <span className="text-slate-700 max-w-[200px] truncate block" title={item.buyerName}>
                            {item.buyerName}
                          </span>
                        </td>
                        {(activeTab === 'credit_note' || activeTab === 'debit_note') && (() => {
                          const linkedInvNumber = item.linkedInvoiceNumber || invoices.find((inv: any) => inv._id === item.linkedInvoiceId)?.invoiceNumber;
                          return (
                            <td data-label="Ref. Invoice">
                              {linkedInvNumber ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRefInvoiceClick(item.linkedInvoiceId);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100 hover:bg-blue-100 transition-colors cursor-pointer"
                                >
                                  🔗 {linkedInvNumber}
                                </button>
                              ) : (
                                <span className="text-slate-400 text-xs italic">—</span>
                              )}
                            </td>
                          );
                        })()}
                        {activeTab !== 'dc' && (
                          <td data-label="Amount" className="font-medium text-slate-700 whitespace-nowrap">
                            <div>₹{(item.grandTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                            {activeTab === 'invoice' && invoiceNotes[item._id] && invoiceNotes[item._id].length > 0 && (() => {
                              const notes = invoiceNotes[item._id];
                              const cnTotal = notes.filter(n => n.documentType === 'credit_note').reduce((s, n) => s + (n.grandTotal || 0), 0);
                              const dnTotal = notes.filter(n => n.documentType === 'debit_note').reduce((s, n) => s + (n.grandTotal || 0), 0);
                              const netAmount = item.grandTotal - cnTotal + dnTotal;
                              const isReduced = netAmount < item.grandTotal;
                              const isIncreased = netAmount > item.grandTotal;
                              
                              if (!isReduced && !isIncreased) return null;
                              
                              return (
                                <div className={`text-xs font-semibold mt-0.5 ${
                                  isReduced ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'
                                }`}>
                                  Net ₹{netAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </div>
                              );
                            })()}
                          </td>
                        )}
                        {activeTab === 'invoice' && (
                          <td data-label="Payment Status">
                            <div className="relative inline-block">
                              <StatusBadge
                                status={item.paymentStatus}
                                showCaret
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDropdownRefEl(e.currentTarget);
                                  setDropdownOpenId(dropdownOpenId === item._id ? null : item._id);
                                }}
                              />
                            </div>
                          </td>
                        )}
                        <td data-label="Actions">
                          {activeTab === 'invoice' ? (
                            <div className="flex items-center justify-center gap-1">
                              {/* Payment Log/Ledger Action */}
                              {item.paymentStatus === 'Payment Complete' && item.payments && item.payments.length > 0 ? (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setLedgerInvoice(item);
                                    setLedgerOpen(true);
                                  }}
                                  className="text-slate-400 hover:text-emerald-600 p-1.5 rounded-md hover:bg-emerald-50 transition-colors flex-shrink-0"
                                  title="View payment ledger"
                                >
                                  <FileText className="w-4 h-4" />
                                </button>
                              ) : (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPaymentPanelInvoice(item);
                                    setPaymentPanelMode(!item.payments || item.payments.length === 0 ? 'full' : 'partial');
                                    setPaymentPanelOpen(true);
                                  }}
                                  className="text-slate-400 hover:text-blue-600 p-1.5 rounded-md hover:bg-blue-50 transition-colors flex-shrink-0"
                                  title={!item.payments || item.payments.length === 0 ? "Add payment" : "View payment log"}
                                >
                                  <FileText className="w-4 h-4" />
                                </button>
                              )}
                              <Link
                                to={`/generate-bills?type=invoice&edit=${item._id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="text-slate-400 hover:text-emerald-600 p-1.5 rounded-md hover:bg-emerald-50 transition-colors"
                                title="Edit"
                              >
                                <Edit className="h-4 w-4" />
                              </Link>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDownload(item);
                                }}
                                className="text-slate-400 hover:text-indigo-600 p-1.5 rounded-md hover:bg-indigo-50 transition-colors"
                                title="Download"
                              >
                                <Download className="h-4 w-4" />
                              </button>
                              
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActionMenuOpenId(actionMenuOpenId === item._id ? null : item._id);
                                  }}
                                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-md hover:bg-slate-100 transition-colors"
                                  title="Actions"
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </button>
                                
                                {actionMenuOpenId === item._id && (
                                  <>
                                    <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setActionMenuOpenId(null); }} />
                                    <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-lg border border-slate-100 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100" onClick={(e) => e.stopPropagation()}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActionMenuOpenId(null);
                                          setSelectedParentInvoice(item);
                                          setSelectedNoteType('credit_note');
                                          setRaiseNoteModalOpen(true);
                                        }}
                                        className="w-full text-left px-4 py-2.5 flex items-center gap-2.5 hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold text-slate-700 transition-colors"
                                      >
                                        <ArrowDownLeft size={14} className="text-rose-500" />
                                        Raise credit note
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActionMenuOpenId(null);
                                          setSelectedParentInvoice(item);
                                          setSelectedNoteType('debit_note');
                                          setRaiseNoteModalOpen(true);
                                        }}
                                        className="w-full text-left px-4 py-2.5 flex items-center gap-2.5 hover:bg-orange-50 hover:text-orange-700 text-xs font-semibold text-slate-700 transition-colors"
                                      >
                                        <ArrowUpRight size={14} className="text-orange-500" />
                                        Raise debit note
                                      </button>
                                      
                                      <div className="border-t border-slate-100 my-1" />
                                      
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActionMenuOpenId(null);
                                          handleDelete(item._id, activeTab);
                                        }}
                                        className="w-full text-left px-4 py-2.5 flex items-center gap-2.5 hover:bg-rose-50 text-rose-600 hover:text-rose-700 text-xs font-semibold transition-colors"
                                      >
                                        <Trash2 size={14} className="text-rose-400" />
                                        Delete
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center gap-1">
                              <Link to={`/generate-bills?type=${activeTab}&edit=${item._id}`} onClick={(e) => e.stopPropagation()} className="text-slate-400 hover:text-emerald-600 p-1.5 rounded-md hover:bg-emerald-50 transition-colors" title="Edit">
                                <Edit className="h-4 w-4" />
                              </Link>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleDownload(item); }}
                                className="text-slate-400 hover:text-indigo-600 p-1.5 rounded-md hover:bg-indigo-50 transition-colors"
                                title="Download"
                              >
                                <Download className="h-4 w-4" />
                              </button>
                              <button type="button" onClick={(e) => { e.stopPropagation(); handleDelete(item._id, activeTab); }} className="text-slate-400 hover:text-rose-600 p-1.5 rounded-md hover:bg-rose-50 transition-colors" title="Delete">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
              <span className="text-xs text-slate-500">
                Showing <span className="font-semibold text-slate-700">{indexOfFirstItem + 1}–{Math.min(indexOfLastItem, sortedItems.length)}</span> of <span className="font-semibold text-slate-700">{sortedItems.length}</span>
              </span>
              <div className="flex items-center gap-1">
                <button onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                  ← Prev
                </button>
                {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                  let pageNum = i + 1;
                  if (totalPages > 7) {
                    if (currentPage <= 4) pageNum = i + 1;
                    else if (currentPage >= totalPages - 3) pageNum = totalPages - 6 + i;
                    else pageNum = currentPage - 3 + i;
                  }
                  return (
                    <button key={pageNum} onClick={() => setCurrentPage(pageNum)}
                      className={`min-w-[32px] py-1.5 text-xs font-medium rounded-lg transition-colors ${currentPage === pageNum ? 'bg-blue-600 text-white' : 'border border-slate-200 bg-white hover:bg-slate-50 text-slate-600'}`}>
                      {pageNum}
                    </button>
                  );
                })}
                <button onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages || totalPages === 0}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                  Next →
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-20 flex flex-col items-center justify-center text-center px-4">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
              <EmptyIcon className="h-7 w-7 text-slate-400" />
            </div>
            <h3 className="text-base font-semibold text-slate-700 mb-1">
              No {activeTab === 'dc' ? 'delivery challans' : activeTab + 's'} found
            </h3>
            <p className="text-sm text-slate-400 mb-5 max-w-xs">
              {searchQuery || activeFilterCount > 0 ? 'No documents match your search or filters.' : `No documents recorded for the selected period.`}
            </p>
            <Link to={`/generate-bills?type=${activeTab}`} className="btn btn-primary">
              <PlusCircle className="w-4 h-4" />
              Create {activeTab === 'dc' ? 'Challan' : activeTab === 'quotation' ? 'Quotation' : 'Invoice'}
            </Link>
          </div>
        )}
      </div>

      {/* ── Payment Status Dropdown (Popper) ── */}
      {dropdownOpenId && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setDropdownOpenId(null)} />
          <div
            ref={setPopperEl}
            style={popperStyles.popper}
            {...popperAttrs.popper}
            className="dropdown-panel w-52"
          >
            {(['Payment Complete', 'Partially Paid', 'Unpaid'] as string[]).map(status => (
              <button
                key={status}
                onClick={() => handlePaymentStatusChange(dropdownOpenId, status)}
                className="dropdown-item"
              >
                {status === 'Payment Complete' && <FileCheck className="h-4 w-4 text-emerald-500" />}
                {status === 'Partially Paid' && <Clock className="h-4 w-4 text-amber-500" />}
                {status === 'Unpaid' && <AlertTriangle className="h-4 w-4 text-rose-500" />}
                {status}
              </button>
            ))}
          </div>
        </>
      )}

      {/* Raise Credit/Debit Note Modal */}
      <RaiseNoteModal
        isOpen={raiseNoteModalOpen}
        onClose={() => {
          setRaiseNoteModalOpen(false);
          setSelectedParentInvoice(null);
        }}
        noteType={selectedNoteType}
        parentInvoice={selectedParentInvoice}
      />

      {/* Payment Log Panel (slide-in) */}
      <PaymentLogPanel
        isOpen={paymentPanelOpen}
        onClose={() => { setPaymentPanelOpen(false); setPaymentPanelInvoice(null); }}
        invoice={paymentPanelInvoice}
        mode={paymentPanelMode}
        onSaved={handlePaymentSaved}
      />

      {/* Payment Ledger Panel (slide-in, read-only) */}
      <PaymentLedgerPanel
        isOpen={ledgerOpen}
        onClose={() => { setLedgerOpen(false); setLedgerInvoice(null); }}
        invoice={ledgerInvoice}
      />

      {/* Unpaid Confirmation Dialog */}
      {unpaidConfirmOpen && unpaidConfirmInvoice && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => { setUnpaidConfirmOpen(false); setUnpaidConfirmInvoice(null); }} />
          <div className="relative bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md mx-4 animate-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Clear all payment records?</h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              This will permanently delete all <strong>{unpaidConfirmInvoice.payments?.length || 0}</strong> payment entries recorded for this invoice.
              The invoice will be marked as Unpaid and revenue will be adjusted accordingly.
              <br /><br />
              <span className="text-rose-600 font-semibold">This cannot be undone.</span>
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => { setUnpaidConfirmOpen(false); setUnpaidConfirmInvoice(null); }}
                className="px-5 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUnpaidConfirm}
                className="px-5 py-2.5 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-sm"
              >
                Yes, clear payments
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default BillLibrary;
