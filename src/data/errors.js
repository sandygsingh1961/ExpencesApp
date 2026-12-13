// Error codes the app can show. `action` picks the main button: home | login | retry | back.
export const ERROR_CODES = {
  400: { icon: '⚠️', title: 'Bad Request', message: 'Something in the request was not valid. Please check what you entered and try again.', action: 'back' },
  401: { icon: '🔒', title: 'Please Log In', message: 'You need to log in with your mobile number to see this page.', action: 'login' },
  403: { icon: '⛔', title: 'Access Denied', message: 'You do not have permission to open this page.', action: 'home' },
  404: { icon: '🧭', title: 'Page Not Found', message: 'The page you are looking for does not exist or may have been moved.', action: 'home' },
  408: { icon: '⏱️', title: 'Request Timed Out', message: 'The server took too long to respond. Please try again.', action: 'retry' },
  429: { icon: '🚦', title: 'Too Many Requests', message: 'You tried too many times. Please wait a moment and try again.', action: 'retry' },
  500: { icon: '💥', title: 'Something Went Wrong', message: 'An unexpected error happened on our side. Please try again.', action: 'retry' },
  502: { icon: '🔌', title: 'Bad Gateway', message: 'We got a bad response from the server. Please try again shortly.', action: 'retry' },
  503: { icon: '🛠️', title: 'Service Unavailable', message: 'The service is down for maintenance or overloaded. Please try again later.', action: 'retry' },
  504: { icon: '🐌', title: 'Gateway Timeout', message: 'The server is taking too long to answer. Please try again later.', action: 'retry' },
};

// Shown when the phone has no internet connection (not an HTTP status).
export const OFFLINE_ERROR = {
  icon: '📡',
  title: 'No Internet Connection',
  message: 'Please check your Wi-Fi or mobile data and try again.',
  action: 'retry',
};
