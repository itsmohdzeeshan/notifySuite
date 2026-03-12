import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import {
  CreditCardIcon,
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  ArrowDownTrayIcon,
  PlusIcon,
  TrashIcon,
  PencilIcon
} from '@heroicons/react/24/outline'
import { PayPalIcon } from '../../components/icons/PayPalIcon'

interface PaymentMethod {
  id: string
  type: 'card' | 'paypal'
  last4?: string
  brand?: string
  expiryMonth?: number
  expiryYear?: number
  isDefault: boolean
  email?: string
}

interface Invoice {
  id: string
  date: string
  amount: number
  status: 'paid' | 'pending' | 'failed'
  downloadUrl: string
  description: string
}

interface BillingAddress {
  name: string
  company?: string
  address1: string
  address2?: string
  city: string
  state: string
  zip: string
  country: string
  vatNumber?: string
}

// Mock data - replace with API calls
const mockPaymentMethods: PaymentMethod[] = [
  {
    id: 'pm_1',
    type: 'card',
    last4: '4242',
    brand: 'visa',
    expiryMonth: 12,
    expiryYear: 2024,
    isDefault: true
  },
  {
    id: 'pm_2',
    type: 'paypal',
    email: 'user@example.com',
    isDefault: false
  }
]

const mockInvoices: Invoice[] = [
  {
    id: 'inv_1',
    date: '2024-03-01',
    amount: 49.00,
    status: 'paid',
    downloadUrl: '#',
    description: 'Pro Plan - Monthly'
  },
  {
    id: 'inv_2',
    date: '2024-02-01',
    amount: 49.00,
    status: 'paid',
    downloadUrl: '#',
    description: 'Pro Plan - Monthly'
  },
  {
    id: 'inv_3',
    date: '2024-01-01',
    amount: 49.00,
    status: 'failed',
    downloadUrl: '#',
    description: 'Pro Plan - Monthly'
  }
]

const mockBillingAddress: BillingAddress = {
  name: 'John Doe',
  company: 'Acme Inc',
  address1: '123 Main St',
  address2: 'Suite 100',
  city: 'San Francisco',
  state: 'CA',
  zip: '94105',
  country: 'United States',
  vatNumber: 'EU123456789'
}

export default function BillingManagement() {
  const { currentUser } = useAuth()
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(mockPaymentMethods)
  const [invoices, setInvoices] = useState<Invoice[]>(mockInvoices)
  const [billingAddress, setBillingAddress] = useState<BillingAddress>(mockBillingAddress)
  const [showAddCard, setShowAddCard] = useState(false)
  const [showEditAddress, setShowEditAddress] = useState(false)
  const [autoRenew, setAutoRenew] = useState(true)

  const getStatusIcon = (status: Invoice['status']) => {
    switch (status) {
      case 'paid':
        return <CheckCircleIcon className="h-5 w-5 text-green-500" />
      case 'pending':
        return <ExclamationTriangleIcon className="h-5 w-5 text-yellow-500" />
      case 'failed':
        return <XCircleIcon className="h-5 w-5 text-red-500" />
    }
  }

  const handleSetDefaultPayment = (id: string) => {
    setPaymentMethods(methods =>
      methods.map(method => ({
        ...method,
        isDefault: method.id === id
      }))
    )
  }

  const handleDeletePayment = (id: string) => {
    setPaymentMethods(methods => methods.filter(method => method.id !== id))
  }

  const handleUpdateBillingAddress = (e: React.FormEvent) => {
    e.preventDefault()
    // Update billing address logic here
    setShowEditAddress(false)
  }

  const handleDownloadInvoice = (invoice: Invoice) => {
    // Download invoice logic here
    console.log('Downloading invoice:', invoice.id)
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Billing Management</h1>
          <p className="mt-2 text-sm text-gray-500">
            Manage your payment methods, view invoices, and update billing settings
          </p>
        </div>

        {/* Payment Methods */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-medium text-gray-900">Payment Methods</h2>
              <button
                onClick={() => setShowAddCard(true)}
                className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
              >
                <PlusIcon className="h-5 w-5 mr-2 text-gray-400" />
                Add Payment Method
              </button>
            </div>
          </div>
          <div className="px-6 py-4">
            <div className="space-y-4">
              {paymentMethods.map((method) => (
                <div
                  key={method.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center space-x-4">
                    {method.type === 'card' ? (
                      <>
                        <CreditCardIcon className="h-8 w-8 text-gray-400" />
                        <div>
                          <p className="font-medium text-gray-900">
                            {method.brand?.toUpperCase()} •••• {method.last4}
                          </p>
                          <p className="text-sm text-gray-500">
                            Expires {method.expiryMonth}/{method.expiryYear}
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <PayPalIcon className="h-8 w-8" />
                        <div>
                          <p className="font-medium text-gray-900">PayPal</p>
                          <p className="text-sm text-gray-500">{method.email}</p>
                        </div>
                      </>
                    )}
                    {method.isDefault && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        Default
                      </span>
                    )}
                  </div>
                  <div className="flex items-center space-x-2">
                    {!method.isDefault && (
                      <button
                        onClick={() => handleSetDefaultPayment(method.id)}
                        className="text-sm text-indigo-600 hover:text-indigo-900"
                      >
                        Make Default
                      </button>
                    )}
                    <button
                      onClick={() => handleDeletePayment(method.id)}
                      className="text-sm text-red-600 hover:text-red-900"
                    >
                      <TrashIcon className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Billing History */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-900">Billing History</h2>
          </div>
          <div className="px-6 py-4">
            <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 sm:rounded-lg">
              <table className="min-w-full divide-y divide-gray-300">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900">
                      Date
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                      Description
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                      Amount
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                      Status
                    </th>
                    <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {invoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm text-gray-900">
                        {new Date(invoice.date).toLocaleDateString()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                        {invoice.description}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-900">
                        ${invoice.amount.toFixed(2)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm">
                        <div className="flex items-center">
                          {getStatusIcon(invoice.status)}
                          <span className="ml-2 capitalize">{invoice.status}</span>
                        </div>
                      </td>
                      <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium">
                        <button
                          onClick={() => handleDownloadInvoice(invoice)}
                          className="text-indigo-600 hover:text-indigo-900"
                        >
                          <ArrowDownTrayIcon className="h-5 w-5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Auto-Renewal Settings */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-900">Auto-Renewal Settings</h2>
          </div>
          <div className="px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">
                  Your subscription will automatically renew on{' '}
                  <span className="font-medium text-gray-900">April 20, 2024</span>
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  {autoRenew
                    ? 'Your subscription will automatically renew each period'
                    : 'Auto-renewal is disabled. Your subscription will expire at the end of the current period'}
                </p>
              </div>
              <div className="flex items-center">
                <button
                  onClick={() => setAutoRenew(!autoRenew)}
                  className="relative inline-flex flex-shrink-0 h-6 w-11 border-2 border-transparent rounded-full cursor-pointer transition-colors ease-in-out duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                  role="switch"
                  aria-checked={autoRenew}
                  style={{ backgroundColor: autoRenew ? '#4F46E5' : '#E5E7EB' }}
                >
                  <span
                    aria-hidden="true"
                    className={`${
                      autoRenew ? 'translate-x-5' : 'translate-x-0'
                    } pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform ring-0 transition ease-in-out duration-200`}
                  />
                </button>
                <span className="ml-3 text-sm font-medium text-gray-900">
                  {autoRenew ? 'Auto-renewal enabled' : 'Auto-renewal disabled'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Billing Address & Tax Information */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-medium text-gray-900">Billing Address & Tax Information</h2>
              <button
                onClick={() => setShowEditAddress(true)}
                className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
              >
                <PencilIcon className="h-5 w-5 mr-2 text-gray-400" />
                Edit
              </button>
            </div>
          </div>
          <div className="px-6 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-medium text-gray-900">Billing Address</h3>
                <div className="mt-3 text-sm text-gray-500">
                  <p>{billingAddress.name}</p>
                  {billingAddress.company && <p>{billingAddress.company}</p>}
                  <p>{billingAddress.address1}</p>
                  {billingAddress.address2 && <p>{billingAddress.address2}</p>}
                  <p>
                    {billingAddress.city}, {billingAddress.state} {billingAddress.zip}
                  </p>
                  <p>{billingAddress.country}</p>
                </div>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-900">Tax Information</h3>
                <div className="mt-3 text-sm text-gray-500">
                  {billingAddress.vatNumber ? (
                    <>
                      <p>VAT Number:</p>
                      <p className="font-medium">{billingAddress.vatNumber}</p>
                    </>
                  ) : (
                    <p>No VAT number provided</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Payment Method Modal */}
      {showAddCard && (
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Add Payment Method</h3>
            {/* Add payment form here */}
            <div className="mt-4 flex justify-end space-x-3">
              <button
                onClick={() => setShowAddCard(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => setShowAddCard(false)}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Billing Address Modal */}
      {showEditAddress && (
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-lg w-full">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Edit Billing Address</h3>
            <form onSubmit={handleUpdateBillingAddress}>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    name="name"
                    id="name"
                    defaultValue={billingAddress.name}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="company" className="block text-sm font-medium text-gray-700">
                    Company (Optional)
                  </label>
                  <input
                    type="text"
                    name="company"
                    id="company"
                    defaultValue={billingAddress.company}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                  />
                </div>
                {/* Add more address fields */}
              </div>
              <div className="mt-4 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowEditAddress(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
} 