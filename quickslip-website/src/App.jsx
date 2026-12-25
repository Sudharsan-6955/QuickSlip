import { Route, Routes, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Home from './pages/Home'
import Features from './pages/Features'
import Screenshots from './pages/Screenshots'
import Download from './pages/Download'
import Contact from './pages/Contact'

export default function App() {
  const location = useLocation()

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2] text-[#141413]">
      <Navbar />
      <main className="flex-1">
        <div key={location.pathname} className="qs-animate-page">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/features" element={<Features />} />
            <Route path="/screenshots" element={<Screenshots />} />
            <Route path="/download" element={<Download />} />
            <Route path="/contact" element={<Contact />} />
          </Routes>
        </div>
      </main>
      <Footer />
    </div>
  )
}
