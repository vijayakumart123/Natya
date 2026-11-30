import { ROLES } from '../data/dummy';
import { formatINR } from './money';

export const PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: [
    'viewUsers',
    'createUsers',
    'blockUsers',
    'manageFees',
    'viewBills',
    'viewReceipts',
    'viewOutstanding',
    'viewReports',
  ],
  [ROLES.ADMIN]: [
    'viewUsers',
    'blockUsers',
    'viewBills',
    'viewReceipts',
    'viewOutstanding',
    'viewReports',
  ],
  [ROLES.USER]: [
    'createBills',
    'searchCustomers',
    'recordPayments',
    'viewBills',
    'viewReceipts',
  ],
};

export const can = (role, permission) =>
  !!PERMISSIONS[role] && PERMISSIONS[role].includes(permission);

export const canBlockTarget = (actorRole, targetRole) => {
  if (actorRole === ROLES.SUPER_ADMIN) {
    return targetRole === ROLES.ADMIN || targetRole === ROLES.USER;
  }
  if (actorRole === ROLES.ADMIN) {
    return targetRole === ROLES.USER;
  }
  return false;
};

export { formatINR };
