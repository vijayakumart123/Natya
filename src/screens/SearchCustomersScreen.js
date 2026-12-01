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
import { addMoney, formatINR, toPaise } from '../utils/money';
import { can } from '../utils/permissions';

export default function SearchCustomersScreen({ navigation }) {
  const { currentUser, customers, bills } = useApp();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers
      .filter(
        c => !q || c.name.toLowerCase().includes(q) || c.mobile.includes(q),
      )
      .map(c => {
        const custBills = bills.filter(b => b.customerMobile === c.mobile);
        const outstanding = custBills.reduce(
          (sum, b) => addMoney(sum, b.balance),
          0,
        );
        return {
          ...c,
          billCount: custBills.length,
          outstanding,
        };
      });
  }, [bills, customers, query]);

  if (!can(currentUser.role, 'searchCustomers')) {
    return (
      <View style={styles.center}>
        <Text style={styles.denied}>Access denied</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchBox}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by customer name or mobile..."
          placeholderTextColor="#9CA3AF"
          value={query}
          onChangeText={setQuery}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No matching customers found.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <View style={styles.cardInfo}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.mobile}>{item.mobile}</Text>
                <Text style={styles.meta}>
                  {item.billCount} {item.billCount === 1 ? 'bill' : 'bills'}
                </Text>
              </View>
              <View style={styles.dueBox}>
                <Text style={styles.dueLabel}>Outstanding</Text>
                <Text
                  style={[
                    styles.dueAmount,
                    toPaise(item.outstanding) > 0
                      ? styles.dueRed
                      : styles.dueGreen,
                  ]}
                >
                  {formatINR(item.outstanding)}
                </Text>
              </View>
            </View>

            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() =>
                  navigation.navigate('Bills', { customerMobile: item.mobile })
                }
              >
                <Text style={styles.secondaryText}>View Bills</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() =>
                  navigation.navigate('CreateBill', { customer: item })
                }
              >
                <Text style={styles.primaryText}>+ New Bill</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ivory },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  denied: { color: '#DC2626', fontSize: 15 },
  searchBox: { padding: 16, paddingBottom: 8 },
  searchInput: {
    backgroundColor: COLORS.ivory,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.gold,
    fontSize: 15,
    color: '#111827',
  },
  listContent: { padding: 16, paddingTop: 8 },
  emptyText: { textAlign: 'center', color: '#6B7280', marginTop: 32 },
  card: {
    backgroundColor: COLORS.ivory,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    elevation: 1,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  cardInfo: { flex: 1 },
  name: { fontSize: 16, fontWeight: '700', color: '#111827' },
  mobile: { color: '#4B5563', marginTop: 2 },
  meta: { color: '#6B7280', fontSize: 12, marginTop: 4 },
  dueBox: { alignItems: 'flex-end' },
  dueLabel: { fontSize: 11, color: '#6B7280' },
  dueAmount: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  dueRed: { color: '#DC2626' },
  dueGreen: { color: '#059669' },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.ivory,
  },
  secondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.ivory,
  },
  secondaryText: { color: '#374151', fontWeight: '600', fontSize: 13 },
  primaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.maroon,
  },
  primaryText: { color: COLORS.ivory, fontWeight: '600', fontSize: 13 },
});
