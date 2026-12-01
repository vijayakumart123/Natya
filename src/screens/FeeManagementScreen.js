import React, { useState } from 'react';
import { COLORS } from '../theme/colors';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Switch,
  Modal,
  TextInput,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { can, formatINR } from '../utils/permissions';

export default function FeeManagementScreen() {
  const { currentUser, fees, saveFee, toggleFeeActive } = useApp();
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');

  if (!can(currentUser.role, 'manageFees')) {
    return (
      <View style={styles.center}>
        <Text style={styles.deniedText}>
          Access denied. Only Super Admin can manage fee structures.
        </Text>
      </View>
    );
  }

  const openAdd = () => {
    setEditing(null);
    setName('');
    setAmount('');
    setModal(true);
  };

  const openEdit = f => {
    setEditing(f);
    setName(f.name);
    setAmount(String(f.amount));
    setModal(true);
  };

  const save = async () => {
    const res = await saveFee({ id: editing?.id, name, amount });
    if (!res.ok) {
      return Alert.alert('Invalid', res.message);
    }
    setModal(false);
    Alert.alert(editing ? 'Fee updated' : 'Fee added', `${res.fee.name} is ${formatINR(res.fee.amount)}.`);
  };

  const toggle = async (id, active) => {
    const res = await toggleFeeActive(id, active);
    if (!res.ok) {
      Alert.alert('Error', res.message);
    } else {
      const fee = fees.find(item => item.id === id);
      Alert.alert('Fee updated', `${fee?.name || 'Fee'} is now ${active ? 'active' : 'inactive'}.`);
    }
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={fees}
        keyExtractor={i => String(i.id)}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.cardBody}
              onPress={() => openEdit(item)}
            >
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.amount}>{formatINR(item.amount)}</Text>
              <Text
                style={[
                  styles.status,
                  item.active ? styles.activeText : styles.inactiveText,
                ]}
              >
                {item.active ? 'Active' : 'Inactive'} · Tap to edit
              </Text>
            </TouchableOpacity>
            <Switch
              value={Boolean(item.active)}
              onValueChange={active => toggle(item.id, active)}
            />
          </View>
        )}
      />

      <TouchableOpacity style={styles.fab} onPress={openAdd}>
        <Text style={styles.fabText}>＋ Add Fee</Text>
      </TouchableOpacity>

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
                {editing ? 'Edit Fee Structure' : 'New Fee Structure'}
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Fee name"
                placeholderTextColor="#9CA3AF"
                value={name}
                onChangeText={setName}
              />
              <TextInput
                style={styles.input}
                placeholder="Amount (₹)"
                placeholderTextColor="#9CA3AF"
                keyboardType="decimal-pad"
                value={amount}
                onChangeText={setAmount}
              />
              <View style={styles.row}>
                <TouchableOpacity
                  style={[styles.btn, styles.btnGhost]}
                  onPress={() => setModal(false)}
                >
                  <Text style={styles.ghostText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btn} onPress={save}>
                  <Text style={styles.saveText}>Save</Text>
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  deniedText: { color: '#DC2626', fontSize: 15, textAlign: 'center' },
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
  amount: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.maroon,
    marginVertical: 2,
  },
  status: { fontSize: 12 },
  activeText: { color: '#059669' },
  inactiveText: { color: '#9CA3AF' },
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
