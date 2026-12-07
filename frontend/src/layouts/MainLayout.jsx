import { Outlet } from 'react-router-dom'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'
import RoomChatbot from '../components/RoomChatbot.jsx'

export default function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 print:min-h-0 print:bg-white">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <RoomChatbot />
    </div>
  )
}
