// Keep the existing BookNest Flask API address.
// A Google Web OAuth Client ID is PUBLIC configuration, not a secret.
export const environment = {
  production: false,
  apiUrl: 'http://127.0.0.1:5000/api/v1.0',
  googleClientId: '959345079797-5oqlnks4clr4uoeirf19sfhgoe71jnrl.apps.googleusercontent.com' // Paste the client ID from Google Cloud here, e.g. xxxxx.apps.googleusercontent.com
};
