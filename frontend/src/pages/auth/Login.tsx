import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline'
import AuthLayout from '../../components/auth/AuthLayout'
import { isFeatureEnabled, deploymentConfig } from '../../config/deployment'

interface User {
  id: string;
  email: string;
  name: string;
}

export default function Login() {
  const navigate = useNavigate()
  const { login, googleLogin } = useAuth()
  const [emailOrPhone, setEmailOrPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showSuccess, setShowSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return

    setError('')
    setLoading(true)
    setShowSuccess(false)

    try {
      const response = await login(emailOrPhone, password)

      // Check if verification is required
      if ('requiresVerification' in response && response.requiresVerification) {
        setLoading(false)
        // Navigate to verification page with email
        navigate(`/verify-email?email=${encodeURIComponent(emailOrPhone)}&message=${encodeURIComponent(response.message)}`, { replace: true })
        return
      }

      // Normal login success
      setShowSuccess(true)
      setLoading(false)

      // Show success message for 1.5 seconds before navigating
      await new Promise(resolve => setTimeout(resolve, 1500))
      navigate('/', { replace: true })
    } catch (error: any) {
      console.error('Login error:', error)
      // The error message will now come from the API service's error handling
      setError(error.message || 'An unexpected error occurred')
      setShowSuccess(false)
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title={deploymentConfig.isSelfHosted ? "Admin Login" : "Sign in"}
      subtitle={deploymentConfig.isSelfHosted ? "Self-Hosted NotifySuite - Admin Access Only" : "Welcome back! Please sign in to your account"}
      error={error}
      showSuccess={showSuccess}
      successMessage="Login successful! Redirecting..."
      onDismissError={() => setError('')}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
          <input
            type="text"
            value={emailOrPhone}
            onChange={(e) => setEmailOrPhone(e.target.value)}
            className="w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
            placeholder="Email"
            required
            disabled={loading}
            autoComplete="email"
          />
        </div>

        <div className="relative">
          <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 pr-10"
              placeholder="Password"
              required
              disabled={loading}
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 rounded-sm p-1"
            >
              {showPassword ? (
                <EyeSlashIcon className="h-4 w-4" />
              ) : (
                <EyeIcon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={Boolean(loading || !emailOrPhone || (!password && emailOrPhone))}
          className="w-full flex items-center justify-center py-2.5 px-4 border border-transparent rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed">
          {loading ? (
            <>
              <svg className="animate-spin -ml-1 mr-3 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Signing in...
            </>
          ) : (
            'Sign in'
          )}
        </button>

        {/* Only show Google OAuth and registration links for SaaS mode */}
        {!deploymentConfig.isSelfHosted && (
          <>
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">OR</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                googleLogin()
              }}
              className="w-full flex items-center justify-center py-2.5 px-4 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Sign in with Google
            </button>

            <div className="flex justify-center items-center text-sm text-gray-600">
              {isFeatureEnabled('userRegistration') && (
                <>
                  <Link to="/forgot-password" className="hover:text-gray-500">
                    Forgot password?
                  </Link>
                  <span className="mx-2">|</span>
                  <Link to="/register" className="hover:text-gray-500">
                    Sign up
                  </Link>
                </>
              )}
            </div>
          </>
        )}

        {/* Self-hosted mode - show admin message */}
        {deploymentConfig.isSelfHosted && (
          <div className="text-center">
            <p className="text-gray-500 text-sm">
              Self-hosted NotifySuite - Admin Access Only
            </p>
          </div>
        )}
      </form>
    </AuthLayout>
  )
} 