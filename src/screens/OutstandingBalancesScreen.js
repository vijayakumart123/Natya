import React, { useMemo } from 'react';
import { COLORS } from '../theme/colors';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { addMoney, formatINR, toPaise } from '../utils/money';
import { can } from '../utils/permissions';

export default function OutstandingBalancesScreen({ navigation }) {
  const { currentUser, bills } = useApp();

  const pendingBills = useMemo(
    () =>
      bills
        .filter(b => toPaise(b.balance) > 0)
        .sort((a, b) => toPaise(b.balance) - toPaise(a.balance)),
    [bills],
  );

  const totalOutstanding = useMemo(
    () => pendingBills.reduce((sum, b) => addMoney(sum, b.balance), 0),
    [pendingBills],
  );

  if (!can(currentUser.role, 'viewOutstanding')) {
    return (
      <View style={styles.center}>
        <Text style={styles.denied}>Access denied</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.summaryBanner}>
        <View>
          <Text style={styles.bannerLabel}>Total Outstanding</Text>
          <Text style={styles.bannerValue}>{formatINR(totalOutstanding)}</Text>
        </View>
        <View style={styles.bannerRight}>
          <Text style={styles.bannerLabel}>Pending Bills</Text>
          <Text style={styles.bannerCount}>{pendingBills.length}</Text>
        </View>
      </View>

      <FlatList
        data={pendingBills}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No outstanding balances.</Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() =>
              navigation.navigate('BillDetail', { billId: item.id })
            }
          >
            <View style={styles.cardLeft}>
              <Text style={styles.billNo}>{item.billNumber}</Text>
              <Text style={styles.customerName}>{item.customerName}</Text>
              <Text style={styles.meta}>
                {item.customerMobile} · {item.feeName}
              </Text>
              <Text style={styles.paidMeta}>
                Paid {formatINR(item.paidAmount)} of{' '}
                {formatINR(item.totalAmount)}
              </Text>
            </View>
            <View style={styles.cardRight}>
              <Text style={styles.dueLabel}>Balance</Text>
              <Text style={styles.dueAmount}>{formatINR(item.balance)}</Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ivory },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  denied: { color: '#DC2626', fontSize: 15 },
  summaryBanner: {
    margin: 16,
    marginBottom: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#DC2626',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bannerLabel: { color: '#6B7280', fontSize: 12 },
  bannerValue: {
    color: '#DC2626',
    fontSize: 22,
    fontWeight: '700',
    marginTop: 2,
  },
  bannerRight: { alignItems: 'flex-end' },
  bannerCount: {
    color: '#111827',
    fontSize: 22,
    fontWeight: '700',
    marginTop: 2,
  },
  listContent: { padding: 16, paddingTop: 8 },
  emptyText: { textAlign: 'center', color: '#6B7280', marginTop: 32 },
  card: {
    backgroundColor: COLORS.ivory,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 1,
  },
  cardLeft: { flex: 1 },
  billNo: { fontSize: 12, fontWeight: '700', color: COLORS.maroon },
  customerName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginTop: 2,
  },
  meta: { color: '#6B7280', fontSize: 12, marginTop: 2 },
  paidMeta: { color: '#059669', fontSize: 12, marginTop: 4, fontWeight: '600' },
  cardRight: { alignItems: 'flex-end' },
  dueLabel: { fontSize: 11, color: '#6B7280' },
  dueAmount: {
    fontSize: 17,
    fontWeight: '700',
    color: '#DC2626',
    marginTop: 2,
  },
});
