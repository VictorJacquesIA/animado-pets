// =============================================================================
// Tipos globais do projeto Animado Pets
// =============================================================================

// --- Usuário / Assinante ---

export type UserRole = "customer" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: Date;
}

// --- Planos de assinatura ---

export type PlanInterval = "monthly" | "quarterly" | "annual";

export interface Plan {
  id: string;
  name: string;
  description: string;
  priceInCents: number;
  interval: PlanInterval;
  features: string[];
  highlighted?: boolean; // Destaque na página de planos
}

// --- Assinatura ---

export type SubscriptionStatus =
  | "active"
  | "paused"
  | "canceled"
  | "past_due"
  | "trialing";

export interface Subscription {
  id: string;
  userId: string;
  planId: string;
  status: SubscriptionStatus;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
}

// --- Pedido / Box ---

export type OrderStatus =
  | "pending"
  | "processing"
  | "shipped"
  | "delivered"
  | "canceled";

export interface Order {
  id: string;
  subscriptionId: string;
  status: OrderStatus;
  trackingCode?: string;
  deliveredAt?: Date;
  createdAt: Date;
}

// --- Produto ---

export interface Product {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  category: string;
  brand?: string;
}

// --- API responses ---

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface ApiError {
  message: string;
  code?: string;
  statusCode: number;
}

// --- Formulários ---

export interface LoginFormData {
  email: string;
  password: string;
}

export interface RegisterFormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}
