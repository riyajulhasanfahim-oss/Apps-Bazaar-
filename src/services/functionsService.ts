import { httpsCallable } from 'firebase/functions';
import type { AdProvider, PaymentMethod, SurveyProvider } from '../types';
import { functions } from './firebase';

export interface CloudFunctionResult<T = Record<string, unknown>> {
  ok: boolean;
  message: string;
  data?: T;
}

export interface StartAdSessionData {
  sessionId: string;
  nonce: string;
  requiredDurationSec: number;
  provider: AdProvider;
  adUnitId: string;
}

export interface StartSurveySessionData {
  completionId: string;
  status: string;
  provider: SurveyProvider;
  surveyUrl: string;
}

function assertFunctions() {
  if (!functions) {
    throw new Error(
      'Firebase Cloud Functions সংযুক্ত নয়। অনুগ্রহ করে Firebase কনফিগার করুন এবং functions ডিপ্লয় করুন।'
    );
  }
  return functions;
}

export const functionsService = {
  async startAdSession(adId: string): Promise<CloudFunctionResult<StartAdSessionData>> {
    const fn = httpsCallable<{ adId: string }, CloudFunctionResult<StartAdSessionData>>(
      assertFunctions(),
      'startAdSession'
    );
    const res = await fn({ adId });
    return res.data;
  },

  async verifyAdSession(payload: {
    sessionId: string;
    providerTransactionId?: string;
    providerSignature?: string;
  }): Promise<CloudFunctionResult<{ status: string; reward: number }>> {
    const fn = httpsCallable<
      { sessionId: string; providerTransactionId?: string; providerSignature?: string },
      CloudFunctionResult<{ status: string; reward: number }>
    >(assertFunctions(), 'verifyAdSession');
    const res = await fn(payload);
    return res.data;
  },

  async startSurveySession(surveyId: string): Promise<CloudFunctionResult<StartSurveySessionData>> {
    const fn = httpsCallable<{ surveyId: string }, CloudFunctionResult<StartSurveySessionData>>(
      assertFunctions(),
      'startSurveySession'
    );
    const res = await fn({ surveyId });
    return res.data;
  },

  async submitSurveyCompletion(
    surveyId: string,
    answers: Record<string, string>
  ): Promise<CloudFunctionResult<{ reward: number }>> {
    const fn = httpsCallable<
      { surveyId: string; answers: Record<string, string> },
      CloudFunctionResult<{ reward: number }>
    >(assertFunctions(), 'submitSurveyCompletion');
    const res = await fn({ surveyId, answers });
    return res.data;
  },

  async claimDailyBonus(): Promise<
    CloudFunctionResult<{ reward: number; streak: number; dayKey: string }>
  > {
    const fn = httpsCallable<
      Record<string, never>,
      CloudFunctionResult<{ reward: number; streak: number; dayKey: string }>
    >(assertFunctions(), 'claimDailyBonus');
    const res = await fn({});
    return res.data;
  },

  async requestWithdrawal(payload: {
    method: 'bKash' | 'Nagad' | 'Rocket';
    accountNumber: string;
    amount: number;
    idempotencyKey: string;
  }): Promise<CloudFunctionResult<{ requestId: string; fee: number; netAmount: number }>> {
    const fn = httpsCallable<
      {
        method: 'bKash' | 'Nagad' | 'Rocket';
        accountNumber: string;
        amount: number;
        idempotencyKey: string;
      },
      CloudFunctionResult<{ requestId: string; fee: number; netAmount: number }>
    >(assertFunctions(), 'requestWithdrawal');
    const res = await fn(payload);
    return res.data;
  },

  async reviewWithdrawalRequest(payload: {
    requestId: string;
    status: 'approved' | 'paid' | 'rejected';
    note?: string;
    transactionReference?: string;
  }): Promise<CloudFunctionResult> {
    const fn = httpsCallable<
      {
        requestId: string;
        status: 'approved' | 'paid' | 'rejected';
        note?: string;
        transactionReference?: string;
      },
      CloudFunctionResult
    >(assertFunctions(), 'reviewWithdrawalRequest');
    const res = await fn(payload);
    return res.data;
  },

  async submitDepositRequest(payload: {
    method: 'bKash' | 'Nagad' | 'Rocket';
    amount: number;
    paymentTransactionId: string;
    paymentReference: string;
    idempotencyKey: string;
  }): Promise<CloudFunctionResult<{ depositId: string }>> {
    const fn = httpsCallable<
      {
        method: 'bKash' | 'Nagad' | 'Rocket';
        amount: number;
        paymentTransactionId: string;
        paymentReference: string;
        idempotencyKey: string;
      },
      CloudFunctionResult<{ depositId: string }>
    >(assertFunctions(), 'submitDepositRequest');
    const res = await fn(payload);
    return res.data;
  },

  async reviewDepositRequest(payload: {
    depositId: string;
    status: 'approved' | 'rejected';
    adminNote?: string;
  }): Promise<CloudFunctionResult> {
    const fn = httpsCallable<
      {
        depositId: string;
        status: 'approved' | 'rejected';
        adminNote?: string;
      },
      CloudFunctionResult
    >(assertFunctions(), 'reviewDepositRequest');
    const res = await fn(payload);
    return res.data;
  },

  async registerReferralAttribution(payload: {
    referralCode: string;
  }): Promise<CloudFunctionResult<{ qualifiedNow: boolean; bonusCredited: number }>> {
    const fn = httpsCallable<
      { referralCode: string },
      CloudFunctionResult<{ qualifiedNow: boolean; bonusCredited: number }>
    >(assertFunctions(), 'registerReferralAttribution');
    const res = await fn(payload);
    return res.data;
  },

  async evaluateReferralReward(): Promise<
    CloudFunctionResult<{ qualifiedNow: boolean; bonusCredited: number }>
  > {
    const fn = httpsCallable<
      Record<string, never>,
      CloudFunctionResult<{ qualifiedNow: boolean; bonusCredited: number }>
    >(assertFunctions(), 'evaluateReferralReward');
    const res = await fn({});
    return res.data;
  },

  async adminSetUserStatus(payload: {
    uid: string;
    status: 'active' | 'suspended';
  }): Promise<CloudFunctionResult> {
    const fn = httpsCallable<
      { uid: string; status: 'active' | 'suspended' },
      CloudFunctionResult
    >(assertFunctions(), 'adminSetUserStatus');
    const res = await fn(payload);
    return res.data;
  },

  async setAdminRole(payload: {
    uid: string;
    isAdmin: boolean;
  }): Promise<CloudFunctionResult> {
    const fn = httpsCallable<{ uid: string; isAdmin: boolean }, CloudFunctionResult>(
      assertFunctions(),
      'setAdminRole'
    );
    const res = await fn(payload);
    return res.data;
  },
};
