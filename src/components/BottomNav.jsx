const navItems = [
  { id: "today", label: "Today" },
  { id: "timeline", label: "Timeline" },
  { id: "insights", label: "Insights" },
  { id: "report", label: "Report" },
  { id: "setup", label: "Setup" },
  { id: "more", label: "More" },
];

function BottomNav({ activePage, onPageChange }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {navItems.map((item) => (
        <button
          key={item.id}
          type="button"
          className={activePage === item.id ? "nav-button active" : "nav-button"}
          aria-current={activePage === item.id ? "page" : undefined}
          onClick={() => onPageChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}

export default BottomNav;