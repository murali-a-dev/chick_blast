import { uploadToImgBB } from './upload.service.js'
import { validateUploadFile } from './upload.validation.js'
import { AppError } from '../../middleware/errorHandler.js'

export async function uploadImageController(req, res) {
  const errors = validateUploadFile(req.file)
  if (errors.length > 0) {
    throw new AppError(errors.join(', '), 400)
  }

  const url = await uploadToImgBB(req.file.buffer)
  res.json({ url })
}
