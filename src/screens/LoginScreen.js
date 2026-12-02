import React, { useEffect, useState } from 'react';
import { COLORS } from '../theme/colors';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';

export default function LoginScreen() {
  const { login, requestLoginOtp } = useApp();
  const [mobile, setMobile] = useState('');
  const [code, setCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!otpSent || busy) return undefined;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        setOtpSent(false);
        setCode('');
        setError('');
        return true;
      },
    );
    return () => subscription.remove();
  }, [otpSent, busy]);

  const sendCode = async () => {
    const cleanMobile = mobile.trim();
    if (!/^\d{10}$/.test(cleanMobile)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    setError('');
    setBusy(true);
    const result = await requestLoginOtp(cleanMobile);
    setBusy(false);
    if (result?.ok === false) {
      setError(result.message || 'Could not request a login code.');
      return;
    }
    setOtpSent(true);
    setCode('');
    Alert.alert(
      'Login code requested',
      result?.message ||
        'If this number is registered, a login code has been sent by SMS.',
    );
  };

  const verifyCode = async () => {
    if (!/^\d{10}$/.test(mobile.trim())) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (!/^\d{4,10}$/.test(code.trim())) {
      setError('Enter the login code from your SMS.');
      return;
    }
    setError('');
    setBusy(true);
    const result = await login(mobile.trim(), code.trim());
    setBusy(false);
    if (!result.ok)
      setError(
        result.message ||
          'Could not sign in. Request a new code and try again.',
      );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logo}>
          <Text style={styles.logoText}>₹</Text>
        </View>
        <Text style={styles.title}>Natya Billing</Text>
        <Text style={styles.subtitle}>
          Sign in with a one-time code for your registered mobile.
        </Text>

        <Text style={styles.label}>Mobile number</Text>
        <TextInput
          style={styles.input}
          placeholder="10-digit mobile number"
          placeholderTextColor="#9CA3AF"
          keyboardType="phone-pad"
          maxLength={10}
          value={mobile}
          editable={!busy && !otpSent}
          onChangeText={value => {
            setMobile(value.replace(/\D/g, '').slice(0, 10));
            setError('');
          }}
          accessibilityLabel="Mobile number"
        />

        {otpSent && (
          <>
            <Text style={styles.label}>Login code</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your login code"
              placeholderTextColor="#9CA3AF"
              keyboardType="number-pad"
              maxLength={10}
              value={code}
              onChangeText={value => {
                setCode(value.replace(/\D/g, '').slice(0, 10));
                setError('');
              }}
              onSubmitEditing={verifyCode}
              returnKeyType="done"
              accessibilityLabel="SMS login code"
            />
            <TouchableOpacity
              disabled={busy}
              onPress={() => {
                setOtpSent(false);
                setCode('');
                setError('');
              }}
              style={styles.changeNumber}
            >
              <Text style={styles.changeNumberText}>Change mobile number</Text>
            </TouchableOpacity>
          </>
        )}

        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}

        <TouchableOpacity
          style={[styles.button, busy && styles.buttonDisabled]}
          onPress={otpSent ? verifyCode : sendCode}
          disabled={busy}
          accessibilityRole="button"
        >
          {busy ? (
            <ActivityIndicator color={COLORS.ivory} />
          ) : (
            <Text style={styles.buttonText}>
              {otpSent ? 'Verify and sign in' : 'Send login code'}
            </Text>
          )}
        </TouchableOpacity>

        {otpSent && (
          <TouchableOpacity
            disabled={busy}
            onPress={sendCode}
            style={styles.resend}
          >
            <Text style={styles.resendText}>Resend code</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ivory },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logo: {
    alignSelf: 'center',
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: COLORS.maroon,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  logoText: { color: COLORS.ivory, fontSize: 36, fontWeight: '700' },
  title: {
    fontSize: 27,
    fontWeight: '700',
    textAlign: 'center',
    color: '#111827',
  },
  subtitle: {
    textAlign: 'center',
    color: '#6B7280',
    marginTop: 8,
    marginBottom: 30,
    lineHeight: 21,
  },
  label: { color: '#374151', fontWeight: '600', marginBottom: 7 },
  input: {
    backgroundColor: COLORS.ivory,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.gold,
    fontSize: 16,
    color: '#111827',
  },
  changeNumber: {
    alignSelf: 'flex-end',
    marginTop: -6,
    marginBottom: 16,
    paddingVertical: 6,
  },
  changeNumberText: { color: COLORS.maroon, fontWeight: '600' },
  error: {
    color: '#B91C1C',
    backgroundColor: '#FEF2F2',
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
    lineHeight: 19,
  },
  button: {
    backgroundColor: COLORS.maroon,
    minHeight: 52,
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  buttonDisabled: { opacity: 0.65 },
  buttonText: { color: COLORS.ivory, fontSize: 16, fontWeight: '700' },
  resend: { alignSelf: 'center', marginTop: 18, padding: 10 },
  resendText: { color: COLORS.maroon, fontWeight: '600' },
});
