import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom'
import './index.css'

import MainLayout from './layouts/MainLayout.jsx'
import Dashboard from './pages/frontpages/Dashboard.jsx'
import BookingList from './pages/frontpages/BookingList.jsx'
import RoomDetail from './pages/frontpages/RoomDetail.jsx'
import BookingForm from './pages/frontpages/BookingForm.jsx'
import Login from './pages/auth/Login.jsx'
import Logout from './pages/auth/Logout.jsx'
import AdminLayout from './layouts/AdminLayout.jsx'
import AdminDashboard from './pages/adminpages/AdminDashboard.jsx'
import RoomManage from './pages/adminpages/RoomManage.jsx'
import FacultyManage from './pages/adminpages/FacultyManage.jsx'
import { AuthProvider } from './utils/AuthContext.jsx'
import { BookingProvider } from './utils/BookingContext.jsx'

const notFound = (
  <div className="mx-auto max-w-xl px-4 py-24 text-center">
    <h1 className="text-3xl font-bold">Halaman tidak ditemukan</h1>
    <p className="mt-3 text-slate-600">Alamat yang kamu buka tidak ada atau sudah dipindahkan.</p>
    <Link
      to="/"
      className="mt-6 inline-flex rounded-lg bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
    >
      Kembali ke daftar ruangan
    </Link>
  </div>
)

const router = createBrowserRouter([
  {
    element: <MainLayout />,
    children: [
      { path: '/', element: <Dashboard /> },
      { path: '/rooms/:id', element: <RoomDetail /> },
      { path: '/booking', element: <BookingList /> },
      { path: '/booking/form', element: <BookingForm /> },
      { path: '/logout', element: <Logout /> },
      { path: '*', element: notFound },
    ],
  },
  { path: '/login', element: <Login /> },
  {
    path: '/admin',
    element: <AdminLayout />,
    children: [
      { index: true, element: <AdminDashboard /> },
      { path: 'dashboard', element: <AdminDashboard /> },
      { path: 'rooms', element: <RoomManage /> },
      { path: 'faculties', element: <FacultyManage /> },
    ],
  },
])

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <BookingProvider>
        <RouterProvider router={router} />
      </BookingProvider>
    </AuthProvider>
  </StrictMode>,
)
