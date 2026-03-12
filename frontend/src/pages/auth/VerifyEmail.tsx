import { useEffect, useState, useCallback } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { EnvelopeIcon } from '@heroicons/react/24/outline'
import AuthLayout from '../../components/auth/AuthLayout'
import { useAuth } from '../../contexts/AuthContext'

export default function VerifyEmail() {
  const location = useLocation()
  const navigate = useNavigate()
  const { resendVerification, verifyEmail } = useAuth()
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [token, setToken] = useState('')
  const [loading, setLoading] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState('')
  const [showSuccess, setShowSuccess] = useState(false)
  const [resendTimer, setResendTimer] = useState(0)
  const [verificationAttempted, setVerificationAttempted] = useState(false)
  const [redirectCountdown, setRedirectCountdown] = useState(10)

  const handleAutoVerify = useCallback(async (verificationToken: string) => {
    if (verifying || !verificationToken || verificationAttempted) {
      console.log('Skipping auto verify - already verifying, no token, or already attempted');
      return
    }

    console.log('Starting auto verification with token:', verificationToken);
    setVerificationAttempted(true);
    setError('')
    setVerifying(true)

    try {
      await verifyEmail(verificationToken)
      setShowSuccess(true)
      
      // Show success message for 3 seconds before starting countdown
      setTimeout(() => {
        setRedirectCountdown(10)
        
        // Start countdown timer
        const countdownInterval = setInterval(() => {
          setRedirectCountdown((prev) => {
            if (prev <= 1) {
              clearInterval(countdownInterval)
              navigate('/login', { replace: true })
              return 0
            }
            return prev - 1
          })
        }, 1000)
      }, 3000) // Wait 3 seconds before starting countdown
    } catch (error: any) {
      console.error('Auto verify email error:', error)
      setError(error.response?.data?.message || 'Invalid verification link. Please try again.')
    } finally {
      setVerifying(false)
    }
  }, [verifying, verifyEmail, navigate, verificationAttempted])

  useEffect(() => {
    // Get email, message, and token from URL parameters or location state
    const urlParams = new URLSearchParams(location.search)
    const state = location.state as { email?: string; message?: string; token?: string }
    
    if (urlParams.get('email')) {
      setEmail(urlParams.get('email') || '')
    } else if (state?.email) {
      setEmail(state.email)
    }
    
    if (urlParams.get('message')) {
      setMessage(urlParams.get('message') || '')
    } else if (state?.message) {
      setMessage(state.message)
    }

    // Check if there's a token in the URL (from email link)
    if (urlParams.get('token')) {
      const tokenValue = urlParams.get('token') || ''
      setToken(tokenValue)
      console.log('=== VERIFICATION LINK ACCESSED ===');
      console.log('Full URL:', window.location.href);
      console.log('Token from URL:', tokenValue);
      console.log('Starting auto verification...');
      console.log('================================');
      // Automatically verify the email when token is present
      handleAutoVerify(tokenValue)
    } else if (state?.token) {
      setToken(state.token)
      console.log('=== VERIFICATION LINK ACCESSED (from state) ===');
      console.log('Token from state:', state.token);
      console.log('Starting auto verification...');
      console.log('==============================================');
      handleAutoVerify(state.token)
    }
  }, [location, handleAutoVerify])

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    if (verifying || !token.trim()) return

    setError('')
    setVerifying(true)

    try {
      await verifyEmail(token)
      setShowSuccess(true)
      
      // Show success message for 3 seconds before starting countdown
      setTimeout(() => {
        setRedirectCountdown(10)
        
        // Start countdown timer
        const countdownInterval = setInterval(() => {
          setRedirectCountdown((prev) => {
            if (prev <= 1) {
              clearInterval(countdownInterval)
              navigate('/login', { replace: true })
              return 0
            }
            return prev - 1
          })
        }, 1000)
      }, 3000) // Wait 3 seconds before starting countdown
    } catch (error: any) {
      console.error('Verify email error:', error)
      setError(error.response?.data?.message || 'Invalid verification link. Please try again.')
    } finally {
      setVerifying(false)
    }
  }

  const handleResendVerification = async () => {
    if (loading || resendTimer > 0) return

    setError('')
    setLoading(true)
    setShowSuccess(false)

    try {
      const response = await resendVerification(email)
      setShowSuccess(true)
      // Start countdown timer
      setResendTimer(60)
      const timer = setInterval(() => {
        setResendTimer((prev) => {
          if (prev <= 1) {
            clearInterval(timer)
            return 0
          }
          return prev - 1
        })
      }, 1000)
      
      // Show success message for 3 seconds
      await new Promise(resolve => setTimeout(resolve, 3000))
      setShowSuccess(false)
    } catch (error: any) {
      console.error('Resend verification error:', error)
      setError(error.response?.data?.message || 'Failed to resend verification email. Please try again.')
      setShowSuccess(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Verify Your Email"
      subtitle="Please check your email and verify your account"
      error={error}
      showSuccess={false}
      successMessage=""
      onDismissError={() => setError('')}
    >
      <div className="space-y-6">
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
            <EnvelopeIcon className="h-8 w-8 text-blue-600" />
          </div>
          <div className="text-center">
            <h3 className="text-lg font-medium text-gray-900">Check your email</h3>
            <p className="mt-1 text-sm text-gray-500">
              {message || `We've sent a verification link to`}{' '}
              <span className="font-medium text-gray-900">{email}</span>
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {/* Show different content based on whether token is present */}
          {token ? (
            // Token present - show verification in progress
            <div className="text-center">
              {verifying ? (
                <div className="flex flex-col items-center space-y-4">
                  <svg className="animate-spin h-8 w-8 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <p className="text-gray-600">Verifying your email...</p>
                  <p className="text-sm text-gray-500">Please wait while we verify your account.</p>
                </div>
              ) : showSuccess ? (
                <div className="flex flex-col items-center space-y-4">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                    <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className="text-green-600 font-medium">Email verified successfully!</p>
                  {redirectCountdown > 0 ? (
                    <>
                      <p className="text-gray-600 text-sm">Redirecting to login in {redirectCountdown} seconds...</p>
                      <button
                        onClick={() => navigate('/login', { replace: true })}
                        className="mt-2 px-4 py-2 text-sm text-blue-600 hover:text-blue-800 underline"
                      >
                        Skip and go to login now
                      </button>
                    </>
                  ) : (
                    <p className="text-gray-600 text-sm">Preparing to redirect...</p>
                  )}
                </div>
              ) : error ? (
                <div className="flex flex-col items-center space-y-4">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
                    <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                  <p className="text-red-600 font-medium">Verification failed</p>
                  <p className="text-gray-600 text-sm">{error}</p>
                  <button
                    onClick={() => handleVerifyEmail({ preventDefault: () => {} } as React.FormEvent)}
                    disabled={verifying}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  >
                    Try Again
                  </button>
                </div>
              ) : (
                <div className="text-center">
                  <p className="text-gray-600 mb-4">Click the verification link in your email to verify your account.</p>
                  <button
                    onClick={() => handleVerifyEmail({ preventDefault: () => {} } as React.FormEvent)}
                    disabled={verifying}
                    className="w-full flex items-center justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {verifying ? 'Verifying...' : 'Verify Email'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            // No token - show manual verification form
            <div className="text-center">
              <p className="text-gray-600 mb-4">Please check your email and click the verification link.</p>
              <p className="text-sm text-gray-500 mb-6">
                If you don't see the email, check your spam folder or request a new verification email.
              </p>
            </div>
          )}

          {/* Resend Button - Only show when verification is not successful */}
          {!showSuccess && (
            <div className="border-t pt-4">
              <button
                onClick={handleResendVerification}
                disabled={loading || resendTimer > 0}
                className="w-full flex items-center justify-center py-3 px-4 border border-gray-300 rounded-lg shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-gray-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Sending verification email...
                  </>
                ) : resendTimer > 0 ? (
                  `Resend in ${resendTimer}s`
                ) : (
                  'Resend verification email'
                )}
              </button>
            </div>
          )}

          <p className="text-center text-sm text-gray-600">
            Already verified?{' '}
            <Link to="/login" className="font-medium text-blue-600 hover:text-blue-800">
              Login
            </Link>
          </p>
        </div>
      </div>
    </AuthLayout>
  )
} 