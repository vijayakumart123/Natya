import React from 'react';
import { COLORS } from '../theme/colors';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { can, formatINR } from '../utils/permissions';
import { confirmSignOut } from '../utils/confirmSignOut';

const ROLE_LABEL = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  USER: 'User',
};

export default function HomeScreen({ navigation, onOpenDrawer }) {
  const { currentUser, organization, dashboardStats, logout } = useApp();
  const insets = useSafeAreaInsets();
  const role = currentUser.role;

  const stats = [
    {
      label: 'Total Bills',
      value: dashboardStats.totalBills,
      color: COLORS.maroon,
    },
    {
      label: "Today's Collection",
      value: formatINR(dashboardStats.todayCollection),
      color: '#059669',
    },
    {
      label: 'Pending Payments',
      value: dashboardStats.pendingPayments,
      color: '#D97706',
    },
    {
      label: 'Outstanding Balance',
      value: formatINR(dashboardStats.outstandingBalance),
      color: '#DC2626',
    },
  ];

  const menu = [
    {
      title: 'Create Bill',
      subtitle: 'Select fee structure & record initial payment',
      icon: '▤',
      perm: 'createBills',
      onPress: () => navigation.navigate('CreateBill'),
    },
    {
      title: 'Search Customers',
      subtitle: 'Find customers & view their billing history',
      icon: '⌕',
      perm: 'searchCustomers',
      onPress: () => navigation.navigate('Customers'),
    },
    {
      title: 'Bill & Payment History',
      subtitle: 'View bills, partial payments & PDF receipts',
      icon: '▥',
      perm: 'viewBills',
      onPress: () => navigation.navigate('Bills'),
    },
    {
      title: 'Fee Management',
      subtitle: 'Create, edit & activate fee structures',
      icon: '◈',
      perm: 'manageFees',
      onPress: () => navigation.navigate('Fees'),
    },
    {
      title: 'User Management',
      subtitle:
        role === 'SUPER_ADMIN'
          ? 'Create accounts & manage user access'
          : 'View users & block or unblock accounts',
      icon: '♙',
      perm: 'viewUsers',
      onPress: () => navigation.navigate('Users'),
    },
    {
      title: 'Outstanding Balances',
      subtitle: 'Track customers with pending dues',
      icon: '◷',
      perm: 'viewOutstanding',
      onPress: () => navigation.navigate('Outstanding'),
    },
    {
      title: 'Collection Reports',
      subtitle: 'Payment method & fee collection summary',
      icon: '▥',
      perm: 'viewReports',
      onPress: () => navigation.navigate('Reports'),
    },
  ].filter(m => can(role, m.perm));

  return (
    <View style={styles.container}>
      <View
        style={[styles.header, { paddingTop: Math.max(insets.top + 12, 40) }]}
      >
        <View style={styles.headerTopRow}>
          <TouchableOpacity
            style={styles.drawerButton}
            onPress={onOpenDrawer}
            accessibilityLabel="Open navigation menu"
          >
            <Text style={styles.drawerButtonText}>☰</Text>
          </TouchableOpacity>
          <Text style={styles.orgName}>{organization.name}</Text>
        </View>
        <View style={styles.headerBottomRow}>
          <View style={styles.headerLeft}>
            <Text style={styles.hello}>
              Hello, {currentUser.name} (#{currentUser.id})
            </Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{ROLE_LABEL[role]}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={() => confirmSignOut(logout)}
          >
            <Text style={styles.logout}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.statsGrid}>
          {stats.map(s => (
            <View
              key={s.label}
              style={[styles.statCard, { borderLeftColor: s.color }]}
            >
              <Text style={styles.statLabel}>{s.label}</Text>
              <Text style={[styles.statValue, { color: s.color }]}>
                {s.value}
              </Text>
            </View>
          ))}
        </View>

        <Text style={styles.section}>Quick Actions</Text>
        {menu.map(m => (
          <TouchableOpacity
            key={m.title}
            style={styles.menuItem}
            onPress={m.onPress}
          >
            <Text style={styles.menuIcon}>{m.icon}</Text>
            <View style={styles.menuBody}>
              <Text style={styles.menuText}>{m.title}</Text>
              <Text style={styles.menuSub}>{m.subtitle}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ivory },
  header: {
    backgroundColor: COLORS.maroon,
    paddingBottom: 18,
    paddingHorizontal: 16,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 42,
    marginBottom: 8,
  },
  drawerButton: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  drawerButtonText: { color: COLORS.ivory, fontSize: 21, fontWeight: '700' },
  headerBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: { flex: 1, marginRight: 10 },
  orgName: {
    flex: 1,
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 0,
  },
  hello: { color: COLORS.ivory, fontSize: 18, fontWeight: '700', flexShrink: 1 },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    marginTop: 6,
  },
  badgeText: { color: COLORS.ivory, fontSize: 12, fontWeight: '600' },
  logoutBtn: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  logout: { color: COLORS.ivory, fontWeight: '600' },
  scrollContent: { padding: 16, paddingBottom: 32 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    width: '48%',
    backgroundColor: COLORS.ivory,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderLeftWidth: 4,
    elevation: 2,
  },
  statLabel: { color: '#6B7280', fontSize: 12 },
  statValue: { fontSize: 20, fontWeight: '700', marginTop: 6 },
  section: {
    fontSize: 16,
    fontWeight: '700',
    marginVertical: 8,
    color: '#111827',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.ivory,
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    elevation: 1,
  },
  menuIcon: { fontSize: 24, marginRight: 14 },
  menuBody: { flex: 1 },
  menuText: { fontSize: 15, fontWeight: '600', color: '#111827' },
  menuSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  chevron: { fontSize: 22, color: '#9CA3AF' },
});
