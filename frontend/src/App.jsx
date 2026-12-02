import { Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/auth/Login'
import AdminLayout from './layouts/AdminLayout'
import AdminDashboard from './pages/adminpages/AdminDashboard'
import RoomManage from './pages/adminpages/RoomManage'
import FacultyManage from './pages/adminpages/FacultyManage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="rooms" element={<RoomManage />} />
        <Route path="faculties" element={<FacultyManage />} />
      </Route>
    </Routes>
  )
}