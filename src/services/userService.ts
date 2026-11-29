import {
  DAILY_BONUS_SCHEDULE,
  INITIAL_USER_PROFILE,
  SAMPLE_ACTIVITIES,
  SAMPLE_ADS,
  SAMPLE_NOTIFICATIONS,
  SAMPLE_REFERRALS,
  SAMPLE_SURVEYS,
  SAMPLE_TICKETS,
} from '../data/sampleData';
import type {
  ActivityRecord,
  AdCampaign,
  DailyBonusDay,
  NotificationItem,
  ReferralMember,
  SupportTicket,
  SurveyItem,
  UserProfile,
} from '../types';
import { isFirebaseConfigured } from './firebase';
import { FIREBASE_COLLECTIONS } from './firebaseConfig';

export const userService = {
  dataSourceMode: isFirebaseConfigured ? 'firebase' : 'preview',
  collections: FIREBASE_COLLECTIONS,

  getProfile(): UserProfile {
    return { ...INITIAL_USER_PROFILE };
  },

  getActivities(): ActivityRecord[] {
    return [...SAMPLE_ACTIVITIES];
  },

  getAds(): AdCampaign[] {
    return SAMPLE_ADS.filter((ad) => ad.status === 'active');
  },

  getSurveys(): SurveyItem[] {
    return SAMPLE_SURVEYS.filter((s) => s.status === 'active');
  },

  getDailyBonusSchedule(): DailyBonusDay[] {
    return [...DAILY_BONUS_SCHEDULE];
  },

  getReferrals(): ReferralMember[] {
    return [...SAMPLE_REFERRALS];
  },

  getNotifications(): NotificationItem[] {
    return [...SAMPLE_NOTIFICATIONS];
  },

  getSupportTickets(): SupportTicket[] {
    return [...SAMPLE_TICKETS];
  },
};
