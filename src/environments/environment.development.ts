import { Environment } from './environment.model';

const commonIP = 'https://helping-daffodil-sanction.ngrok-free.dev/';
const clinicianIP = 'https://helping-daffodil-sanction.ngrok-free.dev/';

const COMMON_API = `${commonIP}common-api/`;

const CLINICIAN_API = `${clinicianIP}tbmja-api/`;

export const environment: Environment = {
  production: false,
  apiBaseUrl: CLINICIAN_API,
  authApiUrl: COMMON_API,
  extendSessionUrl: `${CLINICIAN_API}common/extend/redisSession`,
  // Both services above are answered by the in-browser mock while this is true.
  skipNgrokWarning: true, // dev tunnel host above is ngrok
  useMockApi: false,
  sessionWarnAfterMs: 27 * 60 * 1000,
  encKey: '',
  viewer: {
    annotations: true,
    measurements: false,
  },
};
