import { authService } from '../services/authService.js';
import { loginUrl } from '../config/navigation.js';

export const requireCustomer = async (
  destination = window.location.pathname + window.location.search,
  flow,
  { replace = false } = {}
) => {
  await authService.init();
  if (authService.isAuthenticated()) return true;
  const url = loginUrl(destination, flow);
  if (replace) window.location.replace(url);
  else window.location.assign(url);
  return false;
};

const resumeKey = 'ccc_auth_action';

export const rememberAuthAction = (destination, flow) => {
  sessionStorage.setItem(resumeKey, JSON.stringify({ destination, flow }));
};

export const consumeAuthAction = flow => {
  const destination = window.location.pathname + window.location.search;
  try {
    const pending = JSON.parse(sessionStorage.getItem(resumeKey));
    if (pending?.destination !== destination || pending.flow !== flow) return false;
    sessionStorage.removeItem(resumeKey);
    return true;
  } catch {
    return false;
  }
};
