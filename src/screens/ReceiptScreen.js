import React, { useState } from 'react';
import { COLORS } from '../theme/colors';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import RNFS from 'react-native-fs';
import FileViewer from 'react-native-file-viewer';
import Share from 'react-native-share';
import { useApp } from '../context/AppContext';
import { API_URL } from '../api';
import { formatINR } from '../utils/money';
import { formatReceiptDate } from '../utils/pdfReceipt';

export default function ReceiptScreen({ route }) {
  const { organization, receipts, currentUser } = useApp();
  const [busy, setBusy] = useState(false);
  const receiptId = route?.params?.receiptId;
  const receipt = receipts.find(r => r.id === receiptId);

  if (!receipt) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>Receipt not found.</Text>
      </View>
    );
  }

  const onSendPdfWhatsApp = async () => {
    setBusy(true);
    try {
      const localPath = await downloadReceiptPdf();
      const digits = String(receipt.customerMobile || '').replace(/\D/g, '');
      await Share.shareSingle({
        social: Share.Social.WHATSAPP,
        whatsAppNumber: digits.length === 10 ? `91${digits}` : digits,
        url: `file://${localPath}`,
        type: 'application/pdf',
        message: `Payment receipt ${receipt.receiptNumber}`,
      });
    } catch (error) {
      if (!error?.message?.toLowerCase().includes('cancel')) {
        Alert.alert(
          'Could not open WhatsApp',
          error.message || 'Install WhatsApp and try again.',
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const onGeneratePdf = async () => {
    setBusy(true);
    try {
      const localPath = await downloadReceiptPdf();
      await FileViewer.open(localPath, { showOpenWithDialog: true });
    } catch (error) {
      Alert.alert(
        'PDF generation failed',
        error.message || 'Could not download or open the receipt PDF.',
      );
    } finally {
      setBusy(false);
    }
  };

  const downloadReceiptPdf = async () => {
    const filename = `${String(receipt.receiptNumber).replace(
      /[^a-zA-Z0-9_-]/g,
      '_',
    )}-${Date.now()}.pdf`;
    // react-native-share's Android FileProvider exposes app cache files.
    const localPath = `${RNFS.CachesDirectoryPath}/${filename}`;
    const result = await RNFS.downloadFile({
      fromUrl: `${API_URL}/receipts/${receipt.id}/pdf`,
      toFile: localPath,
      headers: { Authorization: `Bearer ${currentUser.accessToken}` },
    }).promise;
    if (result.statusCode < 200 || result.statusCode >= 300) {
      let detail = '';
      try {
        detail = await RNFS.readFile(localPath, 'utf8');
      } catch {}
      throw new Error(detail || `PDF download failed (${result.statusCode})`);
    }
    return localPath;
  };

  const onSharePdf = async () => {
    setBusy(true);
    try {
      const localPath = await downloadReceiptPdf();
      await Share.open({
        title: `Receipt ${receipt.receiptNumber}`,
        url: `file://${localPath}`,
        type: 'application/pdf',
        filename: `${receipt.receiptNumber}.pdf`,
        failOnCancel: false,
      });
    } catch (error) {
      if (!error?.message?.toLowerCase().includes('cancel')) {
        Alert.alert(
          'Share failed',
          error.message || 'Could not share the PDF receipt.',
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const rows = [
    ['Bill / Receipt Number', receipt.billNumber || receipt.receiptNumber],
    ['Customer Name', receipt.customerName],
    ['Customer Mobile', receipt.customerMobile],
    ['Fee Structure', receipt.feeName],
    ['Total Fee', formatINR(receipt.totalFee)],
    ['Amount Paid', formatINR(receipt.amountPaid)],
    ['Balance Due', formatINR(receipt.balanceDue)],
    ['Payment Status', receipt.paymentStatus],
    ['Payment Date', formatReceiptDate(receipt.paymentDate)],
    ['Payment Method', receipt.paymentMethod],
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.receiptPaper}>
        <View style={styles.orgHeader}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>{organization.logoText}</Text>
          </View>
          <View style={styles.orgInfo}>
            <Text style={styles.orgName}>{organization.name}</Text>
            <Text style={styles.orgSub}>{organization.address}</Text>
            <Text style={styles.orgSub}>{organization.phone}</Text>
          </View>
        </View>

        <View style={styles.banner}>
          <Text style={styles.bannerText}>OFFICIAL PAYMENT RECEIPT</Text>
        </View>

        {rows.map(([label, val]) => (
          <View key={label} style={styles.row}>
            <Text style={styles.rowLabel}>{label}</Text>
            <Text style={styles.rowValue}>{val}</Text>
          </View>
        ))}

        <Text style={styles.footerNote}>
          Thank you for your payment. Keep this receipt for your records.
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.whatsappBtn, busy && styles.disabledBtn]}
        onPress={onSendPdfWhatsApp}
        disabled={busy}
      >
        <Text style={styles.btnText}>
          {busy ? 'Preparing receipt…' : 'Send PDF via WhatsApp'}
        </Text> 
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.shareBtn, busy && styles.disabledBtn]}
        onPress={onSharePdf}
        disabled={busy}
      >
        <Text style={styles.btnText}>Share PDF Receipt</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.pdfBtn, busy && styles.disabledBtn]}
        onPress={onGeneratePdf}
        disabled={busy}
      >
        <Text style={styles.pdfBtnText}>
          {busy ? 'Preparing PDF…' : 'Generate & Open PDF Receipt'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ivory },
  content: { padding: 16, paddingBottom: 36 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: COLORS.maroon },
  receiptPaper: {
    backgroundColor: COLORS.ivory,
    borderRadius: 14,
    padding: 18,
    marginBottom: 16,
    elevation: 2,
  },
  orgHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gold,
  },
  logoBadge: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.maroon,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  logoText: { color: COLORS.ivory, fontSize: 24, fontWeight: '700' },
  orgInfo: { flex: 1 },
  orgName: { fontSize: 17, fontWeight: '700', color: COLORS.maroon },
  orgSub: { fontSize: 12, color: COLORS.maroon, marginTop: 1 },
  banner: {
    backgroundColor: COLORS.ivory,
    paddingVertical: 8,
    borderRadius: 8,
    marginVertical: 14,
    alignItems: 'center',
  },
  bannerText: {
    color: COLORS.maroon,
    fontWeight: '700',
    fontSize: 12,
    letterSpacing: 0.8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.ivory,
  },
  rowLabel: { color: COLORS.maroon, fontSize: 13 },
  rowValue: {
    color: COLORS.maroon,
    fontWeight: '700',
    fontSize: 13,
    textAlign: 'right',
    flex: 1,
    marginLeft: 12,
  },
  footerNote: {
    marginTop: 14,
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.maroon,
  },
  whatsappBtn: {
    backgroundColor: COLORS.maroon,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  shareBtn: {
    backgroundColor: COLORS.maroon,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  btnText: { color: COLORS.ivory, fontWeight: '700', fontSize: 15 },
  pdfBtn: {
    backgroundColor: COLORS.ivory,
    borderWidth: 1.5,
    borderColor: COLORS.maroon,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  pdfBtnText: { color: COLORS.maroon, fontWeight: '700', fontSize: 15 },
  disabledBtn: { opacity: 0.6 },
});
