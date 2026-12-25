import { Router } from 'express'
import multer from 'multer'
import { uploadImageController } from './upload.controller.js'
import { asyncHandler } from '../../middleware/errorHandler.js'
import { requireAdminAuth } from '../../middleware/auth.js'

const router = Router()
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } })

router.post('/', requireAdminAuth, upload.single('image'), asyncHandler(uploadImageController))

export default router
