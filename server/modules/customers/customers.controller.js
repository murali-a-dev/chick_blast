import { DEMO_OTP } from '../../constants/index.js'
import { AppError } from '../../middleware/errorHandler.js'
import {
  checkCustomerExists,
  createCustomerInDb,
  updateCustomerInDb,
  fetchCustomerProfile,
  fetchCustomerOrders,
} from './customers.service.js'

export async function checkCustomerController(req, res) {
  const { mobileNo } = req.body
  const cleanMobile = String(mobileNo || '').replace(/\D/g, '')

  if (!cleanMobile || cleanMobile.length !== 10) {
    throw new AppError('Please enter a valid 10-digit mobile number', 400)
  }

  const result = await checkCustomerExists(cleanMobile)
  res.json(result)
}

export async function verifyOtpController(req, res) {
  const { mobileNo, otp, name, isNewUser } = req.body
  const cleanMobile = String(mobileNo || '').replace(/\D/g, '')
  const cleanOtp = String(otp || '').trim()

  if (!cleanMobile || cleanMobile.length !== 10) {
    throw new AppError('Valid 10-digit mobile number is required', 400)
  }

  if (cleanOtp !== DEMO_OTP) {
    throw new AppError('Invalid verification code. Please try again.', 400)
  }

  const { exists, customer: existingCustomer } = await checkCustomerExists(cleanMobile)
  let customer

  if (isNewUser || !exists) {
    if (!name || !name.trim()) {
      throw new AppError('Customer Name is required for registration', 400)
    }
    customer = await createCustomerInDb({
      name: name.trim(),
      mobileNo: cleanMobile,
    })
  } else {
    customer = existingCustomer
  }

  const orders = await fetchCustomerOrders(cleanMobile, customer)

  res.json({
    success: true,
    message: exists ? 'Logged in successfully' : 'Account created successfully',
    customer,
    orders,
  })
}

export async function getCustomerProfileController(req, res) {
  const cleanMobile = String(req.params.mobileNo || '').replace(/\D/g, '')
  if (!cleanMobile) {
    throw new AppError('Mobile number is required', 400)
  }

  const customer = await fetchCustomerProfile(cleanMobile)
  if (!customer) {
    throw new AppError('Customer not found', 404)
  }

  const orders = await fetchCustomerOrders(cleanMobile, customer)
  res.json({ customer, orders })
}

export async function updateCustomerProfileController(req, res) {
  const { id } = req.params
  const { name, Name } = req.body
  const newName = (name || Name || '').trim()

  if (!newName) {
    throw new AppError('Customer name cannot be empty', 400)
  }

  const updated = await updateCustomerInDb(id, { name: newName })
  res.json(updated)
}

export async function getCustomerOrdersController(req, res) {
  const cleanMobile = String(req.params.mobileNo || '').replace(/\D/g, '')
  if (!cleanMobile) {
    throw new AppError('Mobile number is required', 400)
  }

  const orders = await fetchCustomerOrders(cleanMobile)
  res.json(orders)
}
