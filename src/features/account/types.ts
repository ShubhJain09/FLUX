import type { StudioDocument } from '../studio/model/document';
import type { Headline } from '../studio/state/studioView';

/** Shared account types. This module has no Firebase import so any bundle may use it. */

export type AuthProviderId = 'password' | 'google.com' | string;

export interface SessionUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providers: AuthProviderId[];
  /** ISO strings from Firebase Auth metadata. */
  createdAt: string | null;
  lastSignInAt: string | null;
}

/** 'error': Firebase could not be loaded or did not initialise in time; protected pages offer a retry. */
export type SessionStatus = 'unconfigured' | 'loading' | 'signed-out' | 'signed-in' | 'error';

export interface Session {
  status: SessionStatus;
  user: SessionUser | null;
  /** From the protected roles collection; never from anything the user can write. */
  isAdmin: boolean;
  /** Application-level suspension set by an administrator (enforced by Firestore rules). */
  suspended: boolean;
  /** True when talking to local Firebase emulators instead of a real project. */
  emulator: boolean;
}

export type MapQualityPreference = 'auto' | 'high' | 'balanced' | 'low';
export type DefaultViewPreference = '3d' | 'plan' | 'schematic';

export interface Preferences {
  mapQuality: MapQualityPreference;
  defaultView: DefaultViewPreference;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string | null;
  photoURL: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  preferences: Preferences;
  status: 'active' | 'suspended';
}

export interface ProjectSummary {
  id: string;
  name: string;
  createdAt: Date | null;
  updatedAt: Date | null;
  /** Incremented on every save; used to refuse silent overwrites. */
  revision: number;
  junctions: number;
  roads: number;
  sensors: number;
  /** Solver classification at save time (engine-derived). */
  status: Headline;
}

export interface Project extends ProjectSummary {
  document: StudioDocument;
}

export interface ActivityRecord {
  id: string;
  uid: string;
  type: ActivityType;
  at: Date | null;
}

export type ActivityType = 'sign-up' | 'sign-in' | 'project-create' | 'project-save' | 'project-delete';

export interface AdminStats {
  /** Documents in the users collection (profiles created on first sign-in), not Auth accounts. */
  registeredProfiles: number;
  savedProjects: number;
  suspendedProfiles: number;
  administrators: number;
}

/** Thrown when a save would overwrite a newer cloud version. */
export class ProjectConflictError extends Error {
  constructor(readonly cloudRevision: number) {
    super('This project was changed elsewhere since you opened it.');
    this.name = 'ProjectConflictError';
  }
}

/** A user-presentable failure with the Firebase error code kept for diagnostics. */
export class AccountError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = 'AccountError';
  }
}
