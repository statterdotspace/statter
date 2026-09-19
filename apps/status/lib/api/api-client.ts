import axios from 'axios';
import { ENV_CONFIG } from '@/lib/config/env';

/**
 * Public status pages have no session and no workspace, so a single
 * credentialed-but-workspace-free client is all they need. `withCredentials`
 * stays on so the password-unlock cookie is sent back on later requests.
 */
const apiDefault = axios.create({
  baseURL: ENV_CONFIG.API_URL,
  withCredentials: true,
});

export { apiDefault };
