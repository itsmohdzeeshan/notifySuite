import { ReactNode } from 'react'
import { XMarkIcon } from '@heroicons/react/24/outline'
import { getPrivacyPolicyUrl, getTermsOfUseUrl } from '../../config/site'

interface AuthLayoutProps {
  children: ReactNode
  title: string
  subtitle: string
  error?: string
  showSuccess?: boolean
  successMessage?: string
  onDismissError?: () => void
}

export default function AuthLayout({
  children,
  title,
  subtitle,
  error,
  showSuccess,
  successMessage = 'Success! Redirecting...',
  onDismissError
}: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex">
      {/* Success Toast */}
      {showSuccess && (
        <div className="fixed top-4 right-4 flex items-center bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg shadow-lg z-50 animate-fade-in">
          <svg className="h-5 w-5 mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{successMessage}</span>
        </div>
      )}

      {/* Error Toast */}
      {error && (
        <div className="fixed top-4 right-4 flex items-center bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg shadow-lg z-50 animate-fade-in">
          <span>{error}</span>
          <button
            onClick={onDismissError}
            className="ml-4 text-red-500 hover:text-red-700"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Left side - Image */}
      <div className="hidden lg:block w-1/2 relative overflow-hidden">
        {/* Gradient Background */}
        <div className="absolute inset-0 bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800"></div>
        
        {/* Decorative Elements */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-0 w-96 h-96 bg-white rounded-full -translate-x-1/2 -translate-y-1/2"></div>
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-white rounded-full translate-x-1/2 translate-y-1/2"></div>
        </div>
        
        {/* Content */}
        <div className="relative h-full flex flex-col justify-between p-12">
          {/* Logo Section */}
          <div className="flex items-center space-x-3">
            <img src="/assets/logo/image.png" alt="Logo" className="h-12 w-auto" />
            <span className="text-white text-xl font-semibold mt-2">NotifySuite</span>
          </div>

          {/* Main Content */}
          <div className="space-y-6">
            <h1 className="text-4xl font-bold text-white leading-tight">
              Streamline Your <br />
              Notification System <br />
              with <span className="text-blue-300">NotifySuite</span>
            </h1>
            
            <p className="text-blue-100 text-lg max-w-md">
              Powerful, flexible, and easy-to-use notification infrastructure for modern applications.
            </p>

            {/* Features */}
            <div className="space-y-4 mt-8">
              <div className="flex items-center space-x-3 text-white">
                <svg className="w-5 h-5 text-blue-300" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" />
                </svg>
                <span className="text-sm">Multi-channel Delivery</span>
              </div>
              <div className="flex items-center space-x-3 text-white">
                <svg className="w-5 h-5 text-blue-300" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" />
                </svg>
                <span className="text-sm">Real-time Analytics</span>
              </div>
              <div className="flex items-center space-x-3 text-white">
                <svg className="w-5 h-5 text-blue-300" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" />
                </svg>
                <span className="text-sm">Easy Integration</span>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-8 py-8 border-t border-blue-400/30">
            <div>
              <div className="text-3xl font-bold text-white">99.9%</div>
              <div className="text-sm text-blue-200">Uptime</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-white">24/7</div>
              <div className="text-sm text-blue-200">Support</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-white">10M+</div>
              <div className="text-sm text-blue-200">Notifications</div>
            </div>
          </div>
        </div>
      </div>

      {/* Right side - Form */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center px-8 lg:px-24">
        <div className="lg:hidden mb-8">
          <img src="/assets/logo/image.png" alt="Logo" className="h-8" />
        </div>

        <div className="max-w-sm mx-auto w-full">
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900">{title}</h2>
            <p className="mt-2 text-base text-gray-600">{subtitle}</p>
          </div>

          {children}

          <div className="mt-8 text-center text-sm text-gray-500">
            By continuing you agree to our{' '}
            <a href={getPrivacyPolicyUrl()} className="text-blue-600 hover:text-blue-800" target="_blank" rel="noopener noreferrer">privacy policy</a>
            {' '}and{' '}
            <a href={getTermsOfUseUrl()} className="text-blue-600 hover:text-blue-800" target="_blank" rel="noopener noreferrer">terms of use</a>
          </div>
        </div>
      </div>
    </div>
  )
} 