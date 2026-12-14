import { useEffect, useState } from 'react';
import { Atom, BookOpen, ChevronRight, LockKeyhole, Menu, Sparkles, X } from 'lucide-react';
import { modules, initialModule, type Module } from './navigation';
import AttackLab from './labs/AttackLab';
import AgentDashboard from './labs/AgentDashboard';
import MigrationLab from './labs/MigrationLab';
import ResourcesLab from './labs/ResourcesLab';
import BB84Lab from './labs/BB84Lab';
import FieldGuide from './labs/FieldGuide';

export default function App() {
  const [active, setActive] = useState<Module>(initialModule),
    [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    const update = () => setActive(initialModule());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  function navigate(module: Module) {
    location.hash = module;
    setActive(module);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  const current = modules.find((m) => m.id === active)!;
  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        Skip to main content
      </a>
      <aside id="lab-navigation" className={`sidebar ${menuOpen ? 'mobile-open' : ''}`}>
        <a
          href="#agent"
          className="brand"
          onClick={() => navigate('agent')}
          aria-label="Q-Shift home"
        >
          <div className="brand-mark">
            <span />
          </div>
          <div>
            <strong>Q-shift</strong>
            <p>Migration agent & lab</p>
          </div>
        </a>
        <button
          className="mobile-close icon-button"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        >
          <X size={22} />
        </button>
        <div className="nav-heading">WORKSPACE</div>
        <nav aria-label="Lab modules">
          {modules.map(({ id, label, icon: Icon }) => (
            <a
              key={id}
              href={`#${id}`}
              className={`nav-item ${active === id ? 'active' : ''}`}
              aria-current={active === id ? 'page' : undefined}
              onClick={(event) => {
                event.preventDefault();
                navigate(id);
              }}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
              {active === id && <ChevronRight size={15} />}
              {id === 'bb84' && active !== id && <span className="nav-new">EXTRA</span>}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-card">
            <Sparkles size={24} />
            <h3>
              The future of security
              <br />
              starts with curiosity.
            </h3>
            <p>
              Explore the mathematics.
              <br />
              Understand the migration.
            </p>
            <button onClick={() => navigate('guide')}>
              Open the field guide <BookOpen size={15} />
            </button>
          </div>
          <div className="local-label">
            <LockKeyhole size={14} />
            <span>Local experiments. Open science.</span>
          </div>
          <div className="sidebar-version">
            <span>Q-SHIFT LAB</span>
            <span>v2.0</span>
          </div>
        </div>
      </aside>
      {menuOpen && (
        <button
          className="mobile-backdrop"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <div className="main-shell">
        <header className="topbar">
          <div>
            <button
              className="mobile-menu icon-button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation"
              aria-controls="lab-navigation"
              aria-expanded={menuOpen}
            >
              <Menu size={22} />
            </button>
            <span className="breadcrumb-root">Workspace</span>
            <ChevronRight size={14} />
            <span>{current.label}</span>
          </div>
          <button className="about-button" onClick={() => navigate('guide')}>
            <BookOpen size={15} />
            <span>About this lab</span>
          </button>
        </header>
        <main id="main-content" tabIndex={-1} key={active}>
          {active === 'agent' ? (
            <AgentDashboard />
          ) : active === 'attack' ? (
            <AttackLab navigate={navigate} />
          ) : active === 'migration' ? (
            <MigrationLab />
          ) : active === 'resources' ? (
            <ResourcesLab />
          ) : active === 'bb84' ? (
            <BB84Lab />
          ) : (
            <FieldGuide navigate={navigate} />
          )}
          <footer>
            <div className="footer-brand">
              <Atom size={17} /> Q-shift <span>Built to make quantum readiness tangible.</span>
            </div>
            <span>Explore responsibly. Think ahead.</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
