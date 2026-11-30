export const toPaise = value => {
  const num = typeof value === 'string' ? parseFloat(value) : Number(value);
  if (!Number.isFinite(num)) {
    return 0;
  }
  return Math.round((num + Number.EPSILON) * 100);
};

export const fromPaise = paise => Number((paise / 100).toFixed(2));

export const round2 = value => fromPaise(toPaise(value));

export const addMoney = (a, b) => fromPaise(toPaise(a) + toPaise(b));

export const subtractMoney = (a, b) => fromPaise(toPaise(a) - toPaise(b));

export const formatINR = n => {
  const rounded = round2(n || 0);
  const hasDecimals = toPaise(rounded) % 100 !== 0;
  return (
    '₹' +
    rounded.toLocaleString('en-IN', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
};
