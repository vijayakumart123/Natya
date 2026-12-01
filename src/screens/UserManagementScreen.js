import React, { useState } from 'react';
import { COLORS } from '../theme/colors';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { can, canBlockTarget } from '../utils/permissions';
import { ROLES } from '../data/dummy';

export default function UserManagementScreen() {
  const { currentUser, users, toggleBlockUser, createUser } = useApp();
  const [modal, setModal] = useState(false);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [role, setRole] = useState(ROLES.USER);

  const myRole = currentUser.role;

  if (!can(myRole, 'viewUsers')) {
    return (
      <View style={styles.center}>
        <Text style={styles.deniedText}>Access denied</Text>
      </View>
    );
  }

  const onToggleBlock = u => {
    const nextBlocked = !u.blocked;
    Alert.alert(
      nextBlocked ? 'Block this account?' : 'Unblock this account?',
      nextBlocked
        ? `${u.name} will not be able to request a login code.`
        : `${u.name} will be able to request a login code.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: nextBlocked ? 'Block' : 'Unblock',
          style: nextBlocked ? 'destructive' : 'default',
          onPress: async () => {
            const res = await toggleBlockUser(u.id);
            if (!res.ok) Alert.alert('Could not update account', res.message);
            else
              Alert.alert(
                'Account updated',
                `${u.name} was ${res.blocked ? 'blocked' : 'unblocked'}.`,
              );
          },
        },
      ],
    );
  };

  const onCreateUser = async () => {
    const res = await createUser({ name, mobile, role });
    if (!res.ok) {
      return Alert.alert('Invalid', res.message);
    }
    setModal(false);
    setName('');
    setMobile('');
    setRole(ROLES.USER);
    Alert.alert(
      'User created',
      `Mobile: ${res.user.mobile}\nThey can sign in by requesting an SMS login code.`,
    );
  };

  const roleColor = {
    SUPER_ADMIN: COLORS.maroon,
    ADMIN: COLORS.maroon,
    USER: '#059669',
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={users}
        keyExtractor={i => String(i.id)}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const canToggle = canBlockTarget(myRole, item.role);
          return (
            <View style={styles.card}>
              <View style={styles.cardBody}>
                <Text style={styles.name}>
                  {item.name} <Text style={styles.id}>#{item.id}</Text>
                </Text>
                <Text style={styles.mobile}>{item.mobile}</Text>
                <View style={styles.tags}>
                  <Text style={[styles.tag, { color: roleColor[item.role] }]}>
                    {item.role.replace('_', ' ')}
                  </Text>
                  <Text
                    style={[
                      styles.tag,
                      item.blocked ? styles.blockedText : styles.activeText,
                    ]}
                  >
                    {item.blocked ? 'Blocked' : 'Active'}
                  </Text>
                </View>
              </View>
              {canToggle && (
                <TouchableOpacity
                  style={[
                    styles.blockBtn,
                    item.blocked ? styles.unblockBg : styles.blockBg,
                  ]}
                  onPress={() => onToggleBlock(item)}
                >
                  <Text
                    style={
                      item.blocked ? styles.unblockBtnText : styles.blockBtnText
                    }
                  >
                    {item.blocked ? 'Unblock' : 'Block'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />

      {can(myRole, 'createUsers') && (
        <TouchableOpacity style={styles.fab} onPress={() => setModal(true)}>
          <Text style={styles.fabText}>＋ Add User</Text>
        </TouchableOpacity>
      )}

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
              <Text style={styles.sheetTitle}>Create Account</Text>
              <TextInput
                style={styles.input}
                placeholder="Full name"
                placeholderTextColor="#9CA3AF"
                value={name}
                onChangeText={setName}
              />
              <TextInput
                style={styles.input}
                placeholder="Mobile number (10 digits)"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
                maxLength={10}
                value={mobile}
                onChangeText={setMobile}
              />
              <View style={styles.roleRow}>
                {[ROLES.ADMIN, ROLES.USER].map(r => (
                  <TouchableOpacity
                    key={r}
                    style={[
                      styles.roleChip,
                      role === r && styles.roleChipActive,
                    ]}
                    onPress={() => setRole(r)}
                  >
                    <Text
                      style={
                        role === r
                          ? styles.roleChipActiveText
                          : styles.roleChipText
                      }
                    >
                      {r}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.row}>
                <TouchableOpacity
                  style={[styles.btn, styles.btnGhost]}
                  onPress={() => setModal(false)}
                >
                  <Text style={styles.ghostText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btn} onPress={onCreateUser}>
                  <Text style={styles.saveText}>Create</Text>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  deniedText: { color: '#DC2626', fontSize: 15 },
  listContent: { padding: 16, paddingBottom: 90 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.ivory,
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    elevation: 1,
  },
  cardBody: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600', color: '#111827' },
  id: { color: '#9CA3AF', fontWeight: '400', fontSize: 13 },
  mobile: { color: '#6B7280', marginTop: 2 },
  tags: { flexDirection: 'row', gap: 12, marginTop: 6 },
  tag: { fontSize: 12, fontWeight: '600' },
  activeText: { color: '#059669' },
  blockedText: { color: '#DC2626' },
  blockBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  blockBg: { backgroundColor: '#FEE2E2' },
  unblockBg: { backgroundColor: '#D1FAE5' },
  blockBtnText: { color: '#DC2626', fontWeight: '600' },
  unblockBtnText: { color: '#059669', fontWeight: '600' },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 24,
    backgroundColor: COLORS.maroon,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 30,
    elevation: 4,
  },
  fabText: { color: COLORS.ivory, fontWeight: '700' },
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
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 14,
    color: '#111827',
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    fontSize: 16,
    color: '#111827',
  },
  roleRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  roleChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: COLORS.ivory,
  },
  roleChipActive: { backgroundColor: COLORS.maroon },
  roleChipText: { color: '#374151', fontWeight: '600' },
  roleChipActiveText: { color: COLORS.ivory, fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  btn: {
    backgroundColor: COLORS.maroon,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 10,
  },
  btnGhost: { backgroundColor: COLORS.ivory },
  ghostText: { color: '#374151', fontWeight: '600' },
  saveText: { color: COLORS.ivory, fontWeight: '600' },
});
