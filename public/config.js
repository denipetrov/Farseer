// Runtime configuration. In the cluster this file is replaced by a ConfigMap
// (deploy/helm/farseer/templates/configmap.yaml), so one image serves every environment.
// Locally, leave values empty to fall back to VITE_* variables from .env.local.
window.__FARSEER_CONFIG__ = {
  soulseekerApiUrl: '',
  gearAssetsUrl: '',
  // Battle.net login: leave unset locally to use VITE_LOGIN_ENABLED
  // Google (production only; leave empty locally so dev visits are not counted):
  gaMeasurementId: '',
  adsenseClientId: '',
  adSlots: { homeLeft: '', homeRight: '' },
};
