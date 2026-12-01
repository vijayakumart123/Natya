import React, { useMemo, useState } from 'react';
import { COLORS } from '../theme/colors';
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { PAYMENT_STATUS } from '../data/dummy';
import { formatINR } from '../utils/money';
import { can } from '../utils/permissions';

const FILTERS = [
  'ALL',
  PAYMENT_STATUS.PARTIAL,
  PAYMENT_STATUS.UNPAID,
  PAYMENT_STATUS.PAID,
];

const STATUS_STYLE = {
  PAID: { bg: '#D1FAE5', text: '#059669' },
  PARTIAL: { bg: '#FEF3C7', text: '#D97706' },
  UNPAID: { bg: '#FEE2E2', text: '#DC2626' },
};

export default function BillHistoryScreen({ navigation, route }) {
  const { currentUser, bills } = useApp();
  const initialMobile = route?.params?.customerMobile || '';
  const [search, setSearch] = useState(initialMobile);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bills.filter(b => {
      const matchesStatus = statusFilter === 'ALL' || b.status === statusFilter;
      const matchesQuery =
        !q ||
        b.billNumber.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.customerMobile.includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [bills, search, statusFilter]);

  if (!can(currentUser.role, 'viewBills')) {
    return (
      <View style={styles.center}>
        <Text style={styles.denied}>Access denied</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.filterHeader}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search bill #, customer, or mobile..."
          placeholderTextColor="#9CA3AF"
          value={search}
          onChangeText={setSearch}
        />
        <View style={styles.filterRow}>
          {FILTERS.map(f => (
            <TouchableOpacity
              key={f}
              style={[
                styles.filterChip,
                statusFilter === f && styles.filterChipActive,
              ]}
              onPress={() => setStatusFilter(f)}
            >
              <Text
                style={[
                  styles.filterText,
                  statusFilter === f && styles.filterTextActive,
                ]}
              >
                {f}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No bills match your filter.</Text>
        }
        renderItem={({ item }) => {
          const pill = STATUS_STYLE[item.status] || STATUS_STYLE.UNPAID;
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() =>
                navigation.navigate('BillDetail', { billId: item.id })
              }
            >
              <View style={styles.cardTop}>
                <View>
                  <Text style={styles.billNo}>{item.billNumber}</Text>
                  <Text style={styles.customerName}>{item.customerName}</Text>
                  <Text style={styles.subText}>
                    {item.customerMobile} · {item.feeName}
                  </Text>
                </View>
                <View
                  style={[styles.statusBadge, { backgroundColor: pill.bg }]}
                >
                  <Text style={[styles.statusText, { color: pill.text }]}>
                    {item.status}
                  </Text>
                </View>
              </View>

              <View style={styles.amountsRow}>
                <View>
                  <Text style={styles.amtLabel}>Total</Text>
                  <Text style={styles.amtValue}>
                    {formatINR(item.totalAmount)}
                  </Text>
                </View>
                <View>
                  <Text style={styles.amtLabel}>Paid</Text>
                  <Text style={[styles.amtValue, styles.paidText]}>
                    {formatINR(item.paidAmount)}
                  </Text>
                </View>
                <View style={styles.rightCol}>
                  <Text style={styles.amtLabel}>Balance</Text>
                  <Text style={[styles.amtValue, styles.balanceText]}>
                    {formatINR(item.balance)}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ivory },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  denied: { color: '#DC2626', fontSize: 15 },
  filterHeader: { padding: 16, paddingBottom: 8 },
  searchInput: {
    backgroundColor: COLORS.ivory,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.gold,
    fontSize: 15,
    color: '#111827',
    marginBottom: 10,
  },
  filterRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.gold,
  },
  filterChipActive: { backgroundColor: COLORS.maroon },
  filterText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  filterTextActive: { color: COLORS.ivory },
  listContent: { padding: 16, paddingTop: 8 },
  emptyText: { textAlign: 'center', color: '#6B7280', marginTop: 32 },
  card: {
    backgroundColor: COLORS.ivory,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    elevation: 1,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  billNo: { fontSize: 12, fontWeight: '700', color: COLORS.maroon },
  customerName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginTop: 2,
  },
  subText: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '700' },
  amountsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.ivory,
  },
  amtLabel: { fontSize: 11, color: '#6B7280' },
  amtValue: { fontSize: 15, fontWeight: '700', color: '#111827', marginTop: 2 },
  paidText: { color: '#059669' },
  balanceText: { color: '#D97706' },
  rightCol: { alignItems: 'flex-end' },
});
