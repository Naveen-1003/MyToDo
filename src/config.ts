/**
 * Google Drive backup is optional. To enable it, create an OAuth *Web* client ID in Google Cloud
 * (plus an Android client for package com.questlog.app + your signing SHA-1) and set
 * EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in a .env file. Without it the app works fully offline.
 */
export const GOOGLE_WEB_CLIENT_ID: string = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
export const AUTO_SYNC_DELAY_MS = 20_000;
