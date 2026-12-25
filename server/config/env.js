import dotenv from 'dotenv'

dotenv.config()

export const env = {
  PORT: Number(process.env.PORT) || 3001,
  NODE_ENV: process.env.NODE_ENV || 'development',
  ADMIN_PIN: process.env.ADMIN_PIN || 'chickblast123',
  FRONTEND_URL: process.env.FRONTEND_URL || '',
  IMGBB_API_KEY: process.env.IMGBB_API_KEY || '',
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID || '',
  FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL || '',
  FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY || '',
}

export const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'https://chick-blast.vercel.app',
  ...(env.FRONTEND_URL ? [env.FRONTEND_URL] : []),
]
