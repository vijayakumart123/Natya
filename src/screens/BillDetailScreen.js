import React, { useMemo, useState } from 'react';
import { COLORS } from '../theme/colors';
import {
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
import { formatINR, toPaise } from '../utils/money';
import { formatReceiptDate } from '../utils/pdfReceipt';
import { can } from '../utils/permissions';

export default function BillDetailScreen({ navigation, route }) {
  const { currentUser, bills, receipts, addPayment } = useApp();
  const billId = route?.params?.billId;

  const bill = bills.find(b => b.id === billId);
  const billReceipts = useMemo(
    () => receipts.filter(r => r.billId === billId),
    [receipts, billId],
  );

  const [modal, setModal] = useState(false);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [saving, setSaving] = useState(false);

  if (!bill) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>Bill not found.</Text>
      </View>
    );
  }

  const canPay =
    can(currentUser.role, 'recordPayments') && toPaise(bill.balance) > 0;

  const openPaymentModal = () => {
    setAmount(String(bill.balance));
    setPaymentMethod('Cash');
    setModal(true);
  };

  const submitPayment = async () => {
    if (saving) return;
    setSaving(true);
    const res = await addPayment({
      billId: bill.id,
      amount,
      paymentMethod,
    });
    setSaving(false);
    if (!res.ok) {
      return Alert.alert('Payment failed', res.message);
    }
    setModal(false);
    navigation.navigate('Receipt', { receiptId: res.receipt.id });
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.billNo}>{bill.billNumber}</Text>
            <Text style={styles.statusTag}>{bill.status}</Text>
          </View>
          <Text style={styles.customerName}>{bill.customerName}</Text>
          <Text style={styles.sub}>{bill.customerMobile}</Text>
          <Text style={styles.feeLine}>Fee Structure: {bill.feeName}</Text>

          <View style={styles.divider} />

          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Total Fee</Text>
            <Text style={styles.metricValue}>
              {formatINR(bill.totalAmount)}
            </Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Total Paid</Text>
            <Text style={[styles.metricValue, styles.paidText]}>
              {formatINR(bill.paidAmount)}
            </Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Balance Due</Text>
            <Text style={[styles.metricValue, styles.balanceText]}>
              {formatINR(bill.balance)}
            </Text>
          </View>

          {canPay && (
            <TouchableOpacity style={styles.payBtn} onPress={openPaymentModal}>
              <Text style={styles.payBtnText}>
                + Record Partial / Full Payment
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.sectionTitle}>
          Payment Receipts ({billReceipts.length})
        </Text>
        {billReceipts.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.emptyText}>
              No payments recorded yet for this bill.
            </Text>
          </View>
        ) : (
          billReceipts.map(r => (
            <View key={r.id} style={styles.receiptCard}>
              <View style={styles.receiptInfo}>
                <Text style={styles.receiptNo}>{r.receiptNumber}</Text>
                <Text style={styles.receiptPaid}>
                  Paid {formatINR(r.amountPaid)} · {r.paymentMethod}
                </Text>
                <Text style={styles.receiptMeta}>
                  {formatReceiptDate(r.paymentDate)} · Balance after:{' '}
                  {formatINR(r.balanceDue)}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.viewBtn}
                onPress={() =>
                  navigation.navigate('Receipt', { receiptId: r.id })
                }
              >
                <Text style={styles.viewBtnText}>Receipt</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        visible={modal}
        transparent
        animationType="slide"
        onRequestClose={() => setModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.keyboardAvoid}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.overlay}>
            <View style={styles.sheet}>
              <Text style={styles.sheetTitle}>
                Record Payment · {bill.billNumber}
              </Text>
              <Text style={styles.sheetSub}>
                Remaining Balance: {formatINR(bill.balance)}
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Amount (₹)"
                placeholderTextColor="#9CA3AF"
                keyboardType="decimal-pad"
                value={amount}
                onChangeText={setAmount}
              />
              <View style={styles.methodRow}>
                {PAYMENT_METHODS.map(m => (
                  <TouchableOpacity
                    key={m}
                    style={[
                      styles.methodChip,
                      paymentMethod === m && styles.methodChipActive,
                    ]}
                    onPress={() => setPaymentMethod(m)}
                  >
                    <Text
                      style={
                        paymentMethod === m
                          ? styles.methodTextActive
                          : styles.methodText
                      }
                    >
                      {m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.btn, styles.btnGhost]}
                  onPress={() => setModal(false)}
                >
                  <Text style={styles.ghostText}>Cancel</Text>
                </TouchableOpacity>
              <TouchableOpacity style={[styles.btn, saving && styles.disabledBtn]} onPress={submitPayment} disabled={saving}>
                <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save & Receipt'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ivory },
  disabledBtn: { opacity: 0.6 },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#6B7280', fontSize: 14 },
  card: {
    backgroundColor: COLORS.ivory,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    elevation: 1,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  billNo: { color: COLORS.maroon, fontWeight: '700', fontSize: 14 },
  statusTag: {
    backgroundColor: COLORS.ivory,
    color: COLORS.maroon,
    fontWeight: '700',
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  customerName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginTop: 8,
  },
  sub: { color: '#6B7280', marginTop: 2 },
  feeLine: { color: '#374151', marginTop: 8, fontWeight: '500' },
  divider: { height: 1, backgroundColor: COLORS.gold, marginVertical: 12 },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  metricLabel: { color: '#6B7280', fontSize: 14 },
  metricValue: { fontWeight: '700', fontSize: 15, color: '#111827' },
  paidText: { color: '#059669' },
  balanceText: { color: '#D97706' },
  payBtn: {
    marginTop: 10,
    backgroundColor: COLORS.maroon,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  payBtnText: { color: COLORS.ivory, fontWeight: '700', fontSize: 15 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 10,
  },
  receiptCard: {
    backgroundColor: COLORS.ivory,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 1,
  },
  receiptInfo: { flex: 1, marginRight: 10 },
  receiptNo: { fontSize: 12, fontWeight: '700', color: COLORS.maroon },
  receiptPaid: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginTop: 2,
  },
  receiptMeta: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  viewBtn: {
    backgroundColor: COLORS.ivory,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  viewBtnText: { color: COLORS.maroon, fontWeight: '700', fontSize: 13 },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  keyboardAvoid: { flex: 1 },
  sheet: {
    backgroundColor: COLORS.ivory,
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  sheetSub: { color: '#6B7280', marginTop: 4, marginBottom: 14 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    fontSize: 16,
    color: '#111827',
  },
  methodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  methodChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.ivory,
  },
  methodChipActive: { backgroundColor: COLORS.maroon },
  methodText: { color: '#374151', fontWeight: '600' },
  methodTextActive: { color: COLORS.ivory, fontWeight: '600' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  btn: {
    backgroundColor: COLORS.maroon,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  btnGhost: { backgroundColor: COLORS.ivory },
  ghostText: { color: '#374151', fontWeight: '600' },
  saveText: { color: COLORS.ivory, fontWeight: '600' },
});
