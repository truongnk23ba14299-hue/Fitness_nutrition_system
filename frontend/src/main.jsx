import React from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import App from './App';
import { GOOGLE_CLIENT_ID, isGoogleOAuthConfigured } from './components/auth/GoogleAuthButton';
import './index.css';

const rootApp = isGoogleOAuthConfigured ? (
  <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID} locale="vi">
    <App />
  </GoogleOAuthProvider>
) : (
  <App />
);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>{rootApp}</React.StrictMode>
);
