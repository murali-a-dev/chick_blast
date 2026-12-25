import { initializeApp, cert, getApps } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import admin from 'firebase-admin'
import { env } from './env.js'

let db = null

export function initFirebase() {
  if (db) return db

  const projectId = env.FIREBASE_PROJECT_ID
  let privateKey = env.FIREBASE_PRIVATE_KEY
  if (privateKey) {
    privateKey = privateKey.trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n')
  }

  if (!projectId || !env.FIREBASE_CLIENT_EMAIL || !privateKey) {
    console.warn('Firebase credentials missing — using in-memory mode for development')
    return null
  }

  try {
    const apps = getApps()
    if (!apps.length) {
      initializeApp({
        credential: cert({
          projectId,
          clientEmail: env.FIREBASE_CLIENT_EMAIL,
          privateKey,
        }),
      })
    }

    db = getFirestore()
    console.log('Firebase Firestore initialized successfully!')
    return db
  } catch (err) {
    console.error('Firebase initialization error:', err.message)
    return null
  }
}

export function getDb() {
  if (!db) {
    db = initFirebase()
  }
  return db
}

export { admin, FieldValue }
