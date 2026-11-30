import { Alert } from 'react-native';

export function confirmSignOut(logout) {
  Alert.alert('Sign out?', 'You will need a login code to sign in again.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Sign out', style: 'destructive', onPress: logout },
  ]);
}
