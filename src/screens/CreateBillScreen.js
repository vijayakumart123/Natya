import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { PAYMENT_METHODS } from '../data/dummy';
import { formatINR, round2, subtractMoney, toPaise } from '../utils/money';
import { can } from '../utils/permissions';
import Share from 'react-native-share';
import RNFS from 'react-native-fs';
import { API_URL } from '../api';
import { COLORS } from '../theme/colors';

export default function CreateBillScreen({ navigation, route }) {
  const { currentUser, fees, customers, createBill } = useApp();
  const initialCustomer = route?.params?.customer || null;

  const activeFees = useMemo(() => fees.filter(f => f.active), [fees]);

  const [customerName, setCustomerName] = useState(initialCustomer?.name || '');
  const [customerMobile, setCustomerMobile] = useState(
    initialCustomer?.mobile || '',
  );
  const [selectedFeeId, setSelectedFeeId] = useState(activeFees[0]?.id || null);
  const [initialPaid, setInitialPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [mobilePrompt, setMobilePrompt] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const matchingCustomers = useMemo(() => {
    const q = customerMobile.trim() || customerName.trim().toLowerCase();
    if (!q || initialCustomer) {
      return [];
    }
    return customers
      .filter(
        c =>
          c.mobile.includes(q) ||
          c.name.toLowerCase().includes(q.toLowerCase()),
      )
      .slice(0, 3);
  }, [customerMobile, customerName, customers, initialCustomer]);

  if (!can(currentUser.role, 'createBills')) {
    return (
      <View style={styles.center}>
        <Text style={styles.denied}>
          Only authorized User accounts can create bills.
        </Text>
      </View>
    );
  }

  const selectedFee = activeFees.find(f => f.id === selectedFeeId) || null;
  const totalFee = selectedFee ? selectedFee.amount : 0;
  const parsedPaid = initialPaid.trim() === '' ? 0 : round2(initialPaid);
  const clampedPaid = Math.max(0, parsedPaid);
  const balance = subtractMoney(totalFee, clampedPaid);

  const pickCustomer = c => {
    setCustomerName(c.name);
    setCustomerMobile(c.mobile);
  };

  const onSubmit = async () => {
    if (submitting) return;
    if (!/^\d{10}$/.test(customerMobile.trim()))
      return Alert.alert(
        'Mobile number required',
        'Enter the customer mobile number to generate and send the bill.',
      );
    setSubmitting(true);
    setMobilePrompt(false);
    let res;
    let whatsappOpened = false;
    try {
      res = await createBill({
        customerName,
        customerMobile: customerMobile.trim(),
        feeId: selectedFeeId,
        initialPaid: initialPaid.trim() === '' ? 0 : initialPaid,
        paymentMethod,
      });
    } catch (error) {
      setSubmitting(false);
      return Alert.alert('Cannot create bill', error.message || 'Please try again.');
    }
    if (!res.ok) {
      setSubmitting(false);
      return Alert.alert('Cannot create bill', res.message);
    }
    try {
      const path = `${RNFS.CachesDirectoryPath}/${String(
        res.bill.billNumber,
      ).replace(/[^a-zA-Z0-9_-]/g, '_')}-${Date.now()}.pdf`;
      const download = await RNFS.downloadFile({
        fromUrl: `${API_URL}/bills/${res.bill.id}/pdf`,
        toFile: path,
        headers: { Authorization: `Bearer ${currentUser.accessToken}` },
      }).promise;
      if (download.statusCode < 200 || download.statusCode >= 300) {
        let detail = '';
        try {
          detail = await RNFS.readFile(path, 'utf8');
        } catch {}
        throw new Error(
          detail || `Could not download bill PDF (${download.statusCode}).`,
        );
      }
      const shareResult = await Share.shareSingle({
        social: Share.Social.WHATSAPP,
        url: `file://${path}`,
        type: 'application/pdf',
        filename: `${res.bill.billNumber}.pdf`,
        message: `Bill ${res.bill.billNumber} for ${customerMobile}`,
        whatsAppNumber: `91${customerMobile.replace(/\D/g, '')}`,
      });
      whatsappOpened = shareResult?.success !== false;
    } catch (error) {
      Alert.alert(
        'Bill generated',
        `Bill ${res.bill.billNumber} created. PDF sharing could not be opened: ${error.message}`,
      );
    } finally {
      setSubmitting(false);
    }
    if (!whatsappOpened) return;
    if (res.receipt) {
      navigation.replace('Receipt', { receiptId: res.receipt.id });
    } else {
      navigation.replace('BillDetail', { billId: res.bill.id });
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Customer Details</Text>
        <View style={styles.card}>
          <TextInput
            style={styles.input}
            placeholder="Customer Name"
            placeholderTextColor="#9CA3AF"
            value={customerName}
            onChangeText={setCustomerName}
          />
          <TextInput
            style={[styles.input, styles.lastInput]}
            placeholder="Customer Mobile (10 digits)"
            placeholderTextColor="#9CA3AF"
            keyboardType="phone-pad"
            maxLength={10}
            value={customerMobile}
            onChangeText={setCustomerMobile}
          />
          {matchingCustomers.length > 0 && (
            <View style={styles.suggestions}>
              <Text style={styles.suggestLabel}>Existing Customers:</Text>
              {matchingCustomers.map(c => (
                <TouchableOpacity
                  key={c.id}
                  style={styles.suggestItem}
                  onPress={() => pickCustomer(c)}
                >
                  <Text style={styles.suggestName}>{c.name}</Text>
                  <Text style={styles.suggestMobile}>{c.mobile}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <Text style={styles.sectionTitle}>Select Fee Structure</Text>
        {activeFees.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.emptyText}>
              No active fee structures available. Ask Super Admin to activate
              one.
            </Text>
          </View>
        ) : (
          <View style={styles.feeGrid}>
            {activeFees.map(fee => {
              const selected = fee.id === selectedFeeId;
              return (
                <TouchableOpacity
                  key={fee.id}
                  style={[styles.feeCard, selected && styles.feeCardActive]}
                  onPress={() => setSelectedFeeId(fee.id)}
                >
                  <Text
                    style={[styles.feeName, selected && styles.feeTextActive]}
                  >
                    {fee.name}
                  </Text>
                  <Text
                    style={[
                      styles.feeAmount,
                      selected && styles.feeAmountActive,
                    ]}
                  >
                    {formatINR(fee.amount)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <Text style={styles.sectionTitle}>Initial Payment</Text>
        <View style={styles.card}>
          <View style={styles.quickRow}>
            <TouchableOpacity
              style={styles.quickBtn}
              onPress={() => setInitialPaid(String(totalFee))}
            >
              <Text style={styles.quickBtnText}>
                Full ({formatINR(totalFee)})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickBtn}
              onPress={() => setInitialPaid(String(round2(totalFee / 2)))}
            >
              <Text style={styles.quickBtnText}>Half</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickBtn}
              onPress={() => setInitialPaid('0')}
            >
              <Text style={styles.quickBtnText}>₹0 (Unpaid)</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={styles.input}
            placeholder="Initial Payment Amount (₹)"
            placeholderTextColor="#9CA3AF"
            keyboardType="decimal-pad"
            value={initialPaid}
            onChangeText={setInitialPaid}
          />

          <Text style={styles.methodLabel}>Payment Method</Text>
          <View style={styles.methodRow}>
            {PAYMENT_METHODS.map(method => {
              const active = paymentMethod === method;
              return (
                <TouchableOpacity
                  key={method}
                  style={[styles.methodChip, active && styles.methodChipActive]}
                  onPress={() => setPaymentMethod(method)}
                >
                  <Text
                    style={[
                      styles.methodText,
                      active && styles.methodTextActive,
                    ]}
                  >
                    {method}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total Fee</Text>
            <Text style={styles.summaryValue}>{formatINR(totalFee)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Amount Paid</Text>
            <Text style={[styles.summaryValue, styles.paidColor]}>
              {formatINR(clampedPaid)}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={styles.balanceLabel}>Balance Due</Text>
            <Text
              style={[
                styles.balanceValue,
                toPaise(balance) < 0 ? styles.errorColor : styles.dueColor,
              ]}
            >
              {formatINR(balance)}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.submitBtn}
          onPress={() => setMobilePrompt(true)}
        >
          <Text style={styles.submitText}>Create Bill & Generate Receipt</Text>
        </TouchableOpacity>
      </ScrollView>
      <Modal
        visible={mobilePrompt}
        transparent
        animationType="fade"
        onRequestClose={() => setMobilePrompt(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalKeyboardAvoid}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalShade}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Customer WhatsApp number</Text>
              <Text style={styles.modalHint}>
                Enter the customer mobile number to generate and send the PDF
                bill.
              </Text>
              <TextInput
                style={styles.input}
                placeholder="10-digit mobile number"
                keyboardType="phone-pad"
                maxLength={10}
                value={customerMobile}
                onChangeText={setCustomerMobile}
              />
              <View style={styles.modalActions}>
                <TouchableOpacity onPress={() => setMobilePrompt(false)}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmBtn, submitting && styles.disabledBtn]}
                  onPress={onSubmit}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFF8E9" />
                  ) : (
                    <Text style={styles.confirmText}>Generate bill</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ivory },
  disabledBtn: { opacity: 0.6 },
  content: { padding: 16, paddingBottom: 40 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  denied: { color: '#DC2626', fontSize: 15, textAlign: 'center' },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
    marginTop: 8,
    marginBottom: 8,
  },
  card: {
    backgroundColor: '#FFF8E9',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    elevation: 1,
  },
  input: {
    borderWidth: 1,
    borderColor: '#C6A15B',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#FAFAFA',
  },
  lastInput: { marginBottom: 0 },
  suggestions: { marginTop: 10 },
  suggestLabel: { fontSize: 12, color: '#6B7280', marginBottom: 6 },
  suggestItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: '#F4E8D0',
    borderRadius: 8,
    marginBottom: 6,
  },
  suggestName: { fontWeight: '600', color: '#701C32' },
  suggestMobile: { color: '#4B5563' },
  emptyText: { color: '#6B7280', fontSize: 14 },
  feeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  feeCard: {
    width: '48%',
    backgroundColor: '#FFF8E9',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#C6A15B',
    elevation: 1,
  },
  feeCardActive: {
    borderColor: '#701C32',
    backgroundColor: '#F4E8D0',
  },
  feeName: { fontSize: 14, fontWeight: '600', color: '#111827' },
  feeTextActive: { color: '#701C32' },
  feeAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginTop: 6,
  },
  feeAmountActive: { color: '#701C32' },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  quickBtn: {
    backgroundColor: '#F4E8D0',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  quickBtnText: { color: '#701C32', fontSize: 12, fontWeight: '600' },
  methodLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginTop: 4,
    marginBottom: 8,
  },
  methodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  methodChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F4E8D0',
  },
  methodChipActive: { backgroundColor: '#701C32' },
  methodText: { color: '#374151', fontSize: 13, fontWeight: '600' },
  methodTextActive: { color: '#FFF8E9' },
  summaryCard: {
    backgroundColor: '#FFF8E9',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    elevation: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: { color: '#6B7280', fontSize: 14 },
  summaryValue: { fontWeight: '700', fontSize: 15, color: '#111827' },
  paidColor: { color: '#059669' },
  divider: { height: 1, backgroundColor: '#C6A15B', marginVertical: 8 },
  balanceLabel: { fontSize: 15, fontWeight: '700', color: '#111827' },
  balanceValue: { fontSize: 18, fontWeight: '700' },
  dueColor: { color: '#D97706' },
  errorColor: { color: '#DC2626' },
  submitBtn: {
    backgroundColor: '#701C32',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 2,
  },
  submitText: { color: '#FFF8E9', fontSize: 16, fontWeight: '700' },
  modalShade: {
    flex: 1,
    backgroundColor: 'rgba(17,24,39,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  modalKeyboardAvoid: { flex: 1 },
  modalCard: { backgroundColor: '#FFF8E9', padding: 20, borderRadius: 16 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  modalHint: { color: '#6B7280', marginVertical: 10, lineHeight: 19 },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 20,
  },
  cancelText: { color: '#6B7280', fontWeight: '600' },
  confirmBtn: {
    backgroundColor: '#701C32',
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  confirmText: { color: '#FFF8E9', fontWeight: '700' },
});
