import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile as updateFirebaseAuthProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  storage,
} from './firebase';
import { FIREBASE_COLLECTIONS } from './firebaseConfig';

function generateReferralCode(name: string, uid: string): string {
  const cleanName = name
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4);
  const uidPart = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5);
  return `AVE${cleanName || 'USER'}${uidPart}`.slice(0, 14);
}

export function mapAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'এই ইমেইল দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট তৈরি আছে।';
    case 'auth/invalid-email':
      return 'সঠিক ইমেইল ঠিকানা দিন।';
    case 'auth/weak-password':
      return 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।';
    case 'auth/too-many-requests':
      return 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
    case 'auth/popup-closed-by-user':
      return 'লগইন পপআপ বন্ধ করা হয়েছে।';
    case 'auth/operation-not-allowed':
      return 'Firebase Console-এ Email/Password সাইন-ইন চালু করতে হবে (Authentication → Sign-in method)।';
    default:
      return error instanceof Error ? error.message : 'অথেনটিকেশন সম্পন্ন করা যায়নি।';
  }
}

export async function ensureUserDocuments(
  user: User,
  defaults?: { name?: string; phone?: string; referredBy?: string }
): Promise<void> {
  if (!db) return;

  const userRef = doc(db, FIREBASE_COLLECTIONS.users, user.uid);
  const walletRef = doc(db, FIREBASE_COLLECTIONS.wallets, user.uid);

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${FIREBASE_COLLECTIONS.users}/${user.uid}`);
  }

  if (!userSnap.exists()) {
    const safeName = (defaults?.name || user.displayName || 'ব্যবহারকারী').trim().slice(0, 100);
    const safeEmail = (user.email || '').trim().slice(0, 150);
    const safePhone = (defaults?.phone || user.phoneNumber || '').trim().slice(0, 30);
    const referralCode = generateReferralCode(safeName, user.uid);

    const userPayload: Record<string, unknown> = {
      uid: user.uid,
      name: safeName,
      email: safeEmail,
      phone: safePhone,
      district: 'ঢাকা',
      referralCode,
      accountStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (user.photoURL) {
      userPayload.avatarUrl = user.photoURL.slice(0, 500);
    }
    if (defaults?.referredBy && defaults.referredBy.trim()) {
      userPayload.referredBy = defaults.referredBy.trim().toUpperCase().slice(0, 32);
    }

    try {
      await setDoc(userRef, userPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${FIREBASE_COLLECTIONS.users}/${user.uid}`);
    }
  }

  let walletSnap;
  try {
    walletSnap = await getDoc(walletRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${FIREBASE_COLLECTIONS.wallets}/${user.uid}`);
  }

  // Strictly initialize zeroed wallet only; users can NEVER mutate balances directly
  if (!walletSnap.exists()) {
    try {
      await setDoc(walletRef, {
        userId: user.uid,
        availableBalance: 0,
        totalEarnings: 0,
        totalWithdrawals: 0,
        pendingWithdrawalAmount: 0,
        totalDeposits: 0,
        todayEarnings: 0,
        dailyAdsWatched: 0,
        currentStreak: 0,
        totalReferrals: 0,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${FIREBASE_COLLECTIONS.wallets}/${user.uid}`);
    }
  }
}

export const authService = {
  isReady: isFirebaseConfigured,

  async registerWithEmail(params: {
    name: string;
    email: string;
    phone: string;
    password: string;
    referredBy?: string;
  }): Promise<User> {
    if (!auth) throw new Error('Firebase is not configured.');
    const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
    await updateFirebaseAuthProfile(cred.user, { displayName: params.name.trim() });
    await ensureUserDocuments(cred.user, {
      name: params.name,
      phone: params.phone,
      referredBy: params.referredBy,
    });
    return cred.user;
  },

  async loginWithEmail(email: string, password: string): Promise<User> {
    if (!auth) throw new Error('Firebase is not configured.');
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await ensureUserDocuments(cred.user);
    return cred.user;
  },

  async loginWithGoogle(): Promise<User> {
    if (!auth) throw new Error('Firebase is not configured.');
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    await ensureUserDocuments(cred.user);
    return cred.user;
  },

  async logout(): Promise<void> {
    if (!auth) return;
    await signOut(auth);
  },

  async sendPasswordReset(email: string): Promise<void> {
    if (!auth) throw new Error('Firebase is not configured.');
    await sendPasswordResetEmail(auth, email.trim());
  },

  async updateUserProfileDoc(
    uid: string,
    patch: { name: string; phone: string; district: string; avatarUrl?: string }
  ): Promise<void> {
    if (!db) throw new Error('Firestore is not configured.');
    const userRef = doc(db, FIREBASE_COLLECTIONS.users, uid);
    const payload: Record<string, unknown> = {
      name: patch.name.trim().slice(0, 100),
      phone: patch.phone.trim().slice(0, 30),
      district: patch.district.trim().slice(0, 60),
      updatedAt: serverTimestamp(),
    };
    if (patch.avatarUrl !== undefined) {
      payload.avatarUrl = patch.avatarUrl.slice(0, 500);
    }

    try {
      await updateDoc(userRef, payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${FIREBASE_COLLECTIONS.users}/${uid}`);
    }

    if (auth?.currentUser) {
      await updateFirebaseAuthProfile(auth.currentUser, {
        displayName: patch.name.trim().slice(0, 100),
        ...(patch.avatarUrl ? { photoURL: patch.avatarUrl } : {}),
      });
    }
  },

  async uploadProfileAvatar(uid: string, file: File): Promise<string> {
    if (!storage) throw new Error('Firebase Storage কনফিগার করা নেই।');
    const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
    if (!allowedTypes.has(file.type.toLowerCase())) {
      throw new Error('শুধুমাত্র PNG, JPG, WebP অথবা GIF ছবি আপলোড করুন।');
    }
    if (file.size > 2 * 1024 * 1024) {
      throw new Error('ছবির সাইজ ২ মেগাবাইটের কম হতে হবে।');
    }
    const safeExt = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
    const avatarRef = ref(storage, `users/${uid}/avatar/avatar_${Date.now()}.${safeExt}`);
    await uploadBytes(avatarRef, file, { contentType: file.type });
    return getDownloadURL(avatarRef);
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    if (!auth?.currentUser || !auth.currentUser.email) {
      throw new Error('অনুগ্রহ করে প্রথমে লগইন করুন।');
    }
    const credential = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
    await reauthenticateWithCredential(auth.currentUser, credential);
    await updatePassword(auth.currentUser, newPassword);
  },

  async checkIsAdmin(user: User): Promise<boolean> {
    try {
      const tokenResult = await user.getIdTokenResult(true);
      if (tokenResult.claims.admin === true || tokenResult.claims.role === 'admin') {
        return true;
      }
      if (user.email === 'frofficialbd1@gmail.com' && user.emailVerified) {
        return true;
      }
      if (db) {
        const adminDoc = await getDoc(doc(db, FIREBASE_COLLECTIONS.admins, user.uid));
        if (adminDoc.exists()) return true;
      }
    } catch {
      // Fallback safely to false if lookup fails
    }
    return false;
  },
};
