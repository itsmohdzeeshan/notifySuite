import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import AuthLayout from '../../components/auth/AuthLayout'

export default function VerifyPhone() {
  const navigate = useNavigate()
  const location = useLocation()
  const { verifyOtp, resendPhoneVerification } = useAuth()
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showSuccess, setShowSuccess] = useState(false)
  const [resendDisabled, setResendDisabled] = useState(false)
  const [countdown, setCountdown] = useState(0)

  useEffect(() => {
    if (!location.state?.phone) {
      navigate('/register', { replace: true })
    }
  }, [location.state, navigate])

  useEffect(() => {
    let timer: NodeJS.Timeout
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000)
    } else {
      setResendDisabled(false)
    }
    return () => clearTimeout(timer)
  }, [countdown])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return

    if (otp.length !== 6) {
      setError('Please enter a valid 6-digit code')
      return
    }

    setError('')
    setLoading(true)
    setShowSuccess(false)

    try {
      await verifyOtp(location.state.phone, otp)
      setShowSuccess(true)
      // Show success message for 2 seconds before navigating
      await new Promise(resolve => setTimeout(resolve, 2000))
      navigate('/', { replace: true })
    } catch (error: any) {
      console.error('Phone verification error:', error)
      setError(error.message || 'Failed to verify phone number. Please try again.')
      setShowSuccess(false)
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (resendDisabled) return

    setError('')
    setResendDisabled(true)
    setCountdown(60) // 60 seconds cooldown

    try {
      await resendPhoneVerification()
      setError('') // Clear any existing errors
    } catch (error: any) {
      console.error('Resend verification error:', error)
      setError(error.message || 'Failed to resend verification code. Please try again.')
      setResendDisabled(false)
      setCountdown(0)
    }
  }

  return (
    <AuthLayout
      title="Verify Your Phone"
      subtitle={`Enter the 6-digit code sent to ${location.state?.phone}`}
      error={error}
      showSuccess={showSuccess}
      successMessage="Phone verified successfully! Redirecting..."
      onDismissError={() => setError('')}
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <input
            type="text"
            value={otp}
            onChange={(e) => {
              const value = e.target.value.replace(/\D/g, '')
              if (value.length <= 6) {
                setOtp(value)
              }
            }}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-center text-2xl tracking-widest"
            placeholder="000000"
            required
            disabled={loading}
            maxLength={6}
            pattern="[0-9]*"
            inputMode="numeric"
          />
        </div>

        <button
          type="submit"
          disabled={loading || otp.length !== 6}
          className="w-full flex items-center justify-center py-3 px-4 border border-transparent rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Verifying...
            </>
          ) : (
            'Verify Phone'
          )}
        </button>

        <div className="text-center">
          <button
            type="button"
            onClick={handleResend}
            disabled={resendDisabled}
            className="text-sm text-blue-600 hover:text-blue-800 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {resendDisabled
              ? `Resend code in ${countdown}s`
              : "Didn't receive the code? Resend"}
          </button>
        </div>
      </form>
    </AuthLayout>
  )
} 