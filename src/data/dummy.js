export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  USER: 'USER',
};

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer'];

export const PAYMENT_STATUS = {
  PAID: 'PAID',
  PARTIAL: 'PARTIAL',
  UNPAID: 'UNPAID',
};

export const organization = {
  id: 1,
  name: 'Natya Billing & Academy',
  tagline: 'Official Payment & Fee Receipt',
  address: '42 MG Road, Bengaluru - 560001',
  phone: '+91 98765 43210',
  logoText: '₹',
};

export const initialUsers = [
  {
    id: 1,
    organizationId: 1,
    name: 'Ravi Kumar',
    mobile: '9000000001',
    role: ROLES.SUPER_ADMIN,
    blocked: false,
  },
  {
    id: 2,
    organizationId: 1,
    name: 'Priya Sharma',
    mobile: '9000000002',
    role: ROLES.ADMIN,
    blocked: false,
  },
  {
    id: 3,
    organizationId: 1,
    name: 'Arun Raj',
    mobile: '9000000003',
    role: ROLES.USER,
    blocked: false,
  },
  {
    id: 4,
    organizationId: 1,
    name: 'Meena Devi',
    mobile: '9000000004',
    role: ROLES.USER,
    blocked: false,
  },
  {
    id: 5,
    organizationId: 1,
    name: 'Karthik S',
    mobile: '9000000005',
    role: ROLES.USER,
    blocked: true,
  },
];

export const initialFees = [
  {
    id: 1,
    organizationId: 1,
    name: 'Standard Fee',
    amount: 1500,
    active: true,
  },
  { id: 2, organizationId: 1, name: 'Premium Fee', amount: 3000, active: true },
  { id: 3, organizationId: 1, name: 'Basic Fee', amount: 800, active: false },
];

export const initialCustomers = [
  { id: 1, organizationId: 1, name: 'Suresh Babu', mobile: '9876500001' },
  { id: 2, organizationId: 1, name: 'Lakshmi Nair', mobile: '9876500002' },
  { id: 3, organizationId: 1, name: 'Vikram Singh', mobile: '9876500003' },
  { id: 4, organizationId: 1, name: 'Ananya Rao', mobile: '9876500004' },
];

const todayIso = (hour = 10, minute = 30) => {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

const yesterdayIso = (hour = 15, minute = 15) => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

export const initialBills = [
  {
    id: 1,
    billNumber: 'BILL-1001',
    organizationId: 1,
    customerId: 1,
    customerName: 'Suresh Babu',
    customerMobile: '9876500001',
    feeId: 1,
    feeName: 'Standard Fee',
    totalAmount: 1500,
    paidAmount: 1000,
    balance: 500,
    status: PAYMENT_STATUS.PARTIAL,
    createdBy: 3,
    createdAt: todayIso(9, 45),
  },
  {
    id: 2,
    billNumber: 'BILL-1002',
    organizationId: 1,
    customerId: 2,
    customerName: 'Lakshmi Nair',
    customerMobile: '9876500002',
    feeId: 2,
    feeName: 'Premium Fee',
    totalAmount: 3000,
    paidAmount: 3000,
    balance: 0,
    status: PAYMENT_STATUS.PAID,
    createdBy: 3,
    createdAt: yesterdayIso(11, 0),
  },
  {
    id: 3,
    billNumber: 'BILL-1003',
    organizationId: 1,
    customerId: 3,
    customerName: 'Vikram Singh',
    customerMobile: '9876500003',
    feeId: 2,
    feeName: 'Premium Fee',
    totalAmount: 3000,
    paidAmount: 1500,
    balance: 1500,
    status: PAYMENT_STATUS.PARTIAL,
    createdBy: 4,
    createdAt: yesterdayIso(16, 20),
  },
  {
    id: 4,
    billNumber: 'BILL-1004',
    organizationId: 1,
    customerId: 4,
    customerName: 'Ananya Rao',
    customerMobile: '9876500004',
    feeId: 1,
    feeName: 'Standard Fee',
    totalAmount: 1500,
    paidAmount: 0,
    balance: 1500,
    status: PAYMENT_STATUS.UNPAID,
    createdBy: 3,
    createdAt: todayIso(11, 10),
  },
];

export const initialBillItems = [
  { id: 1, billId: 1, feeId: 1, feeName: 'Standard Fee', amount: 1500 },
  { id: 2, billId: 2, feeId: 2, feeName: 'Premium Fee', amount: 3000 },
  { id: 3, billId: 3, feeId: 2, feeName: 'Premium Fee', amount: 3000 },
  { id: 4, billId: 4, feeId: 1, feeName: 'Standard Fee', amount: 1500 },
];

export const initialPayments = [
  {
    id: 1,
    billId: 1,
    billNumber: 'BILL-1001',
    organizationId: 1,
    amount: 1000,
    paymentMethod: 'UPI',
    paidAt: todayIso(9, 45),
    recordedBy: 3,
  },
  {
    id: 2,
    billId: 2,
    billNumber: 'BILL-1002',
    organizationId: 1,
    amount: 1500,
    paymentMethod: 'Cash',
    paidAt: yesterdayIso(11, 0),
    recordedBy: 3,
  },
  {
    id: 3,
    billId: 2,
    billNumber: 'BILL-1002',
    organizationId: 1,
    amount: 1500,
    paymentMethod: 'UPI',
    paidAt: todayIso(10, 15),
    recordedBy: 3,
  },
  {
    id: 4,
    billId: 3,
    billNumber: 'BILL-1003',
    organizationId: 1,
    amount: 1500,
    paymentMethod: 'Card',
    paidAt: yesterdayIso(16, 20),
    recordedBy: 4,
  },
];

export const initialReceipts = [
  {
    id: 1,
    receiptNumber: 'RCP-2001',
    paymentId: 1,
    billId: 1,
    billNumber: 'BILL-1001',
    organizationId: 1,
    customerName: 'Suresh Babu',
    customerMobile: '9876500001',
    feeName: 'Standard Fee',
    totalFee: 1500,
    amountPaid: 1000,
    cumulativePaid: 1000,
    balanceDue: 500,
    paymentStatus: PAYMENT_STATUS.PARTIAL,
    paymentDate: todayIso(9, 45),
    paymentMethod: 'UPI',
  },
  {
    id: 2,
    receiptNumber: 'RCP-2002',
    paymentId: 2,
    billId: 2,
    billNumber: 'BILL-1002',
    organizationId: 1,
    customerName: 'Lakshmi Nair',
    customerMobile: '9876500002',
    feeName: 'Premium Fee',
    totalFee: 3000,
    amountPaid: 1500,
    cumulativePaid: 1500,
    balanceDue: 1500,
    paymentStatus: PAYMENT_STATUS.PARTIAL,
    paymentDate: yesterdayIso(11, 0),
    paymentMethod: 'Cash',
  },
  {
    id: 3,
    receiptNumber: 'RCP-2003',
    paymentId: 3,
    billId: 2,
    billNumber: 'BILL-1002',
    organizationId: 1,
    customerName: 'Lakshmi Nair',
    customerMobile: '9876500002',
    feeName: 'Premium Fee',
    totalFee: 3000,
    amountPaid: 1500,
    cumulativePaid: 3000,
    balanceDue: 0,
    paymentStatus: PAYMENT_STATUS.PAID,
    paymentDate: todayIso(10, 15),
    paymentMethod: 'UPI',
  },
  {
    id: 4,
    receiptNumber: 'RCP-2004',
    paymentId: 4,
    billId: 3,
    billNumber: 'BILL-1003',
    organizationId: 1,
    customerName: 'Vikram Singh',
    customerMobile: '9876500003',
    feeName: 'Premium Fee',
    totalFee: 3000,
    amountPaid: 1500,
    cumulativePaid: 1500,
    balanceDue: 1500,
    paymentStatus: PAYMENT_STATUS.PARTIAL,
    paymentDate: yesterdayIso(16, 20),
    paymentMethod: 'Card',
  },
];
