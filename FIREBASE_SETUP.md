# Firebase Configuration Instructions — Ad View Earn

## 1. Environment Variables
Copy `.env.example` to `.env` and fill in your Firebase project's public Web SDK values (or use the auto-provisioned `firebase-applet-config.json` in AI Studio):

```env
VITE_FIREBASE_API_KEY="YOUR_WEB_API_KEY"
VITE_FIREBASE_AUTH_DOMAIN="your-project.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-project.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="YOUR_SENDER_ID"
VITE_FIREBASE_APP_ID="YOUR_WEB_APP_ID"
VITE_FIREBASE_DATABASE_ID="(default)"
```

## 2. Enable Authentication Providers
In the Firebase Console (`Authentication → Sign-in method`):
1. Enable **Google** sign-in (already enabled via AI Studio provisioning).
2. Enable **Email/Password** sign-in to activate user registration, email/password login, and forgot-password reset flows.

## 3. Deploy Firestore & Storage Security Rules
Security rules are defined in `firestore.rules` and `storage.rules`:
```bash
firebase deploy --only firestore:rules,storage
```

## 4. Deploy Cloud Functions for Financial Operations
All wallet balance changes, reward claims, and withdrawal approvals run exclusively on Firebase Cloud Functions (`functions/src/index.ts`):
```bash
cd functions
npm install
npm run build
cd ..
firebase deploy --only functions
```

## 5. Grant Admin Custom Claims
Admin routes (`/admin`) verify Firebase custom claims (`admin: true`). Grant admin access to a user via the Firebase Admin SDK:
```js
await admin.auth().setCustomUserClaims('TARGET_USER_UID', { admin: true });
```
After setting the custom claim, sign out and sign back in at `/admin/login` to refresh the ID token.
