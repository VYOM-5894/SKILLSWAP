export type SkillLevel = "Beginner" | "Intermediate" | "Advanced";
export type SkillRelationType = "offer" | "want";
export type MatchType = "mutual" | "partial" | "explore";
export type SwapStatus = "pending" | "accepted" | "declined" | "completed" | "cancelled";
export type BoardRequestStatus = "open" | "awaiting_creator" | "matched" | "withdrawn";

export interface TrackEventView {
  id: number;
  boardRequestId: number;
  actorName: string;
  eventType: string;
  detail: string;
  createdAt: string;
}

export interface BoardRequestView {
  id: number;
  creatorId: number;
  creatorName: string;
  creatorAvatarColor: string;
  creatorPlanTier?: PlanTier;
  offerSkillName: string;
  wantSkillName: string;
  level: string;
  city: string;
  availability: string;
  notes: string;
  attachmentName: string;
  attachmentNote: string;
  responderId: number | null;
  responderName: string | null;
  responderNote: string;
  creatorAccepted: boolean;
  responderAccepted: boolean;
  status: BoardRequestStatus;
  linkedSwapId: number | null;
  createdAt: string;
  updatedAt: string;
  removedFromLiveAt: string | null;
  events?: TrackEventView[];
}

export type SessionStatus = "scheduled" | "verified" | "missed";
export type EscrowStatus = "locked" | "released" | "forfeited_to_a" | "forfeited_to_b";

export interface SwapSessionView {
  id: number;
  swapRequestId: number;
  teacherId: number;
  teacherName: string;
  learnerId: number;
  learnerName: string;
  topic: string;
  scheduledFor: string;
  durationMins: number;
  teacherConfirmed: boolean;
  learnerConfirmed: boolean;
  status: SessionStatus;
  createdAt: string;
  verifiedAt: string | null;
}

export interface SwapEscrowView {
  swapRequestId: number;
  stakePerUser: number;
  userAId: number;
  userBId: number;
  status: EscrowStatus;
  settledAt: string | null;
}

export interface AccountabilityLogView {
  id: number;
  userId: number;
  userName: string;
  swapRequestId: number | null;
  eventType: string;
  creditDelta: number;
  trustDelta: number;
  detail: string;
  createdAt: string;
}

export interface SkillItem {
  id: number; // user_skills.id
  skillId: number; // skills.id
  name: string;
  slug: string;
  category: string;
  type: SkillRelationType;
  level: SkillLevel;
  notes: string;
}

export type UserRole = "user" | "admin";
export type PlanTier = "free" | "pro";

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  planTier: PlanTier;
  planExpiresAt: string | null;
  verifiedBadge: boolean;
  bio: string;
  location: string;
  availability: string;
  avatarColor: string;
  trustScore: number;
  skillCredits: number;
  teachingStreak: number;
  defaultsCount: number;
  restrictedUntil: string | null;
  createdAt: string;
  offers: SkillItem[];
  wants: SkillItem[];
}

export interface PublicUserCard {
  id: number;
  name: string;
  bio: string;
  location: string;
  availability: string;
  avatarColor: string;
  trustScore: number;
  teachingStreak: number;
  planTier?: PlanTier;
  verifiedBadge?: boolean;
  offers: SkillItem[];
  wants: SkillItem[];
}

export interface MatchResult {
  user: PublicUserCard;
  matchType: MatchType;
  matchScore: number;
  theyTeachMe: SkillItem[]; // skills candidate offers that current user wants
  iTeachThem: SkillItem[];  // skills current user offers that candidate wants
  existingSwapStatus: SwapStatus | null;
  existingSwapId: number | null;
}

export interface SwapMessageView {
  id: number;
  swapRequestId: number;
  senderId: number;
  senderName: string;
  senderAvatarColor: string;
  body: string;
  createdAt: string;
}

export interface SwapRequestView {
  id: number;
  status: SwapStatus;
  message: string;
  createdAt: string;
  updatedAt: string;
  isSender: boolean;
  offeredSkill: {
    id: number;
    name: string;
    category: string;
  };
  requestedSkill: {
    id: number;
    name: string;
    category: string;
  };
  partner: {
    id: number;
    name: string;
    location: string;
    availability: string;
    avatarColor: string;
  };
  messageCount: number;
  lastMessageAt: string | null;
}

export type OrderItemType = "pro_monthly" | "pro_yearly" | "credit_pack" | "workshop_seat";

export interface CreditPackSpec {
  id: number;
  code: string;
  label: string;
  credits: number;
  priceInr: number;
  tagline: string;
}

export interface PricingCatalog {
  proMonthlyInr: number;
  proYearlyInr: number;
  workshopFeePercent: number;
  workshopMinTrust: number;
  workshopMinStreak: number;
  freeBoardPostLimit: number;
  creditPacks: CreditPackSpec[];
}

export interface PaymentOrderView {
  id: number;
  orderRef: string;
  userId: number;
  userName?: string;
  itemType: OrderItemType;
  itemRefId: number | null;
  itemLabel: string;
  amountInr: number;
  platformFeeInr: number;
  creatorPayoutInr: number;
  creditsGranted: number;
  paymentMethod: string;
  status: "created" | "paid" | "failed";
  createdAt: string;
  paidAt: string | null;
}

export interface WorkshopView {
  id: number;
  hostId: number;
  hostName: string;
  hostAvatarColor: string;
  hostTrustScore: number;
  hostVerified: boolean;
  title: string;
  skillName: string;
  category: string;
  city: string;
  scheduledFor: string;
  durationMins: number;
  priceInr: number;
  maxSeats: number;
  seatsBooked: number;
  description: string;
  status: "open" | "completed" | "cancelled";
  enrolledByViewer?: boolean;
  createdAt: string;
}

export interface CohortInquiryView {
  id: number;
  orgName: string;
  contactName: string;
  contactEmail: string;
  orgType: "college" | "company" | "bootcamp";
  seatCount: number;
  goals: string;
  status: "new" | "contacted" | "active";
  createdAt: string;
}
