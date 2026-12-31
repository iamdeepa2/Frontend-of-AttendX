import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { initialsOf, formatDate } from "../lib/helpers";
import { api } from "../api/client";

const SEEN_KEY = "attendx_seen_notice";

function readSeen() {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}

function NoticeBell({ onOpenNotices, onToggle, open, wrapRef }) {
  const [notices, setNotices] = useState(null);
  const [seen, setSeen] = useState(readSeen);

  useEffect(() => {
    let active = true;
    api
      .getNotices()
      .then(rows => active && setNotices((rows || []).filter(row => row.published !== false)))
      .catch(() => active && setNotices([]));
    return () => {
      active = false;
    };
  }, []);

  const latest = (notices || []).slice(0, 5);
  const newest = latest[0]?.id || 0;
  const unread = (notices || []).filter(row => row.id > seen).length;

  function toggle() {
    onToggle();
    if (!open && newest) {
      setSeen(newest);
      try {
        localStorage.setItem(SEEN_KEY, String(newest));
      } catch {
        // ignore storage errors
      }
    }
  }

  return (
    <div className="dropdown-wrap" ref={wrapRef}>
      <button
        type="button"
        className="icon-btn"
        aria-label={unread ? `Notices, ${unread} new` : "Notices"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        <Icon name="bell" size={19} />
        {unread > 0 && <span className="icon-badge">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="dropdown notif-dropdown" role="menu">
          <div className="dropdown-head">Latest notices</div>
          {latest.length ? (
            <>
              {latest.map(notice => (
                <button
                  key={notice.id}
                  type="button"
                  role="menuitem"
                  className="dropdown-item notif-item"
                  onClick={() => {
                    onToggle();
                    onOpenNotices?.();
                  }}
                >
                  <Icon name="megaphone" size={16} />
                  <span className="notif-copy">
                    <strong>{notice.title}</strong>
                    <span>
                      {notice.audience} · {formatDate(notice.date)}
                    </span>
                  </span>
                </button>
              ))}
              {onOpenNotices && (
                <>
                  <div className="dropdown-sep" />
                  <button
                    type="button"
                    role="menuitem"
                    className="dropdown-item"
                    onClick={() => {
                      onToggle();
                      onOpenNotices();
                    }}
                  >
                    View all notices
                  </button>
                </>
              )}
            </>
          ) : (
            <div className="notif-empty">
              <Icon name="bell" size={22} />
              <p>{notices === null ? "Loading..." : "No notices yet"}</p>
              <span>Announcements from the admin will appear here.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Brand() {
  return (
    <div className="sidebar-brand">
      <img className="brand-mark" src="/attendx-logo.png" alt="AttendX" />
    </div>
  );
}

function Sidebar({
  user,
  navItems,
  onNavigate,
  onLogout,
  open,
  onClose,
  collapsed,
  sidebarRef,
  onSidebarHoverEnter,
  onSidebarHoverMove,
  onSidebarHoverLeave,
}) {
  const [closedGroups, setClosedGroups] = useState({});
  const hoverTimer = useRef(null);
  const lastHovered = useRef(null);

  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  function cancelHover() {
    if (hoverTimer.current) {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  }

  function handleHoverEnd() {
    cancelHover();
    lastHovered.current = null;
  }

  function handleHoverStart(item, event) {
    if (event.pointerType !== "mouse") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (item.active || lastHovered.current === item.id) return;
    cancelHover();
    hoverTimer.current = setTimeout(() => {
      hoverTimer.current = null;
      lastHovered.current = item.id;
      item.onSelect?.();
      onNavigate?.();
    }, 120);
  }

  function toggleGroup(id) {
    setClosedGroups(current => ({ ...current, [id]: !current[id] }));
  }

  function itemButton(item) {
    return (
      <button
        key={item.id}
        type="button"
        className={`nav-item ${item.active ? "active" : ""}`}
        onPointerEnter={event => handleHoverStart(item, event)}
        onClick={() => {
          cancelHover();
          lastHovered.current = item.id;
          item.onSelect?.();
          onNavigate?.();
        }}
        aria-current={item.active ? "page" : undefined}
        aria-label={item.label}
        title={item.label}
      >
        <Icon name={item.icon} size={18} className="nav-icon" />
        <span className="nav-text">{item.label}</span>
      </button>
    );
  }

  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside
        ref={sidebarRef}
        id="main-navigation"
        className={`sidebar ${open ? "open" : ""} ${collapsed ? "collapsed" : ""}`}
        aria-label="Navigation"
        onPointerEnter={onSidebarHoverEnter}
        onPointerMove={onSidebarHoverMove}
        onPointerLeave={event => {
          handleHoverEnd();
          onSidebarHoverLeave?.(event);
        }}
      >
        <div className="sidebar-inner">
          <div className="sidebar-brand-wrap">
            <Brand />
            <button
              type="button"
              className="btn-ghost sidebar-close-mobile"
              onClick={onClose}
              aria-label="Close navigation"
            >
              <Icon name="x" size={18} />
            </button>
          </div>
          <nav className="sidebar-nav" aria-label="Main navigation">
            {navItems.map(item => {
              if (item.type === "heading") {
                return (
                  <div key={item.id} className="nav-group-label">
                    {item.label}
                  </div>
                );
              }

              if (item.type === "group") {
                const expanded = collapsed || !closedGroups[item.id];
                const hasActive = item.children?.some(child => child.active);
                return (
                  <div className="nav-group" key={item.id}>
                    <button
                      type="button"
                      className={`nav-group-toggle ${hasActive ? "has-active" : ""}`}
                      onClick={() => toggleGroup(item.id)}
                      aria-expanded={expanded}
                    >
                      <span>{item.label}</span>
                      <Icon
                        name="chevronDown"
                        size={15}
                        className={`nav-chevron ${expanded ? "open" : ""}`}
                      />
                    </button>
                    {expanded && (
                      <div className="nav-group-items">
                        {(item.children || []).map(child => itemButton(child))}
                      </div>
                    )}
                  </div>
                );
              }

              return itemButton(item);
            })}
          </nav>
          <div className="sidebar-user">
            <div className="avatar">{initialsOf(user?.name)}</div>
            <div className="sidebar-user-details">
              <div className="su-name" title={user?.name}>
                {user?.name}
              </div>
              <div className="su-role">{user?.user_type}</div>
            </div>
          </div>
          <div className="sidebar-footer">
            <button
              type="button"
              className="nav-item nav-danger"
              onClick={onLogout}
              aria-label="Logout"
              title="Logout"
            >
              <Icon name="logout" size={18} className="nav-icon" />
              <span className="nav-text">Logout</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

function TopHeader({
  title,
  user,
  onMenu,
  onOpenProfile,
  onOpenSettings,
  onOpenNotices,
  onLogout,
  menuOpen,
  showSettings = true,
  menuButtonRef,
  onMenuHoverEnter,
  onMenuHoverMove,
  onMenuHoverLeave,
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    function closeOnOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(event.target)) setProfileOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <div className="navbar-shell">
      <header className="header">
        <div className="header-left">
          <button
            ref={menuButtonRef}
            type="button"
            className="menu-toggle"
            onClick={onMenu}
            onPointerEnter={onMenuHoverEnter}
            onPointerMove={onMenuHoverMove}
            onPointerLeave={onMenuHoverLeave}
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            aria-controls="main-navigation"
          >
            <Icon name="menu" size={18} />
          </button>
          <div className="header-title">{title}</div>
        </div>
        <div className="header-right">
          <NoticeBell
            wrapRef={notifRef}
            open={notifOpen}
            onToggle={() => {
              setNotifOpen(value => !value);
              setProfileOpen(false);
            }}
            onOpenNotices={onOpenNotices}
          />

          <div className="dropdown-wrap" ref={profileRef}>
            <button
              type="button"
              className="profile-btn"
              aria-label="Your account"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={() => {
                setProfileOpen(value => !value);
                setNotifOpen(false);
              }}
            >
              <span className="avatar avatar-soft">{initialsOf(user?.name)}</span>
              <span className="profile-meta">
                <span className="profile-name">{user?.name}</span>
                <span className="profile-role">{user?.user_type}</span>
              </span>
              <Icon name="chevronDown" size={15} className="profile-chevron" />
            </button>
            {profileOpen && (
              <div className="dropdown profile-dropdown" role="menu">
                <div className="dropdown-user">
                  <span className="avatar avatar-soft">{initialsOf(user?.name)}</span>
                  <div>
                    <strong>{user?.name}</strong>
                    <span>{user?.user_type}</span>
                  </div>
                </div>
                <div className="dropdown-sep" />
                {onOpenProfile && (
                  <button
                    type="button"
                    className="dropdown-item"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      onOpenProfile();
                    }}
                  >
                    <Icon name="userCircle" size={17} /> Profile
                  </button>
                )}
                {showSettings && onOpenSettings && (
                  <button
                    type="button"
                    className="dropdown-item"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      onOpenSettings();
                    }}
                  >
                    <Icon name="settings" size={17} /> Settings
                  </button>
                )}
                <div className="dropdown-sep" />
                <button
                  type="button"
                  className="dropdown-item danger"
                  role="menuitem"
                  onClick={onLogout}
                >
                  <Icon name="logout" size={17} /> Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
    </div>
  );
}

export default function DashboardLayout({
  user,
  title,
  navItems = [],
  onLogout,
  onNavigate,
  showSettings = true,
  children,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const menuButtonRef = useRef(null);
  const sidebarRef = useRef(null);
  const hoverCloseTimer = useRef(null);
  const lastPointer = useRef(null);

  const isMobile = () => window.matchMedia("(max-width: 900px)").matches;
  const canDesktopHover = () =>
    window.matchMedia("(min-width: 901px) and (hover: hover) and (pointer: fine)").matches;

  function cancelHoverClose() {
    if (hoverCloseTimer.current) {
      clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
  }

  function pointerInsideHoverZone() {
    const pos = lastPointer.current;
    if (!pos || typeof document === "undefined" || !document.elementFromPoint) return false;
    const element = document.elementFromPoint(pos.x, pos.y);
    return Boolean(
      (sidebarRef.current && sidebarRef.current.contains(element)) ||
        (menuButtonRef.current && menuButtonRef.current.contains(element))
    );
  }

  function handleHoverEnter(event) {
    if (!canDesktopHover() || event.pointerType !== "mouse") return;
    lastPointer.current = { x: event.clientX, y: event.clientY };
    cancelHoverClose();
    setCollapsed(false);
  }

  function handleHoverMove(event) {
    if (!canDesktopHover() || event.pointerType !== "mouse") return;
    lastPointer.current = { x: event.clientX, y: event.clientY };
  }

  function handleHoverLeave(event) {
    if (!canDesktopHover() || event.pointerType !== "mouse") return;
    lastPointer.current = { x: event.clientX, y: event.clientY };
    const related = event.relatedTarget;
    if (
      (sidebarRef.current && sidebarRef.current.contains(related)) ||
      (menuButtonRef.current && menuButtonRef.current.contains(related))
    ) {
      cancelHoverClose();
      return;
    }
    cancelHoverClose();
    hoverCloseTimer.current = setTimeout(() => {
      hoverCloseTimer.current = null;
      if (pointerInsideHoverZone()) return;
      setCollapsed(true);
    }, 220);
  }

  useEffect(() => () => clearTimeout(hoverCloseTimer.current), []);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = event => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 900px)");
    const handleChange = () => {
      cancelHoverClose();
      if (mq.matches) {
        setMenuOpen(false);
        setCollapsed(false);
      }
    };
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  function handleMenu(event) {
    cancelHoverClose();
    if (isMobile()) {
      setMenuOpen(value => !value);
    } else if (!canDesktopHover() || event?.detail === 0) {
      setCollapsed(value => !value);
    } else {
      setCollapsed(false);
    }
  }

  return (
    <div className="dashboard">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Sidebar
        user={user}
        navItems={navItems}
        onNavigate={() => setMenuOpen(false)}
        onLogout={onLogout}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        collapsed={collapsed}
        sidebarRef={sidebarRef}
        onSidebarHoverEnter={handleHoverEnter}
        onSidebarHoverMove={handleHoverMove}
        onSidebarHoverLeave={handleHoverLeave}
      />
      <div className="main-column">
        <TopHeader
          title={title}
          user={user}
          onMenu={handleMenu}
          menuOpen={menuOpen}
          onOpenProfile={onNavigate ? () => onNavigate("profile") : undefined}
          onOpenSettings={showSettings && onNavigate ? () => onNavigate("settings") : undefined}
          onOpenNotices={onNavigate ? () => onNavigate("notices") : undefined}
          showSettings={showSettings}
          onLogout={onLogout}
          menuButtonRef={menuButtonRef}
          onMenuHoverEnter={handleHoverEnter}
          onMenuHoverMove={handleHoverMove}
          onMenuHoverLeave={handleHoverLeave}
        />
        <main id="main-content" className="dashboard-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
