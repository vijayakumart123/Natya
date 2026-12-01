import React, { useMemo } from 'react';
import { COLORS } from '../theme/colors';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../context/AppContext';
import { PAYMENT_METHODS } from '../data/dummy';
import { addMoney, formatINR } from '../utils/money';
import { formatReceiptDate } from '../utils/pdfReceipt';
import { can } from '../utils/permissions';

export default function CollectionReportsScreen() {
  const { currentUser, bills, payments, dashboardStats } = useApp();

  const report = useMemo(() => {
    const totalBilled = bills.reduce(
      (sum, b) => addMoney(sum, b.totalAmount),
      0,
    );
    const totalCollected = payments.reduce(
      (sum, p) => addMoney(sum, p.amount),
      0,
    );

    const byMethod = PAYMENT_METHODS.map(method => {
      const matching = payments.filter(p => p.paymentMethod === method);
      const total = matching.reduce((sum, p) => addMoney(sum, p.amount), 0);
      return { method, count: matching.length, total };
    });

    const feeMap = {};
    bills.forEach(b => {
      if (!feeMap[b.feeName]) {
        feeMap[b.feeName] = { feeName: b.feeName, bills: 0, collected: 0 };
      }
      feeMap[b.feeName].bills += 1;
      feeMap[b.feeName].collected = addMoney(
        feeMap[b.feeName].collected,
        b.paidAmount,
      );
    });

    return {
      totalBilled,
      totalCollected,
      byMethod,
      byFee: Object.values(feeMap),
    };
  }, [bills, payments]);

  if (!can(currentUser.role, 'viewReports')) {
    return (
      <View style={styles.center}>
        <Text style={styles.denied}>Access denied</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.grid}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Total Billed</Text>
          <Text style={styles.statValue}>{formatINR(report.totalBilled)}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Total Collected</Text>
          <Text style={[styles.statValue, styles.greenText]}>
            {formatINR(report.totalCollected)}
          </Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Today&apos;s Collection</Text>
          <Text style={[styles.statValue, styles.indigoText]}>
            {formatINR(dashboardStats.todayCollection)}
          </Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Outstanding</Text>
          <Text style={[styles.statValue, styles.redText]}>
            {formatINR(dashboardStats.outstandingBalance)}
          </Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Collection by Payment Method</Text>
      <View style={styles.card}>
        {report.byMethod.map(row => (
          <View key={row.method} style={styles.row}>
            <View>
              <Text style={styles.rowTitle}>{row.method}</Text>
              <Text style={styles.rowSub}>{row.count} payments</Text>
            </View>
            <Text style={styles.rowAmount}>{formatINR(row.total)}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Collection by Fee Structure</Text>
      <View style={styles.card}>
        {report.byFee.map(row => (
          <View key={row.feeName} style={styles.row}>
            <View>
              <Text style={styles.rowTitle}>{row.feeName}</Text>
              <Text style={styles.rowSub}>{row.bills} bills</Text>
            </View>
            <Text style={styles.rowAmount}>{formatINR(row.collected)}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Recent Payments</Text>
      <View style={styles.card}>
        {payments.slice(0, 8).map(p => (
          <View key={p.id} style={styles.row}>
            <View>
              <Text style={styles.rowTitle}>
                {p.billNumber} · {p.paymentMethod}
              </Text>
              <Text style={styles.rowSub}>{formatReceiptDate(p.paidAt)}</Text>
            </View>
            <Text style={[styles.rowAmount, styles.greenText]}>
              +{formatINR(p.amount)}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ivory },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  denied: { color: '#DC2626', fontSize: 15 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  statCard: {
    width: '48%',
    backgroundColor: COLORS.ivory,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
  },
  statLabel: { color: '#6B7280', fontSize: 12 },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginTop: 6,
  },
  greenText: { color: '#059669' },
  indigoText: { color: COLORS.maroon },
  redText: { color: '#DC2626' },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginTop: 8,
    marginBottom: 8,
  },
  card: {
    backgroundColor: COLORS.ivory,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 12,
    elevation: 1,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.ivory,
  },
  rowTitle: { fontSize: 14, fontWeight: '600', color: '#111827' },
  rowSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  rowAmount: { fontSize: 15, fontWeight: '700', color: '#111827' },
});
