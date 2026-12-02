import React, { createContext, useContext, useMemo, useState } from 'react';
import { organization as emptyOrganization, ROLES } from '../data/dummy';
import { api, setSessionToken } from '../api';
import { fromPaise, round2, toPaise } from '../utils/money';
import { can, canBlockTarget } from '../utils/permissions';

const AppContext = createContext(null);

const isSameLocalDate = (isoA, dateB) => {
  const a = new Date(isoA);
  if (Number.isNaN(a.getTime())) {
    return false;
  }
  return (
    a.getFullYear() === dateB.getFullYear() &&
    a.getMonth() === dateB.getMonth() &&
    a.getDate() === dateB.getDate()
  );
};

export const AppProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [organization, setOrganization] = useState(emptyOrganization);
  const [users, setUsers] = useState([]);
  const [fees, setFees] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [bills, setBills] = useState([]);
  const [billItems, setBillItems] = useState([]);
  const [payments, setPayments] = useState([]);
  const [receipts, setReceipts] = useState([]);

  const orgBills = useMemo(() => {
    if (!currentUser) {
      return [];
    }
    return bills.filter(b => b.organizationId === currentUser.organizationId);
  }, [bills, currentUser]);

  const orgPayments = useMemo(() => {
    if (!currentUser) {
      return [];
    }
    return payments.filter(
      p => p.organizationId === currentUser.organizationId,
    );
  }, [payments, currentUser]);

  const orgReceipts = useMemo(() => {
    if (!currentUser) {
      return [];
    }
    return receipts.filter(
      r => r.organizationId === currentUser.organizationId,
    );
  }, [receipts, currentUser]);

  const orgCustomers = useMemo(() => {
    if (!currentUser) {
      return [];
    }
    return customers.filter(
      c => c.organizationId === currentUser.organizationId,
    );
  }, [customers, currentUser]);

  const dashboardStats = useMemo(() => {
    const now = new Date();
    const todayCollectionPaise = orgPayments.reduce(
      (sum, p) =>
        isSameLocalDate(p.paidAt, now) ? sum + toPaise(p.amount) : sum,
      0,
    );
    const pendingPayments = orgBills.filter(b => toPaise(b.balance) > 0).length;
    const outstandingBalancePaise = orgBills.reduce(
      (sum, b) => sum + Math.max(0, toPaise(b.balance)),
      0,
    );

    return {
      totalBills: orgBills.length,
      todayCollection: fromPaise(todayCollectionPaise),
      pendingPayments,
      outstandingBalance: fromPaise(outstandingBalancePaise),
    };
  }, [orgBills, orgPayments]);

  const requestLoginOtp = async mobile => {
    try {
      return await api('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ mobile }),
      });
    } catch (error) {
      console.warn(`[Login] OTP request failed: ${error.message}`);
      return { ok: false, message: error.message };
    }
  };

  const login = async (mobile, code) => {
    try {
      const result = await api('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ mobile, code }),
      });
      setSessionToken(result.token);
      setCurrentUser({
        ...result.user,
        organizationId: result.user.organization_id,
        accessToken: result.token,
      });
      const data = await api('/bootstrap');
      setOrganization({
        ...data.organization,
        logoText: data.organization.logo_text,
      });
      setUsers(data.users);
      setFees(data.fees.map(fee => ({ ...fee, active: Boolean(fee.active) })));
      setCustomers(data.customers);
      setBills(data.bills);
      setBillItems(data.billItems);
      setPayments(data.payments);
      setReceipts(data.receipts);
      return { ok: true, user: result.user };
    } catch (error) {
      setSessionToken(null);
      setCurrentUser(null);
      console.warn(`[Login] Login/bootstrap failed: ${error.message}`);
      return { ok: false, message: error.message };
    }
  };

  const logout = () => {
    setSessionToken(null);
    setCurrentUser(null);
    setUsers([]);
    setFees([]);
    setCustomers([]);
    setBills([]);
    setBillItems([]);
    setPayments([]);
    setReceipts([]);
  };

  const toggleBlockUser = async targetId => {
    if (!currentUser || !can(currentUser.role, 'blockUsers')) {
      return { ok: false, message: 'Permission denied' };
    }
    const target = users.find(
      u => u.id === targetId && u.organizationId === currentUser.organizationId,
    );
    if (!target) {
      return { ok: false, message: 'User not found' };
    }
    if (!canBlockTarget(currentUser.role, target.role)) {
      return {
        ok: false,
        message: 'You are not allowed to block/unblock this user role',
      };
    }
    try {
      const result = await api(`/users/${targetId}/blocked`, {
        method: 'PATCH',
        authToken: currentUser.accessToken,
        body: JSON.stringify({ blocked: !target.blocked }),
      });
      setUsers(prev =>
        prev.map(u =>
          u.id === targetId ? { ...u, blocked: result.blocked } : u,
        ),
      );
      return { ok: true, blocked: result.blocked };
    } catch (error) {
      return { ok: false, message: error.message };
    }
  };

  const createUser = async ({ name, mobile, role }) => {
    if (!currentUser || !can(currentUser.role, 'createUsers')) {
      return { ok: false, message: 'Permission denied' };
    }
    if (!name.trim() || !/^\d{10}$/.test(mobile.trim())) {
      return {
        ok: false,
        message: 'Enter a valid name and 10-digit mobile number',
      };
    }
    if (role !== ROLES.ADMIN && role !== ROLES.USER) {
      return { ok: false, message: 'Only Admin or User roles can be created' };
    }
    try {
      const result = await api('/users', {
        method: 'POST',
        authToken: currentUser.accessToken,
        body: JSON.stringify({
          name: name.trim(),
          mobile: mobile.trim(),
          role,
        }),
      });
      setUsers(prev => [...prev, result.user]);
      return { ok: true, user: result.user };
    } catch (error) {
      return { ok: false, message: error.message };
    }
  };

  const saveFee = async ({ id, name, amount }) => {
    if (!currentUser || !can(currentUser.role, 'manageFees')) {
      return { ok: false, message: 'Permission denied' };
    }
    const amt = round2(amount);
    if (!name.trim() || toPaise(amt) <= 0) {
      return { ok: false, message: 'Enter a valid fee name and amount' };
    }
    try {
      const result = await api('/fees', {
        method: 'POST',
        authToken: currentUser.accessToken,
        body: JSON.stringify({ id, name: name.trim(), amount: amt }),
      });
      const savedFee = { ...result.fee, active: Boolean(result.fee.active) };
      setFees(prev =>
        id ? prev.map(f => (f.id === id ? savedFee : f)) : [...prev, savedFee],
      );
      return { ok: true, fee: savedFee };
    } catch (error) {
      return { ok: false, message: error.message };
    }
  };

  const toggleFeeActive = async (feeId, active) => {
    if (!currentUser || !can(currentUser.role, 'manageFees')) {
      return { ok: false, message: 'Permission denied' };
    }
    const fee = fees.find(item => item.id === feeId);
    if (!fee) return { ok: false, message: 'Fee structure not found' };
    try {
      const result = await api(`/fees/${feeId}/active`, {
        method: 'PATCH',
        authToken: currentUser.accessToken,
        body: JSON.stringify({
          active: typeof active === 'boolean' ? active : !fee.active,
        }),
      });
      const savedFee = { ...result.fee, active: Boolean(result.fee.active) };
      setFees(prev => prev.map(item => (item.id === feeId ? savedFee : item)));
      return { ok: true };
    } catch (error) {
      return { ok: false, message: error.message };
    }
  };

  const createBill = async ({
    customerName,
    customerMobile,
    feeId,
    initialPaid,
    paymentMethod,
  }) => {
    if (!currentUser || !can(currentUser.role, 'createBills')) {
      return { ok: false, message: 'Only authorized users can create bills' };
    }
    try {
      const result = await api('/bills', {
        method: 'POST',
        authToken: currentUser.accessToken,
        body: JSON.stringify({
          customerName,
          customerMobile,
          feeId,
          initialPaid,
          paymentMethod,
        }),
      });
      setBills(prev => [result.bill, ...prev]);
      setCustomers(prev => {
        const existing = prev.find(
          customer => customer.mobile === result.bill.customerMobile,
        );
        return existing
          ? prev.map(customer =>
              customer.id === result.bill.customerId
                ? { ...customer, name: result.bill.customerName }
                : customer,
            )
          : [
              ...prev,
              {
                id: result.bill.customerId,
                organizationId: result.bill.organizationId,
                name: result.bill.customerName,
                mobile: result.bill.customerMobile,
              },
            ];
      });
      if (result.payment) setPayments(prev => [result.payment, ...prev]);
      if (result.receipt) setReceipts(prev => [result.receipt, ...prev]);
      return { ok: true, ...result };
    } catch (error) {
      return { ok: false, message: error.message };
    }
  };

  const addPayment = async ({ billId, amount, paymentMethod }) => {
    if (!currentUser || !can(currentUser.role, 'recordPayments')) {
      return {
        ok: false,
        message: 'Only authorized users can record payments',
      };
    }
    const bill = bills.find(
      item =>
        item.id === billId &&
        item.organizationId === currentUser.organizationId,
    );
    if (!bill) return { ok: false, message: 'Bill not found' };
    if (toPaise(amount) <= 0)
      return { ok: false, message: 'Enter a payment amount greater than zero' };
    if (toPaise(amount) > toPaise(bill.balance))
      return {
        ok: false,
        message: 'Payment amount cannot exceed remaining balance',
      };
    try {
      const result = await api('/payments', {
        method: 'POST',
        authToken: currentUser.accessToken,
        body: JSON.stringify({ billId, amount: round2(amount), paymentMethod }),
      });
      setBills(prev =>
        prev.map(item => (item.id === billId ? result.bill : item)),
      );
      setPayments(prev => [result.payment, ...prev]);
      setReceipts(prev => [result.receipt, ...prev]);
      return { ok: true, ...result };
    } catch (error) {
      return { ok: false, message: error.message };
    }
  };

  return (
    <AppContext.Provider
      value={{
        organization,
        currentUser,
        users,
        setUsers,
        fees,
        setFees,
        customers: orgCustomers,
        bills: orgBills,
        billItems,
        payments: orgPayments,
        receipts: orgReceipts,
        dashboardStats,
        login,
        requestLoginOtp,
        logout,
        toggleBlockUser,
        createUser,
        saveFee,
        toggleFeeActive,
        createBill,
        addPayment,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
