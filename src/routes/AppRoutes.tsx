import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { RedirectIfAuthed, RequireRole } from './guards'
import Landing from '@/pages/public/Landing'
import { VendorLayout } from '@/components/layout/VendorLayout'
import { AdminLayout } from '@/components/layout/AdminLayout'
import NotFound from '@/pages/NotFound'

// Route-level code splitting: each page (and heavy libs like recharts) loads only when first visited.
const HowItWorks = lazy(() => import('@/pages/public/HowItWorks'))
const Login = lazy(() => import('@/pages/public/Login'))
const Register = lazy(() => import('@/pages/public/Register'))
const ForgotPassword = lazy(() => import('@/pages/public/ForgotPassword'))
const ResetPassword = lazy(() => import('@/pages/public/ResetPassword'))
const Outlets = lazy(() => import('@/pages/public/Outlets'))
const OutletDetail = lazy(() => import('@/pages/public/OutletDetail'))
const Cart = lazy(() => import('@/pages/student/Cart'))
const Checkout = lazy(() => import('@/pages/student/Checkout'))
const Orders = lazy(() => import('@/pages/student/Orders'))
const OrderDetail = lazy(() => import('@/pages/student/OrderDetail'))
const VendorDashboard = lazy(() => import('@/pages/vendor/Dashboard'))
const VendorOrders = lazy(() => import('@/pages/vendor/Orders'))
const Kitchen = lazy(() => import('@/pages/vendor/Kitchen'))
const VendorMenu = lazy(() => import('@/pages/vendor/Menu'))
const MenuForm = lazy(() => import('@/pages/vendor/MenuForm'))
const VendorSettings = lazy(() => import('@/pages/vendor/Settings'))
const AdminDashboard = lazy(() => import('@/pages/admin/Dashboard'))
const AdminAnalytics = lazy(() => import('@/pages/admin/Analytics'))
const AdminOrders = lazy(() => import('@/pages/admin/Orders'))
const AdminOutlets = lazy(() => import('@/pages/admin/Outlets'))
const AdminSettings = lazy(() => import('@/pages/admin/Settings'))
const StudentDashboard = lazy(() => import('@/pages/student/Dashboard'))
const Notifications = lazy(() => import('@/pages/student/Notifications'))
const Profile = lazy(() => import('@/pages/student/Profile'))
const AdminFeedback = lazy(() => import('@/pages/admin/Feedback'))
const VendorAnalytics = lazy(() => import('@/pages/vendor/Analytics'))
const AdminStudents = lazy(() => import('@/pages/admin/Accounts').then((m) => ({ default: m.AdminStudents })))
const AdminVendors = lazy(() => import('@/pages/admin/Accounts').then((m) => ({ default: m.AdminVendors })))

function PageFallback() {
  return <div role="status" aria-live="polite" className="p-10 text-center text-sm text-muted-foreground">Loading…</div>
}

export function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Landing />} />
        <Route path="how-it-works" element={<HowItWorks />} />
        <Route path="outlets" element={<Outlets />} />
        <Route path="outlets/:outletId" element={<OutletDetail />} />
        <Route element={<RedirectIfAuthed />}>
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
        </Route>
        <Route path="reset-password" element={<ResetPassword />} />

        <Route path="student" element={<RequireRole allow={['student']} />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="outlets" element={<Outlets />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:orderId" element={<OrderDetail />} />
          <Route path="dashboard" element={<StudentDashboard />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>
      <Route path="vendor" element={<RequireRole allow={['vendor']} />}>
        <Route element={<VendorLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<VendorDashboard />} />
          <Route path="orders" element={<VendorOrders />} />
          <Route path="kitchen" element={<Kitchen />} />
          <Route path="menu" element={<VendorMenu />} />
          <Route path="menu/new" element={<MenuForm />} />
          <Route path="menu/:id/edit" element={<MenuForm />} />
          <Route path="settings" element={<VendorSettings />} />
          <Route path="analytics" element={<VendorAnalytics />} />
        </Route>
      </Route>
      <Route path="admin" element={<RequireRole allow={['admin']} />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="outlets" element={<AdminOutlets />} />
          <Route path="vendors" element={<AdminVendors />} />
          <Route path="students" element={<AdminStudents />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="analytics" element={<AdminAnalytics />} />
          <Route path="feedback" element={<AdminFeedback />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
      </Route>
      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </Suspense>
  )
}
