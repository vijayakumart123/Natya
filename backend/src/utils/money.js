function toPaise(value) {
  const num = typeof value === 'string' ? parseFloat(value) : Number(value);
  if (!Number.isFinite(num)) {
    return 0;
  }
  return Math.round((num + Number.EPSILON) * 100);
}

function fromPaise(paise) {
  return Number((paise / 100).toFixed(2));
}

function formatINR(value) {
  const rounded = fromPaise(toPaise(value || 0));
  const hasDecimals = toPaise(rounded) % 100 !== 0;
  return (
    'Rs. ' +
    rounded.toLocaleString('en-IN', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}

function computeStatus(paidPaise, totalPaise) {
  if (paidPaise <= 0) {
    return 'UNPAID';
  }
  if (paidPaise >= totalPaise) {
    return 'PAID';
  }
  return 'PARTIAL';
}

module.exports = {
  toPaise,
  fromPaise,
  formatINR,
  computeStatus,
};
