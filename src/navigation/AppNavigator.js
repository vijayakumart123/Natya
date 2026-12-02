import React, { useEffect, useRef, useState } from 'react';
import { COLORS } from '../theme/colors';
import {
  BackHandler,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { can } from '../utils/permissions';
import { confirmSignOut } from '../utils/confirmSignOut';
import BillDetailScreen from '../screens/BillDetailScreen';
import BillHistoryScreen from '../screens/BillHistoryScreen';
import CollectionReportsScreen from '../screens/CollectionReportsScreen';
import CreateBillScreen from '../screens/CreateBillScreen';
import FeeManagementScreen from '../screens/FeeManagementScreen';
import HomeScreen from '../screens/HomeScreen';
import LoginScreen from '../screens/LoginScreen';
import OutstandingBalancesScreen from '../screens/OutstandingBalancesScreen';
import ReceiptScreen from '../screens/ReceiptScreen';
import SearchCustomersScreen from '../screens/SearchCustomersScreen';
import UserManagementScreen from '../screens/UserManagementScreen';

const SCREENS = {
  Home: { component: HomeScreen, title: 'Dashboard', hideHeader: true },
  Fees: { component: FeeManagementScreen, title: 'Fee Management' },
  Users: { component: UserManagementScreen, title: 'User Management' },
  CreateBill: { component: CreateBillScreen, title: 'Create Bill' },
  Customers: { component: SearchCustomersScreen, title: 'Search Customers' },
  Bills: { component: BillHistoryScreen, title: 'Bill & Payment History' },
  BillDetail: { component: BillDetailScreen, title: 'Bill Details' },
  Receipt: { component: ReceiptScreen, title: 'Payment Receipt' },
  Outstanding: {
    component: OutstandingBalancesScreen,
    title: 'Outstanding Balances',
  },
  Reports: { component: CollectionReportsScreen, title: 'Collection Reports' },
};

export default function AppNavigator() {
  const { currentUser, logout } = useApp();
  const insets = useSafeAreaInsets();
  const [stack, setStack] = useState([{ name: 'Home', params: {} }]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const stackRef = useRef(stack);
  const drawerOpenRef = useRef(drawerOpen);
  const exitPromptOpen = useRef(false);
  stackRef.current = stack;
  drawerOpenRef.current = drawerOpen;

  useEffect(() => {
    setStack([{ name: 'Home', params: {} }]);
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) {
      return undefined;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawerOpenRef.current) {
        setDrawerOpen(false);
        return true;
      }
      const currentStack = stackRef.current;
      if (currentStack.length > 1) {
        setStack(prev => (prev.length > 1 ? prev.slice(0, -1) : prev));
        return true;
      }
      if (currentStack[0]?.name !== 'Home') {
        setStack([{ name: 'Home', params: {} }]);
        return true;
      }
      if (!exitPromptOpen.current) {
        exitPromptOpen.current = true;
        Alert.alert(
          'Exit Natya Billing?',
          'Are you sure you want to close the app?',
          [
            {
              text: 'Stay',
              style: 'cancel',
              onPress: () => {
                exitPromptOpen.current = false;
              },
            },
            {
              text: 'Exit',
              style: 'destructive',
              onPress: () => {
                exitPromptOpen.current = false;
                BackHandler.exitApp();
              },
            },
          ],
          {
            cancelable: false,
            onDismiss: () => {
              exitPromptOpen.current = false;
            },
          },
        );
      }
      return true;
    });
    return () => sub.remove();
  }, [currentUser]);

  if (!currentUser) {
    return <LoginScreen />;
  }

  const currentRoute = stack[stack.length - 1] || { name: 'Home', params: {} };
  const screenDef = SCREENS[currentRoute.name] || SCREENS.Home;
  const ScreenComponent = screenDef.component;

  const navigation = {
    navigate: (name, params = {}) => {
      if (!SCREENS[name]) {
        return;
      }
      setStack(prev => {
        const current = prev[prev.length - 1];
        if (current?.name === name && sameParams(current.params, params)) {
          return prev;
        }
        return [...prev, { name, params }];
      });
    },
    replace: (name, params = {}) => {
      if (!SCREENS[name]) {
        return;
      }
      setStack(prev => [...prev.slice(0, -1), { name, params }]);
    },
    goBack: () => {
      setStack(prev => {
        if (prev.length > 1) return prev.slice(0, -1);
        if (prev[0]?.name !== 'Home') return [{ name: 'Home', params: {} }];
        return prev;
      });
    },
    popToTop: () => {
      setStack([{ name: 'Home', params: {} }]);
    },
  };

  const drawerItems = [
    ['Home', 'Dashboard', '⌂', 'viewBills'],
    ['CreateBill', 'Create Bill', '▤', 'createBills'],
    ['Customers', 'Search Customers', '⌕', 'searchCustomers'],
    ['Bills', 'Bill History', '▥', 'viewBills'],
    ['Fees', 'Fee Management', '◈', 'manageFees'],
    ['Users', 'User Management', '♙', 'viewUsers'],
    ['Outstanding', 'Outstanding Balances', '◷', 'viewOutstanding'],
    ['Reports', 'Collection Reports', '▥', 'viewReports'],
  ].filter(item => can(currentUser.role, item[3]));
  return (
    <View style={styles.root}>
      {!screenDef.hideHeader && (
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 14) }]}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={navigation.goBack}
            accessibilityLabel="Go back"
          >
            <Text style={styles.backText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {screenDef.title}
          </Text>
          <TouchableOpacity
            style={styles.headerMenu}
            accessibilityLabel="Open navigation menu"
            onPress={() => setDrawerOpen(true)}
          >
            <Text style={styles.menuButtonText}>☰</Text>
          </TouchableOpacity>
        </View>
      )}
      <View style={styles.body}>
        <ScreenComponent
          navigation={navigation}
          route={currentRoute}
          onOpenDrawer={() => setDrawerOpen(true)}
        />
      </View>
      <Modal
        visible={drawerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerShade}>
          <TouchableOpacity
            style={styles.drawerBackdrop}
            onPress={() => setDrawerOpen(false)}
          />
          <View
            style={[
              styles.drawer,
              {
                paddingTop: Math.max(insets.top, 16),
                paddingBottom: Math.max(insets.bottom, 18),
              },
            ]}
          >
            <View style={styles.drawerTopRow}>
              <Text style={styles.drawerTitle}>
                {organizationLabel(currentUser)}
              </Text>
              <TouchableOpacity
                accessibilityLabel="Close navigation menu"
                onPress={() => setDrawerOpen(false)}
                style={styles.closeDrawer}
              >
                <Text style={styles.closeDrawerText}>×</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.drawerUser}>
              {currentUser.name} · {currentUser.role.replace('_', ' ')}
            </Text>
            <ScrollView>
              {drawerItems.map(([name, title, icon]) => (
                <TouchableOpacity
                  key={name}
                  style={styles.drawerItem}
                  onPress={() => {
                    setDrawerOpen(false);
                    setStack(
                      name === 'Home'
                        ? [{ name: 'Home', params: {} }]
                        : [
                            { name: 'Home', params: {} },
                            { name, params: {} },
                          ],
                    );
                  }}
                >
                  <Text style={styles.drawerIcon}>{icon}</Text>
                  <Text style={styles.drawerText}>{title}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.drawerItem}
              onPress={() => {
                setDrawerOpen(false);
                confirmSignOut(logout);
              }}
            >
              <Text style={styles.drawerIcon}>↪</Text>
              <Text style={styles.drawerText}>Sign out</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function organizationLabel(user) {
  return user?.name ? 'Natya Billing' : 'Menu';
}

function sameParams(left = {}, right = {}) {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every(key => left[key] === right[key])
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.ivory },
  header: {
    backgroundColor: COLORS.maroon,
    paddingBottom: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  backText: { color: COLORS.ivory, fontSize: 20, fontWeight: '700' },
  headerTitle: {
    flex: 1,
    color: COLORS.ivory,
    fontSize: 18,
    fontWeight: '700',
  },
  body: { flex: 1 },
  headerMenu: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  menuButtonText: { color: COLORS.ivory, fontSize: 20, fontWeight: '700' },
  drawerShade: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(17,24,39,0.45)',
  },
  drawerBackdrop: { ...StyleSheet.absoluteFillObject },
  drawer: {
    width: 310,
    maxWidth: '84%',
    flex: 1,
    backgroundColor: COLORS.ivory,
    paddingHorizontal: 18,
    elevation: 12,
  },
  drawerTopRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  drawerTitle: { fontSize: 20, fontWeight: '700', color: '#111827' },
  closeDrawer: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeDrawerText: { fontSize: 30, lineHeight: 34, color: '#64748B' },
  drawerUser: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 5,
    marginBottom: 18,
  },
  drawerItem: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.ivory,
  },
  drawerIcon: { width: 34, fontSize: 19, color: COLORS.maroon },
  drawerText: { color: '#1F2937', fontSize: 14, fontWeight: '600' },
});
