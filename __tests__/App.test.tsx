/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

jest.mock('react-native-share', () => ({
  __esModule: true,
  default: {
    Social: { WHATSAPP: 'whatsapp' },
    open: jest.fn(),
    shareSingle: jest.fn(),
  },
}));
jest.mock('react-native-fs', () => ({
  __esModule: true,
  default: {
    CachesDirectoryPath: '/cache',
    downloadFile: jest.fn(),
    readFile: jest.fn(),
  },
}));
jest.mock('react-native-file-viewer', () => ({
  __esModule: true,
  default: { open: jest.fn() },
}));

test('renders correctly', async () => {
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<App />);
  });
});
