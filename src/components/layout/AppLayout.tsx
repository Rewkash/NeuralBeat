import { Outlet, useNavigate, useLocation, Link, NavLink } from 'react-router-dom'
import { Zap, Settings, ChevronLeft, Heart, Moon, Dumbbell, Sparkles } from 'lucide-react'

const navItems = [
  { to: '/', icon: Zap, label: 'Главная' },
  { to: '/heart', icon: Heart, label: 'Здоровье' },
  { to: '/sleep', icon: Moon, label: 'Сон' },
  { to: '/workouts', icon: Dumbbell, label: 'Тренировки' },
  { to: '/ai', icon: Sparkles, label: 'ИИ Коуч' },
]

export default function Layout() {
  const navigate = useNavigate()
  const location = useLocation()
  
  const isHome = location.pathname === '/'

  const getPageTitle = () => {
    switch (location.pathname) {
      case '/heart': return 'Здоровье'
      case '/sleep': return 'Сон'
      case '/workouts': return 'Тренировки'
      case '/ai': return 'ИИ Коуч'
      case '/settings': return 'Настройки'
      default: return 'NeuralBeat'
    }
  }

  return (
    <div className="min-h-screen bg-background text-[#F4F5F7] flex flex-col selection:bg-[#22D3C3]/20 selection:text-[#22D3C3]">
      
      {/* Background radial glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[350px] h-[350px] bg-[#22D3C3]/5 rounded-full blur-[90px] pointer-events-none" />

      {/* Top Header Bar - Larger Text & Padding */}
      <header className="sticky top-0 z-40 border-b border-border bg-background h-13 shrink-0">
        <div className="flex items-center justify-between max-w-7xl mx-auto px-4 h-full">
          <div className="flex items-center gap-2.5">
            {!isHome ? (
              <>
                <button 
                  onClick={() => navigate(-1)}
                  className="flex items-center -ml-2 p-2 text-[#6B6F78] hover:text-[#F4F5F7] transition-colors"
                >
                  <ChevronLeft className="h-6.5 w-6.5" />
                </button>
                <span className="text-lg font-bold tracking-tight text-[#F4F5F7]">{getPageTitle()}</span>
              </>
            ) : (
              <>
                <Zap className="w-5.5 h-5.5 text-[#22D3C3] fill-[#22D3C3]/10 animate-pulse shrink-0" />
                <span className="text-lg font-bold tracking-tight text-[#F4F5F7] font-display">NeuralBeat</span>
              </>
            )}
          </div>
          
          <Link 
            to="/settings" 
            className="p-1.5 -mr-1 hover:bg-[#161A20] rounded-full text-[#6B6F78] hover:text-[#F4F5F7] transition-all"
          >
            <Settings className="w-5 h-5" />
          </Link>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 pt-2.5 pb-15 relative z-0">
        <Outlet />
      </main>

      {/* Premium Bottom Navigation Bar - Scaled for high-density phone screens */}
      <nav className="fixed bottom-0 left-0 right-0 h-15 bg-background/98 border-t border-border px-2 flex justify-around items-center z-50 backdrop-blur-md">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className="flex flex-col items-center gap-1 transition-all flex-1 py-1"
          >
            {({ isActive }) => (
              <>
                <div className={`w-12 h-7.5 rounded-full flex items-center justify-center transition-all ${
                  isActive ? 'bg-[#15302C] text-[#22D3C3]' : 'text-[#6B6F78]'
                }`}>
                  <Icon className="w-[18px] h-[18px]" />
                </div>
                <span className={`text-[11px] font-semibold tracking-wide ${
                  isActive ? 'text-[#22D3C3]' : 'text-[#6B6F78]'
                }`}>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}